const express = require('express');
const router = express.Router();
const { ensureAuthenticated } = require('../middlewares/auth');
const Appointment = require('../models/Appointment');

// GET /appointments/:id - View single appointment detail
router.get('/:id', ensureAuthenticated, async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id)
      .populate('patientId', 'name email phone')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
      .populate({ path: 'nurseId', populate: { path: 'userId', select: 'name' } });

    if (!appointment) {
      req.flash('error_msg', 'Appointment not found');
      return res.redirect('back');
    }

    const user = req.session.user;
    // Access control
    const isPatient = user.role === 'patient' && appointment.patientId._id.toString() === user._id.toString();
    const isAdmin = user.role === 'admin';
    const Doctor = require('../models/Doctor');
    let isDoctor = false;
    if (user.role === 'doctor') {
      const doc = await Doctor.findOne({ userId: user._id });
      isDoctor = doc && appointment.doctorId._id.toString() === doc._id.toString();
    }
    const Nurse = require('../models/Nurse');
    let isNurse = false;
    if (user.role === 'nurse' && appointment.nurseId) {
      const nurse = await Nurse.findOne({ userId: user._id });
      isNurse = nurse && appointment.nurseId._id.toString() === nurse._id.toString();
    }

    if (!isPatient && !isAdmin && !isDoctor && !isNurse) {
      req.flash('error_msg', 'Access denied');
      return res.redirect(`/${user.role}/dashboard`);
    }

    const layoutMap = { patient: 'layouts/patient', doctor: 'layouts/doctor', nurse: 'layouts/nurse', admin: 'layouts/admin' };
    res.render('appointment-detail', {
      title: 'Appointment Details',
      layout: layoutMap[user.role],
      appointment
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load appointment');
    res.redirect('back');
  }
});

module.exports = router;
