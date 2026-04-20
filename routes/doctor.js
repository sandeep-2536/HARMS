const express = require('express');
const router = express.Router();
const { ensureRole } = require('../middlewares/auth');
const c = require('../controllers/doctorController');

router.use(ensureRole('doctor'));

router.get('/dashboard', c.getDashboard);
router.get('/availability', c.getAvailability);
router.post('/availability/add', c.addSlot);
router.delete('/availability/:slotId', c.removeSlot);
router.get('/appointments', c.getAppointments);
router.post('/appointments/:id/approve', c.approveAppointment);
router.post('/appointments/:id/reject', c.rejectAppointment);
router.post('/appointments/:id/complete', c.completeAppointment);
router.get('/schedule', c.getSchedule);
router.get('/profile', c.getProfile);
router.post('/profile', c.updateProfile);

module.exports = router;
