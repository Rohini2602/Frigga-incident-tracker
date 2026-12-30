// require('dotenv').config();
// const express = require('express');
// const cors = require('cors');
// const connectDB = require('./config/db');
// const incidentRoutes = require('./routes/incidentRoutes');
// const { ingestWebhookAlert } = require('./controllers/incidentController');

// connectDB();

// const app = express();
// app.use(cors());
// app.use(express.json());

// app.get('/api/health', (req, res) => res.json({ status: 'OK', timestamp: new Date() }));
// app.use('/api/incidents', incidentRoutes);
// app.post('/api/webhooks/alert', ingestWebhookAlert);

// // Centralized Error Handling Middleware
// app.use((err, req, res, next) => {
//   if (err.name === 'ValidationError') {
//     const messages = Object.values(err.errors).map((val) => val.message);
//     return res.status(400).json({ success: false, message: messages.join(', ') });
//   }
//   console.error(err.stack);
//   res.status(err.statusCode || 500).json({
//     success: false,
//     message: err.message || 'Internal Server Error',
//   });
// });

// const PORT = process.env.PORT || 5000;
// app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));


require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const Incident = require('./models/Incident');
const incidentRoutes = require('./routes/incidentRoutes');
const { ingestWebhookAlert } = require('./controllers/incidentController');

const seedInitialData = async () => {
  try {
    const count = await Incident.countDocuments();
    if (count === 0) {
      await Incident.insertMany([
        {
          title: 'MongoServerSelectionError: Connection Pool Exhausted',
          serviceName: 'Database Cluster',
          severity: 'Critical',
          status: 'Open',
          occurrenceCount: 4,
          description: 'Primary MongoDB connection pool reached 100% utilization during checkout traffic spike.',
        },
        {
          title: '504 Gateway Timeout on /api/v1/payments',
          serviceName: 'Payment Gateway',
          severity: 'High',
          status: 'Investigating',
          occurrenceCount: 2,
          description: 'Upstream payment processor exceeded 10,000ms response threshold.',
          aiAnalysis:
            'Root Cause: Upstream payment gateway latency spiked due to connection saturation or regional network degradation. Recommended Fix: Implement exponential backoff retries with a circuit breaker and increase timeout thresholds temporarily.',
        },
        {
          title: 'Redis Cache Eviction Spike',
          serviceName: 'Session Cache',
          severity: 'Medium',
          status: 'Resolved',
          occurrenceCount: 1,
          description: 'Memory usage hit 95% causing premature session key evictions.',
          aiAnalysis:
            'Root Cause: Unbounded session keys without TTL values filled the allocated Redis memory limit. Recommended Fix: Enforce strict TTL expiration on all session keys and upgrade the cache memory tier.',
          resolvedAt: new Date(),
          mttrMinutes: 14,
        },
      ]);
      console.log('Seeded 3 sample incidents for immediate demo.');
    }
  } catch (err) {
    console.error('Seed Error:', err.message);
  }
};

connectDB().then(() => seedInitialData());

const app = express();
app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'OK', timestamp: new Date() }));
app.use('/api/incidents', incidentRoutes);
app.post('/api/webhooks/alert', ingestWebhookAlert);

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((val) => val.message);
    return res.status(400).json({ success: false, message: messages.join(', ') });
  }
  console.error(err.stack);
  res.status(err.statusCode || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
