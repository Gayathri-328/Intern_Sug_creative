import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';
import { verifyAndAllocateUser } from '../services/authService';
import '../styles/QrScanner.css';

const QrScanner = () => {
  const navigate = useNavigate();
  const [error, setError] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [manualRegNo, setManualRegNo] = useState('');
  const qrCodeScannerRef = useRef(null);

  useEffect(() => {
    // Create element ID
    const scannerId = "qr-reader-element";
    
    // Initialize html5Qrcode
    const html5Qrcode = new Html5Qrcode(scannerId);
    qrCodeScannerRef.current = html5Qrcode;
    
    const startScanner = async () => {
      try {
        setIsScanning(true);
        setError('');
        
        await html5Qrcode.start(
          { facingMode: "environment" }, // standard laptop webcam or back mobile camera
          {
            fps: 20, // High frame rate for instant detection!
            qrbox: (width, height) => {
              // Increased scan box size for easy alignment
              const size = Math.min(width * 0.85, 270);
              return { width: size, height: size };
            },
            aspectRatio: 1.0
          },
          (decodedText) => {
            console.log("QR Code successfully decoded:", decodedText);
            handleDecodedQR(decodedText);
          },
          (errorMessage) => {
            // Quietly ignore frame capture errors
          }
        );
      } catch (err) {
        console.error("Error starting camera scanner:", err);
        setError("Laptop camera in use or blocked. You can upload a QR image below or lookup manually!");
        setIsScanning(false);
      }
    };

    // Delay start slightly to ensure DOM is ready
    const timer = setTimeout(() => {
      startScanner();
    }, 200);

    // Clean up
    return () => {
      clearTimeout(timer);
      if (qrCodeScannerRef.current && qrCodeScannerRef.current.isScanning) {
        qrCodeScannerRef.current.stop().catch(err => console.error("Error stopping scanner on unmount:", err));
      }
    };
  }, [navigate]);

  // Decode content logic helper
  const handleDecodedQR = async (decodedText) => {
    try {
      let regNum = '';
      if (decodedText.includes('/verify/')) {
        const parts = decodedText.split('/verify/');
        regNum = parts[parts.length - 1].trim();
      } else {
        // Fallback if the raw text is just the registration number itself
        regNum = decodedText.trim();
      }
      
      if (regNum) {
        // Cleanly stop camera first
        if (qrCodeScannerRef.current && qrCodeScannerRef.current.isScanning) {
          qrCodeScannerRef.current.stop()
            .finally(() => navigate(`/verify/${regNum}`));
        } else {
          navigate(`/verify/${regNum}`);
        }
      } else {
        setError("Invalid or empty registration number inside QR code.");
      }
    } catch (e) {
      console.error("Error parsing decoded QR content:", e);
      setError("Invalid QR Code content format.");
    }
  };

  // Image Upload QR scan callback helper
  const handleImageUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    setError('');
    const html5Qrcode = qrCodeScannerRef.current;
    if (html5Qrcode) {
      html5Qrcode.scanFile(file, true)
        .then(decodedText => {
          console.log("QR decoded from uploaded image file:", decodedText);
          handleDecodedQR(decodedText);
        })
        .catch(err => {
          console.error("Image file QR scan error:", err);
          setError("No readable QR code found in this image. Please upload a clear QR photo.");
        });
    } else {
      setError("Scanner not initialized. Please refresh the page.");
    }
  };

  // Manual fallback lookup search
  const handleManualLookup = () => {
    if (!manualRegNo.trim()) {
      setError("Please enter a valid Candidate Registration Number.");
      return;
    }
    
    // Stop camera cleanly before routing
    if (qrCodeScannerRef.current && qrCodeScannerRef.current.isScanning) {
      qrCodeScannerRef.current.stop().then(() => {
        navigate(`/verify/${manualRegNo.trim()}`);
      }).catch(() => {
        navigate(`/verify/${manualRegNo.trim()}`);
      });
    } else {
      navigate(`/verify/${manualRegNo.trim()}`);
    }
  };

  return (
    <div className="scanner-container">
      <div className="scanner-card">
        <div className="scanner-header">
          <div className="invigilator-badge">OFFICIAL INVIGILATOR PORTAL</div>
          <h1>QR Verification Scanner</h1>
          <p className="subtitle">Scan a candidate's Admit Card QR Code to inspect their biometric verification status</p>
        </div>

        <div className="scanner-body">
          {/* Main Webcam viewfinder */}
          <div className="scanner-view-wrapper">
            <div id="qr-reader-element" className="qr-reader-view"></div>
            
            {/* Holographic scanner overlay frame */}
            <div className="hologram-frame animate-glowing">
              <div className="corner top-left"></div>
              <div className="corner top-right"></div>
              <div className="corner bottom-left"></div>
              <div className="corner bottom-right"></div>
              <div className="scan-line"></div>
            </div>
          </div>

          {error && <div className="scanner-error">{error}</div>}
          
          <div className="scanner-status">
            {isScanning ? (
              <div className="status-indicator scanning">
                <span className="dot pulse"></span>
                Webcam Scanner Active
              </div>
            ) : (
              <div className="status-indicator stopped">
                Camera offline or blocked
              </div>
            )}
          </div>

          {/* Backup Action 1: Upload QR Photo */}
          <div className="file-upload-section">
            <span>📷 Backup option: Upload QR Photo</span>
            <div className="file-upload-btn-wrapper">
              <button className="file-upload-btn">Select QR Code Image</button>
              <input type="file" accept="image/*" onChange={handleImageUpload} />
            </div>
          </div>

          {/* Backup Action 2: Manual Registration Search lookup */}
          <div className="manual-lookup-box">
            <input 
              type="text" 
              placeholder="Candidate Registration No. (e.g. 101010)"
              value={manualRegNo}
              onChange={(e) => setManualRegNo(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleManualLookup()}
            />
            <button onClick={handleManualLookup}>Verify Candidate</button>
          </div>
        </div>

        <div className="scanner-footer">
          <Link to="/" className="back-btn">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="icon">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
            </svg>
            Back to Login
          </Link>
          <div className="seal">SECURE TERMINAL</div>
        </div>
      </div>
    </div>
  );
};

export default QrScanner;
