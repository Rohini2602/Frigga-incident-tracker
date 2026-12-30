require('dotenv').config({ path: './server/.env' });
const express = require('express');
const mongoose = require('mongoose');
const axios = require('axios');
const assert = require('assert');
const incidentRoutes = require('./routes/incidentRoutes');
const { ingestWebhookAlert } = require('./controllers/incidentController');

async function runSelfContainedTests() {
  let server;
  try {
    // 1. Connect to MongoDB & spin up a temporary test server on port 5055
    await mongoose.connect(process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/frigga-incident-tracker');
    const app = express();
    app.use(express.json());
    app.get('/api/health', (req, res) => res.json({ status: 'OK' }));
    app.use('/api/incidents', incidentRoutes);
    app.post('/api/webhooks/alert', ingestWebhookAlert);
    app.use((err, req, res, next) => {
      if (err.name === 'ValidationError') {
        return res.status(400).json({ success: false, message: err.message });
      }
      res.status(500).json({ success: false, message: err.message });
    });

    await new Promise((resolve) => {
      server = app.listen(5055, '127.0.0.1', resolve);
    });

const port = server.address().port;
    const api = axios.create({ baseURL: `http://localhost:${port}/api`, proxy: false });
    // Test 1: Health Check
    const health = await api.get('/health');
    assert.strictEqual(health.status, 200);
    console.log('✅ Test 1 Passed: Health check returned 200 OK');

    // Test 2: Input Validation (Reject short title with HTTP 400)
    try {
      await api.post('/incidents', { title: 'Bad' });
      assert.fail('Expected 400');
    } catch (err) {
      assert.strictEqual(err.response.status, 400);
      console.log('✅ Test 2 Passed: Invalid payload rejected with HTTP 400');
    }

    // Test 3: Webhook Ingestion & Deduplication
    const payload = {
      serviceName: 'Test-Service',
      title: 'Automated Test Timeout',
      severity: 'High',
      description: 'Simulated timeout error during automated verification.',
    };

    const first = await api.post('/webhooks/alert', payload);
    assert.strictEqual(first.status, 201);

    const dup = await api.post('/webhooks/alert', payload);
    assert.strictEqual(dup.status, 200);
    assert.strictEqual(dup.data.data.occurrenceCount, 2);
    console.log('✅ Test 3 Passed: Webhook deduplication grouped duplicate alert (2x)');

    // Test 4: Delete Cleanup
    const del = await api.delete(`/incidents/${first.data.data._id}`);
    assert.strictEqual(del.status, 200);
    console.log('✅ Test 4 Passed: Cleanup delete returned 200 OK');

    console.log('\n🎉 All 4 API & Database tests passed successfully!');
  } catch (error) {
    console.error('❌ Test Failed:', error.response?.data || error.message);
  } finally {
    if (server) server.close();
    await mongoose.connection.close();
  }
}

runSelfContainedTests();
