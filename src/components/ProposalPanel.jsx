const QUICK_ACTIONS = [
  { label: '更严谨', value: '把这段改得更严谨，补一个限定条件' },
  { label: '压缩一半', value: '压缩到一半，保留核心判断' },
  { label: '补一个反例', value: '补一个反例，避免单边结论' },
  { label: '正式表达', value: '改成正式、可引用的书面表达' },
];

function StepBar({ selection, proposal }) {
  const active = proposal ? 3 : selection ? 2 : 1;
  return (
    <div className="steps" aria-label="流程">
      {['选段', '提案', '定稿'].map((label, index) => (
        <div className={`step ${index + 1 <= active ? 'is-active' : ''}`} key={label}>
          <span>{String(index + 1).padStart(2, '0')}</span>
          <b>{label}</b>
        </div>
      ))}
    </div>
  );
}

function Diff({ parts }) {
  return (
    <div className="diff" aria-label="改动对比">
      {parts.map((part, index) => (
        <span
          key={`${part.value}-${index}`}
          className={part.added ? 'diff-add' : part.removed ? 'diff-del' : ''}
        >
          {part.value}
        </span>
      ))}
    </div>
  );
}

function EmptyState({ onSelectFirst }) {
  return (
    <div className="empty-card">
      <div className="empty-icon">⌁</div>
      <h3>AI 不动全文</h3>
      <p>它只能改你选中的那一句。先选中一段原文，再告诉它怎么改。</p>
      <button type="button" className="link-button" onClick={onSelectFirst}>
        选中第 1 段试试 →
      </button>
    </div>
  );
}

export function ProposalPanel({
  selection,
  instruction,
  setInstruction,
  proposal,
  busy,
  error,
  provider,
  onPropose,
  onApply,
  onReject,
  onRegenerate,
  onSelectFirst,
}) {
  return (
    <aside className="proposal-panel">
      <div className="proposal-header">
        <div>
          <p className="eyebrow">CONTROLLED EDITING</p>
          <h2>改动提案</h2>
        </div>
        <span className={`provider-pill ${provider.online ? 'is-online' : ''}`}>
          <i />
          {provider.online ? (provider.mock ? '本地演示' : '模型在线') : 'API 未连接'}
        </span>
      </div>

      <StepBar selection={selection} proposal={proposal} />

      <div className="selection-card">
        <div className="selection-head">
          <span>01 · 改动范围</span>
          {selection ? <span className="scope-lock">范围锁已开启</span> : <span>未选中</span>}
        </div>
        {selection ? (
          <>
            <p className="selection-text">{selection.text}</p>
            <div className="selection-meta">
              <span>第 {selection.start}–{selection.end} 字</span>
              <span>{selection.end - selection.start} 字</span>
              <span>只替换这一段</span>
            </div>
          </>
        ) : (
          <p className="selection-empty">在正文里拖动选中一句，或点下面的示例。</p>
        )}
      </div>

      <div className="instruction-box">
        <label htmlFor="instruction">02 · 你想怎么改？</label>
        <textarea
          id="instruction"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          placeholder="例如：把这段改得更严谨，补一个限定条件"
          maxLength={300}
          rows={3}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault();
              onPropose();
            }
          }}
        />
        <div className="quick-actions">
          {QUICK_ACTIONS.map((action) => (
            <button
              type="button"
              key={action.label}
              onClick={() => setInstruction(action.value)}
            >
              {action.label}
            </button>
          ))}
        </div>
        <button className="primary-button" type="button" onClick={onPropose} disabled={busy}>
          {busy ? '正在生成提案…' : '生成改动提案'}
          <kbd>Ctrl / ⌘ ↵</kbd>
        </button>
      </div>

      {error && <div className="error-card">{error}</div>}

      {!selection && !proposal && !error && <EmptyState onSelectFirst={onSelectFirst} />}

      {proposal && (
        <div className="proposal-card">
          <div className="proposal-card-head">
            <div>
              <span className="eyebrow">PROPOSAL · 等待你定稿</span>
              <h3>AI 只想改这一处</h3>
            </div>
            <span className={`result-tag ${proposal.mock ? 'is-mock' : 'is-real'}`}>
              {proposal.mock ? '本地演示' : '真实模型'}
            </span>
          </div>

          <div className="proposal-scope">
            <span>第 {proposal.scope.start}–{proposal.scope.end} 字</span>
            <b>选区外内容不会被修改</b>
          </div>

          <p className="diff-label">对比选中的原文</p>
          <Diff parts={proposal.diff} />

          <p className="rationale">{proposal.rationale}</p>
          {proposal.warning && <p className="warning-line">{proposal.warning}</p>}

          <div className="proposal-actions">
            <button type="button" className="ghost-button" onClick={onReject}>拒绝</button>
            <button type="button" className="ghost-button" onClick={onRegenerate} disabled={busy}>重新生成</button>
            <button type="button" className="primary-button" onClick={onApply} disabled={busy}>
              接受并写入
            </button>
          </div>
          <p className="safety-line">写入后只改这一段，并生成一次可撤销的记录。</p>
        </div>
      )}

      <div className="panel-foot">
        <span>选区外内容不发送、不修改</span>
        <span>
          {!provider.online
            ? 'API 未连接'
            : provider.mock
              ? 'Mock 结果会明确标注'
              : '真实模型结果'}
        </span>
      </div>
    </aside>
  );
}

