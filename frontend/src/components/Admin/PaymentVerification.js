import React, { useState, useEffect } from 'react';

const PaymentVerification = () => {
  const [pendingOrders, setPendingOrders] = useState([]);
  const [verifiedOrders, setVerifiedOrders] = useState([]);
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeView, setActiveView] = useState('pending'); // 'pending' or 'history'
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedCenter, setSelectedCenter] = useState('');
  const [userRole, setUserRole] = useState('admin');
  const [verifyingOrder, setVerifyingOrder] = useState(null);
  const [deletingOrder, setDeletingOrder] = useState(null);
  const [paymentModes, setPaymentModes] = useState({}); // Shared state for payment modes
  const [searchToken, setSearchToken] = useState('');

  // Handler for payment mode changes
  const handlePaymentModeChange = (token, mode) => {
    setPaymentModes(prev => ({
      ...prev,
      [token]: mode
    }));
  };

  useEffect(() => {
    // Get user role from localStorage - check for both admin and payment admin
    const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
    const paymentAdminData = JSON.parse(localStorage.getItem('paymentAdminData') || '{}');
    
    if (paymentAdminData.username) {
      setUserRole('payment_admin');
    } else {
      setUserRole(adminData.role || 'admin');
    }
    
    fetchCenters();
    fetchPendingOrders();
    fetchVerifiedOrders();
  }, []);

  useEffect(() => {
    if (activeView === 'history') {
      fetchVerifiedOrders(selectedDate);
    }
  }, [selectedDate, activeView]);

  useEffect(() => {
    // Refetch orders when center selection changes
    fetchPendingOrders();
    if (activeView === 'history') {
      fetchVerifiedOrders(selectedDate);
    }
  }, [selectedCenter]);

  const fetchCenters = async () => {
    try {
      // Check for both admin and payment admin tokens
      const token = localStorage.getItem('adminToken') || localStorage.getItem('paymentAdminToken');
      if (!token) throw new Error('Authentication required');
      
      // For payment admin, don't fetch centers - they only see their assigned center
      const paymentAdminData = JSON.parse(localStorage.getItem('paymentAdminData') || '{}');
      if (paymentAdminData.center_id) {
        // Set their assigned center as the only option
        setCenters([{
          id: paymentAdminData.center_id,
          name: paymentAdminData.center_name || 'My Center'
        }]);
        setSelectedCenter(paymentAdminData.center_id.toString());
        return;
      }
      
      const response = await fetch('/api/admin/centers', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (!response.ok) throw new Error('Failed to fetch centers');
      const data = await response.json();
      setCenters(data);
    } catch (err) {
      console.error('Error fetching centers:', err);
      setError('Failed to fetch centers');
    }
  };

  const fetchPendingOrders = async () => {
    try {
      // Check for both admin and payment admin tokens
      const token = localStorage.getItem('adminToken') || localStorage.getItem('paymentAdminToken');
      if (!token) throw new Error('Authentication required');

      let url = '/api/admin/orders/pending';
      const params = new URLSearchParams();
      
      // For payment admin, always use their assigned center
      const paymentAdminData = JSON.parse(localStorage.getItem('paymentAdminData') || '{}');
      const centerId = paymentAdminData.center_id || selectedCenter;
      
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
            created_at: item.created_at,
            items: []
          };
        }
        groupedOrders[item.token].items.push({
          name: item.item_name,
          quantity: item.quantity,
          price: item.price,
          total_price: item.total_price,
          include_packing: item.include_packing,
          packing_charges: item.packing_charges
        });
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
    try {
      // Check for both admin and payment admin tokens
      const token = localStorage.getItem('adminToken') || localStorage.getItem('paymentAdminToken');
      if (!token) throw new Error('Authentication required');

      let url = '/api/admin/orders/verified';
      const params = new URLSearchParams();
      
      // For payment admin, always use their assigned center
      const paymentAdminData = JSON.parse(localStorage.getItem('paymentAdminData') || '{}');
      const centerId = paymentAdminData.center_id || selectedCenter;
      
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
      
      // Group orders by token
      const groupedOrders = {};
      data.forEach(item => {
        if (!groupedOrders[item.token]) {
          groupedOrders[item.token] = {
            token: item.token,
            center_name: item.center_name,
            center_id: item.center_id,
            created_at: item.created_at,
            payment_mode: item.payment_mode,
            items: []
          };
        }
        groupedOrders[item.token].items.push({
          name: item.item_name,
          quantity: item.quantity,
          price: item.price,
          total_price: item.total_price,
          include_packing: item.include_packing,
          packing_charges: item.packing_charges
        });
      });
      
      setVerifiedOrders(Object.values(groupedOrders));
    } catch (err) {
      console.error('Error fetching verified orders:', err);
      setError('Failed to fetch verified orders');
    }
  };

  const handleVerifyOrder = async (token, paymentMode) => {
    setVerifyingOrder(token);
    setError('');

    try {
      // Check for both admin and payment admin tokens
      const adminToken = localStorage.getItem('adminToken') || localStorage.getItem('paymentAdminToken');
      if (!adminToken) throw new Error('Authentication required');

      const response = await fetch(`/api/admin/orders/${token}/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${adminToken}`
        },
        body: JSON.stringify({
          payment_mode: paymentMode
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to verify order');
      }

      // Remove from pending orders
      setPendingOrders(prev => prev.filter(order => order.token !== token));
      
      // Clean up payment mode state for verified order
      setPaymentModes(prev => {
        const newModes = { ...prev };
        delete newModes[token];
        return newModes;
      });

      // Refresh verified orders
      fetchVerifiedOrders();

    } catch (err) {
      setError('Failed to verify order: ' + err.message);
    } finally {
      setVerifyingOrder(null);
    }
  };

  const handlePrintOrder = (order) => {
    // Create a printable version of the order
    const printWindow = window.open('', '_blank');
    const orderTotal = order.items.reduce((sum, item) => {
      const itemTotal = parseFloat(item.price) * item.quantity;
      const packingTotal = (item.packing_charges && item.include_packing === 'yes') ? 
        (parseFloat(item.packing_charges) * item.quantity) : 0;
      return sum + itemTotal + packingTotal;
    }, 0);

    const printContent = `
      <html>
        <head>
          <title>Order Receipt - ${order.token}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            .header { text-align: center; margin-bottom: 30px; }
            .order-info { margin-bottom: 20px; }
            .items-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
            .items-table th, .items-table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
            .items-table th { background-color: #f2f2f2; font-weight: bold; }
            .total { text-align: right; font-weight: bold; font-size: 18px; }
            .footer { margin-top: 30px; text-align: center; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>ORDER RECEIPT</h2>
            <p>Token: <strong>${order.token}</strong></p>
            <p>Date: <strong>${new Date(order.created_at).toLocaleDateString()}</strong></p>
            <p>Center: <strong>${order.center_name || 'N/A'}</strong></p>
            <p>Payment Mode: <strong>${order.payment_mode || 'N/A'}</strong></p>
          </div>
          
          <div class="order-info">
            <h3>Order Details</h3>
            <table class="items-table">
              <thead>
                <tr>
                  <th>Item Name</th>
                  <th>Quantity</th>
                  <th>Price</th>
                  <th>Packing</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${order.items.map(item => {
                  const itemTotal = parseFloat(item.price) * item.quantity;
                  const packingTotal = (item.packing_charges && item.include_packing === 'yes') ? 
                    (parseFloat(item.packing_charges) * item.quantity) : 0;
                  const itemGrandTotal = itemTotal + packingTotal;
                  return `
                    <tr>
                      <td>${item.name || 'Unknown'}</td>
                      <td>${item.quantity || 0}</td>
                      <td>₹${itemTotal.toFixed(2)}</td>
                      <td>${packingTotal > 0 ? `₹${packingTotal.toFixed(2)}` : '-'}</td>
                      <td>₹${itemGrandTotal.toFixed(2)}</td>
                    </tr>
                  `;
                }).join('')}
              </tbody>
            </table>
          </div>
          
          <div class="total">
            <p>Grand Total: ₹${orderTotal.toFixed(2)}</p>
          </div>
          
          <div class="footer">
            <p>This is a computer-generated receipt</p>
            <p>Generated on: ${new Date().toLocaleString()}</p>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
  };

  const handleDeleteOrder = async (token) => {
    setDeletingOrder(token);
    setError('');

    try {
      // Check for both admin and payment admin tokens
      const adminToken = localStorage.getItem('adminToken') || localStorage.getItem('paymentAdminToken');
      if (!adminToken) throw new Error('Authentication required');

      const response = await fetch(`/api/admin/orders/${token}/delete`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${adminToken}`
        }
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || `Failed to delete order (Status: ${response.status})`);
      }
      
      // Remove from current view immediately
      if (activeView === 'pending') {
        setPendingOrders(prev => prev.filter(order => order.token !== token));
      } else {
        setVerifiedOrders(prev => prev.filter(order => order.token !== token));
      }
      
      // Clean up payment mode state for deleted order
      setPaymentModes(prev => {
        const newModes = { ...prev };
        delete newModes[token];
        return newModes;
      });
      
      // Show success message
      setError(`Order ${token} has been permanently deleted from the system.`);
      
    } catch (error) {
      setError('Failed to delete order: ' + error.message);
    } finally {
      setDeletingOrder(null);
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  if (loading) {
    return <div className="loading">Loading orders...</div>;
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h2>Payment Verification</h2>
          <p style={{ color: '#6c757d', fontSize: '14px', margin: '10px 0' }}>
            Role: {userRole === 'admin' ? 'Administrator' : userRole === 'center_admin' ? 'Center Admin' : 'Payment Admin'}
          </p>
        </div>
        
        <div style={{ marginBottom: '20px', display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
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
          
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flex: 1 }}>
            <input
              type="text"
              placeholder="Search by token number..."
              value={searchToken}
              onChange={(e) => setSearchToken(e.target.value)}
              style={{
                padding: '5px 10px',
                border: '1px solid #ddd',
                borderRadius: '4px',
                fontSize: '14px',
                minWidth: '200px',
                flex: 1
              }}
            />
          </div>
          
          {(userRole === 'admin' || userRole === 'center_admin') && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Center:</label>
              <select
                value={selectedCenter}
                onChange={(e) => setSelectedCenter(e.target.value)}
                style={{
                  padding: '5px 10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              >
                <option value="">All Centers</option>
                {centers.map(center => (
                  <option key={center.id} value={center.id}>
                    {center.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          
          {userRole === 'payment_admin' && centers.length > 0 && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Center:</label>
              <span style={{ fontSize: '14px', color: '#6c757d' }}>
                {centers[0].name}
              </span>
            </div>
          )}
          
          {activeView === 'history' && (
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Date:</label>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={{
                  padding: '5px 10px',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  fontSize: '14px'
                }}
              />
            </div>
          )}
        </div>

        {error && (
          <div className="alert alert-error" style={{ marginBottom: '20px' }}>
            {error}
          </div>
        )}

        {(activeView === 'pending' && pendingOrders.length === 0) && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
            <p>No pending orders found</p>
          </div>
        )}

        {(activeView === 'history' && verifiedOrders.length === 0) && (
          <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
            <p>No verified orders found</p>
          </div>
        )}

        {(activeView === 'pending' && pendingOrders.length > 0) && (
          <div className="card">
            <div className="card-header">
              <h4 style={{ margin: 0 }}>Pending Orders - Excel Style View</h4>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Token Number</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Item Name</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Quantity</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Price</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Packing</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Total</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Center</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Payment Mode</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pendingOrders
                    .filter(order => searchToken === '' || order.token.toLowerCase().includes(searchToken.toLowerCase()))
                    .map((order) => {
                    // Safe check for order items
                    if (!order.items || !Array.isArray(order.items)) {
                      console.error('Invalid order data:', order);
                      return null;
                    }
                    
                    // Calculate full order total by summing all items including packing
                    const orderTotal = order.items.reduce((sum, item) => {
                      // Safe item validation
                      if (!item || typeof item.price === 'undefined' || typeof item.quantity === 'undefined') {
                        console.error('Invalid item data:', item);
                        return sum;
                      }
                      
                      const itemTotal = parseFloat(item.price) * item.quantity;
                      const packingTotal = (item.packing_charges && item.include_packing === 'yes') ? 
                        (parseFloat(item.packing_charges) * item.quantity) : 0;
                      return sum + itemTotal + packingTotal;
                    }, 0);
                    
                    return (
                      <React.Fragment key={order.token}>
                        {order.items.map((item, itemIndex) => {
                          // Safe item validation
                          if (!item || typeof item.price === 'undefined' || typeof item.quantity === 'undefined') {
                            console.error('Invalid item in map:', item);
                            return null;
                          }
                          
                          const itemTotal = parseFloat(item.price) * item.quantity;
                          // Safe packing calculation with fallback
                          const packingTotal = (item.packing_charges && item.include_packing === 'yes') ? 
                            (parseFloat(item.packing_charges) * item.quantity) : 0;
                          const itemGrandTotal = itemTotal + packingTotal;
                          
                          return (
                            <tr key={`${order.token}-${itemIndex}`}>
                              <td>{itemIndex === 0 ? order.token : ''}</td>
                              <td>{item.name || 'Unknown'}</td>
                              <td>{item.quantity || 0}</td>
                              <td>₹{itemTotal.toFixed(2)}</td>
                              <td>{packingTotal > 0 ? `₹${packingTotal.toFixed(2)}` : '-'}</td>
                              <td>{itemIndex === 0 ? `₹${orderTotal.toFixed(2)}` : ''}</td>
                              <td>{itemIndex === 0 ? (order.center_name || '-') : ''}</td>
                              <td>{itemIndex === 0 ? (
                                <div style={{ display: 'flex', gap: '5px' }}>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <input
                                      type="radio"
                                      name={`payment-${order.token}`}
                                      value="Cash"
                                      checked={(paymentModes[order.token] || order.payment_mode || 'Cash') === 'Cash'}
                                      onChange={(e) => handlePaymentModeChange(order.token, e.target.value)}
                                      style={{ margin: 0 }}
                                    />
                                    Cash
                                  </label>
                                  <label style={{ display: 'flex', alignItems: 'center', gap: '3px' }}>
                                    <input
                                      type="radio"
                                      name={`payment-${order.token}`}
                                      value="Online"
                                      checked={(paymentModes[order.token] || order.payment_mode || 'Cash') === 'Online'}
                                      onChange={(e) => handlePaymentModeChange(order.token, e.target.value)}
                                      style={{ margin: 0 }}
                                    />
                                    Online
                                  </label>
                                </div>
                              ) : ''}</td>
                              <td>{itemIndex === 0 ? (
                                <div style={{ display: 'flex', gap: '5px' }}>
                                  <button
                                    className="btn btn-primary"
                                    onClick={() => handleVerifyOrder(order.token, paymentModes[order.token] || order.payment_mode || 'Cash')}
                                    disabled={verifyingOrder === order.token}
                                    style={{ padding: '2px 8px', fontSize: '12px' }}
                                  >
                                    {verifyingOrder === order.token ? 'Verifying...' : 'Verify'}
                                  </button>
                                  <button
                                    className="btn btn-info"
                                    onClick={() => handlePrintOrder(order)}
                                    style={{ padding: '2px 8px', fontSize: '12px', marginLeft: '5px' }}
                                    title="Print order receipt"
                                  >
                                    Print
                                  </button>
                                  <button
                                    className="btn btn-danger"
                                    onClick={() => handleDeleteOrder(order.token)}
                                    disabled={deletingOrder === order.token}
                                    style={{ padding: '2px 8px', fontSize: '12px' }}
                                    title="Delete order permanently"
                                  >
                                    {deletingOrder === order.token ? 'Deleting...' : 'Delete'}
                                  </button>
                                </div>
                              ) : ''}</td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {(activeView === 'history' && verifiedOrders.length > 0) && (
          <div className="card">
            <div className="card-header">
              <h4 style={{ margin: 0 }}>Verified Orders - History</h4>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ margin: 0 }}>
                <thead>
                  <tr>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Token Number</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Item Name</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Quantity</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Price</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Packing</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Total</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Payment Mode</th>
                    <th style={{ backgroundColor: '#f8f9fa', fontWeight: 'bold' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {verifiedOrders
                    .filter(order => searchToken === '' || order.token.toLowerCase().includes(searchToken.toLowerCase()))
                    .map((order) => {
                    // Safe check for order items
                    if (!order.items || !Array.isArray(order.items)) {
                      console.error('Invalid verified order data:', order);
                      return null;
                    }
                    
                    // Calculate full order total by summing all items including packing
                    const orderTotal = order.items.reduce((sum, item) => {
                      // Safe item validation
                      if (!item || typeof item.price === 'undefined' || typeof item.quantity === 'undefined') {
                        console.error('Invalid verified item data:', item);
                        return sum;
                      }
                      
                      const itemTotal = parseFloat(item.price) * item.quantity;
                      const packingTotal = (item.packing_charges && item.include_packing === 'yes') ? 
                        (parseFloat(item.packing_charges) * item.quantity) : 0;
                      return sum + itemTotal + packingTotal;
                    }, 0);
                    
                    return (
                      <React.Fragment key={order.token}>
                        {order.items.map((item, itemIndex) => {
                          // Safe item validation
                          if (!item || typeof item.price === 'undefined' || typeof item.quantity === 'undefined') {
                            console.error('Invalid verified item in map:', item);
                            return null;
                          }
                          
                          const itemTotal = parseFloat(item.price) * item.quantity;
                          // Safe packing calculation with fallback
                          const packingTotal = (item.packing_charges && item.include_packing === 'yes') ? 
                            (parseFloat(item.packing_charges) * item.quantity) : 0;
                          const itemGrandTotal = itemTotal + packingTotal;
                          
                          return (
                            <tr key={`${order.token}-${itemIndex}`}>
                              <td>{itemIndex === 0 ? order.token : ''}</td>
                              <td>{item.name || 'Unknown'}</td>
                              <td>{item.quantity || 0}</td>
                              <td>₹{itemTotal.toFixed(2)}</td>
                              <td>{packingTotal > 0 ? `₹${packingTotal.toFixed(2)}` : '-'}</td>
                              <td>{itemIndex === 0 ? `₹${orderTotal.toFixed(2)}` : ''}</td>
                              <td>{itemIndex === 0 ? (order.payment_mode || 'N/A') : ''}</td>
                              <td>{itemIndex === 0 ? (
                                <button
                                  className="btn btn-info"
                                  onClick={() => handlePrintOrder(order)}
                                  style={{ padding: '2px 8px', fontSize: '12px' }}
                                  title="Print order receipt"
                                >
                                  Print
                                </button>
                              ) : ''}</td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentVerification;
