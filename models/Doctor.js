const mongoose = require('mongoose');

const TimeSlotSchema = new mongoose.Schema({
  date: { type: String, required: true },       // "YYYY-MM-DD"
  time: { type: String, required: true },       // "HH:MM"
  isBooked: { type: Boolean, default: false }
});

const DoctorSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  specialization: {
    type: String,
    required: [true, 'Specialization is required'],
    trim: true
  },
  department: {
    type: String,
    trim: true
  },
  qualification: {
    type: String,
    trim: true
  },
  experience: {
    type: Number,
    default: 0
  },
  availability: [TimeSlotSchema],
  consultationFee: {
    type: Number,
    default: 500
  },
  rating: {
    type: Number,
    default: 4.5,
    min: 0,
    max: 5
  }
}, { timestamps: true });

module.exports = mongoose.model('Doctor', DoctorSchema);
