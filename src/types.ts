export type PromptVersion = {
  id: string;
  title: string;
  body: string;
  category: string;
  tags: string[];
  note: string;
  createdAt: string;
};

export type PromptSource = "local" | "feishu";

export type PromptSyncStatus = "local" | "synced" | "dirty" | "syncing" | "error";

export type PromptRecord = {
  id: string;
  title: string;
  body: string;
  category: string;
  tags: string[];
  note: string;
  source: PromptSource;
  remoteId: string | null;
  syncStatus: PromptSyncStatus;
  syncError: string | null;
  lastSyncedAt: string | null;
  createdAt: string;
  updatedAt: string;
  versions: PromptVersion[];
};

export type PromptDraft = {
  title: string;
  body: string;
  category: string;
  tags: string;
  note: string;
};

export type FeishuFieldMapping = {
  title: string;
  body: string;
  category: string;
  tags: string;
  note: string;
  updatedAt: string;
};

export type FeishuConfig = {
  appId: string;
  appSecret: string;
  appToken: string;
  tableId: string;
  fieldMapping: FeishuFieldMapping;
};

export type FeishuTokenCache = {
  token: string;
  expiresAt: number;
};

export type FeishuSyncSummary = {
  pulled: number;
  pushed: number;
  created: number;
  conflicts: number;
  errors: string[];
};
