const express = require('express');
const { getUsers, updateUserRole, getScans, getSystemStatus } = require('../controllers/adminController');
const { authenticate, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate, requireAdmin);
router.get('/users', getUsers);
router.patch('/users/:id/role', updateUserRole);
router.get('/scans', getScans);
router.get('/system-status', getSystemStatus);

module.exports = router;
