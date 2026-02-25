import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const WaitingStatus = () => {
  const [token, setToken] = useState('');
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [authToken, setAuthToken] = useState('');

  // Get auth token on component mount
  useEffect(() => {
    const token = localStorage.getItem('adminToken') || 
                  localStorage.getItem('sellerToken') || 
                  localStorage.getItem('userToken') || 
                  localStorage.getItem('token') || '';
    setAuthToken(token);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Clear previous errors
    setError('');
    
    // Input validation
    if (!token.trim()) {
      setError('Please enter a token number');
      return;
    }
    
    // Sanitize token input
    const sanitizedToken = token.trim().replace(/[^a-zA-Z0-9-_]/g, '');
    if (sanitizedToken !== token.trim()) {
      setError('Token contains invalid characters');
      return;
    }
    
    if (sanitizedToken.length < 3) {
      setError('Token must be at least 3 characters long');
      return;
    }

    setLoading(true);
    setOrderData(null);

    try {
      // Use the dedicated waiting status endpoint that enforces admin verification
      const response = await fetch(`/api/user/waiting-status/${sanitizedToken}`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        if (response.status === 404) {
          setError('Order not found');
        } else if (response.status === 403) {
          // Handle admin verification requirement
          if (errorData.requires_verification) {
            setError('Payment verification pending. Please wait for admin to verify your payment.');
          } else {
            setError('Access denied. Admin verification required.');
          }
        } else if (response.status === 400) {
          setError(errorData.message || 'Order cancelled, status unavailable');
        } else if (response.status === 401) {
          setError('Authentication required');
        } else {
          setError(errorData.message || 'Failed to fetch order');
        }
        return;
      }
      
      const data = await response.json();
      
      if (!data) {
        setError('Invalid order data received');
        return;
      }
      
      console.log('WaitingStatus order data:', data);
      
      // Admin verification is already enforced by the backend endpoint
      // No need for additional frontend verification checks
      
      // Transform the data to match the expected format for frontend processing
      const transformedData = {
        token: data.token,
        created_at: data.created_at,
        order_status: data.order_status,
        payment_status: data.order_status === 'Verified' ? 'paid' : 'pending',
        verified_at: data.verified_at,
        items: data.items.map(item => ({
          item_name: item.item_name,
          name: item.item_name,
          quantity: item.quantity,
          waiting_count: item.waiting_count,
          status: item.status,
          seller_status: item.status === 'Completed' ? 'completed' : 'pending',
          order_status: item.status
        }))
      };
      
      // Process order data to calculate waiting counts (already done by backend)
      setOrderData(transformedData.items);

    } catch (err) {
      console.error('Fetch error:', err);
      setError(err.message || 'Failed to fetch order');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'Waiting':
        return 'status-pending';
      case 'In Progress':
        return 'status-verified';
      case 'Completed':
        return 'status-completed';
      default:
        return 'status-pending';
    }
  };

  return (
    <div>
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
            <h2 style={{ 
              color: 'black',
              fontSize: '2rem',
              fontWeight: 'bold',
              textAlign: 'center'
            }}>Waiting Status</h2>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>Check your waiting status</span>
              <Link to="/" className="btn btn-primary">
                Back to Menu
              </Link>
            </div>
          </div>

          <div style={{ marginTop: '20px' }}>
            <form onSubmit={handleSubmit}>
              <div className="form-group">
                <label htmlFor="token">Token Number</label>
                <input
                  type="text"
                  id="token"
                  value={token}
                  onChange={(e) => {
                    const value = e.target.value;
                    // Only allow alphanumeric characters, hyphens, and underscores
                    if (/^[a-zA-Z0-9-_]*$/.test(value)) {
                      setToken(value);
                    }
                  }}
                  placeholder="Enter your token number"
                  className="form-control"
                  style={{ fontSize: '16px' }}
                  maxLength="50"
                  autoComplete="off"
                />
              </div>
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={loading || !token.trim()}
              >
                {loading ? (
                  <span>
                    <span className="spinner" style={{
                      display: 'inline-block',
                      width: '16px',
                      height: '16px',
                      border: '2px solid #ffffff',
                      borderRadius: '50%',
                      borderTop: '2px solid transparent',
                      animation: 'spin 1s linear infinite',
                      marginRight: '8px'
                    }}></span>
                    Checking...
                  </span>
                ) : (
                  'Check Status'
                )}
              </button>
            </form>
          </div>

          {error && (
            <div className="alert alert-error" style={{ marginTop: '20px' }}>
              {error}
            </div>
          )}
        </div>
      </div>

      {orderData && orderData.length > 0 && (
        <div className="card" style={{ marginTop: '20px' }}>
          <div className="card-header">
            <h3>Order Status Details</h3>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: '15px' }}>
            {orderData.map((item, index) => (
              <div key={index} className="card" style={{ 
                padding: '15px', 
                margin: '0',
                background: 'white',
                boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
              }}>
                <h4 style={{ 
                  margin: '0 0 10px 0', 
                  color: '#333',
                  fontSize: '1.1rem'
                }}>
                  {item.name}
                </h4>
                <div style={{ marginBottom: '8px' }}>
                  <strong>Quantity:</strong> {item.quantity}
                </div>
                <div style={{ marginBottom: '8px' }}>
                  <strong>Waiting:</strong> {item.waiting_count}
                </div>
                <div>
                  <strong>Status:</strong>{' '}
                  <span className={`status-badge ${getStatusBadgeClass(item.status)}`}>
                    {item.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {orderData && orderData.length === 0 && (
        <div className="card" style={{ marginTop: '20px' }}>
          <div style={{ textAlign: 'center', padding: '20px' }}>
            No items found for this order
          </div>
        </div>
      )}
    </div>
  );
};

export default WaitingStatus;