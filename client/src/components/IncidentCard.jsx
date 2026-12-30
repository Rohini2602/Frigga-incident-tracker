function IncidentCard({ incident, analyzingId, onStatusChange, onDelete, onAnalyzeAI, onCopyPostMortem }) {
  const severityClass = incident.severity.toLowerCase();
  const statusClass = incident.status.toLowerCase();

  return (
    <div className={`incident-card severity-${severityClass}`}>
      <div className="card-top">
        <div>
          <span className={`badge badge-${severityClass}`}>{incident.severity}</span>
          <span className="service-tag">{incident.serviceName}</span>
          {incident.occurrenceCount > 1 && (
            <span className="occurrence-badge">Occurred {incident.occurrenceCount}x</span>
          )}
        </div>

        <div className="card-actions">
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

      {incident.status === 'Resolved' && incident.mttrMinutes && (
        <div className="mttr-banner">
          <span>
            ✅ Resolved in <strong>{incident.mttrMinutes} min</strong>
          </span>
          <button className="btn-postmortem" onClick={() => onCopyPostMortem(incident)}>
            📋 Copy Post-Mortem
          </button>
        </div>
      )}

      {incident.aiAnalysis ? (
        <div className="ai-box">
          <strong>✨ AI Root-Cause & Fix Advice:</strong>
          <p>{incident.aiAnalysis}</p>
        </div>
      ) : (
        <button
          className="btn-ai"
          onClick={() => onAnalyzeAI(incident._id)}
          disabled={analyzingId === incident._id}
        >
          {analyzingId === incident._id ? '✨ Analyzing...' : '✨ Analyze with AI'}
        </button>
      )}
    </div>
  );
}

export default IncidentCard;
