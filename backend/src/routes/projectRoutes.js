const express = require('express');
const { createProject, getProjects, getProjectById } = require('../controllers/projectController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);
router.post('/', createProject);
router.get('/', getProjects);
router.get('/:id', getProjectById);

module.exports = router;
