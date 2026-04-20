const express = require('express');
const router = express.Router();
const { ensureRole } = require('../middlewares/auth');
const c = require('../controllers/patientController');

router.use(ensureRole('patient'));

router.get('/dashboard', c.getDashboard);
router.get('/doctors', c.getDoctors);
router.get('/doctors/:doctorId/slots', c.getDoctorSlots);
router.post('/appointments/book', c.bookAppointment);
router.get('/appointments', c.getAppointments);
router.post('/appointments/:id/cancel', c.cancelAppointment);
router.get('/profile', c.getProfile);
router.post('/profile', c.updateProfile);

module.exports = router;
