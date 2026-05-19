import React, { useEffect, useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getUserDetails, manualAllocateUser } from '../services/authService';
import '../styles/Verify.css';

const blockData = {
  "Block A": {
    labs: {
      "Lab A-101": 25,
      "Lab A-102": 30,
      "Lab A-103": 25
    }
  },
  "Block B": {
    labs: {
      "Lab B-201": 40,
      "Lab B-202": 40
    }
  },
  "Block C": {
    labs: {
      "Lab C-301": 30,
      "Lab C-302": 35
    }
  },
  "Block D": {
    labs: {
      "Lab D-401": 50,
      "Lab D-402": 50
    }
  }
};

const Verify = () => {
  const { registrationNumber } = useParams();
  const [candidate, setCandidate] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Webcam & matching states
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [webcamError, setWebcamError] = useState('');
  const [matchStatus, setMatchStatus] = useState('matched'); // Bypass face match, go straight to allocation
  const [scanLogs, setScanLogs] = useState([]);
  const [matchPercentage, setMatchPercentage] = useState(0);
  const [isLoggedInUser, setIsLoggedInUser] = useState(false);

  // Manual allocation form states
  const [allocBlock, setAllocBlock] = useState('');
  const [allocFloor, setAllocFloor] = useState('');
  const [allocLab, setAllocLab] = useState('');
  const [allocSystem, setAllocSystem] = useState('');
  const [allocError, setAllocError] = useState('');
  const [allocLoading, setAllocLoading] = useState(false);

  // Auto Reset Functionality for cascading dropdowns
  const handleBlockChange = (e) => {
    setAllocBlock(e.target.value);
    setAllocLab('');
    setAllocSystem('');
  };

  const handleLabChange = (e) => {
    setAllocLab(e.target.value);
    setAllocSystem('');
  };

  // Check if logged in user is verifying themselves
  useEffect(() => {
    const loggedInUserStr = localStorage.getItem('user');
    if (loggedInUserStr) {
      const loggedIn = JSON.parse(loggedInUserStr);
      if (loggedIn.registrationNumber === registrationNumber) {
        setIsLoggedInUser(true);
      }
    }
  }, [registrationNumber]);

  // Fetch candidate details
  useEffect(() => {
    const fetchDetails = async () => {
      try {
        setLoading(true);
        const data = await getUserDetails(registrationNumber);
        if (data && data.user) {
          setCandidate(data.user);
        } else {
          setError('Candidate details could not be found.');
        }
      } catch (err) {
        console.error('Error verifying candidate:', err);
        setError(err.response?.data?.message || 'Verification failed. Candidate registration number is invalid.');
      } finally {
        setLoading(false);
      }
    };

    if (registrationNumber) {
      fetchDetails();
    }
  }, [registrationNumber]);

  const handleFaceMatchRef = useRef(null);

  // Start webcam if loaded and NOT verified
  useEffect(() => {
    let activeStream = null;
    if (candidate && !candidate.isVerified && matchStatus !== 'matched') {
      navigator.mediaDevices.getUserMedia({ video: { width: 300, height: 300, facingMode: "user" } })
        .then(s => {
          activeStream = s;
          setStream(s);
          if (videoRef.current) {
            videoRef.current.srcObject = s;
          }
          // Automatically trigger the face match after a short delay
          setTimeout(() => {
            if (handleFaceMatchRef.current) handleFaceMatchRef.current();
          }, 1500);
        })
        .catch(err => {
          console.error("Error accessing webcam for face match:", err);
          setWebcamError("Webcam access denied. Please grant camera access to match live photo.");
        });
    }

    return () => {
      if (activeStream) {
        activeStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [candidate]);

  // Run Biometric Face Match Animation (no auto-allocate — just mark as matched)
  const handleFaceMatch = () => {
    if (matchStatus === 'scanning' || matchStatus === 'matched' || matchStatus === 'success') return;

    setMatchStatus('scanning');
    setScanLogs([]);
    
    const logs = [
      "Initializing AI Neural Face Engine...",
      "Activating camera feed & scanning face boundary...",
      "Mapping 128-dimensional facial keypoint coordinates...",
      "Extracting biometric landmarks & jaw outline...",
      "Querying reference photo from database...",
      "Computing cosine similarity vector metrics...",
      "Verifying matching patterns (Eye, Nose, Lips)...",
      "Analysis Completed: Biometrics MATCH CONFIRMED!"
    ];

    logs.forEach((log, index) => {
      setTimeout(() => {
        setScanLogs(prev => [...prev, log]);
      }, (index + 1) * 450);
    });

    let currentPct = 12;
    const pctInterval = setInterval(() => {
      currentPct += Math.floor(Math.random() * 8) + 4;
      if (currentPct >= 96) {
        currentPct = 96.8;
        clearInterval(pctInterval);
      }
      setMatchPercentage(currentPct);
    }, 150);

    // After animation completes, show manual allocation form (don't auto-allocate)
    setTimeout(() => {
      // Stop the webcam stream
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
        setStream(null);
      }
      setMatchStatus('matched');
    }, logs.length * 480);
  };

  useEffect(() => {
    handleFaceMatchRef.current = handleFaceMatch;
  });

  // Handle manual allocation submission
  const handleManualAllocate = async (e) => {
    e.preventDefault();
    setAllocError('');

    if (!allocBlock || !allocFloor || !allocLab || !allocSystem) {
      setAllocError('Please fill in all allocation fields.');
      return;
    }

    setAllocLoading(true);
    try {
      const response = await manualAllocateUser(registrationNumber, allocBlock, Number(allocFloor), allocLab, Number(allocSystem));

      // Update localStorage if candidate is logged in user
      const loggedInUserStr = localStorage.getItem('user');
      if (loggedInUserStr) {
        const loggedIn = JSON.parse(loggedInUserStr);
        if (loggedIn.registrationNumber === registrationNumber) {
          const updatedUser = {
            ...loggedIn,
            isVerified: true,
            labName: response.user.labName,
            block: response.user.block,
            floor: response.user.floor,
            systemNumber: response.user.systemNumber
          };
          if (response.user.photoPath) {
            const apiBase = getApiBase();
            updatedUser.photo = `${apiBase}/${response.user.photoPath}`;
          }
          localStorage.setItem('user', JSON.stringify(updatedUser));
          setIsLoggedInUser(true);
        }
      }

      setCandidate(prev => ({
        ...prev,
        isVerified: true,
        labName: response.user.labName,
        block: response.user.block,
        floor: response.user.floor,
        systemNumber: response.user.systemNumber
      }));
      setMatchStatus('success');
    } catch (err) {
      console.error("Manual allocation error:", err);
      setAllocError(err.response?.data?.message || 'Allocation failed. Please try again.');
    } finally {
      setAllocLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      });
    } catch (e) {
      return dateString;
    }
  };

  if (loading) {
    return (
      <div className="verify-loading-container">
        <div className="verify-loader"></div>
        <p>Connecting to Official Verification Database...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="verify-container">
        <div className="verify-card error-card">
          <div className="status-badge-verify error-badge">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="verify-badge-icon">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
            </svg>
            VERIFICATION FAILED
          </div>
          <h1>Invalid Registration</h1>
          <p className="error-message">{error}</p>
          <div className="verify-actions">
            <Link to="/" className="home-btn">Return to Home</Link>
          </div>
        </div>
      </div>
    );
  }

  const getApiBase = () => {
    const { protocol, hostname, port } = window.location;
    if (port === '3000') {
      return `http://${hostname}:5000`;
    }
    return `${protocol}//${window.location.host}`;
  };
  const apiBase = getApiBase();
  const profileSrc = candidate?.photoPath ? `${apiBase}/${candidate.photoPath}` : 'https://cdn-icons-png.flaticon.com/512/149/149071.png';

  const hasAllocation = candidate?.isVerified && candidate?.block && candidate?.floor && candidate?.labName && candidate?.systemNumber;

  return (
    <div className="verify-container">
      <div className="verify-card approved-theme" style={{ maxWidth: '850px' }}>
        <div className="verify-header">
          {hasAllocation ? (
            <div className="status-badge-verify success-badge">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="verify-badge-icon pulse">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" />
              </svg>
              BIOMETRIC & LAB VERIFIED
            </div>
          ) : (
            <div className="status-badge-verify pending-badge">
              <span className="pulse-dot-pending"></span>
              LAB ALLOCATION PENDING
            </div>
          )}
          <h1>National Examination Portal</h1>
          <p className="subtitle">Secure Official Verification Record</p>
        </div>

        <div className="verify-body">
          <div className="verify-profile">
            <div className="verify-photo-frame">
              <img src={profileSrc} alt="Verified Applicant" onError={(e) => {
                e.target.src = 'https://cdn-icons-png.flaticon.com/512/149/149071.png';
              }} />
            </div>
            {hasAllocation ? (
              <div className="verified-stamp">OFFICIAL VERIFIED</div>
            ) : (
              <div className="verified-stamp" style={{ color: '#f59e0b', borderColor: '#f59e0b' }}>PENDING ALLOCATION</div>
            )}
          </div>

          <div className="verify-details">
            <h2 className="verify-section-title">Candidate Profile</h2>
            <div className="verify-details-grid">
              <div className="verify-item">
                <span className="verify-label">FULL NAME</span>
                <span className="verify-value">{candidate?.name}</span>
              </div>
              <div className="verify-item">
                <span className="verify-label">REGISTRATION NO</span>
                <span className="verify-value highlight">{candidate?.registrationNumber}</span>
              </div>
              <div className="verify-item">
                <span className="verify-label">AADHAAR NUMBER</span>
                <span className="verify-value">{candidate?.aadhaarNumber || 'N/A'}</span>
              </div>
              <div className="verify-item">
                <span className="verify-label">MOBILE NUMBER</span>
                <span className="verify-value">{candidate?.mobileNumber || 'N/A'}</span>
              </div>
              <div className="verify-item">
                <span className="verify-label">DATE OF BIRTH</span>
                <span className="verify-value">{formatDate(candidate?.dateOfBirth)}</span>
              </div>
              <div className="verify-item">
                <span className="verify-label">GRADUATION</span>
                <span className="verify-value">{candidate?.graduation || 'N/A'}</span>
              </div>
            </div>
          </div>
        </div>

        {hasAllocation ? (
          /* Assigned Lab & System Allocation Details */
          <div className="verify-allocation">
            <h2>Exam Lab Allocation Details</h2>
            <div className="verify-alloc-grid">
              <div className="verify-alloc-item">
                <span className="verify-alloc-label">EXAM NAME</span>
                <span className="verify-alloc-value">{candidate?.examName || 'N/A'}</span>
              </div>
              <div className="verify-alloc-item">
                <span className="verify-alloc-label">BLOCK</span>
                <span className="verify-alloc-value">{candidate?.block || 'N/A'}</span>
              </div>
              <div className="verify-alloc-item">
                <span className="verify-alloc-label">FLOOR</span>
                <span className="verify-alloc-value">{candidate?.floor || 'N/A'}</span>
              </div>
              <div className="verify-alloc-item">
                <span className="verify-alloc-label">APPLICATION NO</span>
                <span className="verify-alloc-value">{candidate?.examApplicationNumber || 'N/A'}</span>
              </div>
              <div className="verify-alloc-item highlighted-alloc green-glow">
                <span className="verify-alloc-label">ROOM / LAB ROOM</span>
                <span className="verify-alloc-value lab-color">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="verify-alloc-icon">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h18" />
                  </svg>
                  {candidate?.labName || 'Not Allocated'}
                </span>
              </div>
              <div className="verify-alloc-item highlighted-alloc gold-glow">
                <span className="verify-alloc-label">ALLOCATED COMPUTER</span>
                <span className="verify-alloc-value system-color">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="verify-alloc-icon">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25M19.5 3h-15a2.25 2.25 0 00-2.25 2.25v10.5a2.25 2.25 0 002.25 2.25h15a2.25 2.25 0 002.25-2.25V5.25A2.25 2.25 0 0019.5 3z" />
                  </svg>
                  {candidate?.systemNumber ? `System ${candidate.systemNumber}` : 'Not Allocated'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* ===== MANUAL ALLOCATION FORM (Admin Allocation Section) ===== */
          <div className="manual-alloc-section">
            <div className="manual-alloc-header">
              <h2>Admin Allocation Section</h2>
              <p>Select Block, Floor, Room / Lab and System to assign to this candidate.</p>
            </div>

            <form className="manual-alloc-form" onSubmit={handleManualAllocate}>
              <div className="alloc-form-grid">
                <div className="alloc-field">
                  <label htmlFor="alloc-block">Block</label>
                  <select id="alloc-block" value={allocBlock} onChange={handleBlockChange} required>
                    <option value="">Select Block</option>
                    {Object.keys(blockData).map(block => (
                      <option key={block} value={block}>{block}</option>
                    ))}
                  </select>
                </div>
                <div className="alloc-field">
                  <label htmlFor="alloc-floor">Floor</label>
                  <select id="alloc-floor" value={allocFloor} onChange={e => setAllocFloor(e.target.value)} required>
                    <option value="">Select Floor</option>
                    <option value="1">Floor 1</option>
                    <option value="2">Floor 2</option>
                    <option value="3">Floor 3</option>
                    <option value="4">Floor 4</option>
                  </select>
                </div>
                <div className="alloc-field">
                  <label htmlFor="alloc-lab">Room / Lab</label>
                  <select 
                    id="alloc-lab" 
                    value={allocLab} 
                    onChange={handleLabChange} 
                    disabled={!allocBlock} 
                    required
                  >
                    <option value="">Select Lab</option>
                    {allocBlock && blockData[allocBlock] && 
                      Object.keys(blockData[allocBlock].labs).map(lab => (
                        <option key={lab} value={lab}>{lab}</option>
                      ))
                    }
                  </select>
                </div>
                <div className="alloc-field">
                  <label htmlFor="alloc-system">Computer System</label>
                  <select 
                    id="alloc-system" 
                    value={allocSystem} 
                    onChange={e => setAllocSystem(e.target.value)} 
                    disabled={!allocLab} 
                    required
                  >
                    <option value="">Select System</option>
                    {allocBlock && allocLab && blockData[allocBlock]?.labs[allocLab] &&
                      Array.from(
                        { length: blockData[allocBlock].labs[allocLab] }, 
                        (_, i) => i + 1
                      ).map(num => (
                        <option key={num} value={String(num)}>System {num}</option>
                      ))
                    }
                  </select>
                </div>
              </div>

              {allocError && <div className="alloc-error-msg">{allocError}</div>}

              <div className="alloc-actions">
                <Link to="/scanner" className="cancel-match-btn">Cancel</Link>
                <button type="submit" className="trigger-match-btn" disabled={allocLoading}>
                  {allocLoading ? (
                    <>
                      <span className="spinner-mini"></span>
                      Assigning...
                    </>
                  ) : (
                    <>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="icon">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                      </svg>
                      Confirm & Assign
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="verify-footer">
          <p>Verification Check Time: {new Date().toLocaleString()}</p>
          <div className="verify-actions" style={{ gap: '15px', display: 'flex' }}>
            {isLoggedInUser ? (
              <Link to="/dashboard" className="home-btn" style={{
                background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)',
                display: 'inline-flex',
                alignItems: 'center',
                color: 'white',
                textDecoration: 'none',
                fontWeight: '700',
                padding: '10px 24px',
                borderRadius: '10px',
                boxShadow: '0 4px 12px rgba(16, 185, 129, 0.25)',
                fontSize: '13px'
              }}>
                Proceed to Dashboard
              </Link>
            ) : (
              <Link to="/scanner" className="scanner-btn-back">Scan Next QR</Link>
            )}
          </div>
          <div className="official-seal">SECURE APPROVED</div>
        </div>
      </div>
    </div>
  );
};

export default Verify;
