const express = require('express');
const router = express.Router();
const User = require('../models/User');
const bcrypt = require('bcryptjs');
const upload = require('../middleware/upload');

// Register endpoint
router.post('/register', upload.single('photo'), async (req, res) => {
  console.log('Received registration request');
  console.log('Body:', { ...req.body, password: '[HIDDEN]' });
  console.log('File:', req.file);

  try {
    const {
      registrationNumber,
      password,
      name,
      age,
      aadhaarNumber,
      mobileNumber,
      graduation,
      examName,
      examApplicationNumber,
      dateOfBirth
    } = req.body;

    // Validate required fields
    if (!registrationNumber || !password || !name || !age || !aadhaarNumber ||
      !mobileNumber || !graduation || !examName || !examApplicationNumber || !dateOfBirth) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    // Check if registration number already exists
    const existingUser = await User.findOne({ registrationNumber });
    if (existingUser) {
      return res.status(400).json({ message: 'Registration number already exists' });
    }

    // Check if Aadhaar number already exists
    const existingAadhaar = await User.findOne({ aadhaarNumber });
    if (existingAadhaar) {
      return res.status(400).json({ message: 'Aadhaar number already registered' });
    }

    // Check if exam application number already exists
    const existingExamAppNum = await User.findOne({ examApplicationNumber });
    if (existingExamAppNum) {
      return res.status(400).json({ message: 'Exam application number already registered' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create new user (Lab and System will be allocated during QR Verification)
    const newUser = new User({
      registrationNumber,
      password: hashedPassword,
      name,
      age: parseInt(age),
      aadhaarNumber,
      mobileNumber,
      graduation,
      examName,
      examApplicationNumber,
      dateOfBirth: new Date(dateOfBirth),
      photoPath: req.file ? req.file.path : null,
      labName: null,
      block: null,
      floor: null,
      systemNumber: null
    });

    // Save user to database
    await newUser.save();

    res.status(201).json({
      message: 'User registered successfully',
      userId: newUser._id
    });
  } catch (error) {
    console.error('Registration error:', error);
    console.error('Error stack:', error.stack);
    res.status(500).json({ 
      message: 'Error during registration', 
      error: error.message,
      details: error.toString()
    });
  }
});

// Login endpoint
router.post('/login', async (req, res) => {
  try {
    const { registrationNumber, password } = req.body;

    // Validate input
    if (!registrationNumber || !password) {
      return res.status(400).json({ message: 'Registration number and password are required' });
    }

    // Find user by registration number
    const user = await User.findOne({ registrationNumber });
    if (!user) {
      return res.status(401).json({
        message: 'You are not a verified user',
        verified: false
      });
    }

    // Compare passwords
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      return res.status(401).json({
        message: 'You are not a verified user',
        verified: false
      });
    }

    // Mark as verified on successful login
    user.isVerified = true;
    await user.save();

    res.status(200).json({
      message: 'You are a verified user',
      verified: true,
      user: {
        id: user._id,
        registrationNumber: user.registrationNumber,
        name: user.name,
        email: user.aadhaarNumber,
        labName: user.labName,
        block: user.block,
        floor: user.floor,
        systemNumber: user.systemNumber
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Error during login', error: error.message });
  }
});

// Get user details endpoint
router.get('/user/:registrationNumber', async (req, res) => {
  try {
    const user = await User.findOne({ registrationNumber: req.params.registrationNumber });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.status(200).json({
      user: {
        registrationNumber: user.registrationNumber,
        name: user.name,
        age: user.age,
        aadhaarNumber: user.aadhaarNumber,
        mobileNumber: user.mobileNumber,
        graduation: user.graduation,
        examName: user.examName,
        examApplicationNumber: user.examApplicationNumber,
        dateOfBirth: user.dateOfBirth,
        photoPath: user.photoPath,
        isVerified: user.isVerified,
        labName: user.labName,
        block: user.block,
        floor: user.floor,
        systemNumber: user.systemNumber
      }
    });
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ message: 'Error fetching user', error: error.message });
  }
});

// Verify and allocate lab endpoint (triggered by invigilator during webcam face comparison)
router.post('/verify-and-allocate', async (req, res) => {
  console.log('Received verification & allocation request for:', req.body.registrationNumber);
  try {
    const { registrationNumber } = req.body;

    if (!registrationNumber) {
      return res.status(400).json({ message: 'Registration number is required' });
    }

    const user = await User.findOne({ registrationNumber });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // If already verified, just return the existing allocation
    if (user.isVerified && user.labName && user.systemNumber) {
      return res.status(200).json({
        message: 'User already verified and allocated',
        user: {
          registrationNumber: user.registrationNumber,
          name: user.name,
          labName: user.labName,
          block: user.block,
          floor: user.floor,
          systemNumber: user.systemNumber,
          isVerified: user.isVerified
        }
      });
    }

    // Auto-assign Block, Floor and System number
    // Blocks: Block A, Block B, Block C
    // Floors per block: 1, 2
    // Systems per floor: 50 (1..50)
    const blocks = ['Block A', 'Block B', 'Block C'];
    const floors = [1, 2];
    const maxSystemsPerFloor = 50;
    let assignedBlock = null;
    let assignedFloor = null;
    let assignedSystemNumber = null;

    outer: for (const block of blocks) {
      for (const fl of floors) {
        for (let sysNum = 1; sysNum <= maxSystemsPerFloor; sysNum++) {
          const occupied = await User.findOne({ block: block, floor: fl, systemNumber: sysNum });
          if (!occupied) {
            assignedBlock = block;
            assignedFloor = fl;
            assignedSystemNumber = sysNum;
            break outer;
          }
        }
      }
    }

    // Fallback: if somehow all occupied, assign sequentially to Block A/1/1
    if (!assignedBlock) {
      assignedBlock = 'Block A';
      assignedFloor = 1;
      assignedSystemNumber = 1;
    }

    // Mark as verified and save allocation
    user.isVerified = true;
    user.block = assignedBlock;
    user.floor = assignedFloor;
    user.labName = `${assignedBlock} - Floor ${assignedFloor}`;
    user.systemNumber = assignedSystemNumber;
    await user.save();

    res.status(200).json({
      message: 'Candidate verified and Lab allocated successfully!',
      user: {
        registrationNumber: user.registrationNumber,
        name: user.name,
        block: user.block,
        floor: user.floor,
        labName: user.labName,
        systemNumber: user.systemNumber,
        isVerified: user.isVerified
      }
    });
  } catch (error) {
    console.error('Verification and allocation error:', error);
    res.status(500).json({ message: 'Error during verification and allocation', error: error.message });
  }
});

// Manual allocation endpoint (invigilator assigns block, floor, lab, system manually)
router.post('/manual-allocate', async (req, res) => {
  console.log('Received manual allocation request for:', req.body.registrationNumber);
  try {
    const { registrationNumber, block, floor, labName, systemNumber } = req.body;

    if (!registrationNumber) {
      return res.status(400).json({ message: 'Registration number is required' });
    }
    if (!block || floor === undefined || floor === null || !labName || !systemNumber) {
      return res.status(400).json({ message: 'Block, floor, lab name, and system number are all required' });
    }

    const user = await User.findOne({ registrationNumber });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // Check if the system is already occupied by another user in the same lab
    const occupied = await User.findOne({
      labName: labName,
      systemNumber: Number(systemNumber),
      registrationNumber: { $ne: registrationNumber }
    });
    if (occupied) {
      return res.status(409).json({
        message: 'System already assigned. Please select another system.'
      });
    }

    // Apply manual allocation
    user.isVerified = true;
    user.block = block;
    user.floor = Number(floor);
    user.labName = labName;
    user.systemNumber = Number(systemNumber);
    await user.save();

    res.status(200).json({
      message: 'Candidate verified and manually allocated successfully!',
      user: {
        registrationNumber: user.registrationNumber,
        name: user.name,
        block: user.block,
        floor: user.floor,
        labName: user.labName,
        systemNumber: user.systemNumber,
        isVerified: user.isVerified,
        photoPath: user.photoPath
      }
    });
  } catch (error) {
    console.error('Manual allocation error:', error);
    res.status(500).json({ message: 'Error during manual allocation', error: error.message });
  }
});

module.exports = router;
