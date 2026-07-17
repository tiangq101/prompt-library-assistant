import { FormEvent, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Check,
  Clipboard,
  Cloud,
  Copy,
  Database,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Search,
  Settings,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import { syncFeishuPrompts } from "./feishu";
import {
  copyText,
  createPromptFromDraft,
  defaultFeishuFieldMapping,
  emptyDraft,
  toDraft,
  updatePromptFromDraft,
} from "./promptUtils";
import {
  loadFeishuConfig,
  loadPrompts,
  saveFeishuConfig,
  savePrompts,
} from "./storage";
import type { FeishuConfig, PromptDraft, PromptRecord, PromptSource } from "./types";

type LibraryAppProps = {
  variant: "popup" | "manage";
};

type EditorMode = "idle" | "create" | "edit";

const initialConfig: FeishuConfig = {
  appId: "",
  appSecret: "",
  appToken: "",
  tableId: "",
  fieldMapping: defaultFeishuFieldMapping(),
};

function sourceLabel(source: PromptSource) {
  return source === "local" ? "本地提示词" : "飞书提示词";
}

function isFeishuReady(config: FeishuConfig | null) {
  return Boolean(config?.appId && config.appSecret && config.appToken && config.tableId);
}

function createConfigDraft(config: FeishuConfig | null): FeishuConfig {
  return config ?? initialConfig;
}

function openManagePage() {
  if (typeof chrome !== "undefined" && chrome.runtime?.openOptionsPage) {
    chrome.runtime.openOptionsPage();
    return;
  }

  window.open("/manage.html", "_blank");
}

function applyPromptUpdate(prompts: PromptRecord[], nextPrompt: PromptRecord) {
  return prompts.map((prompt) => (prompt.id === nextPrompt.id ? nextPrompt : prompt));
}

function getSyncLabel(prompt: PromptRecord) {
  if (prompt.source === "local") {
    return "本地";
  }

  if (prompt.syncStatus === "dirty") {
    return "待同步";
  }

  if (prompt.syncStatus === "error") {
    return "同步失败";
  }

  return "已同步";
}

function PromptForm({
  draft,
  setDraft,
  mode,
  onCancel,
  onSubmit,
}: {
  draft: PromptDraft;
  setDraft: (draft: PromptDraft) => void;
  mode: EditorMode;
  onCancel: () => void;
  onSubmit: () => void;
}) {
  function updateField(field: keyof PromptDraft, value: string) {
    setDraft({ ...draft, [field]: value });
  }

  return (
    <form
      className="prompt-form"
      onSubmit={(event: FormEvent) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <div className="form-title-row">
        <div>
          <p className="eyebrow">{mode === "create" ? "新增" : "编辑"}</p>
          <h2>{mode === "create" ? "新提示词" : draft.title || "编辑提示词"}</h2>
        </div>
        <div className="action-row">
          <button type="button" className="icon-button" onClick={onCancel} title="取消">
            <X size={18} />
          </button>
          <button type="submit" className="text-button primary">
            <Save size={17} />
            <span>保存</span>
          </button>
        </div>
      </div>

      <label className="field">
        <span>标题</span>
        <input
          value={draft.title}
          onChange={(event) => updateField("title", event.target.value)}
          placeholder="例如：飞书会议纪要整理提示词"
        />
      </label>

      <div className="form-grid">
        <label className="field">
          <span>分类</span>
          <input
            value={draft.category}
            onChange={(event) => updateField("category", event.target.value)}
            placeholder="例如：工作流"
          />
        </label>
        <label className="field">
          <span>标签</span>
          <input
            value={draft.tags}
            onChange={(event) => updateField("tags", event.target.value)}
            placeholder="用逗号分隔"
          />
        </label>
      </div>

      <label className="field grow">
        <span>提示词正文</span>
        <textarea
          value={draft.body}
          onChange={(event) => updateField("body", event.target.value)}
          placeholder="粘贴提示词正文"
        />
      </label>

      <label className="field">
        <span>备注</span>
        <input
          value={draft.note}
          onChange={(event) => updateField("note", event.target.value)}
          placeholder="使用场景、注意事项"
        />
      </label>
    </form>
  );
}

function FeishuSettings({
  config,
  onSave,
  syncing,
  onSync,
}: {
  config: FeishuConfig | null;
  onSave: (config: FeishuConfig) => void;
  syncing: boolean;
  onSync: () => void;
}) {
  const [draft, setDraft] = useState<FeishuConfig>(() => createConfigDraft(config));

  useEffect(() => {
    setDraft(createConfigDraft(config));
  }, [config]);

  function updateField(field: keyof FeishuConfig, value: string) {
    setDraft({ ...draft, [field]: value });
  }

  function updateMapping(field: keyof FeishuConfig["fieldMapping"], value: string) {
    setDraft({
      ...draft,
      fieldMapping: {
        ...draft.fieldMapping,
        [field]: value,
      },
    });
  }

  return (
    <section className="side-card">
      <div className="section-heading with-action">
        <div>
          <div className="section-title-line">
            <Cloud size={18} />
            <h3>飞书同步</h3>
          </div>
          <p className="muted-text">首版支持飞书多维表格。</p>
        </div>
        <button className="icon-button" onClick={onSync} disabled={syncing} title="同步飞书">
          <RefreshCw size={17} className={syncing ? "spin" : ""} />
        </button>
      </div>

      <div className="settings-grid">
        <label className="field">
          <span>App ID</span>
          <input value={draft.appId} onChange={(event) => updateField("appId", event.target.value)} />
        </label>
        <label className="field">
          <span>App Secret</span>
          <input
            value={draft.appSecret}
            type="password"
            onChange={(event) => updateField("appSecret", event.target.value)}
          />
        </label>
        <label className="field">
          <span>App Token</span>
          <input value={draft.appToken} onChange={(event) => updateField("appToken", event.target.value)} />
        </label>
        <label className="field">
          <span>Table ID</span>
          <input value={draft.tableId} onChange={(event) => updateField("tableId", event.target.value)} />
        </label>
      </div>

      <details className="mapping-details">
        <summary>字段映射</summary>
        <div className="settings-grid">
          <label className="field">
            <span>标题字段</span>
            <input
              value={draft.fieldMapping.title}
              onChange={(event) => updateMapping("title", event.target.value)}
            />
          </label>
          <label className="field">
            <span>正文字段</span>
            <input value={draft.fieldMapping.body} onChange={(event) => updateMapping("body", event.target.value)} />
          </label>
          <label className="field">
            <span>分类字段</span>
            <input
              value={draft.fieldMapping.category}
              onChange={(event) => updateMapping("category", event.target.value)}
            />
          </label>
          <label className="field">
            <span>标签字段</span>
            <input value={draft.fieldMapping.tags} onChange={(event) => updateMapping("tags", event.target.value)} />
          </label>
          <label className="field">
            <span>备注字段</span>
            <input value={draft.fieldMapping.note} onChange={(event) => updateMapping("note", event.target.value)} />
          </label>
          <label className="field">
            <span>更新时间字段</span>
            <input
              value={draft.fieldMapping.updatedAt}
              onChange={(event) => updateMapping("updatedAt", event.target.value)}
            />
          </label>
        </div>
      </details>

      <button className="text-button primary full-width" onClick={() => onSave(draft)}>
        <Save size={17} />
        <span>保存飞书配置</span>
      </button>
    </section>
  );
}

export function LibraryApp({ variant }: LibraryAppProps) {
  const [loaded, setLoaded] = useState(false);
  const [prompts, setPrompts] = useState<PromptRecord[]>([]);
  const [config, setConfig] = useState<FeishuConfig | null>(null);
  const [activeSource, setActiveSource] = useState<PromptSource>("local");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("全部");
  const [tagFilter, setTagFilter] = useState("全部");
  const [editorMode, setEditorMode] = useState<EditorMode>("idle");
  const [draft, setDraft] = useState<PromptDraft>(emptyDraft);
  const [notice, setNotice] = useState("");
  const [syncing, setSyncing] = useState(false);

  const isPopup = variant === "popup";

  useEffect(() => {
    async function load() {
      const [storedPrompts, storedConfig] = await Promise.all([loadPrompts(), loadFeishuConfig()]);
      setPrompts(storedPrompts);
      setConfig(storedConfig);
      setSelectedId(storedPrompts[0]?.id ?? null);
      setLoaded(true);
    }

    load();
  }, []);

  useEffect(() => {
    if (!notice) {
      return;
    }

    const timer = window.setTimeout(() => setNotice(""), 1800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const sourcePrompts = useMemo(
    () => prompts.filter((prompt) => prompt.source === activeSource),
    [activeSource, prompts],
  );

  useEffect(() => {
    if (!loaded || sourcePrompts.some((prompt) => prompt.id === selectedId)) {
      return;
    }

    setSelectedId(sourcePrompts[0]?.id ?? null);
  }, [loaded, selectedId, sourcePrompts]);

  const selectedPrompt = useMemo(
    () => sourcePrompts.find((prompt) => prompt.id === selectedId) ?? null,
    [selectedId, sourcePrompts],
  );

  const localCount = useMemo(() => prompts.filter((prompt) => prompt.source === "local").length, [prompts]);
  const feishuCount = useMemo(() => prompts.filter((prompt) => prompt.source === "feishu").length, [prompts]);

  const categories = useMemo(() => {
    return ["全部", ...Array.from(new Set(sourcePrompts.map((prompt) => prompt.category).filter(Boolean)))];
  }, [sourcePrompts]);

  const tags = useMemo(() => {
    return ["全部", ...Array.from(new Set(sourcePrompts.flatMap((prompt) => prompt.tags)))];
  }, [sourcePrompts]);
  const hasFilters = categories.length > 1 || tags.length > 1;

  const filteredPrompts = useMemo(() => {
    const loweredQuery = query.trim().toLowerCase();
    return sourcePrompts
      .filter((prompt) => {
        const matchesTitle = prompt.title.toLowerCase().includes(loweredQuery);
        const matchesCategory = categoryFilter === "全部" || prompt.category === categoryFilter;
        const matchesTag = tagFilter === "全部" || prompt.tags.includes(tagFilter);
        return matchesTitle && matchesCategory && matchesTag;
      })
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  }, [categoryFilter, query, sourcePrompts, tagFilter]);

  async function commitPrompts(nextPrompts: PromptRecord[]) {
    setPrompts(nextPrompts);
    await savePrompts(nextPrompts);
  }

  async function commitConfig(nextConfig: FeishuConfig) {
    setConfig(nextConfig);
    await saveFeishuConfig(nextConfig);
    setNotice("飞书配置已保存");
  }

  function startCreate() {
    setSelectedId(null);
    setDraft(emptyDraft);
    setEditorMode("create");
  }

  function startEdit(prompt = selectedPrompt) {
    if (!prompt) {
      return;
    }

    setSelectedId(prompt.id);
    setDraft(toDraft(prompt));
    setEditorMode("edit");
  }

  function cancelEdit() {
    setEditorMode("idle");
    if (!selectedId && sourcePrompts[0]) {
      setSelectedId(sourcePrompts[0].id);
    }
  }

  async function runFeishuSync(basePrompts = prompts, silent = false) {
    if (!isFeishuReady(config)) {
      setNotice("请先配置飞书同步");
      return basePrompts;
    }

    setSyncing(true);
    const result = await syncFeishuPrompts(basePrompts, config as FeishuConfig);
    await commitPrompts(result.prompts);
    setSyncing(false);

    if (!silent) {
      const error = result.summary.errors[0];
      setNotice(error || `同步完成：拉取 ${result.summary.pulled}，推送 ${result.summary.pushed}`);
    }

    return result.prompts;
  }

  async function saveDraft() {
    if (!draft.title.trim() || !draft.body.trim()) {
      setNotice("标题和正文不能为空");
      return;
    }

    if (editorMode === "create") {
      const prompt = createPromptFromDraft(draft, activeSource);
      const nextPrompts = [prompt, ...prompts];
      await commitPrompts(nextPrompts);
      setSelectedId(prompt.id);
      setEditorMode("idle");
      if (activeSource === "feishu" && isFeishuReady(config)) {
        await runFeishuSync(nextPrompts, true);
      }
      setNotice(activeSource === "feishu" ? "已保存，飞书同步已触发" : "已保存");
      return;
    }

    if (!selectedPrompt) {
      return;
    }

    const updated = updatePromptFromDraft(selectedPrompt, draft);
    const nextPrompts = applyPromptUpdate(prompts, updated);
    await commitPrompts(nextPrompts);
    setEditorMode("idle");
    if (updated.source === "feishu" && updated.syncStatus === "dirty" && isFeishuReady(config)) {
      await runFeishuSync(nextPrompts, true);
    }
    setNotice(updated === selectedPrompt ? "没有变化" : "已保存");
  }

  async function deletePrompt(prompt = selectedPrompt) {
    if (!prompt) {
      return;
    }

    const message =
      prompt.source === "feishu"
        ? `删除「${prompt.title}」的本地缓存？下次同步可能会从飞书重新拉回。`
        : `删除「${prompt.title}」？`;

    if (!window.confirm(message)) {
      return;
    }

    const nextPrompts = prompts.filter((item) => item.id !== prompt.id);
    await commitPrompts(nextPrompts);
    setSelectedId(nextPrompts.find((item) => item.source === activeSource)?.id ?? null);
    setEditorMode("idle");
    setNotice("已删除");
  }

  async function handleCopy(prompt = selectedPrompt) {
    if (!prompt) {
      return;
    }

    await copyText(prompt.body);
    setNotice("已复制");
  }

  const showEditor = editorMode !== "idle";
  const shellClass = isPopup ? "app-shell popup-shell" : "app-shell manage-shell";
  const syncReady = isFeishuReady(config);

  if (!loaded) {
    return (
      <main className={shellClass}>
        <div className="loading-state">正在加载提示词文库...</div>
      </main>
    );
  }

  return (
    <main className={shellClass}>
      <section className="top-panel">
        <header className="app-header">
          <div className="brand-title">
            <span className="brand-mark">
              <BookOpen size={17} />
            </span>
            <span>提示词管理助手</span>
          </div>
          <div className="header-actions">
            {isPopup && (
              <button className="icon-button glass" onClick={openManagePage} title="打开管理页">
                <Settings size={17} />
              </button>
            )}
          </div>
        </header>

        <div className="source-tabs">
          <button
            className={activeSource === "local" ? "source-tab active" : "source-tab"}
            onClick={() => {
              setActiveSource("local");
              setEditorMode("idle");
            }}
          >
            <Database size={18} />
            <span>本地提示词</span>
            <small>{localCount}</small>
          </button>
          <button
            className={activeSource === "feishu" ? "source-tab active" : "source-tab"}
            onClick={() => {
              setActiveSource("feishu");
              setEditorMode("idle");
            }}
          >
            <Cloud size={18} />
            <span>飞书提示词</span>
            <small>{feishuCount}</small>
          </button>
        </div>

        <div className="top-meta">
          <span>{sourceLabel(activeSource)} · {sourcePrompts.length} 条</span>
          {activeSource === "feishu" && <span>{syncReady ? "飞书已配置" : "飞书未配置"}</span>}
        </div>

        <div className="search-actions">
          <label className="search-box">
            <Search size={17} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索提示词标题"
            />
          </label>
          <button className="text-button" onClick={startCreate}>
            <Plus size={17} />
            <span>新增</span>
          </button>
          {activeSource === "feishu" && (
            <button className="text-button" onClick={() => runFeishuSync()} disabled={syncing}>
              <RefreshCw size={17} className={syncing ? "spin" : ""} />
              <span>同步</span>
            </button>
          )}
        </div>
      </section>

      <section className="content-layout">
        <aside className="list-panel">
          {hasFilters && (
            <div className="filter-strip">
              {categories.length > 1 && (
                <div className="chip-row">
                  {categories.map((category) => (
                    <button
                      key={category}
                      className={categoryFilter === category ? "chip active" : "chip"}
                      onClick={() => setCategoryFilter(category)}
                    >
                      {category}
                    </button>
                  ))}
                </div>
              )}

              {tags.length > 1 && (
                <div className="chip-row compact">
                  {tags.map((tag) => (
                    <button
                      key={tag}
                      className={tagFilter === tag ? "chip tag-chip active" : "chip tag-chip"}
                      onClick={() => setTagFilter(tag)}
                    >
                      <Tag size={12} />
                      <span>{tag}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="prompt-list">
            {filteredPrompts.map((prompt) => (
              <article
                key={prompt.id}
                className={selectedId === prompt.id ? "prompt-card selected" : "prompt-card"}
                onClick={() => {
                  setSelectedId(prompt.id);
                  setEditorMode("idle");
                }}
              >
                <div className="prompt-card-main">
                  <div className="prompt-card-title-row">
                    <strong>{prompt.title}</strong>
                    <span className={prompt.syncStatus === "error" ? "sync-pill error" : "sync-pill"}>
                      {getSyncLabel(prompt)}
                    </span>
                  </div>
                  <p>{prompt.body}</p>
                  <div className="prompt-card-meta">
                    <span>{prompt.category || "未分类"}</span>
                    {prompt.tags.slice(0, 3).map((tag) => (
                      <span key={tag}>{tag}</span>
                    ))}
                  </div>
                  {prompt.syncError && <em>{prompt.syncError}</em>}
                </div>
                <div className="card-actions">
                  <button className="copy-button" onClick={(event) => {
                    event.stopPropagation();
                    handleCopy(prompt);
                  }}>
                    <Copy size={15} />
                    <span>复制</span>
                  </button>
                  <button className="icon-button subtle" onClick={(event) => {
                    event.stopPropagation();
                    startEdit(prompt);
                  }} title="编辑">
                    <Pencil size={15} />
                  </button>
                </div>
              </article>
            ))}

            {filteredPrompts.length === 0 && (
              <div className="empty-state">
                <div className="empty-icon">
                  <Clipboard size={24} />
                </div>
                <h3>{activeSource === "feishu" && !syncReady ? "飞书文库未配置" : "还没有提示词"}</h3>
                <p>
                  {activeSource === "feishu" && !syncReady
                    ? "到管理页填入飞书多维表格配置后即可同步。"
                    : "先保存一条常用提示词，之后就能在这里搜索并复制。"}
                </p>
                <button className="text-button primary" onClick={activeSource === "feishu" && !syncReady ? openManagePage : startCreate}>
                  {activeSource === "feishu" && !syncReady ? <Settings size={16} /> : <Plus size={16} />}
                  <span>{activeSource === "feishu" && !syncReady ? "配置飞书" : "新增提示词"}</span>
                </button>
              </div>
            )}
          </div>
        </aside>

        {(!isPopup || showEditor) && (
          <section className="work-panel">
            {showEditor ? (
              <PromptForm
                draft={draft}
                setDraft={setDraft}
                mode={editorMode}
                onCancel={cancelEdit}
                onSubmit={saveDraft}
              />
            ) : selectedPrompt ? (
              <article className="viewer">
                <div className="viewer-header">
                  <div>
                    <p className="eyebrow">{sourceLabel(selectedPrompt.source)}</p>
                    <h2>{selectedPrompt.title}</h2>
                    <div className="tag-list">
                      {(selectedPrompt.tags.length ? selectedPrompt.tags : ["无标签"]).map((tag) => (
                        <span className={selectedPrompt.tags.length ? "tag-pill" : "tag-pill muted"} key={tag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="action-row">
                    <button className="icon-button" onClick={() => startEdit()} title="编辑">
                      <Pencil size={18} />
                    </button>
                    <button className="icon-button danger" onClick={() => deletePrompt()} title="删除">
                      <Trash2 size={18} />
                    </button>
                    <button className="text-button primary" onClick={() => handleCopy()}>
                      <Copy size={17} />
                      <span>复制</span>
                    </button>
                  </div>
                </div>
                <pre className="prompt-body">{selectedPrompt.body}</pre>
                {selectedPrompt.note && <p className="note-box">{selectedPrompt.note}</p>}
              </article>
            ) : (
              <div className="blank-detail">
                <Clipboard size={32} />
                <h2>{sourceLabel(activeSource)}</h2>
                <button className="text-button primary" onClick={startCreate}>
                  <Plus size={17} />
                  <span>新增提示词</span>
                </button>
              </div>
            )}
          </section>
        )}

        {!isPopup && (
          <aside className="right-panel">
            <FeishuSettings config={config} onSave={commitConfig} syncing={syncing} onSync={() => runFeishuSync()} />
          </aside>
        )}
      </section>

      {notice && (
        <div className="toast">
          <Check size={16} />
          <span>{notice}</span>
        </div>
      )}
    </main>
  );
}
