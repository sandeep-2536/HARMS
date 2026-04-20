const Doctor = require('../models/Doctor');
const Nurse = require('../models/Nurse');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const moment = require('moment');

// GET /doctor/dashboard
exports.getDashboard = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    if (!doctor) {
      req.flash('error_msg', 'Doctor profile not found');
      return res.redirect('/auth/logout');
    }

    const [pendingCount, approvedCount, todayCount, totalCount] = await Promise.all([
      Appointment.countDocuments({ doctorId: doctor._id, status: 'pending' }),
      Appointment.countDocuments({ doctorId: doctor._id, status: 'approved' }),
      Appointment.countDocuments({ doctorId: doctor._id, date: moment().format('YYYY-MM-DD'), status: 'approved' }),
      Appointment.countDocuments({ doctorId: doctor._id })
    ]);

    const recentAppointments = await Appointment.find({ doctorId: doctor._id })
      .populate('patientId', 'name email phone')
      .populate({ path: 'nurseId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 })
      .limit(5);

    res.render('doctor/dashboard', {
      title: 'Doctor Dashboard',
      layout: 'layouts/doctor',
      doctor,
      stats: { pendingCount, approvedCount, todayCount, totalCount },
      recentAppointments
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load dashboard');
    res.redirect('/');
  }
};

// GET /doctor/availability
exports.getAvailability = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    const today = moment().format('YYYY-MM-DD');
    const slots = doctor.availability
      .filter(s => s.date >= today)
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));

    res.render('doctor/availability', {
      title: 'Manage Availability',
      layout: 'layouts/doctor',
      doctor,
      slots
    });
  } catch (err) {
    req.flash('error_msg', 'Failed to load availability');
    res.redirect('/doctor/dashboard');
  }
};

// POST /doctor/availability/add
exports.addSlot = async (req, res) => {
  try {
    const { date, times } = req.body;
    const doctor = await Doctor.findOne({ userId: req.session.user._id });

    const timeArray = Array.isArray(times) ? times : [times];
    let added = 0;

    for (const time of timeArray) {
      const exists = doctor.availability.find(s => s.date === date && s.time === time);
      if (!exists) {
        doctor.availability.push({ date, time, isBooked: false });
        added++;
      }
    }
    await doctor.save();
    req.flash('success_msg', `${added} slot(s) added successfully`);
    res.redirect('/doctor/availability');
  } catch (err) {
    req.flash('error_msg', 'Failed to add slots');
    res.redirect('/doctor/availability');
  }
};

// DELETE /doctor/availability/:slotId
exports.removeSlot = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    const slot = doctor.availability.id(req.params.slotId);
    if (slot && !slot.isBooked) {
      slot.deleteOne();
      await doctor.save();
      req.flash('success_msg', 'Slot removed');
    } else {
      req.flash('error_msg', 'Cannot remove a booked slot');
    }
    res.redirect('/doctor/availability');
  } catch (err) {
    req.flash('error_msg', 'Failed to remove slot');
    res.redirect('/doctor/availability');
  }
};

// GET /doctor/appointments
exports.getAppointments = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    const { status, date, page = 1 } = req.query;
    const limit = 10;
    const skip = (parseInt(page) - 1) * limit;

    let query = { doctorId: doctor._id };
    if (status) query.status = status;
    if (date) query.date = date;

    const [appointments, total] = await Promise.all([
      Appointment.find(query)
        .populate('patientId', 'name email phone')
        .populate({ path: 'nurseId', populate: { path: 'userId', select: 'name' } })
        .sort({ date: 1, time: 1 })
        .skip(skip)
        .limit(limit),
      Appointment.countDocuments(query)
    ]);

    const totalPages = Math.ceil(total / limit);

    res.render('doctor/appointments', {
      title: 'Appointments',
      layout: 'layouts/doctor',
      appointments,
      filters: { status, date },
      pagination: { page: parseInt(page), totalPages, total }
    });
  } catch (err) {
    req.flash('error_msg', 'Failed to load appointments');
    res.redirect('/doctor/dashboard');
  }
};

// POST /doctor/appointments/:id/approve
exports.approveAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment || appointment.status !== 'pending') {
      req.flash('error_msg', 'Appointment not found or already processed');
      return res.redirect('/doctor/appointments');
    }

    // Auto-assign available nurse
    const nurse = await Nurse.findOne({}).populate('userId', 'name isActive');
    let assignedNurse = null;

    if (nurse) {
      const nursesAll = await Nurse.find().populate('userId');
      for (const n of nursesAll) {
        if (!n.userId || !n.userId.isActive) continue;
        // Check nurse doesn't already have an appointment at same time
        const conflict = await Appointment.findOne({
          nurseId: n._id,
          date: appointment.date,
          time: appointment.time,
          status: 'approved'
        });
        if (!conflict) {
          assignedNurse = n;
          break;
        }
      }
    }

    appointment.status = 'approved';
    appointment.nurseId = assignedNurse ? assignedNurse._id : null;
    if (req.body.doctorNotes) appointment.doctorNotes = req.body.doctorNotes;
    await appointment.save();

    if (assignedNurse) {
      assignedNurse.assignedAppointments.push(appointment._id);
      await assignedNurse.save();
    }

    req.flash('success_msg', `Appointment approved${assignedNurse ? ' and nurse assigned' : ' (no nurses available)'}`);
    res.redirect('/doctor/appointments');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to approve appointment');
    res.redirect('/doctor/appointments');
  }
};

// POST /doctor/appointments/:id/reject
exports.rejectAppointment = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    const appointment = await Appointment.findOne({ _id: req.params.id, doctorId: doctor._id });

    if (!appointment || appointment.status !== 'pending') {
      req.flash('error_msg', 'Appointment not found or already processed');
      return res.redirect('/doctor/appointments');
    }

    // Free up the slot
    const slot = doctor.availability.find(s => s.date === appointment.date && s.time === appointment.time);
    if (slot) { slot.isBooked = false; await doctor.save(); }

    appointment.status = 'rejected';
    appointment.rejectionReason = req.body.rejectionReason || 'Not specified';
    await appointment.save();

    req.flash('success_msg', 'Appointment rejected');
    res.redirect('/doctor/appointments');
  } catch (err) {
    req.flash('error_msg', 'Failed to reject appointment');
    res.redirect('/doctor/appointments');
  }
};

// POST /doctor/appointments/:id/complete
exports.completeAppointment = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    const appointment = await Appointment.findOne({ _id: req.params.id, doctorId: doctor._id });
    if (appointment && appointment.status === 'approved') {
      appointment.status = 'completed';
      if (req.body.doctorNotes) appointment.doctorNotes = req.body.doctorNotes;
      await appointment.save();
      req.flash('success_msg', 'Appointment marked as completed');
    }
    res.redirect('/doctor/appointments');
  } catch (err) {
    req.flash('error_msg', 'Failed to complete appointment');
    res.redirect('/doctor/appointments');
  }
};

// GET /doctor/schedule
exports.getSchedule = async (req, res) => {
  try {
    const doctor = await Doctor.findOne({ userId: req.session.user._id });
    const weekStart = moment().startOf('isoWeek');
    const days = [];
    for (let i = 0; i < 7; i++) {
      const day = weekStart.clone().add(i, 'days').format('YYYY-MM-DD');
      const appointments = await Appointment.find({ doctorId: doctor._id, date: day, status: { $in: ['approved', 'completed'] } })
        .populate('patientId', 'name')
        .populate({ path: 'nurseId', populate: { path: 'userId', select: 'name' } })
        .sort({ time: 1 });
      days.push({ date: day, dayName: weekStart.clone().add(i, 'days').format('ddd DD MMM'), appointments });
    }
    res.render('doctor/schedule', { title: 'My Schedule', layout: 'layouts/doctor', days });
  } catch (err) {
    req.flash('error_msg', 'Failed to load schedule');
    res.redirect('/doctor/dashboard');
  }
};

// GET /doctor/profile
exports.getProfile = async (req, res) => {
  try {
    const [user, doctor] = await Promise.all([
      User.findById(req.session.user._id),
      Doctor.findOne({ userId: req.session.user._id })
    ]);
    res.render('doctor/profile', { title: 'My Profile', layout: 'layouts/doctor', user, doctor });
  } catch (err) {
    req.flash('error_msg', 'Failed to load profile');
    res.redirect('/doctor/dashboard');
  }
};

// POST /doctor/profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, specialization, department, qualification, experience, consultationFee } = req.body;
    await User.findByIdAndUpdate(req.session.user._id, { name, phone });
    await Doctor.findOneAndUpdate({ userId: req.session.user._id }, {
      specialization, department, qualification,
      experience: parseInt(experience) || 0,
      consultationFee: parseInt(consultationFee) || 500
    });
    req.session.user.name = name;
    req.flash('success_msg', 'Profile updated successfully');
    res.redirect('/doctor/profile');
  } catch (err) {
    req.flash('error_msg', 'Failed to update profile');
    res.redirect('/doctor/profile');
  }
};
