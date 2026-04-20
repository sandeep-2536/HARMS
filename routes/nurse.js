const express = require('express');
const router = express.Router();
const { ensureRole } = require('../middlewares/auth');
const c = require('../controllers/nurseController');

router.use(ensureRole('nurse'));

router.get('/dashboard', c.getDashboard);
router.get('/appointments', c.getAppointments);
router.get('/schedule', c.getSchedule);
router.get('/profile', c.getProfile);
router.post('/profile', c.updateProfile);

module.exports = router;
