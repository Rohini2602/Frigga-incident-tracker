import { useEffect, useState } from 'react';
import {
  fetchIncidents,
  createIncident,
  triggerWebhookAlert,
  analyzeIncidentWithAI,
  updateIncidentStatus,
  deleteIncident,
} from './services/api';
import IncidentCard from './components/IncidentCard';
import './App.css';

const WEBHOOK_PRESETS = [
  {
    label: 'DB Connection Timeout (Critical)',
    serviceName: 'Database Cluster',
    title: 'MongoServerSelectionError: Connection Pool Exhausted',
    severity: 'Critical',
    description: 'Primary MongoDB connection pool hit 100% capacity during peak traffic.',
  },
  {
    label: 'Payment Gateway 504 (High)',
    serviceName: 'Payment Gateway',
    title: '504 Gateway Timeout on /api/checkout',
    severity: 'High',
    description: 'Upstream payment processor failed to respond within 10,000ms threshold.',
  },
  {
    label: 'Auth Token Spike (Medium)',
    serviceName: 'Auth Service',
    title: 'JWT Signature Verification Spike',
    severity: 'Medium',
    description: 'Elevated 401 unauthorized responses detected across mobile clients.',
  },
];

function App() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');

  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    serviceName: '',
    severity: 'Medium',
    description: '',
  });
  const [formErrors, setFormErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [analyzingId, setAnalyzingId] = useState(null);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  const loadIncidents = async () => {
    try {
      setLoading(true);
      setErrorMsg('');
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (severityFilter) params.severity = severityFilter;
      const res = await fetchIncidents(params);
      setIncidents(res.data.data);
    } catch (err) {
      setErrorMsg('Could not connect to backend server. Ensure Node server is running on port 5000.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadIncidents();
  }, [statusFilter, severityFilter]);

  const validateForm = () => {
    const errors = {};
    if (!formData.title.trim() || formData.title.trim().length < 5) {
      errors.title = 'Title is required (minimum 5 characters).';
    }
    if (!formData.serviceName.trim()) {
      errors.serviceName = 'Service name is required.';
    }
    if (!formData.description.trim() || formData.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters.';
    }
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;

    try {
      setIsSubmitting(true);
      await createIncident(formData);
      setFormData({ title: '', serviceName: '', severity: 'Medium', description: '' });
      setFormErrors({});
      showToast('Incident logged successfully.');
      loadIncidents();
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Failed to create incident.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulateWebhook = async (preset) => {
    try {
      const res = await triggerWebhookAlert(preset);
      if (res.data.deduplicated) {
        showToast(`Duplicate alert grouped! Count: ${res.data.data.occurrenceCount}x`);
      } else {
        showToast(`New webhook alert ingested for ${preset.serviceName}!`);
      }
      loadIncidents();
    } catch (err) {
      setErrorMsg('Webhook ingestion failed.');
    }
  };

  const handleAnalyzeAI = async (id) => {
    try {
      setAnalyzingId(id);
      const res = await analyzeIncidentWithAI(id);
      setIncidents((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
      showToast('AI Root-Cause Analysis generated!');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'AI analysis failed. Check OpenRouter API key.');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await updateIncidentStatus(id, newStatus);
      setIncidents((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
      showToast(`Status updated to ${newStatus}`);
    } catch (err) {
      setErrorMsg('Failed to update status.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteIncident(id);
      setIncidents((prev) => prev.filter((item) => item._id !== id));
      showToast('Incident deleted.');
    } catch (err) {
      setErrorMsg('Failed to delete incident.');
    }
  };

  const handleCopyPostMortem = (incident) => {
    const report = `## Incident Post-Mortem: ${incident.title}
- **Service:** ${incident.serviceName}
- **Severity:** ${incident.severity}
- **Total Occurrences:** ${incident.occurrenceCount}x
- **Resolution Time (MTTR):** ${incident.mttrMinutes || 1} minute(s)
- **Description:** ${incident.description}
- **AI Root Cause & Fix:** ${incident.aiAnalysis || 'N/A'}`;

    navigator.clipboard.writeText(report);
    showToast('Markdown Post-Mortem copied to clipboard!');
  };
  const totalCount = incidents.length;
  const openCount = incidents.filter((i) => i.status === 'Open').length;
  const investigatingCount = incidents.filter((i) => i.status === 'Investigating').length;
  const resolvedCount = incidents.filter((i) => i.status === 'Resolved').length;

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Frigga Incident & Service Health Tracker</h1>
          <p className="subtitle">Automated Webhook Ingestion, Deduplication & AI Triage</p>
        </div>
        <div className="webhook-bar">
          <span>⚡ Simulate Webhook:</span>
          {WEBHOOK_PRESETS.map((preset, idx) => (
            <button key={idx} className="btn-webhook" onClick={() => handleSimulateWebhook(preset)}>
              {preset.label}
            </button>
          ))}
        </div>
      </header>

      {toastMsg && <div className="toast">{toastMsg}</div>}
      {errorMsg && <div className="error-banner">{errorMsg}</div>}

      <section className="metrics-grid">
        <div className="metric-card">
          <h3>Total Incidents</h3>
          <p>{totalCount}</p>
        </div>
        <div className="metric-card open">
          <h3>Open</h3>
          <p>{openCount}</p>
        </div>
        <div className="metric-card investigating">
          <h3>Investigating</h3>
          <p>{investigatingCount}</p>
        </div>
        <div className="metric-card resolved">
          <h3>Resolved</h3>
          <p>{resolvedCount}</p>
        </div>
      </section>

      <main className="main-layout">
        <aside className="form-panel">
          <h2>Report Incident Manually</h2>
          <form onSubmit={handleCreateSubmit} noValidate>
            <div className="form-group">
              <label>Incident Title *</label>
              <input
                type="text"
                placeholder="e.g., Auth API 500 Internal Error"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              />
              {formErrors.title && <span className="field-error">{formErrors.title}</span>}
            </div>

            <div className="form-group">
              <label>Affected Service *</label>
              <input
                type="text"
                placeholder="e.g., Auth Service"
                value={formData.serviceName}
                onChange={(e) => setFormData({ ...formData, serviceName: e.target.value })}
              />
              {formErrors.serviceName && (
                <span className="field-error">{formErrors.serviceName}</span>
              )}
            </div>

            <div className="form-group">
              <label>Severity</label>
              <select
                value={formData.severity}
                onChange={(e) => setFormData({ ...formData, severity: e.target.value })}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
                <option value="Critical">Critical</option>
              </select>
            </div>

            <div className="form-group">
              <label>Error Details / Logs *</label>
              <textarea
                rows="3"
                placeholder="Describe symptoms or paste error trace..."
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              />
              {formErrors.description && (
                <span className="field-error">{formErrors.description}</span>
              )}
            </div>

            <button type="submit" className="btn-primary" disabled={isSubmitting}>
              {isSubmitting ? 'Logging Incident...' : 'Log Incident'}
            </button>
          </form>
        </aside>

        <section className="feed-panel">
          <div className="filter-bar">
            <h2>Live Incident Feed</h2>
            <div className="filters">
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
                <option value="">All Statuses</option>
                <option value="Open">Open</option>
                <option value="Investigating">Investigating</option>
                <option value="Resolved">Resolved</option>
              </select>

              <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)}>
                <option value="">All Severities</option>
                <option value="Critical">Critical</option>
                <option value="High">High</option>
                <option value="Medium">Medium</option>
                <option value="Low">Low</option>
              </select>
            </div>
          </div>

          {loading ? (
            <p className="empty-state">Loading incidents...</p>
          ) : incidents.length === 0 ? (
            <p className="empty-state">
              No incidents found. Click "Simulate Webhook" above or log one manually!
            </p>
          ) : (
            <div className="incident-list">
              {incidents.map((inc) => (
                <IncidentCard
                  key={inc._id}
                  incident={inc}
                  analyzingId={analyzingId}
                  onStatusChange={handleStatusChange}
                  onDelete={handleDelete}
                  onAnalyzeAI={handleAnalyzeAI}
                  onCopyPostMortem={handleCopyPostMortem}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default App;
