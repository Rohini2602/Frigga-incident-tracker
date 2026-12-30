import { useState } from 'react';

function IncidentCard({
  incident,
  isSelected,
  onSelect,
  analyzingId,
  onStatusChange,
  onDelete,
  onAnalyzeAI,
  onCopyPostMortem,
}) {
  const [copied, setCopied] = useState(false);
  const severityClass = incident.severity.toLowerCase();
  const statusClass = incident.status.toLowerCase();

  const handleCopyClick = (e) => {
    e.stopPropagation();
    onCopyPostMortem(incident);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div
      onClick={() => onSelect(incident._id)}
      className={`incident-card severity-${severityClass} ${isSelected ? 'selected-card' : ''}`}
    >
      <div className="card-top">
        <div>
          <span className={`badge badge-${severityClass}`}>{incident.severity}</span>
          <span className="service-tag">{incident.serviceName}</span>
          {incident.occurrenceCount > 1 && (
            <span className="occurrence-badge">Occurred {incident.occurrenceCount}x</span>
          )}
        </div>

        <div className="card-actions" onClick={(e) => e.stopPropagation()}>
          <select
            value={incident.status}
            onChange={(e) => onStatusChange(incident._id, e.target.value)}
            className={`status-select status-${statusClass}`}
          >
            <option value="Open">Open</option>
            <option value="Investigating">Investigating</option>
            <option value="Resolved">Resolved</option>
          </select>
          <button
            className="btn-delete"
            onClick={() => onDelete(incident._id)}
            title="Delete Incident"
          >
            ✕
          </button>
        </div>
      </div>

      <h3>{incident.title}</h3>
      <p className="desc">{incident.description}</p>

      {incident.status === 'Resolved' && (
        <div className="mttr-banner" onClick={(e) => e.stopPropagation()}>
          <span>
            ✅ Resolved in <strong>{incident.mttrMinutes || 1} min</strong>
          </span>
          <button type="button" className="btn-postmortem" onClick={handleCopyClick}>
            {copied ? '✅ Copied Report!' : '📋 Copy Post-Mortem'}
          </button>
        </div>
      )}

      <div onClick={(e) => e.stopPropagation()}>
        {incident.aiAnalysis ? (
          <div className="ai-box">
            <strong>✨ AI Root-Cause & Fix Advice:</strong>
            <p style={{ whiteSpace: 'pre-line' }}>{incident.aiAnalysis}</p>
          </div>
        ) : (
          <button
            type="button"
            className="btn-ai"
            onClick={() => onAnalyzeAI(incident._id)}
            disabled={analyzingId === incident._id}
          >
            {analyzingId === incident._id ? '✨ Analyzing Issue...' : '✨ Analyze with AI'}
          </button>
        )}
      </div>

      {isSelected && (
        <div className="card-inspector">
          <strong>🔍 Selected Incident Inspector:</strong> Tracking ID <code>{incident._id}</code> •
          Status: <strong>{incident.status}</strong>. Use the status dropdown above to move from{' '}
          <em>Open → Investigating → Resolved</em> and unlock the Post-Mortem export.
        </div>
      )}
    </div>
  );
}

export default IncidentCard;
