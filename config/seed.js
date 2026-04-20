require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Nurse = require('../models/Nurse');
const Appointment = require('../models/Appointment');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/harms';

async function seed() {
  try {
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Clear all collections
    await Promise.all([
      User.deleteMany(),
      Doctor.deleteMany(),
      Nurse.deleteMany(),
      Appointment.deleteMany()
    ]);
    console.log('🗑️  Cleared existing data');

    // ─── Create Users ───────────────────────────────────────────────────────
    const usersData = [
      { name: 'System Admin',      email: 'admin@harms.com',    password: 'admin123',   role: 'admin'   },
      { name: 'Dr. Priya Sharma',  email: 'doctor@harms.com',   password: 'doctor123',  role: 'doctor', phone: '+91 9876543210' },
      { name: 'Dr. Arjun Mehta',   email: 'doctor2@harms.com',  password: 'doctor123',  role: 'doctor', phone: '+91 9876543211' },
      { name: 'Dr. Sunita Rao',    email: 'doctor3@harms.com',  password: 'doctor123',  role: 'doctor', phone: '+91 9876543212' },
      { name: 'Nurse Kavita',      email: 'nurse@harms.com',    password: 'nurse123',   role: 'nurse',  phone: '+91 9876543220' },
      { name: 'Nurse Ramesh',      email: 'nurse2@harms.com',   password: 'nurse123',   role: 'nurse',  phone: '+91 9876543221' },
      { name: 'Sandeep Kumar',     email: 'patient@harms.com',  password: 'patient123', role: 'patient', phone: '+91 9876543230' },
      { name: 'Ananya Iyer',       email: 'patient2@harms.com', password: 'patient123', role: 'patient', phone: '+91 9876543231' },
    ];

    const users = [];
    for (const data of usersData) {
      const user = await User.create(data);
      users.push(user);
    }
    console.log('👥 Created users');

    const [adminUser, doc1User, doc2User, doc3User, nurse1User, nurse2User, pat1User, pat2User] = users;

    // ─── Create Doctor Profiles ──────────────────────────────────────────────
    const today = new Date();
    const getDate = (daysFromNow) => {
      const d = new Date(today);
      d.setDate(d.getDate() + daysFromNow);
      return d.toISOString().split('T')[0];
    };

    const doc1 = await Doctor.create({
      userId: doc1User._id,
      specialization: 'Cardiology',
      department: 'Cardiac Sciences',
      qualification: 'MBBS, MD (Cardiology)',
      experience: 12,
      consultationFee: 800,
      rating: 4.8,
      availability: [
        { date: getDate(1), time: '09:00', isBooked: false },
        { date: getDate(1), time: '09:30', isBooked: false },
        { date: getDate(1), time: '10:00', isBooked: false },
        { date: getDate(1), time: '11:00', isBooked: false },
        { date: getDate(2), time: '09:00', isBooked: false },
        { date: getDate(2), time: '10:00', isBooked: false },
        { date: getDate(3), time: '14:00', isBooked: false },
        { date: getDate(3), time: '15:00', isBooked: false },
      ]
    });

    const doc2 = await Doctor.create({
      userId: doc2User._id,
      specialization: 'Orthopedics',
      department: 'Bone & Joint Care',
      qualification: 'MBBS, MS (Orthopedics)',
      experience: 8,
      consultationFee: 600,
      rating: 4.6,
      availability: [
        { date: getDate(1), time: '10:00', isBooked: false },
        { date: getDate(1), time: '11:00', isBooked: false },
        { date: getDate(2), time: '09:30', isBooked: false },
        { date: getDate(2), time: '11:30', isBooked: false },
        { date: getDate(4), time: '15:00', isBooked: false },
      ]
    });

    const doc3 = await Doctor.create({
      userId: doc3User._id,
      specialization: 'Neurology',
      department: 'Neurosciences',
      qualification: 'MBBS, DM (Neurology)',
      experience: 15,
      consultationFee: 1000,
      rating: 4.9,
      availability: [
        { date: getDate(2), time: '10:00', isBooked: false },
        { date: getDate(3), time: '09:00', isBooked: false },
        { date: getDate(3), time: '10:30', isBooked: false },
        { date: getDate(5), time: '11:00', isBooked: false },
      ]
    });

    console.log('👨‍⚕️ Created doctor profiles');

    // ─── Create Nurse Profiles ────────────────────────────────────────────────
    const nurse1 = await Nurse.create({
      userId: nurse1User._id,
      department: 'Cardiac Sciences',
      shift: 'morning',
      qualification: 'BSc Nursing'
    });

    const nurse2 = await Nurse.create({
      userId: nurse2User._id,
      department: 'General Ward',
      shift: 'afternoon',
      qualification: 'GNM'
    });

    console.log('👩‍⚕️ Created nurse profiles');

    // ─── Create Sample Appointments ──────────────────────────────────────────
    const appt1 = await Appointment.create({
      patientId: pat1User._id,
      doctorId: doc1._id,
      nurseId: nurse1._id,
      date: getDate(1),
      time: '09:00',
      reason: 'Chest pain and irregular heartbeat',
      status: 'approved',
      doctorNotes: 'ECG recommended before visit'
    });
    // Mark slot as booked
    const slot1 = doc1.availability.find(s => s.date === getDate(1) && s.time === '09:00');
    if (slot1) { slot1.isBooked = true; await doc1.save(); }
    nurse1.assignedAppointments.push(appt1._id);
    await nurse1.save();

    await Appointment.create({
      patientId: pat2User._id,
      doctorId: doc1._id,
      date: getDate(1),
      time: '09:30',
      reason: 'Routine cardiac checkup',
      status: 'pending'
    });
    const slot2 = doc1.availability.find(s => s.date === getDate(1) && s.time === '09:30');
    if (slot2) { slot2.isBooked = true; await doc1.save(); }

    await Appointment.create({
      patientId: pat1User._id,
      doctorId: doc2._id,
      nurseId: nurse2._id,
      date: getDate(-3),
      time: '10:00',
      reason: 'Knee pain after sports injury',
      status: 'completed',
      doctorNotes: 'MRI scan done. Mild ligament strain. Rest advised.'
    });

    console.log('📅 Created sample appointments');

    console.log('\n🎉 Seed completed successfully!\n');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('Demo Login Credentials:');
    console.log('  Admin  : admin@harms.com   / admin123');
    console.log('  Doctor : doctor@harms.com  / doctor123');
    console.log('  Nurse  : nurse@harms.com   / nurse123');
    console.log('  Patient: patient@harms.com / patient123');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    process.exit(0);
  } catch (err) {
    console.error('❌ Seed error:', err);
    process.exit(1);
  }
}

seed();
