import { loadFeishuToken, saveFeishuToken } from "./storage";
import type { FeishuConfig, FeishuSyncSummary, PromptRecord } from "./types";
import { makeId, normalizeTags } from "./promptUtils";

const FEISHU_API_BASE = "https://open.feishu.cn/open-apis";

type FeishuRecord = {
  record_id: string;
  fields: Record<string, unknown>;
};

type FeishuListResponse = {
  code: number;
  msg?: string;
  data?: {
    has_more?: boolean;
    page_token?: string;
    items?: FeishuRecord[];
  };
};

type FeishuWriteResponse = {
  code: number;
  msg?: string;
  data?: {
    record?: FeishuRecord;
  };
};

function assertOk<T extends { code: number; msg?: string }>(payload: T) {
  if (payload.code !== 0) {
    throw new Error(payload.msg || `飞书接口返回错误：${payload.code}`);
  }
}

function valueToText(value: unknown): string {
  if (value == null) {
    return "";
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }

  if (Array.isArray(value)) {
    return value.map(valueToText).join("");
  }

  if (typeof value === "object") {
    const item = value as Record<string, unknown>;
    return valueToText(item.text ?? item.name ?? item.value ?? "");
  }

  return "";
}

function readField(fields: Record<string, unknown>, name: string) {
  return valueToText(fields[name]).trim();
}

function promptToFields(prompt: PromptRecord, config: FeishuConfig) {
  const map = config.fieldMapping;
  return {
    [map.title]: prompt.title,
    [map.body]: prompt.body,
    [map.category]: prompt.category,
    [map.tags]: prompt.tags.join(", "),
    [map.note]: prompt.note,
    [map.updatedAt]: prompt.updatedAt,
  };
}

function remoteToPrompt(record: FeishuRecord, config: FeishuConfig): PromptRecord {
  const map = config.fieldMapping;
  const fields = record.fields;
  const updatedAt = readField(fields, map.updatedAt) || new Date().toISOString();
  const title = readField(fields, map.title) || "未命名提示词";
  const body = readField(fields, map.body);
  const category = readField(fields, map.category);
  const tags = normalizeTags(readField(fields, map.tags));
  const note = readField(fields, map.note);

  return {
    id: makeId(),
    title,
    body,
    category,
    tags,
    note,
    source: "feishu",
    remoteId: record.record_id,
    syncStatus: "synced",
    syncError: null,
    lastSyncedAt: new Date().toISOString(),
    createdAt: updatedAt,
    updatedAt,
    versions: [
      {
        id: makeId(),
        title,
        body,
        category,
        tags,
        note,
        createdAt: updatedAt,
      },
    ],
  };
}

async function getTenantAccessToken(config: FeishuConfig) {
  const cached = await loadFeishuToken();
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.token;
  }

  const response = await fetch(`${FEISHU_API_BASE}/auth/v3/tenant_access_token/internal`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json; charset=utf-8",
    },
    body: JSON.stringify({
      app_id: config.appId,
      app_secret: config.appSecret,
    }),
  });

  const payload = (await response.json()) as {
    code: number;
    msg?: string;
    tenant_access_token?: string;
    expire?: number;
  };
  assertOk(payload);

  if (!payload.tenant_access_token) {
    throw new Error("飞书没有返回 tenant_access_token");
  }

  await saveFeishuToken({
    token: payload.tenant_access_token,
    expiresAt: Date.now() + ((payload.expire ?? 7200) - 120) * 1000,
  });

  return payload.tenant_access_token;
}

async function feishuRequest<T>(config: FeishuConfig, path: string, init: RequestInit = {}) {
  const token = await getTenantAccessToken(config);
  const response = await fetch(`${FEISHU_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json; charset=utf-8",
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`飞书网络请求失败：${response.status}`);
  }

  return (await response.json()) as T;
}

export async function listFeishuRecords(config: FeishuConfig) {
  const records: FeishuRecord[] = [];
  let pageToken = "";

  do {
    const params = new URLSearchParams({ page_size: "500" });
    if (pageToken) {
      params.set("page_token", pageToken);
    }

    const payload = await feishuRequest<FeishuListResponse>(
      config,
      `/bitable/v1/apps/${encodeURIComponent(config.appToken)}/tables/${encodeURIComponent(
        config.tableId,
      )}/records?${params.toString()}`,
    );
    assertOk(payload);

    records.push(...(payload.data?.items ?? []));
    pageToken = payload.data?.has_more ? payload.data.page_token ?? "" : "";
  } while (pageToken);

  return records;
}

export async function createFeishuRecord(config: FeishuConfig, prompt: PromptRecord) {
  const payload = await feishuRequest<FeishuWriteResponse>(
    config,
    `/bitable/v1/apps/${encodeURIComponent(config.appToken)}/tables/${encodeURIComponent(
      config.tableId,
    )}/records`,
    {
      method: "POST",
      body: JSON.stringify({
        fields: promptToFields(prompt, config),
      }),
    },
  );
  assertOk(payload);

  return payload.data?.record?.record_id ?? null;
}

export async function updateFeishuRecord(config: FeishuConfig, prompt: PromptRecord) {
  if (!prompt.remoteId) {
    return createFeishuRecord(config, prompt);
  }

  const payload = await feishuRequest<FeishuWriteResponse>(
    config,
    `/bitable/v1/apps/${encodeURIComponent(config.appToken)}/tables/${encodeURIComponent(
      config.tableId,
    )}/records/${encodeURIComponent(prompt.remoteId)}`,
    {
      method: "PUT",
      body: JSON.stringify({
        fields: promptToFields(prompt, config),
      }),
    },
  );
  assertOk(payload);

  return prompt.remoteId;
}

export async function syncFeishuPrompts(prompts: PromptRecord[], config: FeishuConfig) {
  const summary: FeishuSyncSummary = {
    pulled: 0,
    pushed: 0,
    created: 0,
    conflicts: 0,
    errors: [],
  };
  const syncedAt = new Date().toISOString();
  const nextPrompts = prompts.map((prompt) =>
    prompt.source === "feishu" ? { ...prompt, syncStatus: "syncing" as const, syncError: null } : prompt,
  );

  try {
    const remotePrompts = (await listFeishuRecords(config)).map((record) => remoteToPrompt(record, config));
    const byRemoteId = new Map(
      nextPrompts.filter((prompt) => prompt.source === "feishu" && prompt.remoteId).map((prompt) => [prompt.remoteId, prompt]),
    );
    const output = nextPrompts.filter((prompt) => prompt.source !== "feishu");
    const seenRemoteIds = new Set<string>();

    for (const remote of remotePrompts) {
      seenRemoteIds.add(remote.remoteId ?? "");
      const local = byRemoteId.get(remote.remoteId);
      if (!local) {
        output.push(remote);
        summary.pulled += 1;
        continue;
      }

      if (local.syncStatus === "dirty" && Date.parse(local.updatedAt) >= Date.parse(remote.updatedAt)) {
        const remoteId = await updateFeishuRecord(config, local);
        output.push({
          ...local,
          remoteId,
          syncStatus: "synced",
          syncError: null,
          lastSyncedAt: syncedAt,
        });
        summary.pushed += 1;
        continue;
      }

      if (Date.parse(remote.updatedAt) > Date.parse(local.updatedAt)) {
        output.push({
          ...remote,
          id: local.id,
          createdAt: local.createdAt,
          versions: [
            ...local.versions,
            {
              id: makeId(),
              title: remote.title,
              body: remote.body,
              category: remote.category,
              tags: remote.tags,
              note: remote.note,
              createdAt: syncedAt,
            },
          ],
        });
        summary.pulled += 1;
        if (local.syncStatus === "dirty") {
          summary.conflicts += 1;
        }
        continue;
      }

      output.push({
        ...local,
        syncStatus: "synced",
        syncError: null,
        lastSyncedAt: syncedAt,
      });
    }

    for (const local of nextPrompts.filter(
      (prompt) => prompt.source === "feishu" && (!prompt.remoteId || !seenRemoteIds.has(prompt.remoteId)),
    )) {
      if (local.remoteId && local.syncStatus !== "dirty") {
        output.push({
          ...local,
          syncStatus: "error",
          syncError: "飞书记录不存在，本地暂时保留",
          lastSyncedAt: local.lastSyncedAt,
        });
        continue;
      }

      const remoteId = await createFeishuRecord(config, local);
      output.push({
        ...local,
        remoteId,
        syncStatus: "synced",
        syncError: null,
        lastSyncedAt: syncedAt,
      });
      summary.created += 1;
      summary.pushed += 1;
    }

    return {
      prompts: output.sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)),
      summary,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : "飞书同步失败";
    return {
      prompts: nextPrompts.map((prompt) =>
        prompt.source === "feishu"
          ? {
              ...prompt,
              syncStatus: "error" as const,
              syncError: message,
            }
          : prompt,
      ),
      summary: {
        ...summary,
        errors: [message],
      },
    };
  }
}
