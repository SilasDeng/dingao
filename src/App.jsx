import { useEffect, useMemo, useRef, useState } from 'react';
import { BrandMark } from './components/BrandMark.jsx';
import { HistoryList } from './components/HistoryList.jsx';
import { ProposalPanel } from './components/ProposalPanel.jsx';

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const STORAGE_KEY = 'dingao-document-v1';

const SEED_TITLE = '远程办公真的更高效吗？';
const SEED_TEXT = `远程办公一定能让团队更高效。

过去三年，很多团队把远程办公当成效率解药。会议变少了，通勤消失了，产出似乎自然提高。但真正决定效率的，不是人在哪里，而是信息是否透明、决策是否可追溯，以及协作是否围绕同一份事实展开。

如果只把远程办公当成一种福利，而不改变信息流转方式，它也可能让协作变得更慢。`;

function loadDocument() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { title: SEED_TITLE, text: SEED_TEXT };
    const parsed = JSON.parse(raw);
    if (typeof parsed?.title === 'string' && typeof parsed?.text === 'string') {
      return parsed;
    }
  } catch {
    // Ignore malformed local state and fall back to the seed.
  }
  return { title: SEED_TITLE, text: SEED_TEXT };
}

function formatTime(value) {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
}

export default function App() {
  const initial = useMemo(loadDocument, []);
  const [title, setTitle] = useState(initial.title);
  const [text, setText] = useState(initial.text);
  const [selection, setSelection] = useState(null);
  const [instruction, setInstruction] = useState('');
  const [proposal, setProposal] = useState(null);
  const [history, setHistory] = useState([]);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [savedAt, setSavedAt] = useState(null);
  const [provider, setProvider] = useState({ online: false, label: '检查 API…' });
  const editorRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    fetch(`${API_BASE}/api/health`)
      .then((response) => {
        if (!response.ok) throw new Error('API offline');
        return response.json();
      })
      .then((data) => {
        if (cancelled) return;
        setProvider({
          online: true,
          provider: data.provider,
          mock: data.mock,
          label: data.mock ? '本地演示 · 不调用外部模型' : '真实模型在线',
        });
      })
      .catch(() => {
        if (!cancelled) setProvider({ online: false, label: 'API 未连接 · 仅编辑' });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, text }));
      setSavedAt(new Date());
    }, 500);
    return () => clearTimeout(timer);
  }, [title, text]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  const wordCount = text.replace(/\s/g, '').length;
  const latestHistory = history[0];
  const canUndo = Boolean(latestHistory && !latestHistory.undone);

  function syncSelection() {
    const el = editorRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) {
      setSelection(null);
      return;
    }
    setSelection({ start, end, text: text.slice(start, end) });
    setError('');
  }

  function selectFirstParagraph() {
    const end = text.indexOf('\n') > 0 ? text.indexOf('\n') : Math.min(text.length, 80);
    const el = editorRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(0, end);
    setSelection({ start: 0, end, text: text.slice(0, end) });
    setError('');
  }

  function handleTextChange(event) {
    setText(event.target.value);
    setSelection(null);
    setProposal(null);
    setError('');
  }

  async function handlePropose() {
    if (!selection) {
      setError('先在正文里选中要改的那一句或那一段。');
      return;
    }
    if (!instruction.trim()) {
      setError('告诉 AI 你想怎么改，例如“更严谨，补一个限定条件”。');
      return;
    }
    setBusy(true);
    setError('');
    setProposal(null);
    try {
      const response = await fetch(`${API_BASE}/api/propose`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: text, selection, instruction }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || '生成提案失败');
      setProposal(data);
    } catch (err) {
      const isNetworkError = err?.message === 'Failed to fetch' || err?.name === 'TypeError';
      setError(
        isNetworkError
          ? '后端 API 未连接。请检查 Netlify Function 是否已部署，或页面是否开启了访问保护。'
          : err?.message || '生成提案失败，请重试。',
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleApply() {
    if (!proposal) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`${API_BASE}/api/apply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          document: text,
          start: proposal.scope.start,
          end: proposal.scope.end,
          replacement: proposal.proposed,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data?.error?.message || '写入失败');
      const entry = {
        id: data.changeId,
        at: new Date().toISOString(),
        instruction,
        before: text,
        after: data.content,
        start: proposal.scope.start,
        end: proposal.scope.end,
        undone: false,
      };
      setHistory((items) => [entry, ...items].slice(0, 20));
      setText(data.content);
      setSelection(null);
      setProposal(null);
      setToast('已写入。选区外内容没有变化，可撤销。');
    } catch (err) {
      setError(err?.message || '写入失败，请重试。');
    } finally {
      setBusy(false);
    }
  }

  function handleUndo() {
    if (!canUndo) return;
    setText(latestHistory.before);
    setHistory((items) =>
      items.map((item) => (item.id === latestHistory.id ? { ...item, undone: true } : item)),
    );
    setProposal(null);
    setSelection(null);
    setToast('已撤销，回到改动前。');
  }

  function handleSave() {
    setSaving(true);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ title, text }));
    setSavedAt(new Date());
    setTimeout(() => {
      setSaving(false);
      setToast('已保存到本地。');
    }, 250);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setToast('全文已复制。');
    } catch {
      setToast('复制失败，请手动选择正文复制。');
    }
  }

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <BrandMark />
          <div className="brand-copy">
            <strong>定稿</strong>
            <span>AI 改稿，权限在你</span>
          </div>
        </div>

        <div className="side-section">
          <p className="side-label">这次只做一件事</p>
          <p className="side-thesis">AI 可以提议，<br />只有你能定稿。</p>
        </div>

        <div className="principles">
          <div><span>01</span><p>只改选中范围</p></div>
          <div><span>02</span><p>先看 diff 再写入</p></div>
          <div><span>03</span><p>每次写入可撤销</p></div>
        </div>

        <HistoryList history={history} onUndo={handleUndo} canUndo={canUndo} />

        <div className="sidebar-bottom">
          <div className="status-dot" data-online={provider.online} />
          <span>{provider.label}</span>
        </div>
      </aside>

      <main className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            写作台 <span>/</span> {title || '未命名文档'}
          </div>
          <div className="top-actions">
            <span className="save-state">
              {savedAt ? `已保存 ${formatTime(savedAt)}` : '本地草稿'}
            </span>
            <button className="quiet-button" type="button" onClick={handleCopy}>复制全文</button>
            <button className="quiet-button" type="button" onClick={handleSave}>{saving ? '保存中…' : '保存'}</button>
            <button className="quiet-button" type="button" onClick={() => window.print()}>导出 PDF</button>
          </div>
        </header>

        <div className="editor-shell">
          <article className="paper">
            <div className="paper-kicker">
              <span>WORKING NOTE · 01</span>
              <span>{wordCount} 字</span>
            </div>
            <input
              className="title-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-label="文档标题"
            />
            <textarea
              ref={editorRef}
              className="editor"
              value={text}
              onChange={handleTextChange}
              onSelect={syncSelection}
              onKeyUp={syncSelection}
              onMouseUp={syncSelection}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                  event.preventDefault();
                  handlePropose();
                }
              }}
              spellCheck="false"
              aria-label="文档正文"
            />
            <div className="paper-footer">
              <span>选中一句话，AI 才被允许动那一句。</span>
              <span>{selection ? `已选 ${selection.end - selection.start} 字` : '未选中'}</span>
            </div>
          </article>
        </div>
      </main>

      <ProposalPanel
        selection={selection}
        instruction={instruction}
        setInstruction={setInstruction}
        proposal={proposal}
        busy={busy}
        error={error}
        provider={provider}
        onPropose={handlePropose}
        onApply={handleApply}
        onReject={() => {
          setProposal(null);
          setError('');
        }}
        onRegenerate={handlePropose}
        onSelectFirst={selectFirstParagraph}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
