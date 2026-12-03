const express = require('express');
const { getSummary, getActivity } = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.get('/summary', getSummary);
router.get('/activity', getActivity);

module.exports = router;
