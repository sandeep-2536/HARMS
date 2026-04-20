const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Nurse = require('../models/Nurse');
const Appointment = require('../models/Appointment');
const bcrypt = require('bcryptjs');
const moment = require('moment');

// GET /admin/dashboard
exports.getDashboard = async (req, res) => {
  try {
    const [totalPatients, totalDoctors, totalNurses, totalAppointments,
           pendingAppointments, todayAppointments] = await Promise.all([
      User.countDocuments({ role: 'patient', isActive: true }),
      User.countDocuments({ role: 'doctor', isActive: true }),
      User.countDocuments({ role: 'nurse', isActive: true }),
      Appointment.countDocuments(),
      Appointment.countDocuments({ status: 'pending' }),
      Appointment.countDocuments({ date: moment().format('YYYY-MM-DD'), status: 'approved' })
    ]);

    const recentAppointments = await Appointment.find()
      .populate('patientId', 'name')
      .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 })
      .limit(8);

    // Stats for last 7 days
    const weeklyStats = [];
    for (let i = 6; i >= 0; i--) {
      const day = moment().subtract(i, 'days').format('YYYY-MM-DD');
      const count = await Appointment.countDocuments({ date: day });
      weeklyStats.push({ day: moment().subtract(i, 'days').format('ddd'), count });
    }

    res.render('admin/dashboard', {
      title: 'Admin Dashboard',
      layout: 'layouts/admin',
      stats: { totalPatients, totalDoctors, totalNurses, totalAppointments, pendingAppointments, todayAppointments },
      recentAppointments,
      weeklyStats
    });
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to load dashboard');
    res.redirect('/');
  }
};

// GET /admin/users
exports.getUsers = async (req, res) => {
  try {
    const { role, search, page = 1 } = req.query;
    const limit = 15;
    const skip = (parseInt(page) - 1) * limit;

    let query = {};
    if (role) query.role = role;
    if (search) query.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];

    const [users, total] = await Promise.all([
      User.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit),
      User.countDocuments(query)
    ]);

    res.render('admin/users', {
      title: 'Manage Users',
      layout: 'layouts/admin',
      users,
      filters: { role, search },
      pagination: { page: parseInt(page), totalPages: Math.ceil(total / limit), total }
    });
  } catch (err) {
    req.flash('error_msg', 'Failed to load users');
    res.redirect('/admin/dashboard');
  }
};

// GET /admin/users/add
exports.getAddUser = (req, res) => {
  res.render('admin/add-user', { title: 'Add User', layout: 'layouts/admin' });
};

// POST /admin/users/add
exports.addUser = async (req, res) => {
  try {
    const { name, email, password, role, phone, specialization, department, qualification, experience, consultationFee, shift } = req.body;

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      req.flash('error_msg', 'Email already registered');
      return res.redirect('/admin/users/add');
    }

    const user = await User.create({ name, email, password, role, phone });

    if (role === 'doctor') {
      await Doctor.create({ userId: user._id, specialization, department, qualification, experience: parseInt(experience) || 0, consultationFee: parseInt(consultationFee) || 500 });
    } else if (role === 'nurse') {
      await Nurse.create({ userId: user._id, department, shift: shift || 'morning' });
    }

    req.flash('success_msg', `${role} added successfully`);
    res.redirect('/admin/users');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Failed to add user: ' + err.message);
    res.redirect('/admin/users/add');
  }
};

// GET /admin/users/:id/edit
exports.getEditUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { req.flash('error_msg', 'User not found'); return res.redirect('/admin/users'); }

    let roleProfile = null;
    if (user.role === 'doctor') roleProfile = await Doctor.findOne({ userId: user._id });
    if (user.role === 'nurse') roleProfile = await Nurse.findOne({ userId: user._id });

    res.render('admin/edit-user', { title: 'Edit User', layout: 'layouts/admin', user, roleProfile });
  } catch (err) {
    req.flash('error_msg', 'Failed to load user');
    res.redirect('/admin/users');
  }
};

// POST /admin/users/:id/edit
exports.editUser = async (req, res) => {
  try {
    const { name, email, phone, isActive, specialization, department, qualification, experience, consultationFee, shift } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) { req.flash('error_msg', 'User not found'); return res.redirect('/admin/users'); }

    user.name = name;
    user.email = email;
    user.phone = phone;
    user.isActive = isActive === 'true';
    await user.save();

    if (user.role === 'doctor') {
      await Doctor.findOneAndUpdate({ userId: user._id }, { specialization, department, qualification, experience: parseInt(experience) || 0, consultationFee: parseInt(consultationFee) || 500 });
    } else if (user.role === 'nurse') {
      await Nurse.findOneAndUpdate({ userId: user._id }, { department, shift });
    }

    req.flash('success_msg', 'User updated successfully');
    res.redirect('/admin/users');
  } catch (err) {
    req.flash('error_msg', 'Failed to update user');
    res.redirect(`/admin/users/${req.params.id}/edit`);
  }
};

// DELETE /admin/users/:id
exports.deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) { req.flash('error_msg', 'User not found'); return res.redirect('/admin/users'); }
    if (user.role === 'admin') { req.flash('error_msg', 'Cannot delete admin'); return res.redirect('/admin/users'); }

    // Soft delete - just deactivate
    user.isActive = false;
    await user.save();

    req.flash('success_msg', 'User deactivated successfully');
    res.redirect('/admin/users');
  } catch (err) {
    req.flash('error_msg', 'Failed to delete user');
    res.redirect('/admin/users');
  }
};

// GET /admin/appointments
exports.getAppointments = async (req, res) => {
  try {
    const { status, date, page = 1 } = req.query;
    const limit = 15;
    const skip = (parseInt(page) - 1) * limit;

    let query = {};
    if (status) query.status = status;
    if (date) query.date = date;

    const [appointments, total] = await Promise.all([
      Appointment.find(query)
        .populate('patientId', 'name email')
        .populate({ path: 'doctorId', populate: { path: 'userId', select: 'name' } })
        .populate({ path: 'nurseId', populate: { path: 'userId', select: 'name' } })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Appointment.countDocuments(query)
    ]);

    res.render('admin/appointments', {
      title: 'All Appointments',
      layout: 'layouts/admin',
      appointments,
      filters: { status, date },
      pagination: { page: parseInt(page), totalPages: Math.ceil(total / limit), total }
    });
  } catch (err) {
    req.flash('error_msg', 'Failed to load appointments');
    res.redirect('/admin/dashboard');
  }
};

// GET /admin/doctors
exports.getDoctors = async (req, res) => {
  try {
    const doctors = await Doctor.find().populate('userId', 'name email phone isActive');
    res.render('admin/doctors', { title: 'Manage Doctors', layout: 'layouts/admin', doctors });
  } catch (err) {
    req.flash('error_msg', 'Failed to load doctors');
    res.redirect('/admin/dashboard');
  }
};

// GET /admin/nurses
exports.getNurses = async (req, res) => {
  try {
    const nurses = await Nurse.find().populate('userId', 'name email phone isActive');
    res.render('admin/nurses', { title: 'Manage Nurses', layout: 'layouts/admin', nurses });
  } catch (err) {
    req.flash('error_msg', 'Failed to load nurses');
    res.redirect('/admin/dashboard');
  }
};
