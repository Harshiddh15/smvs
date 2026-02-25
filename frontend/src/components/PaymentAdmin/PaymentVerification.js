import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const PaymentAdminVerification = () => {
  const [pendingOrders, setPendingOrders] = useState([]);
  const [verifiedOrders, setVerifiedOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeView, setActiveView] = useState('pending'); // 'pending' or 'history'
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedCenter, setSelectedCenter] = useState('');
  const [verifyingOrder, setVerifyingOrder] = useState(null);
  const [deletingOrder, setDeletingOrder] = useState(null);
  const [paymentModes, setPaymentModes] = useState({}); // Shared state for payment modes
  const [paymentAdminData, setPaymentAdminData] = useState(null);
  const [successMessage, setSuccessMessage] = useState('');
  const [searchToken, setSearchToken] = useState('');

  // Handler for payment mode changes
  const handlePaymentModeChange = (token, mode) => {
    setPaymentModes(prev => ({
      ...prev,
      [token]: mode
    }));
  };

  useEffect(() => {
    // Get payment admin data from localStorage
    const storedPaymentAdminData = localStorage.getItem('paymentAdminData');
    const token = localStorage.getItem('paymentAdminToken');
    
    if (!token || !storedPaymentAdminData) {
      // If no payment admin token, try to get admin token for now
      const adminToken = localStorage.getItem('adminToken');
      const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
      if (adminToken && adminData) {
        setPaymentAdminData(adminData);
      } else {
        setError('Payment admin authentication required');
        setLoading(false);
      }
      return;
    }

    const paymentAdmin = JSON.parse(storedPaymentAdminData);
    setPaymentAdminData(paymentAdmin);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (activeView === 'history') {
      fetchVerifiedOrders(selectedDate);
    } else {
      fetchPendingOrders();
    }
  }, [selectedDate, activeView, selectedCenter]);

  const fetchPendingOrders = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('paymentAdminToken') || localStorage.getItem('adminToken');
      if (!token) throw new Error('Authentication required');
      
      let url = '/api/admin/orders/pending';
      const params = new URLSearchParams();
      
      // For PaymentAdmin, always filter by their assigned center
      const centerId = paymentAdminData?.center_id || selectedCenter;
      if (centerId) {
        params.append('centerId', centerId);
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch pending orders');
      const data = await response.json();
      
      // Group orders by token
      const groupedOrders = {};
      data.forEach(item => {
        if (!groupedOrders[item.token]) {
          groupedOrders[item.token] = {
            token: item.token,
            center_name: item.center_name,
            center_id: item.center_id,
            items: []
          };
        }
        groupedOrders[item.token].items.push(item);
      });
      
      setPendingOrders(Object.values(groupedOrders));
    } catch (err) {
      console.error('Error fetching pending orders:', err);
      setError('Failed to fetch pending orders');
    } finally {
      setLoading(false);
    }
  };

  const fetchVerifiedOrders = async (date) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('paymentAdminToken') || localStorage.getItem('adminToken');
      if (!token) throw new Error('Authentication required');
      
      let url = '/api/admin/orders/verified';
      const params = new URLSearchParams();
      
      // For PaymentAdmin, always filter by their assigned center
      const centerId = paymentAdminData?.center_id || selectedCenter;
      if (centerId) {
        params.append('centerId', centerId);
      }
      
      if (date) {
        params.append('date', date);
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) throw new Error('Failed to fetch verified orders');
      const data = await response.json();
      
      setVerifiedOrders(data);
    } catch (err) {
      console.error('Error fetching verified orders:', err);
      setError('Failed to fetch verified orders');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyPayment = async (token) => {
    setVerifyingOrder(token);
    try {
      const paymentMode = paymentModes[token] || 'Cash';
      const tokenData = localStorage.getItem('paymentAdminToken') || localStorage.getItem('adminToken');
      if (!tokenData) throw new Error('Authentication required');
      
      const response = await fetch('/api/admin/orders/verify', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${tokenData}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          token, 
          payment_mode: paymentMode,
          verified_at: new Date().toISOString()
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to verify payment');
      }

      // Move order from pending to verified
      setPendingOrders(prev => prev.filter(order => order.token !== token));
      setVerifyingOrder(null);
      
      // Show success message
      setSuccessMessage('Payment verified successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
      
    } catch (err) {
      console.error('Error verifying payment:', err);
      setError('Failed to verify payment');
      setVerifyingOrder(null);
    }
  };

  const handleDeleteOrder = async (token) => {
    setDeletingOrder(token);
    try {
      const tokenData = localStorage.getItem('paymentAdminToken') || localStorage.getItem('adminToken');
      if (!tokenData) throw new Error('Authentication required');
      
      const response = await fetch(`/api/admin/orders/${token}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${tokenData}`
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to delete order');
      }

      // Remove order from pending list
      setPendingOrders(prev => prev.filter(order => order.token !== token));
      setDeletingOrder(null);
      
      // Show success message
      setSuccessMessage('Order deleted successfully!');
      setTimeout(() => setSuccessMessage(''), 3000);
      
    } catch (err) {
      console.error('Error deleting order:', err);
      setError('Failed to delete order');
      setDeletingOrder(null);
    }
  };

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (error && error.includes('authentication required')) {
    return (
      <div style={{ textAlign: 'center', marginTop: '50px' }}>
        <h3>Authentication Required</h3>
        <p>Please login as an admin to access this page.</p>
        <button 
          onClick={() => window.location.href = '/admin/login'}
          className="btn btn-primary"
        >
          Go to Admin Login
        </button>
      </div>
    );
  }

  return (
    <div className="admin-dashboard">
      <header className="dashboard-header">
        <div className="header-left">
          <h1>Payment Verification</h1>
          <div className="admin-info">
            <span className="admin-name">{paymentAdminData?.username || 'Admin'}</span>
            <span className="center-name">({paymentAdminData?.center_name || 'All Centers'})</span>
          </div>
        </div>
        <div className="header-right">
          <button className="btn btn-logout" onClick={() => {
            localStorage.removeItem('paymentAdminToken');
            localStorage.removeItem('paymentAdminData');
            localStorage.removeItem('adminToken');
            localStorage.removeItem('adminData');
            window.location.href = '/admin/login';
          }}>
            Logout
          </button>
        </div>
      </header>

      <div className="dashboard-content">
        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}
        {successMessage && (
          <div className="alert alert-success">
            {successMessage}
          </div>
        )}
        
        <div className="view-toggle">
          <button 
            className={`btn ${activeView === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveView('pending')}
          >
            Pending Orders
          </button>
          <button 
            className={`btn ${activeView === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveView('history')}
          >
            Verified Orders
          </button>
        </div>

        <div className="filters">
          <input
            type="text"
            placeholder="Search by token number..."
            value={searchToken}
            onChange={(e) => setSearchToken(e.target.value)}
            style={{ 
              marginRight: '10px', 
              padding: '8px 12px',
              backgroundColor: 'rgba(255, 255, 255, 0.95)',
              border: '1px solid #6366f',
              borderRadius: '4px',
              fontSize: '14px',
              minWidth: '200px',
              color: '#333',
              backdropFilter: 'none',
              WebkitBackdropFilter: 'none'
            }}
          />
          <input
            type="date"
            placeholder="Filter by date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{ marginRight: '10px' }}
          />
          {/* Only show center filter for regular admins, not PaymentAdmin */}
          {!paymentAdminData?.center_id && (
            <select
              value={selectedCenter}
              onChange={(e) => setSelectedCenter(e.target.value)}
              style={{ marginRight: '10px' }}
            >
              <option value="">All Centers</option>
              {/* Centers will be populated from API if needed */}
            </select>
          )}
          {paymentAdminData?.center_id && (
            <span style={{ marginLeft: '10px', fontWeight: 'bold' }}>
              Center: {paymentAdminData.center_name || 'My Center'}
            </span>
          )}
        </div>

        <div className="orders-container">
          {activeView === 'pending' && (
            <div>
              <h3>Pending Orders ({pendingOrders.length})</h3>
              {pendingOrders.length === 0 ? (
                <p>No pending orders found.</p>
              ) : (
                <div className="orders-list">
                  {pendingOrders
                    .filter(group => searchToken === '' || group.token.toLowerCase().includes(searchToken.toLowerCase()))
                    .map(group => (
                    <div key={group.token} className="order-group">
                      <h4>Order {group.token}</h4>
                      <p><strong>Center:</strong> {group.center_name}</p>
                      <p><strong>Items:</strong></p>
                      <ul>
                        {group.items.map((item, index) => (
                          <li key={index}>
                            {item.name} x {item.quantity} = ₹{parseInt(item.total_price).toFixed(2)}
                          </li>
                        ))}
                      </ul>
                      <div className="order-actions">
                        <select 
                          value={paymentModes[group.token] || 'Cash'}
                          onChange={(e) => handlePaymentModeChange(group.token, e.target.value)}
                          style={{ marginRight: '10px', padding: '5px' }}
                        >
                          <option value="Cash">Cash</option>
                          <option value="Online">Online</option>
                          <option value="UPI">UPI</option>
                          <option value="Card">Card</option>
                        </select>
                        <button 
                          className="btn btn-success"
                          onClick={() => handleVerifyPayment(group.token)}
                          disabled={verifyingOrder === group.token}
                        >
                          {verifyingOrder === group.token ? 'Verifying...' : 'Verify Payment'}
                        </button>
                        <button 
                          className="btn btn-danger"
                          onClick={() => handleDeleteOrder(group.token)}
                          disabled={deletingOrder === group.token}
                        >
                          {deletingOrder === group.token ? 'Deleting...' : 'Delete Order'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          
          {activeView === 'history' && (
            <div>
              <h3>Verified Orders ({verifiedOrders.length})</h3>
              {verifiedOrders.length === 0 ? (
                <p>No verified orders found.</p>
              ) : (
                <div className="orders-list">
                  {verifiedOrders
                    .filter(order => searchToken === '' || order.token.toLowerCase().includes(searchToken.toLowerCase()))
                    .map(order => (
                    <div key={order.token} className="order-item">
                      <h4>Order {order.token}</h4>
                      <p><strong>Center:</strong> {order.center_name}</p>
                      <p><strong>Items:</strong></p>
                      <ul>
                        {order.items.map((item, index) => (
                          <li key={index}>
                            {item.name} x {item.quantity} = ₹{parseInt(item.total_price).toFixed(2)}
                          </li>
                        ))}
                      </ul>
                      <p><strong>Payment Mode:</strong> {order.payment_mode || 'Cash'}</p>
                      <p><strong>Verified At:</strong> {new Date(order.verified_at).toLocaleString()}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default PaymentAdminVerification;
