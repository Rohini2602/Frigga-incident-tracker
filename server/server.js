require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const incidentRoutes = require('./routes/incidentRoutes');
const { ingestWebhookAlert } = require('./controllers/incidentController');

connectDB();

const app = express();
app.use(cors());
app.use(express.json());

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
