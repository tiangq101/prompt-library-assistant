import type { FeishuConfig, FeishuTokenCache, PromptRecord } from "./types";

const PROMPTS_KEY = "prompt-library:v2:prompts";
const FEISHU_CONFIG_KEY = "prompt-library:v2:feishu-config";
const FEISHU_TOKEN_KEY = "prompt-library:v2:feishu-token";

const hasChromeStorage = () => typeof chrome !== "undefined" && Boolean(chrome.storage?.local);

function localGet<T>(key: string, fallback: T): T {
  const raw = window.localStorage.getItem(key);
  if (!raw) {
    return fallback;
  }

  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function localSet<T>(key: string, value: T) {
  window.localStorage.setItem(key, JSON.stringify(value));
}

async function chromeGet<T>(key: string, fallback: T): Promise<T> {
  if (!hasChromeStorage()) {
    return localGet(key, fallback);
  }

  return new Promise((resolve) => {
    chrome.storage.local.get([key], (result) => {
      resolve((result[key] as T | undefined) ?? fallback);
    });
  });
}

async function chromeSet<T>(key: string, value: T): Promise<void> {
  if (!hasChromeStorage()) {
    localSet(key, value);
    return;
  }

  return new Promise((resolve) => {
    chrome.storage.local.set({ [key]: value }, () => resolve());
  });
}

export function loadPrompts(): Promise<PromptRecord[]> {
  return chromeGet<PromptRecord[]>(PROMPTS_KEY, []);
}

export function savePrompts(prompts: PromptRecord[]): Promise<void> {
  return chromeSet(PROMPTS_KEY, prompts);
}

export function loadFeishuConfig(): Promise<FeishuConfig | null> {
  return chromeGet<FeishuConfig | null>(FEISHU_CONFIG_KEY, null);
}

export function saveFeishuConfig(config: FeishuConfig | null): Promise<void> {
  return chromeSet(FEISHU_CONFIG_KEY, config);
}

export function loadFeishuToken(): Promise<FeishuTokenCache | null> {
  return chromeGet<FeishuTokenCache | null>(FEISHU_TOKEN_KEY, null);
}

export function saveFeishuToken(token: FeishuTokenCache | null): Promise<void> {
  return chromeSet(FEISHU_TOKEN_KEY, token);
}
