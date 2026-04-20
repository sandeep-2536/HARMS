const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Nurse = require('../models/Nurse');
const { validationResult } = require('express-validator');

// GET /auth/login
exports.getLogin = (req, res) => {
  res.render('auth/login', { title: 'Login - HARMS', layout: 'layouts/auth' });
};

// POST /auth/login
exports.postLogin = async (req, res) => {
  const { email, password } = req.body;
  try {
    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      req.flash('error_msg', 'Invalid email or password');
      return res.redirect('/auth/login');
    }
    if (!user.isActive) {
      req.flash('error_msg', 'Your account has been deactivated. Contact admin.');
      return res.redirect('/auth/login');
    }
    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      req.flash('error_msg', 'Invalid email or password');
      return res.redirect('/auth/login');
    }
    req.session.user = {
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role
    };
    req.flash('success_msg', `Welcome back, ${user.name}!`);
    res.redirect(`/${user.role}/dashboard`);
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Server error, please try again');
    res.redirect('/auth/login');
  }
};

// GET /auth/register
exports.getRegister = (req, res) => {
  res.render('auth/register', { title: 'Register - HARMS', layout: 'layouts/auth' });
};

// POST /auth/register
exports.postRegister = async (req, res) => {
  const { name, email, password, password2, role, phone } = req.body;
  let errors = [];

  if (!name || !email || !password || !password2) {
    errors.push({ msg: 'Please fill in all required fields' });
  }
  if (password !== password2) {
    errors.push({ msg: 'Passwords do not match' });
  }
  if (password && password.length < 6) {
    errors.push({ msg: 'Password must be at least 6 characters' });
  }
  if (role && !['patient', 'doctor', 'nurse'].includes(role)) {
    errors.push({ msg: 'Invalid role selected' });
  }

  if (errors.length > 0) {
    return res.render('auth/register', {
      title: 'Register - HARMS',
      layout: 'layouts/auth',
      errors,
      name, email, role, phone
    });
  }

  try {
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      errors.push({ msg: 'Email already registered' });
      return res.render('auth/register', {
        title: 'Register - HARMS',
        layout: 'layouts/auth',
        errors,
        name, email, role, phone
      });
    }

    const user = new User({ name, email, password, role: role || 'patient', phone });
    await user.save();

    // Create role-specific profile
    if (user.role === 'doctor') {
      const { specialization, department, qualification, experience, consultationFee } = req.body;
      await Doctor.create({
        userId: user._id,
        specialization: specialization || 'General',
        department: department || '',
        qualification: qualification || '',
        experience: parseInt(experience) || 0,
        consultationFee: parseInt(consultationFee) || 500
      });
    } else if (user.role === 'nurse') {
      const { department, shift } = req.body;
      await Nurse.create({
        userId: user._id,
        department: department || '',
        shift: shift || 'morning'
      });
    }

    req.flash('success_msg', 'Registration successful! Please log in.');
    res.redirect('/auth/login');
  } catch (err) {
    console.error(err);
    req.flash('error_msg', 'Registration failed. Please try again.');
    res.redirect('/auth/register');
  }
};

// GET /auth/logout
exports.logout = (req, res) => {
  req.session.destroy((err) => {
    if (err) console.error(err);
    res.redirect('/auth/login');
  });
};
