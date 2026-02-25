import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import QrScanner from 'qr-scanner';

const UserMenu = () => {
  const [menuItems, setMenuItems] = useState([]);
  const [centers, setCenters] = useState([]);
  const [selectedCenter, setSelectedCenter] = useState('');
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [scanner, setScanner] = useState(null);
  const videoRef = useRef(null);

  // Initial cleanup on component mount
  const performInitialCleanup = () => {
    try {
      console.log('Performing initial camera cleanup...');
      
      // Stop any existing video streams
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: true, audio: false })
          .then(stream => {
            stream.getTracks().forEach(track => {
              console.log('Stopping existing track:', track.kind);
              track.stop();
            });
          })
          .catch(() => {
            // No camera stream exists, which is good
            console.log('No existing camera stream found');
          });
      }
      
      // Clear any video elements
      const videos = document.querySelectorAll('video');
      videos.forEach(video => {
        if (video.srcObject) {
          const tracks = video.srcObject.getTracks();
          tracks.forEach(track => track.stop());
          video.srcObject = null;
        }
        video.removeAttribute('src');
        video.load();
      });
      
      console.log('Initial cleanup completed');
    } catch (error) {
      console.log('Initial cleanup error (safe to ignore):', error);
    }
  };

  useEffect(() => {
    // Perform initial cleanup first
    performInitialCleanup();
    
    // Ensure scanner is not active on component mount
    if (scanner) {
      console.log('Scanner found active on mount, stopping it...');
      stopQRScanner();
    }
    
    // Clear saved center on fresh app start to force selection
    localStorage.removeItem('selectedCenter');
    localStorage.removeItem('cart');
    
    fetchCenters();
    
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }

    // Cleanup scanner on unmount and page visibility change
    const handleVisibilityChange = () => {
      if (document.hidden && scanner) {
        console.log('Page hidden, stopping scanner...');
        stopQRScanner();
      }
    };

    const handleBeforeUnload = () => {
      if (scanner) {
        console.log('Page unloading, stopping scanner...');
        stopQRScanner();
      }
    };

    // Add event listeners
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    // Cleanup function
    return () => {
      console.log('Component unmounting, cleaning up scanner...');
      if (scanner) {
        scanner.stop();
        scanner.destroy();
        setScanner(null);
      }
      
      // Remove event listeners
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []); // Empty dependency array - only run once on mount

  useEffect(() => {
    // Fetch menu when center selection changes
    if (selectedCenter) {
      fetchMenu();
    } else {
      // Clear menu when no center is selected
      setMenuItems([]);
    }
  }, [selectedCenter]);

  const fetchCenters = async () => {
    try {
      const response = await fetch('/api/centers');
      if (!response.ok) {
        throw new Error('Failed to fetch centers');
      }
      const data = await response.json();
      setCenters(data);
      
      // Don't auto-select any center - force user to choose
      // Keep selectedCenter empty until user manually selects
    } catch (error) {
      console.error('Error fetching centers:', error);
      setError('Failed to fetch centers');
    } finally {
      setLoading(false);
    }
  };

  const fetchMenu = async () => {
    if (!selectedCenter) return;
    
    try {
      setLoading(true);
      const response = await fetch(`/api/menu?centerId=${selectedCenter}`);
      if (!response.ok) {
        throw new Error('Failed to fetch menu');
      }
      const data = await response.json();
      setMenuItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCenterChange = (centerId) => {
    setSelectedCenter(centerId);
    localStorage.setItem('selectedCenter', centerId);
    setCart([]);
    localStorage.removeItem('cart');
  };

  const startQRScanner = async () => {
  try {
    setShowScanner(true);
    
    // Wait for modal to render
    await new Promise(resolve => setTimeout(resolve, 300));
    
    // Check if running on mobile device
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isHttp = window.location.protocol === 'http:';
    const isLocalhost = window.location.hostname === 'localhost' || 
                       window.location.hostname === '127.0.0.1' ||
                       window.location.hostname.includes('192.168.') ||
                       window.location.hostname.includes('10.') ||
                       window.location.hostname.includes('172.');
    
    console.log('Mobile Device:', isMobile);
    console.log('iOS Device:', isIOS);
    console.log('Protocol:', window.location.protocol);
    console.log('Hostname:', window.location.hostname);
    console.log('Is HTTP:', isHttp);
    console.log('Is Local Network:', isLocalhost);
    
    // Mobile-specific camera access
    if (isMobile) {
      console.log('Mobile device detected, using mobile camera access...');
      
      try {
        // Request camera permission with mobile-specific constraints
        const stream = await navigator.mediaDevices.getUserMedia({ 
          video: {
            facingMode: isIOS ? 'environment' : 'environment',
            width: { ideal: 1280 },
            height: { ideal: 720 }
          }
        });
        console.log('Mobile camera stream obtained:', stream);
        
        // Stop the stream after getting permission
        stream.getTracks().forEach(track => track.stop());
        
        // Small delay for mobile
        await new Promise(resolve => setTimeout(resolve, 500));
        
      } catch (cameraError) {
        console.error('Mobile camera access error:', cameraError);
        
        // Mobile-specific error messages
        if (cameraError.name === 'NotAllowedError') {
          throw new Error(
            'Camera permission denied on mobile. Please:\n' +
            '1. Allow camera access when prompted\n' +
            '2. Check browser settings > Site permissions > Camera\n' +
            '3. On iOS: Settings > Safari > Camera > Allow\n' +
            '4. On Android: Chrome settings > Site settings > Camera\n' +
            '5. Try refreshing the page and allow camera access'
          );
        } else if (cameraError.name === 'NotFoundError') {
          throw new Error(
            'Camera not found on this device. Please:\n' +
            '1. Ensure your device has a working camera\n' +
            '2. Close other apps using the camera\n' +
            '3. Restart your device and try again\n' +
            '4. Check if camera is enabled in device settings'
          );
        } else if (cameraError.name === 'NotSupportedError' || cameraError.name === 'SecurityError') {
          if (isHttp && isLocalhost) {
            throw new Error(
              'HTTPS required for camera access on mobile. Solutions:\n' +
              '1. Use HTTPS URL: https://[your-ip]:5001\n' +
              '2. Generate SSL certificates and restart server\n' +
              '3. On Android: Try Chrome browser with HTTP\n' +
              '4. On iOS: Safari requires HTTPS for camera access'
            );
          } else {
            throw new Error(
              'Camera not supported. Please:\n' +
              '1. Use a modern browser (Chrome, Safari, Edge)\n' +
              '2. Update your browser to the latest version\n' +
              '3. Try a different browser'
            );
          }
        } else {
          throw new Error(
            'Camera access failed. Please:\n' +
            '1. Check if camera is working in other apps\n' +
            '2. Restart your browser\n' +
            '3. Clear browser cache and permissions\n' +
            '4. Try again after restarting'
          );
        }
      }
    } else {
      // Desktop flow
      const hasCamera = await QrScanner.hasCamera();
      if (!hasCamera) {
        throw new Error('No camera found on this device');
      }
    }

    // Get video element using ref
    const videoElement = videoRef.current;
    if (!videoElement) {
      throw new Error('Video element not found');
    }

    console.log('Video element found:', videoElement);

    // Create scanner instance with mobile-friendly settings
    const qrScanner = new QrScanner(
      videoElement,
      result => handleQRScanResult(result),
      {
        returnDetailedScanResult: true,
        highlightScanRegion: true,
        highlightCodeOutline: true,
        // Mobile-specific settings
        preferredCamera: 'environment',
        maxScanCountPerSecond: isMobile ? 5 : 10, // Lower scan rate for mobile
        calculateScanRegion: (videoElement) => {
          // Smaller scan region for mobile
          const smallestDimension = Math.min(videoElement.videoWidth, videoElement.videoHeight);
          const scanRegionSize = Math.round(0.6 * smallestDimension);
          return {
            x: Math.round((videoElement.videoWidth - scanRegionSize) / 2),
            y: Math.round((videoElement.videoHeight - scanRegionSize) / 2),
            width: scanRegionSize,
            height: scanRegionSize,
          };
        }
      }
    );

    setScanner(qrScanner);
    await qrScanner.start();
    
    console.log('QR Scanner started successfully');
    
  } catch (error) {
    console.error('Error starting QR scanner:', error);
    
    // Provide user-friendly error messages
    let errorMessage = 'Camera access failed. Please try again.';
    
    if (error.message.includes('permission denied') || error.message.includes('NotAllowedError')) {
      errorMessage = 'Camera permission denied. Please:\n' +
                     '1. Allow camera access when prompted\n' +
                     '2. Check browser settings\n' +
                     '3. Refresh page and try again';
    } else if (error.message.includes('not found') || error.message.includes('NotFoundError')) {
      errorMessage = 'Camera not available. Please:\n' +
                     '1. Ensure device has camera\n' +
                     '2. Close other camera apps\n' +
                     '3. Restart device';
    } else if (error.message.includes('HTTPS') || error.message.includes('SecurityError')) {
      errorMessage = 'HTTPS required for camera access:\n' +
                     '1. Use HTTPS URL (port 5001)\n' +
                     '2. Generate SSL certificates\n' +
                     '3. Try desktop browser';
    } else {
      errorMessage = error.message;
    }
    
    alert(errorMessage);
    setShowScanner(false);
  }
};

  // Force cleanup function for emergency camera stop
  const forceStopCamera = () => {
    try {
      console.log('Performing force camera cleanup...');
      
      // Stop all media tracks
      navigator.mediaDevices.enumerateDevices().then(devices => {
        devices.forEach(device => {
          if (device.kind === 'videoinput') {
            console.log('Found video device:', device.label);
          }
        });
      });

      // Stop any active streams
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: true, audio: false })
          .then(stream => {
            stream.getTracks().forEach(track => {
              console.log('Force stopping track:', track.kind);
              track.stop();
            });
          })
          .catch(() => {
            // Ignore errors, just trying to stop any remaining streams
            console.log('No active streams to stop');
          });
      }
      
      // Clear all video elements on page
      const videos = document.querySelectorAll('video');
      videos.forEach(video => {
        if (video.srcObject) {
          const tracks = video.srcObject.getTracks();
          tracks.forEach(track => {
            console.log('Stopping video track from element:', track.kind);
            track.stop();
          });
          video.srcObject = null;
        }
        video.removeAttribute('src');
        video.load();
      });
      
      console.log('Force cleanup completed');
    } catch (error) {
      console.log('Force cleanup error (safe to ignore):', error);
    }
  };

  const stopQRScanner = () => {
    try {
      console.log('Stopping QR scanner...');
      
      if (scanner) {
        scanner.stop();
        scanner.destroy(); // Destroy scanner completely
        setScanner(null);
      }
      
      // Stop video tracks if any
      const videoElement = videoRef.current;
      if (videoElement && videoElement.srcObject) {
        const tracks = videoElement.srcObject.getTracks();
        tracks.forEach(track => {
          console.log('Stopping video track:', track.kind);
          track.stop();
        });
        videoElement.srcObject = null;
      }
      
      // Clear video element
      if (videoElement) {
        videoElement.removeAttribute('src');
        videoElement.load();
      }
      
      // Force cleanup
      forceStopCamera();
      
      setShowScanner(false);
      console.log('QR scanner stopped completely');
      
    } catch (error) {
      console.error('Error stopping QR scanner:', error);
      // Force cleanup even if error occurs
      setScanner(null);
      setShowScanner(false);
      forceStopCamera();
      
      // Try to clear video element
      const videoElement = videoRef.current;
      if (videoElement) {
        videoElement.srcObject = null;
        videoElement.removeAttribute('src');
        videoElement.load();
      }
    }
  };

  const handleQRScanResult = (result) => {
    try {
      console.log('QR Scan Result:', result);
      
      // Parse QR code data
      const qrData = JSON.parse(result.data);
      console.log('Parsed QR Data:', qrData);
      
      // Check if it's a valid center QR code
      if (qrData.id && qrData.name && qrData.role === 'center_admin') {
        // Find the center in our centers list
        const center = centers.find(c => c.id.toString() === qrData.id.toString());
        
        if (center) {
          // Select this center without any confirmation message
          handleCenterChange(center.id.toString());
          stopQRScanner();
          // No alert message - direct menu loading
        } else {
          alert('Center not found in available centers list');
          stopQRScanner();
        }
      } else {
        alert('Invalid QR code. Please scan a valid center QR code.');
      }
    } catch (error) {
      console.error('Error parsing QR code:', error);
      alert('Invalid QR code format');
    }
  };

  const addToCart = (item) => {
    const existingItem = cart.find(cartItem => cartItem.id === item.id);
    
    if (existingItem) {
      const updatedCart = cart.map(cartItem =>
        cartItem.id === item.id
          ? { ...cartItem, quantity: cartItem.quantity + 1 }
          : cartItem
      );
      setCart(updatedCart);
      localStorage.setItem('cart', JSON.stringify(updatedCart));
    } else {
      const updatedCart = [...cart, { 
        ...item, 
        price: parseFloat(item.price), 
        quantity: 1,
        includePacking: item.has_packing === 'yes' ? false : true, // Default to false if has packing, user must check
        packingCharges: item.has_packing === 'yes' ? parseFloat(item.packing_charges) : 0
      }];
      setCart(updatedCart);
      localStorage.setItem('cart', JSON.stringify(updatedCart));
    }
  };

  const updatePackingOption = (itemId, includePacking) => {
    console.log('Updating packing option:', { itemId, includePacking });
    
    const updatedCart = cart.map(item => {
      if (item.id === itemId) {
        console.log('Found item in cart:', item);
        return {
          ...item,
          includePacking: includePacking
        };
      }
      return item;
    });
    
    console.log('Updated cart:', updatedCart);
    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const updateQuantity = (itemId, change) => {
    const updatedCart = cart.map(item => {
      if (item.id === itemId) {
        const newQuantity = item.quantity + change;
        return newQuantity > 0 ? { ...item, quantity: newQuantity } : null;
      }
      return item;
    }).filter(Boolean);

    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const getCartItemCount = () => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  };

  const getCartTotal = () => {
    return cart.reduce((total, item) => {
      const itemTotal = (item.price * item.quantity);
      const packingTotal = (item.includePacking && item.packingCharges) ? (item.packingCharges * item.quantity) : 0;
      return total + itemTotal + packingTotal;
    }, 0);
  };

  const getItemsTotal = () => {
    return cart.reduce((total, item) => total + (item.price * item.quantity), 0);
  };

  const getPackingTotal = () => {
    return cart.reduce((total, item) => {
      if (item.includePacking && item.packingCharges) {
        return total + (item.packingCharges * item.quantity);
      }
      return total;
    }, 0);
  };

  const getItemBreakdown = () => {
    return cart.map(item => ({
      id: item.id,
      name: item.name,
      quantity: item.quantity,
      itemTotal: item.price * item.quantity,
      packingTotal: (item.includePacking && item.packingCharges) ? (item.packingCharges * item.quantity) : 0,
      itemTotalWithPacking: (item.price * item.quantity) + ((item.includePacking && item.packingCharges) ? (item.packingCharges * item.quantity) : 0)
    }));
  };

  if (loading) {
    return <div className="loading">Loading menu...</div>;
  }

  if (error) {
    return <div className="alert alert-error">{error}</div>;
  }

  return (
    <div>
      {/* QR Scanner Modal */}
      {showScanner && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0, 0, 0, 0.8)',
          zIndex: 9999,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center'
        }}>
          <div style={{
            backgroundColor: 'white',
            padding: '20px',
            borderRadius: '10px',
            maxWidth: '400px',
            width: '90%',
            textAlign: 'center'
          }}>
            <h3 style={{ marginBottom: '15px', color: '#333' }}>Scan Center QR Code</h3>
            <p style={{ marginBottom: '20px', color: '#666', fontSize: '14px' }}>
              Point your camera at the center's QR code to select it
            </p>
            
            <div style={{
              position: 'relative',
              width: '100%',
              maxWidth: '300px',
              margin: '0 auto 20px'
            }}>
              <video
                ref={videoRef}
                id="qr-video"
                style={{
                  width: '100%',
                  height: 'auto',
                  borderRadius: '8px',
                  border: '2px solid #007bff'
                }}
              />
            </div>
            
            <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
              <button
                onClick={stopQRScanner}
                style={{
                  padding: '10px 20px',
                  backgroundColor: '#dc3545',
                  color: 'white',
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontSize: '14px'
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="card" style={{
        background: 'linear-gradient(135deg, #fff7cc 0%, #ffd84d 40%, #ffb703 70%, #e09f3e 100%)',
        padding: '2px'
      }}>
        <div style={{
          background: 'rgba(255, 255, 255, 0.15)',
          backdropFilter: 'blur(10px)',
          WebkitBackdropFilter: 'blur(10px)',
          borderRadius: '6px',
          padding: '20px'
        }}>
          <div className="card-header">
            {/* Show selected center name */}
            {selectedCenter && (
              <h3 style={{ 
                textAlign: 'center',
                color: '#2c3e50',
                fontSize: '1.5rem',
                fontWeight: '600',
                marginBottom: '15px',
                fontFamily: "'Noto Sans Gujarati', 'Shruti', 'Gujarati Sangam MN', sans-serif"
              }}>
                {centers.find(c => c.id.toString() === selectedCenter)?.name || ''}
              </h3>
            )}
            
            <h2 style={{ 
              color: 'black',
              fontSize: '2rem',
              fontWeight: 'bold',
              textAlign: 'center'
            }}>ધર્મદેવ ઉપહાર</h2>
            
            {/* Center Selection Dropdown */}
            <div style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f8f9fa', borderRadius: '5px' }}>
              <label style={{ marginRight: '10px', fontWeight: '500', color: '#333' }}>Select Center:</label>
              <select 
                value={selectedCenter} 
                onChange={(e) => handleCenterChange(e.target.value)}
                style={{ 
                  padding: '8px 12px', 
                  borderRadius: '5px', 
                  border: '1px solid #ddd',
                  backgroundColor: 'white',
                  minWidth: '200px',
                  fontSize: '14px',
                  marginRight: '10px'
                }}
              >
                <option value="">-- Select a Center --</option>
                {centers.map(center => (
                  <option key={center.id} value={center.id}>
                    {center.name} ({center.username})
                  </option>
                ))}
              </select>
              
              <button
                onClick={startQRScanner}
                className="btn btn-info"
                style={{
                  padding: '8px 16px',
                  borderRadius: '5px',
                  border: 'none',
                  backgroundColor: '#17a2b8',
                  color: 'white',
                  fontSize: '14px',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s'
                }}
                onMouseOver={(e) => e.target.style.backgroundColor = '#138496'}
                onMouseOut={(e) => e.target.style.backgroundColor = '#17a2b8'}
                title="Scan QR code to select center"
              >
                📷 Scan QR
              </button>
            </div>
            
            {/* Show menu section only if center is selected */}
            {selectedCenter ? (
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span>Fresh items available today</span>
                <div style={{ textAlign: 'right' }}>
                  <Link to="/cart" className="btn btn-primary">
                    Cart ({getCartItemCount()})
                  </Link>
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                Please select a center to view menu items
              </div>
            )}
          </div>
        
        {/* Show menu table only if center is selected and menu items exist */}
        {selectedCenter && menuItems.length > 0 ? (
          <table className="table" style={{
            background: 'rgba(207, 205, 205, 1)',
            backdropFilter: 'blur(8px)',
            WebkitBackdropFilter: 'blur(8px)',
            border: '1px solid rgba(172, 101, 101, 1)',
            borderRadius: '8px'
          }}>
            <thead>
              <tr>
                <th>Item Name</th>
                <th>Price</th>
                <th>Description</th>
                <th>Action</th>
                <th>Packing</th>
              </tr>
            </thead>
            <tbody>
              {menuItems.map(item => {
                const cartItem = cart.find(cartItem => cartItem.id === item.id);
                const isInCart = !!cartItem;
                const includePacking = cartItem?.includePacking ?? (item.has_packing !== 'yes' ? true : false);
                
                return (
                  <tr key={item.id}>
                    <td style={{ fontWeight: '500' }}>{item.name}</td>
                    <td style={{ color: '#28a745', fontWeight: '500' }}>
                      ₹{parseFloat(item.price).toFixed(2)}
                    </td>
                    <td style={{ color: '#6c757d', fontSize: '14px' }}>
                      {item.description || '-'}
                    </td>
                    <td>
                      {isInCart ? (
                        <div className="quantity-controls">
                          <button
                            className="quantity-btn"
                            onClick={() => updateQuantity(item.id, -1)}
                          >
                            -
                          </button>
                          <span className="quantity-display">{cartItem.quantity}</span>
                          <button
                            className="quantity-btn"
                            onClick={() => updateQuantity(item.id, 1)}
                          >
                            +
                          </button>
                        </div>
                      ) : (
                        <button
                          className="btn btn-primary"
                          onClick={() => addToCart(item)}
                        >
                          Add to Cart
                        </button>
                      )}
                    </td>
                    <td>
                      {item.has_packing === 'yes' && item.packing_charges ? (
                        <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                          <input
                            type="checkbox"
                            checked={isInCart ? includePacking : false}
                            onChange={(e) => {
                              if (!isInCart) {
                                // First add to cart, then set packing preference
                                addToCart(item);
                                setTimeout(() => updatePackingOption(item.id, e.target.checked), 100);
                              } else {
                                updatePackingOption(item.id, e.target.checked);
                              }
                            }}
                            style={{ marginRight: '8px' }}
                          />
                          <span style={{ fontSize: '12px', color: '#28a745' }}>
                            +₹{parseFloat(item.packing_charges).toFixed(2)} packing
                          </span>
                        </label>
                      ) : (
                        <span style={{ fontSize: '12px', color: '#6c757d' }}>No packing</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        ) : (
          <div className="loading" style={{ textAlign: 'center', padding: '40px' }}>
            {selectedCenter ? 'No menu items available for this center' : 'Please select a center to view menu items'}
          </div>
        )}
        <div style={{ 
          textAlign: 'center', 
          marginTop: '20px', 
          padding: '15px 0',
          fontFamily: "'Noto Sans Gujarati', 'Shruti', 'Gujarati Sangam MN', sans-serif",
          fontSize: '1.1rem',
          color: '#2c3e50',
          fontStyle: 'italic',
          fontWeight: '500'
        }}>
          જમો મહારાજ . જમો દયાળુ.
        </div>
        </div>
      </div>
    </div>
  );
};

export default UserMenu;
