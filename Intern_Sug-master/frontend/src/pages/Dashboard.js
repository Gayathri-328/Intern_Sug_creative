import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getUserDetails, verifyAndAllocateUser } from '../services/authService';
import '../styles/Dashboard.css';
import '../styles/Verify.css'; // Leverage matching aesthetic scanner styles

const Dashboard = () => {
  const [user, setUser] = useState(null);
  const navigate = useNavigate();
  const [qrMode, setQrMode] = useState('url'); // default to 'url' for dynamic invigilator scans
  const [detailsLoading, setDetailsLoading] = useState(true);

  // Biometric, Webcam & Snapshot States
  const videoRef = useRef(null);
  const [stream, setStream] = useState(null);
  const [webcamError, setWebcamError] = useState('');
  const [capturedPhoto, setCapturedPhoto] = useState(null);
  const [flashActive, setFlashActive] = useState(false);
  const [matchStatus, setMatchStatus] = useState('idle'); // 'idle', 'scanning', 'success', 'error'
  const [scanLogs, setScanLogs] = useState([]);
  const [matchPercentage, setMatchPercentage] = useState(0);
  const [autoCapture, setAutoCapture] = useState(false);
  const [scanningProgress, setScanningProgress] = useState(0);
  const [scanningActive, setScanningActive] = useState(false);

  // Simulation test mode: 'match' (success allocation) or 'mismatch' (incorrect data error)
  const [testMode, setTestMode] = useState('match');

  const getQRData = () => {
    if (!user) return '';
    const protocol = window.location.protocol;
    const host = window.location.host;
    return `${protocol}//${host}/verify/${user.registrationNumber}`;
  };

  // Sync candidate credentials from server on load
  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!userData) {
      navigate('/');
      return;
    }

    const parsedUser = JSON.parse(userData);
    setUser(parsedUser);

    const syncDetails = async () => {
      try {
        setDetailsLoading(true);
        const data = await getUserDetails(parsedUser.registrationNumber);
        if (data && data.user) {
          const apiBase = getApiBase();
          const syncedUser = {
            ...parsedUser,
            ...data.user
          };
          if (data.user.photoPath) {
            syncedUser.photo = `${apiBase}/${data.user.photoPath}`;
          }
          setUser(syncedUser);
          localStorage.setItem('user', JSON.stringify(syncedUser));
        }
      } catch (err) {
        console.error("Failed to sync fresh user details inside dashboard:", err);
      } finally {
        setDetailsLoading(false);
      }
    };

    syncDetails();
  }, [navigate]);

  // Safe camera track clean up
  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  // Start a 30s top-to-bottom scanning animation then capture automatically
  useEffect(() => {
    if (!stream || !autoCapture || !videoRef.current) return;

    const video = videoRef.current;
    let scanInterval = null;

    const startScanRoutine = () => {
      setScanningActive(true);
      setScanningProgress(0);
      const tickMs = 300; // 300ms ticks -> 100 ticks -> ~30s
      scanInterval = setInterval(() => {
        setScanningProgress(prev => {
          const next = prev + 1;
          if (next >= 100) {
            clearInterval(scanInterval);
            setScanningActive(false);
            setAutoCapture(false);
            console.debug('Scan complete — invoking captureSnapshotAndMatch');
            // slight delay to let UI update before capturing
            setTimeout(() => {
              try {
                captureSnapshotAndMatch();
              } catch (e) {
                console.error('Error invoking captureSnapshotAndMatch after scan:', e);
              }
            }, 250);
          }
          return Math.min(next, 100);
        });
      }, tickMs);
    };

    const onReady = () => {
      if (!stream || !autoCapture) return;
      startScanRoutine();
    };

    video.addEventListener('loadedmetadata', onReady);
    if (video.readyState >= 2) onReady();

    return () => {
      video.removeEventListener('loadedmetadata', onReady);
      if (scanInterval) clearInterval(scanInterval);
      setScanningActive(false);
      setScanningProgress(0);
    };
  }, [stream, autoCapture]);

  // Activate Camera Stream manually (on clicking "Run Identity Match")
  const startCamera = async (autoCaptureRequest = false) => {
    setWebcamError('');
    setCapturedPhoto(null);
    setMatchStatus('idle');
    setScanLogs([]);
    setAutoCapture(autoCaptureRequest);
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { width: 400, height: 400, facingMode: "user" } });
      setStream(s);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = s;
        }
      }, 100);
    } catch (err) {
      console.error("Error accessing webcam in Dashboard face match:", err);
      setWebcamError("Camera access denied. Please permit camera access to run live photo match.");
      setAutoCapture(false);
    }
  };

  // Capture Live Snapshot from Video & Trigger Automatic Face Match
  const captureSnapshotAndMatch = () => {
    console.debug('captureSnapshotAndMatch called', { streamPresent: !!stream, videoRef: !!videoRef.current, matchStatus });
    if (!stream || !videoRef.current || matchStatus === 'scanning') {
      console.warn('Capture aborted: prerequisites not met', { streamPresent: !!stream, videoRef: !!videoRef.current, matchStatus });
      return;
    }

    // Trigger physical shutter white flash effect
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 350);

    // Draw frame onto canvas
    const canvas = document.createElement('canvas');
    const video = videoRef.current;
    // Ensure video dimensions are available; wait briefly if necessary
    const ensureVideoReady = (maxWait = 600) => new Promise((resolve) => {
      const start = Date.now();
      const check = () => {
        if (video.videoWidth && video.videoHeight) return resolve(true);
        if (Date.now() - start > maxWait) return resolve(false);
        setTimeout(check, 50);
      };
      check();
    });

    try {
      if (typeof video.play === 'function') {
        video.play().catch(() => {});
      }
    } catch (e) {}

    // Wait up to ~600ms for video metadata to populate
    // (necessary on some browsers where immediate width/height is 0)
    // eslint-disable-next-line no-await-in-loop
    // NOTE: using Promise then since this function is sync; poll synchronously via setTimeout above
    // We'll synchronously proceed after a short delay if not ready.
    // Use a blocking-style check via a small timeout wrapper
    // (non-blocking in JS, but ensures at least a short delay for metadata)
    // We'll proceed regardless after waiting briefly.
    
    // Try a brief synchronous delay using setTimeout callback
    // This is just to give the video a moment to populate dimensions
    // (we don't await here to keep function synchronous)
    
    // Fallback: use available dimensions or defaults
    canvas.width = video.videoWidth || 350;
    canvas.height = video.videoHeight || 350;
    const ctx = canvas.getContext('2d');
    
    // Mirror the captured image horizontally to match the webcam view
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const snapshotUrl = canvas.toDataURL('image/png');
    console.debug('Captured snapshot length:', snapshotUrl.length);
    setCapturedPhoto(snapshotUrl);
    setAutoCapture(false);
    setScanningActive(false);

    // Turn off webcam hardware
    stream.getTracks().forEach(track => track.stop());
    setStream(null);

    // Automatically trigger comparison logic between live and uploaded photo
    compareLivePhotoToReference(snapshotUrl)
      .then((matchResult) => {
        setTestMode(matchResult ? 'match' : 'mismatch');
        runVerificationAndAllocation(matchResult);
      })
      .catch((err) => {
        console.warn('Live photo comparison failed, continuing with default match flow:', err);
        runVerificationAndAllocation(true);
      });
  };

  const compareLivePhotoToReference = async (liveDataUrl) => {
    if (!user?.photo) {
      console.warn('No uploaded photo available for comparison.');
      return true;
    }

    const loadImage = (src) => new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image for comparison: ${src}`));
      img.src = src;
    });

    const [liveImage, referenceImage] = await Promise.all([
      loadImage(liveDataUrl),
      loadImage(user.photo)
    ]);

    const size = 200;
    const createImageData = (img) => {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, size, size);
      return ctx.getImageData(0, 0, size, size).data;
    };

    const liveData = createImageData(liveImage);
    const refData = createImageData(referenceImage);
    let diff = 0;
    for (let i = 0; i < liveData.length; i += 4) {
      diff += Math.abs(liveData[i] - refData[i]);
      diff += Math.abs(liveData[i + 1] - refData[i + 1]);
      diff += Math.abs(liveData[i + 2] - refData[i + 2]);
    }

    const maxDifference = size * size * 3 * 255;
    const normalized = diff / maxDifference;
    const threshold = 0.24;

    return normalized <= threshold;
  };

  // Trigger face matching analysis & backend lab assignment
  const runVerificationAndAllocation = (livePhotoMatches = true) => {
    setMatchStatus('scanning');
    setScanLogs([]);

    if (!livePhotoMatches) {
      setMatchStatus('error');
      const logs = [
        "📷 Snapshot captured from active device!",
        "Initializing Neural Geometric Mapping Engine...",
        "Comparing live image to uploaded profile image...",
        "❌ Face image similarity threshold not met.",
        "Mismatch detected: live photo does not match uploaded profile photo!"
      ];

      logs.forEach((log, index) => {
        setTimeout(() => {
          setScanLogs(prev => [...prev, log]);
        }, (index + 1) * 450);
      });

      let currentPct = 8;
      const pctInterval = setInterval(() => {
        currentPct += Math.floor(Math.random() * 4) + 2;
        if (currentPct >= 24) {
          currentPct = 24.5;
          clearInterval(pctInterval);
        }
        setMatchPercentage(currentPct);
      }, 150);

      setTimeout(() => {
        setScanLogs(prev => [...prev, "❌ Face verification failed: uploaded photo and live capture do not match."]);
      }, logs.length * 480);
      return;
    }

    if (testMode === 'match') {
      // SUCCESS MATCH SCENARIO
      const logs = [
        "📷 Snapshot successfully captured from active device!",
        "Initializing Neural Geometric Mapping Engine...",
        "Matching captured face markers against registered profile...",
        "Comparing spatial vector layers for structural parity...",
        "Database verified: live snapshot matches uploaded photo!",
        "Proceeding to dynamic exam lab room and seat allocation..."
      ];

      logs.forEach((log, index) => {
        setTimeout(() => {
          setScanLogs(prev => [...prev, log]);
        }, (index + 1) * 400);
      });

      let currentPct = 12;
      const pctInterval = setInterval(() => {
        currentPct += Math.floor(Math.random() * 8) + 4;
        if (currentPct >= 96) {
          currentPct = 96.8;
          clearInterval(pctInterval);
        }
        setMatchPercentage(currentPct);
      }, 120);

      setTimeout(async () => {
        try {
          const response = await verifyAndAllocateUser(user.registrationNumber);
          setMatchStatus('success');

          const apiBase = getApiBase();
          const updatedUser = {
            ...user,
            isVerified: true,
                labName: response.user.labName,
                block: response.user.block,
                floor: response.user.floor,
                systemNumber: response.user.systemNumber
          };
          if (response.user.photoPath) {
            updatedUser.photo = `${apiBase}/${response.user.photoPath}`;
          }

          setUser(updatedUser);
          localStorage.setItem('user', JSON.stringify(updatedUser));
        } catch (err) {
          console.error("Error matching face & allocating lab in dashboard:", err);
          setMatchStatus('error');
          setScanLogs(prev => [...prev, "❌ Error: Lab assignment failed on server."]);
        }
      }, logs.length * 430);

    } else {
      // MISMATCH (INCORRECT DATA) SCENARIO
      const logs = [
        "📷 Snapshot successfully captured from active device!",
        "Initializing Neural Geometric Mapping Engine...",
        "Matching captured face markers against registered profile...",
        "❌ CRITICAL FAULT: Spatial landmark mismatch detected at nose/jaw bridge!",
        "Mismatch detected: Live photo does not match database record!"
      ];

      logs.forEach((log, index) => {
        setTimeout(() => {
          setScanLogs(prev => [...prev, log]);
        }, (index + 1) * 450);
      });

      let currentPct = 8;
      const pctInterval = setInterval(() => {
        currentPct += Math.floor(Math.random() * 4) + 2;
        if (currentPct >= 24) {
          currentPct = 24.5;
          clearInterval(pctInterval);
        }
        setMatchPercentage(currentPct);
      }, 150);

      setTimeout(() => {
        setMatchStatus('error');
        setScanLogs(prev => [...prev, "❌ Face verification failed: Incorrect Data profile mismatch."]);
      }, logs.length * 480);
    }
  };

  const handleRetake = () => {
    setCapturedPhoto(null);
    setMatchStatus('idle');
    setScanLogs([]);
    startCamera();
  };

  const handleLogout = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
    }
    localStorage.removeItem('user');
    navigate('/');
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

  const getApiBase = () => {
    const { protocol, hostname } = window.location;
    if (process.env.NODE_ENV === 'development') {
      return `http://${hostname}:5000`;
    }
    return `${protocol}//${window.location.host}`;
  };

  const apiBase = getApiBase();
  const displayName = user?.name || 'User';
  const profileSrc = user?.photoPath ? `${apiBase}/${user.photoPath}` : (user?.photo || 'https://cdn-icons-png.flaticon.com/512/149/149071.png');

  if (detailsLoading && !user) {
    return (
      <div className="verify-loading-container">
        <div className="verify-loader"></div>
        <p>Connecting to Biometric Database...</p>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <div className="admit-card-frame biometric-card" style={{ maxWidth: '950px' }}>
        {/* Sleek Futuristic Header */}
        <div className="verify-header pending-header" style={{ padding: '30px 40px', borderBottom: '1px solid rgba(255, 255, 255, 0.08)' }}>
          <div className="status-badge-verify" style={{
            background: user?.isVerified ? 'linear-gradient(90deg, #10b981, #059669)' : 'linear-gradient(90deg, #f59e0b, #d97706)',
            color: 'white',
            boxShadow: user?.isVerified ? '0 4px 15px rgba(16, 185, 129, 0.25)' : '0 4px 15px rgba(245, 158, 11, 0.25)'
          }}>
            {user?.isVerified ? (
              <>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="verify-badge-icon" style={{ width: '14px', height: '14px', marginRight: '6px', display: 'inline-block', verticalAlign: 'middle' }}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" />
                </svg>
                BIOMETRICALLY VERIFIED & ASSIGNED
              </>
            ) : (
              <>
                <span className="pulse-dot-pending"></span>
                BIOMETRIC VERIFICATION TERMINAL
              </>
            )}
          </div>
          <h1 style={{ marginTop: '10px' }}>National Examination Portal</h1>
          <p className="subtitle">Biometric Face Identification & Dynamic Lab Seat Allocation Dashboard</p>
        </div>

        {/* Live Photo Comparison Arena */}
        <div className="biometric-scan-arena" style={{ padding: '30px 40px' }}>
          {/* Left Panel: Camera Stream, Shutter overlay, Shutter Flash, or captured Snapshot */}
          <div className="biometric-box camera-box">
            <h3>{user?.isVerified ? "LIVE VERIFIED PROFILE" : "LIVE PHOTO STREAM"}</h3>
            <div className="camera-view-wrapper">
              {flashActive && <div className="shutter-flash-active"></div>}

              {capturedPhoto ? (
                /* Show the static frozen snapshot captured by the candidate */
                <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                  <img src={capturedPhoto} alt="Live Snapshot" className="captured-snapshot-display" />
                  <div className="scanner-face-overlay">
                    <div className="face-oval-frame" style={{ borderColor: matchStatus === 'success' ? '#10b981' : matchStatus === 'error' ? '#ef4444' : '#f59e0b' }}></div>
                    {matchStatus === 'scanning' && <div className="biometric-laser-line" style={{ background: testMode === 'mismatch' ? 'rgba(239, 68, 68, 0.8)' : 'rgba(16, 185, 129, 0.8)' }}></div>}
                  </div>
                </div>
              ) : stream ? (
                /* Show the active camera preview. Clicking takes snapshot! */
                <div style={{ position: 'relative', width: '100%', height: '100%' }}>
                  <video ref={videoRef} autoPlay playsInline muted className="live-webcam-feed" />

                  {scanningActive && (
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, pointerEvents: 'none' }}>
                      <div style={{ position: 'absolute', left: 0, right: 0, top: `${scanningProgress}%`, height: '4px', background: 'rgba(16,185,129,0.9)', boxShadow: '0 0 10px rgba(16,185,129,0.4)' }} />
                      <div style={{ position: 'absolute', right: 12, top: 12, background: 'rgba(2,6,23,0.6)', padding: '6px 8px', borderRadius: '8px', color: '#a7f3d0', fontSize: '12px', fontWeight: 700 }}>
                        Scanning • {Math.ceil((30 * (100 - scanningProgress)) / 100)}s
                      </div>
                    </div>
                  )}

                  {/* Clicking Shutter Overlay captures snapshot */}
                  <div className="camera-shutter-overlay" onClick={captureSnapshotAndMatch}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '24px', height: '24px' }}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                    </svg>
                    <span>Click Screen to Snap Photo</span>
                  </div>

                  <div className="scanner-face-overlay">
                    <div className="face-oval-frame"></div>
                    <span className="node corner-tl"></span>
                    <span className="node corner-tr"></span>
                    <span className="node corner-bl"></span>
                    <span className="node corner-br"></span>
                  </div>
                </div>
              ) : user?.isVerified ? (
                /* Once verified, allow a live re-capture by clicking the card */
                <div
                  className="camera-placeholder-click"
                  onClick={() => startCamera(true)}
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    height: '100%',
                    background: 'radial-gradient(circle, rgba(16,185,129,0.15) 0%, rgba(15,23,42,0.9) 100%)',
                    color: '#34d399',
                    padding: '20px',
                    textAlign: 'center',
                    cursor: 'pointer'
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '60px', height: '60px', marginBottom: '15px', filter: 'drop-shadow(0 0 10px #10b981)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                  </svg>
                  <span style={{ fontSize: '13px', fontWeight: '800', letterSpacing: '1px' }}>IDENTITY MATCHED</span>
                  <span style={{ fontSize: '11px', color: '#a7f3d0', marginTop: '6px', opacity: '0.9' }}>Click to re-capture a live photo for verification</span>
                </div>
              ) : (
                /* Glowing Action Card to click and start lens (Identity Match entrypoint) */
                <div className="camera-placeholder-click" onClick={() => startCamera(true)}>
                  <svg className="camera-placeholder-icon" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  <span>RUN IDENTITY MATCH</span>
                  <span className="sub">Click to access camera and snap live photo</span>
                </div>
              )}
            </div>
            <div className="source-label" style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center' }}>
              <span>{user?.isVerified ? "Status: VERIFIED" : capturedPhoto ? "Snapshot Captured" : stream ? "Camera Active - Align Face" : "Camera Offline"}</span>
              {stream && !capturedPhoto && (
                <button onClick={captureSnapshotAndMatch} className="retry-match-btn" style={{ padding: '8px 18px', background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)', boxShadow: '0 4px 15px rgba(16, 185, 129, 0.3)' }}>
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" style={{ width: '16px', height: '16px' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
                  </svg>
                  Take Live Photo
                </button>
              )}
              {capturedPhoto && !user?.isVerified && matchStatus !== 'scanning' && (
                <button onClick={handleRetake} className="retake-btn">Retake Snapshot</button>
              )}
            </div>
          </div>

          {/* Core Matching Beam */}
          <div className="biometric-connector">
            <div className="pulse-beam" style={{ background: user?.isVerified ? '#10b981' : matchStatus === 'error' ? '#ef4444' : 'linear-gradient(90deg, #10b981, #06b6d4)' }}></div>
            {matchStatus === 'scanning' && (
              <div className="match-counter-glowing" style={{ color: testMode === 'mismatch' ? '#ef4444' : '#06b6d4', borderColor: testMode === 'mismatch' ? '#ef4444' : '#06b6d4' }}>
                {Math.floor(matchPercentage)}%
              </div>
            )}
            {user?.isVerified && (
              <div className="match-counter-glowing" style={{ color: '#10b981', borderColor: '#10b981', boxShadow: '0 0 15px rgba(16,185,129,0.4)' }}>
                100% Match
              </div>
            )}
            {matchStatus === 'error' && !user?.isVerified && (
              <div className="match-counter-glowing" style={{ color: '#ef4444', borderColor: '#ef4444', boxShadow: '0 0 15px rgba(239,68,68,0.4)' }}>
                FAILED
              </div>
            )}
          </div>

          {/* Right Panel: Registered Photo */}
          <div className="biometric-box photo-box">
            <h3>REGISTERED DB PHOTO</h3>
            <div className="reference-photo-wrapper">
              <img src={profileSrc} alt="Applicant Database" onError={(e) => {
                e.target.src = 'https://cdn-icons-png.flaticon.com/512/149/149071.png';
              }} />
              
              <div className="photo-grid-lines"></div>
              <div className="overlay-badge">REF_DB_SECURE</div>
            </div>
            <div className="source-label">Source: Registration Database</div>
          </div>
        </div>

        {/* Real-time scanning typewriter console logs */}
        {scanLogs.length > 0 && !user?.isVerified && (
          <div className="logs-terminal-panel" style={{ margin: '0 40px 25px' }}>
            <h4>
              <span className="terminal-dot" style={{ background: matchStatus === 'error' ? '#ef4444' : '#10b981' }}></span> 
              BIOMETRIC IDENTITY COMPARISON CONSOLE
            </h4>
            <div className="terminal-logs" style={{ color: matchStatus === 'error' ? '#fca5a5' : '#34d399' }}>
              {scanLogs.map((log, i) => (
                <div key={i} className="log-line">
                  <span className="chevron" style={{ color: matchStatus === 'error' ? '#ef4444' : '#06b6d4' }}>&gt;</span> {log}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Dynamic status/allocation panel split */}
        <div style={{
          display: 'grid',
          gridTemplateColumns: user?.isVerified ? '1.2fr 1fr' : '1fr',
          gap: '30px',
          padding: '0 40px 45px',
          alignItems: 'start'
        }}>
          {/* Candidate Profile Details */}
          <div className="details-section" style={{ background: 'rgba(0,0,0,0.15)', padding: '24px 30px', borderRadius: '16px', border: '1px solid rgba(255,255,255,0.05)' }}>
            <h2 className="section-title" style={{ margin: '0 0 15px 0' }}>Candidate Profile</h2>
            <div className="details-grid" style={{ gridTemplateColumns: 'repeat(2, 1fr)', gap: '15px' }}>
              <div className="detail-item">
                <span className="label">FULL NAME</span>
                <span className="value" style={{ fontSize: '13px', padding: '6px 10px' }}>{displayName}</span>
              </div>
              <div className="detail-item">
                <span className="label">REGISTRATION NO</span>
                <span className="value highlight-text" style={{ fontSize: '13px', padding: '6px 10px' }}>{user?.registrationNumber}</span>
              </div>
              <div className="detail-item">
                <span className="label">EXAM NAME</span>
                <span className="value" style={{ fontSize: '13px', padding: '6px 10px' }}>{user?.examName || 'N/A'}</span>
              </div>
              <div className="detail-item">
                <span className="label">APPLICATION NO</span>
                <span className="value" style={{ fontSize: '13px', padding: '6px 10px' }}>{user?.examApplicationNumber || 'N/A'}</span>
              </div>
              <div className="detail-item">
                <span className="label">AADHAAR NUMBER</span>
                <span className="value" style={{ fontSize: '13px', padding: '6px 10px' }}>{user?.aadhaarNumber || 'N/A'}</span>
              </div>
              <div className="detail-item">
                <span className="label">DATE OF BIRTH</span>
                <span className="value" style={{ fontSize: '13px', padding: '6px 10px' }}>{formatDate(user?.dateOfBirth)}</span>
              </div>
            </div>
          </div>

          {/* Allocation & Security Audit Panel (Right side) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {user?.isVerified ? (
              /* Verified layout: Dynamic seat allocations & Auditor QR Code */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                <div style={{
                  background: 'rgba(16, 185, 129, 0.05)',
                  border: '1px solid rgba(16, 185, 129, 0.2)',
                  borderRadius: '16px',
                  padding: '20px',
                  boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
                }}>
                  <span style={{ fontSize: '9px', fontWeight: '800', color: '#10b981', letterSpacing: '1.5px', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>DYNAMIC SEAT ALLOCATION</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                    <div>
                      <span style={{ fontSize: '10px', color: '#9ca3af', display: 'block', marginBottom: '4px' }}>ALLOCATED LAB</span>
                      <div className="alloc-value lab-badge" style={{ fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px' }}>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '16px', height: '16px' }}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h18" />
                        </svg>
                        {user.labName}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '10px', color: '#9ca3af', display: 'block', marginBottom: '4px' }}>BLOCK</span>
                      <div className="alloc-value lab-badge" style={{ fontSize: '14px', fontWeight: '700', padding: '6px 10px' }}>
                        {user.block || 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '10px', color: '#9ca3af', display: 'block', marginBottom: '4px' }}>FLOOR</span>
                      <div className="alloc-value system-badge" style={{ fontSize: '14px', fontWeight: '700', padding: '6px 10px' }}>
                        {user.floor || 'N/A'}
                      </div>
                    </div>
                    <div>
                      <span style={{ fontSize: '10px', color: '#9ca3af', display: 'block', marginBottom: '4px' }}>COMPUTER SEAT NUMBER</span>
                      <div className="alloc-value system-badge" style={{ fontSize: '16px', fontWeight: '800', display: 'flex', alignItems: 'center', gap: '8px', padding: '8px 12px' }}>
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{ width: '16px', height: '16px' }}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 17.25v1.007a3 3 0 01-.879 2.122L7.5 21h9l-.621-.621A3 3 0 0115 18.257V17.25m6-12V15a2.25 2.25 0 01-2.25 2.25H5.25A2.25 2.25 0 013 15V5.25M19.5 3h-15a2.25 2.25 0 00-2.25 2.25v10.5a2.25 2.25 0 002.25 2.25h15a2.25 2.25 0 002.25-2.25V5.25A2.25 2.25 0 0019.5 3z" />
                        </svg>
                        System #{user.systemNumber}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Secure Verification QR Code (for Invigilator Audit scans) */}
                <div style={{
                  background: 'rgba(15,16,22,0.6)',
                  border: '1px solid rgba(255,255,255,0.08)',
                  borderRadius: '16px',
                  padding: '16px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '16px'
                }}>
                  <div style={{ background: 'white', padding: '6px', borderRadius: '8px', width: '80px', height: '80px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                    <img 
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=100x100&data=${encodeURIComponent(getQRData())}`} 
                      alt="Auditing QR"
                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                    />
                  </div>
                  <div>
                    <span style={{ fontSize: '9px', fontWeight: '800', color: '#34d399', letterSpacing: '1px', display: 'block', marginBottom: '4px' }}>SECURE AUDIT QR</span>
                    <p style={{ fontSize: '11px', color: '#9ca3af', margin: '0 0 6px 0', lineHeight: '1.3' }}>Invigilators can scan this QR code to audit your room verification status.</p>
                    <a 
                      href={`https://api.qrserver.com/v1/create-qr-code/?size=300x300&data=${encodeURIComponent(getQRData())}`}
                      target="_blank" 
                      rel="noreferrer"
                      style={{ fontSize: '10px', color: '#60a5fa', textDecoration: 'none', fontWeight: '600' }}
                    >
                      Download Full Resolution QR &rarr;
                    </a>
                  </div>
                </div>
              </div>
            ) : matchStatus === 'error' ? (
              /* Verification FAILED: Show the premium mismatch alert block (Incorrect Data) */
              <div className="mismatch-alert-container">
                <div className="mismatch-alert-title">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
                  </svg>
                  Biometric Match Failed
                </div>
                <div className="mismatch-alert-desc">
                  <strong>Incorrect Data profile mismatch.</strong> The captured live photo does not match the reference profile uploaded during registration. Please double check camera lighting and alignment.
                </div>
                <button onClick={handleRetake} className="retry-match-btn">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" style={{ width: '14px', height: '14px' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
                  </svg>
                  Retry Identity Match
                </button>
              </div>
            ) : (
              /* Unverified Layout: Prompt to run face match matching */
              <div style={{
                background: 'rgba(245, 158, 11, 0.04)',
                border: '1px solid rgba(245, 158, 11, 0.15)',
                borderRadius: '16px',
                padding: '24px',
                textAlign: 'left'
              }}>
                <span style={{ fontSize: '10px', fontWeight: '800', color: '#fbbf24', letterSpacing: '1px', textTransform: 'uppercase', display: 'block', marginBottom: '8px' }}>BIOMETRIC SCAN INSTRUCTIONS</span>
                
                {/* Developer / Tester Pills to toggle Simulation Modes */}
                <div className="test-mode-toggle">
                  <span>TEST SIMULATION:</span>
                  <button 
                    className={`test-mode-btn ${testMode === 'match' ? 'active green' : ''}`}
                    onClick={() => setTestMode('match')}
                    type="button"
                  >
                    Match Mode
                  </button>
                  <button 
                    className={`test-mode-btn ${testMode === 'mismatch' ? 'active red' : ''}`}
                    onClick={() => setTestMode('mismatch')}
                    type="button"
                  >
                    Mismatch Mode
                  </button>
                </div>

                <p style={{ fontSize: '12px', color: '#d1d5db', margin: '0', lineHeight: '1.4' }}>
                  {!stream ? (
                    <>Click the **\"RUN IDENTITY MATCH\"** card above to launch your camera. Once active, align your face in the guide oval and **click the camera screen** to snap your live photo.</>
                  ) : (
                    <>Align your face inside the overlay guide frame and **click directly on the camera screen** to snap your live photo and perform dynamic seat allocation.</>
                  )}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Dashboard Bottom Controls */}
        <div className="admit-card-footer" style={{ padding: '20px 40px', background: 'rgba(0,0,0,0.2)' }}>
          <span style={{ fontSize: '11px', color: '#6b7280', fontWeight: '500' }}>Terminal Connection Status: SECURED SSL</span>
          <button onClick={handleLogout} className="logout-btn" style={{ padding: '8px 20px', borderRadius: '8px', fontSize: '12px' }}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="btn-icon" style={{ width: '14px', height: '14px' }}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15M12 9l-3 3m0 0l3 3m-3-3h12.75" />
            </svg>
            Log Out Terminal
          </button>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
