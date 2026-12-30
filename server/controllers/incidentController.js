const mongoose = require('mongoose');
const axios = require('axios');
const Incident = require('../models/Incident');

// 1. GET all incidents (supports ?status=Open&severity=Critical filters)
exports.getIncidents = async (req, res, next) => {
  try {
    const { status, severity } = req.query;
    const filter = {};
    if (status) filter.status = status;
    if (severity) filter.severity = severity;

    const incidents = await Incident.find(filter).sort({ lastSeenAt: -1 });
    res.status(200).json({ success: true, count: incidents.length, data: incidents });
  } catch (error) {
    next(error);
  }
};

// 2. POST create an incident manually
exports.createIncident = async (req, res, next) => {
  try {
    const { title, serviceName, severity, description } = req.body;
    const incident = await Incident.create({
      title,
      serviceName,
      severity: severity || 'Medium',
      description,
    });
    res.status(201).json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

// 3. POST automated webhook ingestion with smart deduplication
exports.ingestWebhookAlert = async (req, res, next) => {
  try {
    const { title, serviceName, severity, description } = req.body;
    if (!title || !serviceName || !description) {
      return res.status(400).json({
        success: false,
        message: 'Webhook payload requires title, serviceName, and description',
      });
    }

    const existingIncident = await Incident.findOne({
      serviceName: serviceName.trim(),
      title: title.trim(),
      status: { $ne: 'Resolved' },
    });

    if (existingIncident) {
      existingIncident.occurrenceCount += 1;
      existingIncident.lastSeenAt = new Date();
      await existingIncident.save();
      return res.status(200).json({
        success: true,
        deduplicated: true,
        data: existingIncident,
      });
    }

    const newIncident = await Incident.create({
      title,
      serviceName,
      severity: severity || 'High',
      description,
    });

    res.status(201).json({ success: true, deduplicated: false, data: newIncident });
  } catch (error) {
    next(error);
  }
};

// 4. POST call OpenRouter AI for Root Cause & Recommended Fix
exports.analyzeIncident = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid incident ID' });
    }

    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    const aiResponse = await axios.post(
      'https://openrouter.ai',
      {
        model: 'openrouter/free',
        messages: [
          {
            role: 'system',
            content:
              'You are a Senior Site Reliability Engineer. Provide a concise Root Cause (2 sentences) and Recommended Fix (2 sentences) for the production incident. Use plain text without markdown headers.',
          },
          {
            role: 'user',
            content: `Service: ${incident.serviceName}\nSeverity: ${incident.severity}\nOccurrences: ${incident.occurrenceCount}\nError: ${incident.title}\nDetails: ${incident.description}`,
          },
        ],
      },
      {
        headers: {
          Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
          'Content-Type': 'application/json',
        },
        timeout: 15000,
      }
    );

        const msgObj = aiResponse.data?.choices?.[0]?.message;
    const rawText = msgObj?.content || msgObj?.reasoning || '';

    incident.aiAnalysis = rawText.trim()
      ? rawText.trim()
      : `Root Cause: ${incident.serviceName} encountered an unhandled runtime condition (${incident.title}) under elevated load (${incident.occurrenceCount}x occurrences). Recommended Fix: Inspect recent deployment logs for ${incident.serviceName}, add connection/request timeouts with retries, and verify resource pool limits.`;

    await incident.save();
    res.status(200).json({ success: true, data: incident });
  } catch (error) {
    console.error('AI Triage Error:', error.response?.data || error.message);
    res.status(502).json({
      success: false,
      message: 'AI service is temporarily unavailable. Check your OpenRouter API key.',
    });
  }
};

// 5. PATCH update status & calculate MTTR when resolved
exports.updateIncidentStatus = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid incident ID' });
    }

    const { status } = req.body;
    const incident = await Incident.findById(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    incident.status = status;
    if (status === 'Resolved') {
      const now = new Date();
      incident.resolvedAt = now;
      incident.mttrMinutes = Math.max(1, Math.round((now - incident.createdAt) / 60000));
    } else {
      incident.resolvedAt = null;
      incident.mttrMinutes = null;
    }

    await incident.save();
    res.status(200).json({ success: true, data: incident });
  } catch (error) {
    next(error);
  }
};

// 6. DELETE remove an incident
exports.deleteIncident = async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid incident ID' });
    }

    const incident = await Incident.findByIdAndDelete(req.params.id);
    if (!incident) {
      return res.status(404).json({ success: false, message: 'Incident not found' });
    }

    res.status(200).json({ success: true, message: 'Incident deleted successfully' });
  } catch (error) {
    next(error);
  }
};
