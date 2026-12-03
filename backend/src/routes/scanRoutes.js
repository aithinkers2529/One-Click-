const express = require('express');
const {
  startUrlScan,
  startZipScan,
  getScans,
  getScanById,
  getScanStatus,
  downloadScanReport,
} = require('../controllers/scanController');
const { getScanVulnerabilities } = require('../controllers/vulnerabilityController');
const { authenticate } = require('../middleware/auth');
const { scanLimiter } = require('../middleware/rateLimiter');
const { uploadZip } = require('../middleware/upload');

const router = express.Router();

router.use(authenticate);

router.post('/url', scanLimiter, startUrlScan);
router.post('/upload', scanLimiter, uploadZip.single('file'), startZipScan);
router.get('/', getScans);
router.get('/:id', getScanById);
router.get('/:id/status', getScanStatus);
router.get('/:id/vulnerabilities', getScanVulnerabilities);
router.get('/:id/report', downloadScanReport);

module.exports = router;
