const mongoose = require('mongoose');

const NurseSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  department: {
    type: String,
    trim: true
  },
  qualification: {
    type: String,
    trim: true
  },
  shift: {
    type: String,
    enum: ['morning', 'afternoon', 'night'],
    default: 'morning'
  },
  availability: [{
    date: String,
    time: String,
    isAssigned: { type: Boolean, default: false }
  }],
  assignedAppointments: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Appointment'
  }]
}, { timestamps: true });

module.exports = mongoose.model('Nurse', NurseSchema);
