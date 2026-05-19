import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { loginUser, getUserDetails } from '../services/authService';
import '../styles/Login.css';

const Login = () => {
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [showPopup, setShowPopup] = useState(false);
  const [popupMessage, setPopupMessage] = useState('');
  const [isVerified, setIsVerified] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const response = await loginUser(registrationNumber, password);
      
      setIsVerified(response.verified);
      setPopupMessage(response.message);
      setShowPopup(true);

      if (response.verified) {
        // Fetch full user details (includes photoPath) and store combined user in localStorage
        try {
          const details = await getUserDetails(response.user.registrationNumber);
          const apiBase = 'http://localhost:5000';
          const detailedUser = details.user || {};
          const combinedUser = {
            ...response.user,
            ...detailedUser
          };
          // If backend returned a photoPath, convert to full URL for frontend display
          if (detailedUser.photoPath) {
            combinedUser.photo = `${apiBase}/${detailedUser.photoPath}`;
          }
          localStorage.setItem('user', JSON.stringify(combinedUser));

          setTimeout(() => {
            navigate('/dashboard');
          }, 2000);
        } catch (err) {
          // fallback to minimal user if details fetch fails
          localStorage.setItem('user', JSON.stringify(response.user));
          setTimeout(() => {
            navigate('/dashboard');
          }, 2000);
        }
      }
    } catch (error) {
      const errorMsg = error.response?.data?.message || 'Login failed';
      setPopupMessage(errorMsg);
      setShowPopup(true);
      setIsVerified(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box">
        <h1>Login</h1>
        <form onSubmit={handleLogin}>
          <div className="form-group">
            <label htmlFor="registrationNumber">Registration Number:</label>
            <input
              id="registrationNumber"
              type="text"
              placeholder="Enter your registration number"
              value={registrationNumber}
              onChange={(e) => setRegistrationNumber(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">Password:</label>
            <input
              id="password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button type="submit" disabled={loading}>
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>

        {message && <p className="message">{message}</p>}

        <div className="register-link">
          <p>Not registered yet?</p>
          <Link to="/register">Register Now</Link>
        </div>

        <div className="invigilator-scanner-link" style={{ marginTop: '20px', borderTop: '1px solid rgba(255,255,255,0.1)', paddingTop: '15px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <p style={{ fontSize: '12px', color: '#9ca3af', marginBottom: '8px' }}>Exam Center Invigilator?</p>
          <Link to="/scanner" className="scanner-btn" style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
            color: 'white',
            textDecoration: 'none',
            fontWeight: '600',
            padding: '8px 16px',
            borderRadius: '8px',
            fontSize: '13px',
            boxShadow: '0 4px 12px rgba(16, 185, 129, 0.2)',
            transition: 'all 0.2s'
          }}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '16px', height: '16px' }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316A2.192 2.192 0 0014.512 3.75h-5.024a2.192 2.192 0 00-1.84 1.008l-.822 1.317z" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 100-12 6 6 0 000 12zM12 15a3 3 0 110-6 3 3 0 010 6z" />
            </svg>
            Scan Candidate QR Code
          </Link>
        </div>
      </div>

      {showPopup && (
        <div className={`popup ${isVerified ? 'verified' : 'not-verified'}`}>
          <div className="popup-content">
            <p>{popupMessage}</p>
            <button onClick={() => setShowPopup(false)}>OK</button>
          </div>
        </div>
      )}
    </div>
  );
};

export default Login;
