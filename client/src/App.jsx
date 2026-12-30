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

const CORE_SERVICES = [
  'Database Cluster',
  'Payment Gateway',
  'Auth Service',
  'Session Cache',
  'Checkout API',
];

function App() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [toastMsg, setToastMsg] = useState('');
  const [selectedId, setSelectedId] = useState(null);

  // Navigation Tabs ('dashboard' | 'docs' | 'about')
  const [activeTab, setActiveTab] = useState('dashboard');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [postMortemIncident, setPostMortemIncident] = useState(null);
  const [modalCopied, setModalCopied] = useState(false);

  // Filters, Search & Sort
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('recent');

  // Manual Form State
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
    setToastMsg('');
    setTimeout(() => setToastMsg(msg), 10);
    setTimeout(() => setToastMsg(''), 4000);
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
      const res = await createIncident(formData);
      setFormData({ title: '', serviceName: '', severity: 'Medium', description: '' });
      setFormErrors({});
      setShowCreateModal(false);
      setActiveTab('dashboard');
      setSelectedId(res.data.data._id);
      showToast(`✅ Incident "${res.data.data.title}" logged and saved!`);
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
      setSelectedId(res.data.data._id);
      if (res.data.deduplicated) {
        showToast(`🔁 Duplicate alert grouped! Total occurrences: ${res.data.data.occurrenceCount}x`);
      } else {
        showToast(`⚡ New webhook alert ingested for ${preset.serviceName}!`);
      }
      loadIncidents();
    } catch (err) {
      setErrorMsg('Webhook ingestion failed.');
    }
  };

  const handleRunGuidedDemo = async () => {
    setActiveTab('dashboard');
    showToast('🚀 Running live demo: Simulating crash + generating AI diagnosis...');
    const demoAlert = {
      serviceName: 'Checkout API',
      title: 'Unhandled Promise Rejection in Order Service',
      severity: 'Critical',
      description: 'Order microservice threw ECONNRESET while connecting to inventory cache.',
    };
    try {
      const created = await triggerWebhookAlert(demoAlert);
      const id = created.data.data._id;
      setSelectedId(id);
      await analyzeIncidentWithAI(id);
      await loadIncidents();
      showToast('✨ Demo complete! Change status to "Resolved" to view the Post-Mortem report.');
    } catch (err) {
      setErrorMsg('Demo failed. Ensure backend server is running.');
    }
  };

  const handleAnalyzeAI = async (id) => {
    try {
      setAnalyzingId(id);
      const res = await analyzeIncidentWithAI(id);
      setIncidents((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
      showToast('✨ AI Root-Cause & Fix generated and saved!');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'AI analysis failed.');
    } finally {
      setAnalyzingId(null);
    }
  };

  const handleStatusChange = async (id, newStatus) => {
    try {
      const res = await updateIncidentStatus(id, newStatus);
      setIncidents((prev) => prev.map((item) => (item._id === id ? res.data.data : item)));
      showToast(`🔄 Status updated to "${newStatus}"`);
    } catch (err) {
      setErrorMsg('Failed to update status.');
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteIncident(id);
      setIncidents((prev) => prev.filter((item) => item._id !== id));
      if (selectedId === id) setSelectedId(null);
      showToast('🗑️ Incident deleted from database.');
    } catch (err) {
      setErrorMsg('Failed to delete incident.');
    }
  };

  const formatPostMortemText = (inc) => {
    return `## Incident Post-Mortem: ${inc.title}
- **Service:** ${inc.serviceName}
- **Severity:** ${inc.severity}
- **Total Occurrences:** ${inc.occurrenceCount}x
- **Resolution Time (MTTR):** ${inc.mttrMinutes || 1} minute(s)
- **Description:** ${inc.description}
- **AI Root Cause & Fix:**
${inc.aiAnalysis || 'Pending AI analysis.'}`;
  };

  const handleOpenPostMortem = (incident) => {
    setModalCopied(false);
    setPostMortemIncident(incident);
  };

  const handleCopyModalReport = () => {
    if (!postMortemIncident) return;
    const text = formatPostMortemText(postMortemIncident);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    } else {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setModalCopied(true);
    showToast('📋 Post-Mortem Markdown copied to clipboard!');
  };
  const allServiceNames = Array.from(
    new Set([...CORE_SERVICES, ...incidents.map((i) => i.serviceName)])
  );

  const getServiceHealth = (service) => {
    const active = incidents.filter((i) => i.serviceName === service && i.status !== 'Resolved');
    if (active.some((i) => i.severity === 'Critical' || i.severity === 'High')) {
      return { label: 'Outage', className: 'health-outage' };
    }
    if (active.length > 0) {
      return { label: 'Degraded', className: 'health-degraded' };
    }
    return { label: 'Operational', className: 'health-ok' };
  };

  const visibleIncidents = incidents
    .filter((inc) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        inc.title.toLowerCase().includes(q) ||
        inc.serviceName.toLowerCase().includes(q) ||
        inc.description.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => {
      if (sortBy === 'frequent') return b.occurrenceCount - a.occurrenceCount;
      return new Date(b.lastSeenAt || b.createdAt) - new Date(a.lastSeenAt || a.createdAt);
    });

  const totalCount = incidents.length;
  const openCount = incidents.filter((i) => i.status === 'Open').length;
  const resolvedItems = incidents.filter((i) => i.status === 'Resolved');
  const resolvedCount = resolvedItems.length;
  const avgMttr =
    resolvedCount > 0
      ? Math.round(
          resolvedItems.reduce((sum, item) => sum + (item.mttrMinutes || 1), 0) / resolvedCount
        )
      : 0;

  return (
    <div className="container">
      <header className="header">
        <div>
          <h1>Frigga Incident & Service Health Tracker</h1>
          <p className="subtitle">Automated Webhook Ingestion, Deduplication & AI Root-Cause Triage</p>
        </div>
        <div className="header-actions">
          <button
            className="btn-add-manual"
            onClick={() => {
              setFormErrors({});
              setShowCreateModal(true);
            }}
          >
            + Report Incident
          </button>
          <button className="btn-demo" onClick={handleRunGuidedDemo}>
            ▶ Try 1-Click Live Demo
          </button>
        </div>
      </header>

      {/* Navigation Tabs */}
      <nav className="nav-tabs">
        <button
          className={`nav-tab ${activeTab === 'dashboard' ? 'active' : ''}`}
          onClick={() => setActiveTab('dashboard')}
        >
          📡 Incident Dashboard ({totalCount})
        </button>
        <button
          className={`nav-tab ${activeTab === 'docs' ? 'active' : ''}`}
          onClick={() => setActiveTab('docs')}
        >
          📘 User Guide & Webhook Docs
        </button>
        <button
          className={`nav-tab ${activeTab === 'about' ? 'active' : ''}`}
          onClick={() => setActiveTab('about')}
        >
          ℹ️ About Platform & Pros
        </button>
      </nav>

      {toastMsg && <div className="toast">{toastMsg}</div>}
      {errorMsg && <div className="error-banner">{errorMsg}</div>}

      {activeTab === 'dashboard' && (
        <>
          {/* Microservice Health Matrix */}
          <section className="health-matrix">
            <div className="matrix-top">
              <span className="matrix-title">Service Health Overview (Click a service to filter)</span>
              <div className="webhook-inline">
                <span>⚡ Simulate Crash:</span>
                {WEBHOOK_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    className="btn-webhook"
                    onClick={() => handleSimulateWebhook(preset)}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="service-pills">
              {allServiceNames.map((srv) => {
                const status = getServiceHealth(srv);
                return (
                  <div
                    key={srv}
                    className={`service-pill ${status.className} ${
                      searchQuery === srv ? 'pill-active' : ''
                    }`}
                    onClick={() => setSearchQuery(searchQuery === srv ? '' : srv)}
                  >
                    <span className="status-dot"></span>
                    <span className="srv-name">{srv}</span>
                    <span className="srv-state">{status.label}</span>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Top Metrics */}
          <section className="metrics-grid">
            <div className="metric-card">
              <h3>Total Incidents</h3>
              <p>{totalCount}</p>
            </div>
            <div className="metric-card open">
              <h3>Active / Open</h3>
              <p>{openCount}</p>
            </div>
            <div className="metric-card resolved">
              <h3>Resolved</h3>
              <p>{resolvedCount}</p>
            </div>
            <div className="metric-card mttr">
              <h3>Avg Resolution (MTTR)</h3>
              <p>{resolvedCount > 0 ? `${avgMttr}m` : '—'}</p>
            </div>
          </section>

          {/* Full-Width Incident Feed */}
          <section className="feed-panel">
            <div className="filter-bar">
              <h2>Incident Feed (Click any card to inspect details)</h2>
              <div className="filters">
                <input
                  type="text"
                  className="search-input"
                  placeholder="🔍 Search title or service..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="recent">Sort: Most Recent</option>
                  <option value="frequent">Sort: Most Frequent</option>
                </select>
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
            ) : visibleIncidents.length === 0 ? (
              <p className="empty-state">
                No matching incidents found. Click "+ Report Incident" or "▶ Try 1-Click Live Demo"!
              </p>
            ) : (
              <div className="incident-list">
                {visibleIncidents.map((inc) => (
                  <IncidentCard
                    key={inc._id}
                    incident={inc}
                    isSelected={selectedId === inc._id}
                    onSelect={(id) => setSelectedId(selectedId === id ? null : id)}
                    analyzingId={analyzingId}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                    onAnalyzeAI={handleAnalyzeAI}
                    onCopyPostMortem={handleOpenPostMortem}
                  />
                ))}
              </div>
            )}
          </section>
        </>
      )}
      {activeTab === 'docs' && (
        <section className="info-page">
          <h2>📘 Step-by-Step Guide: How to Use This Platform</h2>
          <div className="info-grid">
            <div className="info-card">
              <h3>Step 1: Report or Ingest an Incident</h3>
              <p>
                Click <strong>+ Report Incident</strong> in the top bar to log an issue manually, or
                click any <strong>⚡ Simulate Crash</strong> preset to mimic an external server
                sending a real production alert.
              </p>
            </div>
            <div className="info-card">
              <h3>Step 2: Automatic Alert Deduplication</h3>
              <p>
                If the same service throws the exact same error multiple times while active, the
                backend groups them into a single card with an <code>Occurred Nx</code> badge instead
                of spamming your feed.
              </p>
            </div>
            <div className="info-card">
              <h3>Step 3: Diagnose Root Cause with AI</h3>
              <p>
                Click <strong>✨ Analyze with AI</strong> on any incident card. The backend sends the
                service context and error trace to OpenRouter AI and saves a 2-line Root Cause and
                Recommended Fix.
              </p>
            </div>
            <div className="info-card">
              <h3>Step 4: Resolve & Export Post-Mortem</h3>
              <p>
                Move the status dropdown from <code>Open</code> → <code>Investigating</code> →{' '}
                <code>Resolved</code>. The system computes Mean Time to Resolve (MTTR) and unlocks
                the <strong>📋 Copy Post-Mortem</strong> modal.
              </p>
            </div>
          </div>

          <div className="code-doc-box">
            <h3>🔌 How External Developer Apps Connect to Your Tracker</h3>
            <p>
              Any Node.js, Python, or cloud service can forward runtime crashes to your backend
              using a single HTTP POST request:
            </p>
            <pre className="modal-preview">{`POST http://localhost:5000/api/webhooks/alert
Content-Type: application/json

{
  "serviceName": "Payment Gateway",
  "title": "504 Gateway Timeout on /api/checkout",
  "severity": "Critical",
  "description": "Upstream payment processor failed to respond within 10s."
}`}</pre>
          </div>
        </section>
      )}

      {activeTab === 'about' && (
        <section className="info-page">
          <h2>ℹ️ About Frigga Incident & Service Health Tracker</h2>
          <p className="about-lead">
            A full-stack MERN observability and incident response workspace built to eliminate alert
            fatigue, accelerate root-cause analysis, and standardize post-incident documentation.
          </p>

          <h3 className="section-sub">Key Advantages & Engineering Pros</h3>
          <div className="info-grid">
            <div className="info-card">
              <h3>⚡ Zero Alert Spam</h3>
              <p>
                Smart deduplication groups repeated alerts by service and error signature, helping
                engineers immediately prioritize high-impact outages.
              </p>
            </div>
            <div className="info-card">
              <h3>🧠 Faster Mean Time to Resolve (MTTR)</h3>
              <p>
                Built-in AI triage gives on-call engineers immediate root-cause hypotheses and
                actionable fixes without context-switching across tools.
              </p>
            </div>
            <div className="info-card">
              <h3>🛡️ Dual-Layer Validation & Security</h3>
              <p>
                Combines responsive React client-side validation with strict Mongoose schemas, 10KB
                payload limits, and NoSQL injection type guards.
              </p>
            </div>
            <div className="info-card">
              <h3>📋 Instant Post-Mortem Documentation</h3>
              <p>
                Automatically tracks resolution duration and formats clean Markdown incident reports
                ready for team retrospectives.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Manual Report Incident Modal */}
      {showCreateModal && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>➕ Report New Incident</h3>
              <button className="btn-delete" onClick={() => setShowCreateModal(false)}>
                ✕
              </button>
            </div>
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

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-guide-toggle"
                  onClick={() => setShowCreateModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary" style={{ width: 'auto' }} disabled={isSubmitting}>
                  {isSubmitting ? 'Saving...' : 'Save Incident'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Post-Mortem Report Modal */}
      {postMortemIncident && (
        <div className="modal-backdrop" onClick={() => setPostMortemIncident(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📋 Incident Post-Mortem Report</h3>
              <button className="btn-delete" onClick={() => setPostMortemIncident(null)}>
                ✕
              </button>
            </div>
            <pre className="modal-preview">{formatPostMortemText(postMortemIncident)}</pre>
            <div className="modal-footer">
              <button className="btn-guide-toggle" onClick={() => setPostMortemIncident(null)}>
                Close
              </button>
              <button
                className="btn-primary"
                style={{ width: 'auto' }}
                onClick={handleCopyModalReport}
              >
                {modalCopied ? '✅ Copied to Clipboard!' : '📋 Copy Markdown Report'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
