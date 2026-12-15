export function HistoryList({ history, onUndo, canUndo }) {
  if (!history.length) {
    return (
      <div className="history">
        <p className="side-label">改动记录</p>
        <p className="history-empty">还没有写入。接受一次提案后，这里会出现可撤销的记录。</p>
      </div>
    );
  }

  return (
    <div className="history">
      <p className="side-label">改动记录</p>
      <div className="history-list">
        {history.slice(0, 4).map((entry, index) => (
          <div className={`history-item ${entry.undone ? 'is-undone' : ''}`} key={entry.id}>
            <div className="history-top">
              <span>{entry.undone ? '已撤销' : '已写入'}</span>
              <time>{new Date(entry.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}</time>
            </div>
            <p>{entry.instruction || '未填写指令'}</p>
            {index === 0 && !entry.undone && canUndo && (
              <button type="button" onClick={onUndo}>撤销这次写入</button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
