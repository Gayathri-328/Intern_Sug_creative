import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { registerUser } from '../services/authService';
import '../styles/Register.css';

const Register = () => {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    aadhaarNumber: '',
    gender: '',
    age: '',
    mobileNumber: '',
    graduation: '',
    dateOfBirth: '',
    registrationNumber: '',
    examName: '',
    examApplicationNumber: '',
    password: '',
    confirmPassword: '',
    photo: null
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showPopup, setShowPopup] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const navigate = useNavigate();

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prevState => ({
      ...prevState,
      [name]: value
    }));
  };

  const handlePhotoChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setFormData(prevState => ({
        ...prevState,
        photo: file
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');
    console.log('Register submit - formData snapshot:', {
      ...formData,
      photo: formData.photo ? (typeof formData.photo === 'object' ? formData.photo.name : formData.photo) : null
    });

    try {
      // Robust per-field validation (trim strings, ensure photo/file exists)
      const v = (key) => (typeof formData[key] === 'string' ? formData[key].trim() : formData[key]);

      if (!v('firstName')) {
        setPopupMessage('First name is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('lastName')) {
        setPopupMessage('Last name is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('aadhaarNumber')) {
        setPopupMessage('Aadhaar number is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('gender')) {
        setPopupMessage('Gender is required'); setShowPopup(true); setLoading(false); return;
      }
      if (v('age') === '' || v('age') === null || typeof v('age') === 'undefined') {
        setPopupMessage('Age is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('mobileNumber')) {
        setPopupMessage('Mobile number is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('graduation')) {
        setPopupMessage('Graduation is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('dateOfBirth')) {
        setPopupMessage('Date of Birth is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('registrationNumber')) {
        setPopupMessage('Registration number is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('examName')) {
        setPopupMessage('Exam name is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('examApplicationNumber')) {
        setPopupMessage('Exam application number is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('password')) {
        setPopupMessage('Password is required'); setShowPopup(true); setLoading(false); return;
      }
      if (!v('confirmPassword')) {
        setPopupMessage('Confirm password is required'); setShowPopup(true); setLoading(false); return;
      }
      // photo may be a File object or a URL string (if preview stored). Accept either.
      const photoVal = formData.photo;
      const hasPhoto = photoVal && (typeof photoVal === 'object' || (typeof photoVal === 'string' && photoVal.trim() !== ''));
      if (!hasPhoto) {
        setPopupMessage('Photo is required'); setShowPopup(true); setLoading(false); return;
      }

      // Validate password strength (minimum 8 characters, at least 1 uppercase, 1 lowercase, 1 number, 1 special character)
      const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
      if (!passwordRegex.test(formData.password)) {
        setPopupMessage('Password must be at least 8 characters with uppercase, lowercase, number, and special character (@$!%*?&)');
        setShowPopup(true);
        setLoading(false);
        return;
      }

      // Validate passwords match
      if (formData.password !== formData.confirmPassword) {
        setPopupMessage('Passwords do not match');
        setShowPopup(true);
        setLoading(false);
        return;
      }

      // Validate registration number (6 digits only)
      if (!/^\d{6}$/.test(formData.registrationNumber)) {
        setPopupMessage('Registration number must be exactly 6 digits');
        setShowPopup(true);
        setLoading(false);
        return;
      }

      // Validate mobile number (10 digits only)
      if (!/^\d{10}$/.test(formData.mobileNumber)) {
        setPopupMessage('Mobile number must be exactly 10 digits');
        setShowPopup(true);
        setLoading(false);
        return;
      }

      // Validate Aadhaar number (12 digits only)
      if (!/^\d{12}$/.test(formData.aadhaarNumber)) {
        setPopupMessage('Aadhaar number must be exactly 12 digits');
        setShowPopup(true);
        setLoading(false);
        return;
      }

      // Create FormData for file upload
      const submitFormData = new FormData();
      
      // Backend expects a single `name` field (combination of firstName and lastName)
      const combinedName = `${(formData.firstName || '').trim()} ${(formData.lastName || '').trim()}`.trim();
      
      // Add fields in the format expected by backend
      submitFormData.append('name', combinedName);
      submitFormData.append('registrationNumber', formData.registrationNumber);
      submitFormData.append('password', formData.password);
      submitFormData.append('age', formData.age);
      submitFormData.append('aadhaarNumber', formData.aadhaarNumber);
      submitFormData.append('mobileNumber', formData.mobileNumber);
      submitFormData.append('graduation', formData.graduation);
      submitFormData.append('examName', formData.examName);
      submitFormData.append('examApplicationNumber', formData.examApplicationNumber);
      submitFormData.append('dateOfBirth', formData.dateOfBirth);
      if (formData.photo) {
        submitFormData.append('photo', formData.photo);
      }

      const response = await registerUser(submitFormData);

      setPopupMessage('Registration successful! Redirecting to login...');
      setShowPopup(true);

      setTimeout(() => {
        navigate('/');
      }, 2000);
    } catch (error) {
      console.error('Registration Error Details:', error);
      let errorMsg = 'Registration failed';

      if (error.response) {
        // The request was made and the server responded with a status code
        // that falls out of the range of 2xx
        errorMsg = error.response.data.message || `Server Error: ${error.response.status}`;
      } else if (error.request) {
        // The request was made but no response was received
        errorMsg = 'No response from server. Please check your internet connection or if the server is running.';
      } else {
        // Something happened in setting up the request that triggered an Error
        errorMsg = `Request Error: ${error.message}`;
      }

      setPopupMessage(errorMsg);
      setShowPopup(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="register-container">
      <div className="register-box">
        <h1>Registration Form</h1>
        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="firstName">First Name:</label>
              <input
                id="firstName"
                type="text"
                name="firstName"
                placeholder="Enter first name"
                value={formData.firstName}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="lastName">Last Name:</label>
              <input
                id="lastName"
                type="text"
                name="lastName"
                placeholder="Enter last name"
                value={formData.lastName}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="aadhaarNumber">Aadhaar Number:</label>
              <input
                id="aadhaarNumber"
                type="text"
                name="aadhaarNumber"
                placeholder="Enter 12 digit Aadhaar number"
                maxLength="12"
                value={formData.aadhaarNumber}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="gender">Gender:</label>
              <select
                id="gender"
                name="gender"
                value={formData.gender}
                onChange={handleInputChange}
                required
              >
                <option value="">Select Gender</option>
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="age">Age:</label>
              <input
                id="age"
                type="number"
                name="age"
                placeholder="Enter your age"
                value={formData.age}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="mobileNumber">Mobile Number:</label>
              <input
                id="mobileNumber"
                type="tel"
                name="mobileNumber"
                placeholder="Enter 10 digit mobile number"
                maxLength="10"
                value={formData.mobileNumber}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="graduation">Graduation:</label>
              <input
                id="graduation"
                type="text"
                name="graduation"
                placeholder="Enter graduation details"
                value={formData.graduation}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="dateOfBirth">Date of Birth:</label>
              <input
                id="dateOfBirth"
                type="date"
                name="dateOfBirth"
                value={formData.dateOfBirth}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="registrationNumber">Registration Number:</label>
              <input
                id="registrationNumber"
                type="text"
                name="registrationNumber"
                placeholder="Enter 6 digit registration number"
                maxLength="6"
                value={formData.registrationNumber}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="examName">Exam Name:</label>
              <input
                id="examName"
                type="text"
                name="examName"
                placeholder="e.g., RRB NTPC, SSC CGL"
                value={formData.examName}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="examApplicationNumber">Exam Application Number:</label>
              <input
                id="examApplicationNumber"
                type="text"
                name="examApplicationNumber"
                placeholder="Enter exam application number"
                value={formData.examApplicationNumber}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="password">Password:</label>
              <input
                id="password"
                type="password"
                name="password"
                placeholder="Min 8 chars, 1 uppercase, 1 lowercase, 1 number, 1 special char"
                value={formData.password}
                onChange={handleInputChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="confirmPassword">Confirm Password:</label>
              <input
                id="confirmPassword"
                type="password"
                name="confirmPassword"
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                required
              />
            </div>
          </div>

          <div className="form-group full-width">
            <label htmlFor="photo">Upload Photo:</label>
            <input
              id="photo"
              type="file"
              name="photo"
              accept="image/*"
              onChange={handlePhotoChange}
              required
            />
            {formData.photo && <p className="file-name">Selected: {formData.photo.name}</p>}
          </div>

          <button type="submit" disabled={loading} className="submit-btn">
            {loading ? 'Registering...' : 'Submit Registration'}
          </button>
        </form>

        <div className="login-link">
          <p>Already registered?</p>
          <Link to="/">Login Here</Link>
        </div>
      </div>

      {showPopup && (
        <div className="popup">
          <div className="popup-content">
            <p>{popupMessage}</p>
            <button onClick={() => setShowPopup(false)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Register;
