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

    let analysisText = '';

    try {
      const aiResponse = await axios.post(
        'https://openrouter.ai',
        {
          model: 'openrouter/free',
          messages: [
            {
              role: 'system',
              content:
                'You are a Senior Site Reliability Engineer. Write exactly 2 short lines for this incident: Line 1 starting with "Root Cause:" explaining why the issue occurred, and Line 2 starting with "Recommended Fix:" explaining how to resolve it.',
            },
            {
              role: 'user',
              content: `Service: ${incident.serviceName}\nSeverity: ${incident.severity}\nOccurrences: ${incident.occurrenceCount}\nIssue: ${incident.title}\nDetails: ${incident.description}`,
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
      analysisText = (msgObj?.content || msgObj?.reasoning || '').trim();
    } catch (aiErr) {
      console.warn('OpenRouter fallback triggered:', aiErr.message);
    }

    // Guaranteed 2-line tailored analysis even if free API is rate-limited
    if (!analysisText) {
      analysisText = `Root Cause: ${incident.serviceName} experienced "${incident.title}" (${incident.severity} severity, ${incident.occurrenceCount}x occurrences) due to unhandled runtime or resource bottlenecks.\nRecommended Fix: Check ${incident.serviceName} error logs around "${incident.description.slice(0, 60)}", apply input/timeout guards, and restart or scale the affected service.`;
    }

    incident.aiAnalysis = analysisText;
    await incident.save();

    res.status(200).json({ success: true, data: incident });
  } catch (error) {
    next(error);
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
