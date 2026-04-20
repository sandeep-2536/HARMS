const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const moment = require('moment');

// GET /patient/dashboard
exports.getDashboard = async (req, res) => {
  try {
    const userId = req.session.user._id;
    const [upcoming, pending, completed, total] = await Promise.all([
      Appointment.countDocuments({ patientId: userId, status: 'approved', date: { $gte: moment().format('YYYY-MM-DD') } }),
      Appointment.countDocuments({ patientId: userId, status: 'pending' }),
      Appointment.countDocuments({ patientId: userId, status: 'completed' }),
      Appointment.countDocuments({ patientId: userId })
    ]);

    const recentAppointments = await Appointment.find({ patientId: userId })
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 })
      .limit(5);

    res.render('patient/dashboard', {
      title: 'Patient Dashboard',
      layout: 'layouts/patient',
      stats: { upcoming, pending, completed, total },
      recentAppointments
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load dashboard');
    res.redirect('/');
  }
};

// GET /patient/doctors
exports.getDoctors = async (req, res) => {
  try {
    const { specialization, name } = req.query;
    let query = {};
    if (specialization) query.specialization = { $regex: specialization, $options: 'i' };

    let doctors = await Doctor.find(query).populate('userId', 'name email phone isActive');
    if (name) {
      doctors = doctors.filter(d => d.userId && d.userId.name.toLowerCase().includes(name.toLowerCase()));
    }
    doctors = doctors.filter(d => d.userId && d.userId.isActive);

    const specializations = await Doctor.distinct('specialization');

    res.render('patient/doctors', {
      title: 'Find a Doctor',
      layout: 'layouts/patient',
      doctors,
      specializations,
      filters: { specialization, name }
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load doctors');
    res.redirect('/patient/dashboard');
  }
};

// GET /patient/doctors/:doctorId/slots
exports.getDoctorSlots = async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.doctorId).populate('userId', 'name email phone');
    if (!doctor) {
      req.flash('error_msg', 'Doctor not found');
      return res.redirect('/patient/doctors');
    }

    // Filter future available slots
    const today = moment().format('YYYY-MM-DD');
    const availableSlots = doctor.availability.filter(slot =>
      !slot.isBooked && slot.date >= today
    ).sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

    res.render('patient/book-appointment', {
      title: 'Book Appointment',
      layout: 'layouts/patient',
      doctor,
      availableSlots
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load slots');
    res.redirect('/patient/doctors');
  }
};

// POST /patient/appointments/book
exports.bookAppointment = async (req, res) => {
  try {
    const { doctorId, date, time, reason } = req.body;
    const patientId = req.session.user._id;

    // Check slot availability
    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      req.flash('error_msg', 'Doctor not found');
      return res.redirect('/patient/doctors');
    }

    const slot = doctor.availability.find(s => s.date === date && s.time === time && !s.isBooked);
    if (!slot) {
      req.flash('error_msg', 'This slot is no longer available. Please choose another slot.');
      return res.redirect(`/patient/doctors/${doctorId}/slots`);
    }

    // Check for duplicate appointment
    const existing = await Appointment.findOne({ patientId, doctorId, date, time, status: { $in: ['pending', 'approved'] } });
    if (existing) {
      req.flash('error_msg', 'You already have an appointment with this doctor at this time');
      return res.redirect(`/patient/doctors/${doctorId}/slots`);
    }

    // Create appointment
    await Appointment.create({ patientId, doctorId, date, time, reason, status: 'pending' });

    // Mark slot as booked (temporarily until doctor approves/rejects)
    slot.isBooked = true;
    await doctor.save();

    req.flash('success_msg', 'Appointment request sent! Waiting for doctor\'s approval.');
    res.redirect('/patient/appointments');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Booking failed. Please try again.');
    res.redirect('/patient/doctors');
  }
};

// GET /patient/appointments
exports.getAppointments = async (req, res) => {
  try {
    const patientId = req.session.user._id;
    const { status, date, page = 1 } = req.query;
    const limit = 10;
    const skip = (parseInt(page) - 1) * limit;

    let query = { patientId };
    if (status) query.status = status;
    if (date) query.date = date;

    const [appointments, total] = await Promise.all([
      Appointment.find(query)
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
        .populate({ path: 'nurseId', populate: { path: 'userId', select: 'name' } })
        .sort({ date: -1, time: -1 })
        .skip(skip)
        .limit(limit),
      Appointment.countDocuments(query)
    ]);

    const totalPages = Math.ceil(total / limit);

    res.render('patient/appointments', {
      title: 'My Appointments',
      layout: 'layouts/patient',
      appointments,
      filters: { status, date },
      pagination: { page: parseInt(page), totalPages, total }
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load appointments');
    res.redirect('/patient/dashboard');
  }
};

// POST /patient/appointments/:id/cancel
exports.cancelAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findOne({ _id: req.params.id, patientId: req.session.user._id });
    if (!appointment) {
      req.flash('error_msg', 'Appointment not found');
      return res.redirect('/patient/appointments');
    }
    if (!['pending', 'approved'].includes(appointment.status)) {
      req.flash('error_msg', 'This appointment cannot be cancelled');
      return res.redirect('/patient/appointments');
    }

    // Free up the slot
    const doctor = await Doctor.findById(appointment.doctorId);
    if (doctor) {
      const slot = doctor.availability.find(s => s.date === appointment.date && s.time === appointment.time);
      if (slot) { slot.isBooked = false; await doctor.save(); }
    }

    // Free nurse if assigned
    if (appointment.nurseId) {
      const Nurse = require('../models/Nurse');
      const nurse = await Nurse.findById(appointment.nurseId);
      if (nurse) {
        nurse.assignedAppointments = nurse.assignedAppointments.filter(id => id.toString() !== appointment._id.toString());
        await nurse.save();
      }
    }

    appointment.status = 'cancelled';
    await appointment.save();

    req.flash('success_msg', 'Appointment cancelled successfully');
    res.redirect('/patient/appointments');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to cancel appointment');
    res.redirect('/patient/appointments');
  }
};

// GET /patient/profile
exports.getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.session.user._id);
    res.render('patient/profile', { title: 'My Profile', layout: 'layouts/patient', user });
  } catch (err) {
    req.flash('error_msg', 'Failed to load profile');
    res.redirect('/patient/dashboard');
  }
};

// POST /patient/profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone } = req.body;
    await User.findByIdAndUpdate(req.session.user._id, { name, phone });
    req.session.user.name = name;
    req.flash('success_msg', 'Profile updated successfully');
    res.redirect('/patient/profile');
  } catch (err) {
    req.flash('error_msg', 'Failed to update profile');
    res.redirect('/patient/profile');
  }
};
