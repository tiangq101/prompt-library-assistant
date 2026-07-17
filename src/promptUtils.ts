import type { PromptDraft, PromptRecord, PromptSource, PromptVersion } from "./types";

export const emptyDraft: PromptDraft = {
  title: "",
  body: "",
  category: "",
  tags: "",
  note: "",
};

export function makeId() {
  return crypto.randomUUID();
}

export function normalizeTags(value: string | string[]) {
  const tags = Array.isArray(value) ? value : value.split(/[,，\n]/);
  return Array.from(new Set(tags.map((tag) => tag.trim()).filter(Boolean)));
}

export function toDraft(prompt: PromptRecord): PromptDraft {
  return {
    title: prompt.title,
    body: prompt.body,
    category: prompt.category,
    tags: prompt.tags.join(", "),
    note: prompt.note,
  };
}

export function makeVersion(draft: PromptDraft, createdAt = new Date().toISOString()): PromptVersion {
  return {
    id: makeId(),
    title: draft.title.trim(),
    body: draft.body.trim(),
    category: draft.category.trim(),
    tags: normalizeTags(draft.tags),
    note: draft.note.trim(),
    createdAt,
  };
}

export function createPromptFromDraft(draft: PromptDraft, source: PromptSource): PromptRecord {
  const now = new Date().toISOString();
  const version = makeVersion(draft, now);

  return {
    id: makeId(),
    title: version.title,
    body: version.body,
    category: version.category,
    tags: version.tags,
    note: version.note,
    source,
    remoteId: null,
    syncStatus: source === "feishu" ? "dirty" : "local",
    syncError: null,
    lastSyncedAt: null,
    createdAt: now,
    updatedAt: now,
    versions: [version],
  };
}

export function updatePromptFromDraft(prompt: PromptRecord, draft: PromptDraft): PromptRecord {
  const nextVersion = makeVersion(draft);
  const changed =
    prompt.title !== nextVersion.title ||
    prompt.body !== nextVersion.body ||
    prompt.category !== nextVersion.category ||
    prompt.tags.join("\n") !== nextVersion.tags.join("\n") ||
    prompt.note !== nextVersion.note;

  if (!changed) {
    return prompt;
  }

  return {
    ...prompt,
    title: nextVersion.title,
    body: nextVersion.body,
    category: nextVersion.category,
    tags: nextVersion.tags,
    note: nextVersion.note,
    syncStatus: prompt.source === "feishu" ? "dirty" : "local",
    syncError: null,
    updatedAt: nextVersion.createdAt,
    versions: [...prompt.versions, nextVersion],
  };
}

export async function copyText(value: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textarea = document.createElement("textarea");
  textarea.value = value;
  textarea.style.position = "fixed";
  textarea.style.opacity = "0";
  document.body.appendChild(textarea);
  textarea.select();
  document.execCommand("copy");
  textarea.remove();
}

export function defaultFeishuFieldMapping() {
  return {
    title: "标题",
    body: "正文",
    category: "分类",
    tags: "标签",
    note: "备注",
    updatedAt: "更新时间",
  };
}
