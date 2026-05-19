const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  registrationNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  name: {
    type: String,
    required: true,
    trim: true
  },
  age: {
    type: Number,
    required: true
  },
  aadhaarNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  mobileNumber: {
    type: String,
    required: true,
    trim: true
  },
  graduation: {
    type: String,
    required: true
  },
  examName: {
    type: String,
    required: true
  },
  examApplicationNumber: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  dateOfBirth: {
    type: Date,
    required: true
  },
  photoPath: {
    type: String,
    default: null
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  labName: {
    type: String,
    default: null
  },
  block: {
    type: String,
    default: null
  },
  floor: {
    type: Number,
    default: null
  },
  systemNumber: {
    type: Number,
    default: null
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the updatedAt field before saving
UserSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('User', UserSchema);
