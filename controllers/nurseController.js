const Nurse = require('../models/Nurse');
const Appointment = require('../models/Appointment');
const User = require('../models/User');
const moment = require('moment');

// GET /nurse/dashboard
exports.getDashboard = async (req, res) => {
  try {
    const nurse = await Nurse.findOne({ userId: req.session.user._id });
    if (!nurse) {
      req.flash('error_msg', 'Nurse profile not found');
      return res.redirect('/auth/logout');
    }

    const today = moment().format('YYYY-MM-DD');
    const [todayCount, totalAssigned, upcomingCount] = await Promise.all([
      Appointment.countDocuments({ nurseId: nurse._id, date: today, status: 'approved' }),
      Appointment.countDocuments({ nurseId: nurse._id, status: { $in: ['approved', 'completed'] } }),
      Appointment.countDocuments({ nurseId: nurse._id, date: { $gte: today }, status: 'approved' })
    ]);

    const todayAppointments = await Appointment.find({ nurseId: nurse._id, date: today, status: 'approved' })
      .populate('patientId', 'name phone')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
      .sort({ time: 1 });

    res.render('nurse/dashboard', {
      title: 'Nurse Dashboard',
      layout: 'layouts/nurse',
      nurse,
      stats: { todayCount, totalAssigned, upcomingCount },
      todayAppointments
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load dashboard');
    res.redirect('/');
  }
};

// GET /nurse/appointments
exports.getAppointments = async (req, res) => {
  try {
    const nurse = await Nurse.findOne({ userId: req.session.user._id });
    const { date, page = 1 } = req.query;
    const limit = 10;
    const skip = (parseInt(page) - 1) * limit;

    let query = { nurseId: nurse._id, status: { $in: ['approved', 'completed'] } };
    if (date) query.date = date;

    const [appointments, total] = await Promise.all([
      Appointment.find(query)
        .populate('patientId', 'name email phone')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
        .sort({ date: 1, time: 1 })
        .skip(skip)
        .limit(limit),
      Appointment.countDocuments(query)
    ]);

    res.render('nurse/appointments', {
      title: 'My Assignments',
      layout: 'layouts/nurse',
      appointments,
      filters: { date },
      pagination: { page: parseInt(page), totalPages: Math.ceil(total / limit), total }
    });
  } catch (err) {
    req.flash('error_msg', 'Failed to load appointments');
    res.redirect('/nurse/dashboard');
  }
};

// GET /nurse/schedule
exports.getSchedule = async (req, res) => {
  try {
    const nurse = await Nurse.findOne({ userId: req.session.user._id });
    const weekStart = moment().startOf('isoWeek');
    const days = [];

    for (let i = 0; i < 7; i++) {
      const day = weekStart.clone().add(i, 'days').format('YYYY-MM-DD');
      const appointments = await Appointment.find({ nurseId: nurse._id, date: day, status: { $in: ['approved', 'completed'] } })
        .populate('patientId', 'name')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
        .sort({ time: 1 });
      days.push({ date: day, dayName: weekStart.clone().add(i, 'days').format('ddd DD MMM'), appointments });
    }

    res.render('nurse/schedule', { title: 'My Schedule', layout: 'layouts/nurse', days, nurse });
  } catch (err) {
    req.flash('error_msg', 'Failed to load schedule');
    res.redirect('/nurse/dashboard');
  }
};

// GET /nurse/profile
exports.getProfile = async (req, res) => {
  try {
    const [user, nurse] = await Promise.all([
      User.findById(req.session.user._id),
      Nurse.findOne({ userId: req.session.user._id })
    ]);
    res.render('nurse/profile', { title: 'My Profile', layout: 'layouts/nurse', user, nurse });
  } catch (err) {
    req.flash('error_msg', 'Failed to load profile');
    res.redirect('/nurse/dashboard');
  }
};

// POST /nurse/profile
exports.updateProfile = async (req, res) => {
  try {
    const { name, phone, department, shift } = req.body;
    await User.findByIdAndUpdate(req.session.user._id, { name, phone });
    await Nurse.findOneAndUpdate({ userId: req.session.user._id }, { department, shift });
    req.session.user.name = name;
    req.flash('success_msg', 'Profile updated successfully');
    res.redirect('/nurse/profile');
  } catch (err) {
    req.flash('error_msg', 'Failed to update profile');
    res.redirect('/nurse/profile');
  }
};
