const express = require('express');
const router = express.Router();
const {
  getIncidents,
  createIncident,
  analyzeIncident,
  updateIncidentStatus,
  deleteIncident,
} = require('../controllers/incidentController');

router.route('/').get(getIncidents).post(createIncident);
router.post('/:id/analyze', analyzeIncident);
router.route('/:id').patch(updateIncidentStatus).delete(deleteIncident);

module.exports = router;
