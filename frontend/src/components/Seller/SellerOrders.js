import React, { useState, useEffect } from 'react';

const SellerOrders = () => {
  // Add mobile responsive styles
  useEffect(() => {
    const style = document.createElement('style');
    style.textContent = `
      .action-column-container {
        display: flex;
        align-items: center;
        gap: 8px;
        flex-wrap: wrap;
      }
      
      .item-action-group {
        display: flex;
        align-items: center;
        gap: 4px;
        background-color: #f8f9fa;
        padding: 2px 6px;
        border-radius: 3px;
        border: 1px solid #dee2e6;
        font-size: 11px;
        white-space: nowrap;
        flex-shrink: 0;
      }
      
      @media (max-width: 768px) {
        .action-column-container {
          flex-wrap: nowrap;
          gap: 4px;
          overflow-x: auto;
          padding: 2px 0;
        }
        
        .item-action-group {
          padding: 1px 4px;
          font-size: 10px;
          min-width: fit-content;
        }
      }
    `;
    document.head.appendChild(style);
    
    return () => {
      document.head.removeChild(style);
    };
  }, []);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [verifying, setVerifying] = useState(null);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [activeTab, setActiveTab] = useState('pending'); // 'pending' or 'history'
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingItem, setUpdatingItem] = useState(null);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [tempQuantityChanges, setTempQuantityChanges] = useState({}); // Store temporary changes per order-item

  useEffect(() => {
    fetchOrders();
  }, []);

  useEffect(() => {
    if (activeTab === 'pending') {
      fetchOrders(); // Refresh all orders when switching to pending tab
    } else {
      // Clear temporary changes when switching to history
      setTempQuantityChanges({});
    }
  }, [activeTab]);

  useEffect(() => {
    if (activeTab === 'history') {
      fetchHistoryForDate(selectedDate);
    }
  }, [selectedDate, activeTab]);

  const fetchOrders = async () => {
    try {
      const token = localStorage.getItem('sellerToken');
      const response = await fetch('/api/seller/orders', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch orders');
      }
      
      const data = await response.json();
      
      // Group orders by token
      const groupedOrders = {};
      data.forEach(item => {
        if (!groupedOrders[item.token]) {
          groupedOrders[item.token] = {
            token: item.token,
            created_at: item.created_at,
            items: [],
            status: item.seller_status,
            order_status: item.order_status
          };
        }
        groupedOrders[item.token].items.push({
          order_item_id: item.order_item_id,
          name: item.item_name,
          quantity: item.quantity,
          price: item.price,
          total_price: item.total_price
        });
      });
      
      setOrders(Object.values(groupedOrders));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchHistoryForDate = async (date) => {
    try {
      const token = localStorage.getItem('sellerToken');
      console.log('Fetching history for date:', date);
      
      // Use existing orders endpoint and filter by date on client side
      const response = await fetch('/api/seller/orders', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      console.log('History response status:', response.status);
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to fetch orders');
      }
      
      const data = await response.json();
      console.log('All orders data received:', data);
      
      // Fix: Proper date comparison without timezone issues
      const filteredOrders = data.filter(item => {
        // Get the order date in YYYY-MM-DD format
        const orderDateObj = new Date(item.created_at);
        const orderDate = orderDateObj.getFullYear() + '-' + 
                         String(orderDateObj.getMonth() + 1).padStart(2, '0') + '-' + 
                         String(orderDateObj.getDate()).padStart(2, '0');
        
        console.log(`Comparing: Order date ${orderDate} with selected date ${date}`);
        
        const isVerified = item.seller_status === 'verified' || item.order_status === 'completed';
        return orderDate === date && isVerified;
      });
      
      console.log('Filtered history orders for date', date, ':', filteredOrders);
      
      // Group filtered orders by token
      const groupedOrders = {};
      filteredOrders.forEach(item => {
        if (!groupedOrders[item.token]) {
          groupedOrders[item.token] = {
            token: item.token,
            created_at: item.created_at,
            items: [],
            status: 'verified',
            order_status: 'completed'
          };
        }
        groupedOrders[item.token].items.push({
          order_item_id: item.order_item_id,
          name: item.item_name,
          quantity: item.quantity,
          price: item.price,
          total_price: item.total_price
        });
      });
      
      console.log('Grouped history orders:', Object.values(groupedOrders));
      
      // IMPORTANT: Replace orders completely when fetching history (don't merge with existing)
      setOrders(Object.values(groupedOrders));
    } catch (err) {
      console.error('History fetch error:', err);
      setError(err.message || 'Failed to fetch history');
    }
  };

  const clearHistory = async () => {
    try {
      // Clear only verified orders from UI state
      setOrders(prevOrders => prevOrders.filter(order => order.status === 'pending'));
      setError('');
      
      // Optional: Show success message
      console.log('History cleared successfully');
    } catch (err) {
      setError('Failed to clear history');
    }
  };

  const updateQuantityTemp = (token, itemName, currentQuantity, change) => {
    const itemKey = `${token}-${itemName}`;
    const currentTemp = tempQuantityChanges[itemKey] || currentQuantity;
    const newQuantity = Math.max(1, currentTemp + change);
    
    if (newQuantity !== currentTemp) {
      setTempQuantityChanges(prev => ({
        ...prev,
        [itemKey]: newQuantity
      }));
    }
  };

  const deleteItemTemp = (token, orderItemId, itemName) => {
    if (!window.confirm('Are you sure you want to delete this item from order?')) {
      return;
    }

    console.log('Delete button clicked - token:', token, 'orderItemId:', orderItemId, 'itemName:', itemName);

    // Immediately delete the item via API
    deleteItemImmediate(token, orderItemId, itemName);
  };

  const deleteItemImmediate = async (token, orderItemId, itemName) => {
    setUpdatingItem(`${token}-${itemName}`);
    setError('');

    try {
      const sellerToken = localStorage.getItem('sellerToken');
      console.log('DELETE DEBUG - Starting deletion:');
      console.log('- orderItemId:', orderItemId);
      console.log('- itemName:', itemName);
      console.log('- token:', token);
      console.log('- sellerToken exists:', !!sellerToken);
      
      if (!orderItemId) {
        throw new Error('Order Item ID is missing');
      }

      const apiUrl = `/api/seller/order-items/${orderItemId}`;
      console.log('DELETE DEBUG - API URL:', apiUrl);
      
      const response = await fetch(apiUrl, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${sellerToken}`,
          'Content-Type': 'application/json'
        }
      });

      console.log('DELETE DEBUG - Response status:', response.status);
      console.log('DELETE DEBUG - Response headers:', response.headers);

      // Get response text first to debug
      const responseText = await response.text();
      console.log('DELETE DEBUG - Raw response:', responseText);

      if (!response.ok) {
        let errorData;
        try {
          errorData = JSON.parse(responseText);
        } catch (parseError) {
          console.error('DELETE DEBUG - Failed to parse error response as JSON:', parseError);
          throw new Error(`Server returned non-JSON response: ${responseText.substring(0, 200)}`);
        }
        throw new Error(errorData.error || `Failed to delete item (${response.status})`);
      }

      let result;
      try {
        result = JSON.parse(responseText);
      } catch (parseError) {
        console.error('DELETE DEBUG - Failed to parse success response as JSON:', parseError);
        throw new Error(`Invalid JSON response from server: ${responseText.substring(0, 200)}`);
      }

      console.log('DELETE DEBUG - Parsed result:', result);

      if (result.success) {
        console.log('DELETE DEBUG - Item deleted successfully, refreshing orders...');
        // Refresh orders to get updated data
        await fetchOrders();
      } else {
        throw new Error(result.error || 'Delete operation failed');
      }
      
    } catch (err) {
      console.error('DELETE DEBUG - Error in deleteItemImmediate:', err);
      setError(err.message);
    } finally {
      setUpdatingItem(null);
    }
  };

  const getEffectiveQuantity = (token, itemName, originalQuantity) => {
    const itemKey = `${token}-${itemName}`;
    const tempValue = tempQuantityChanges[itemKey];
    return tempValue !== undefined ? tempValue : originalQuantity;
  };

  const isMarkedForDeletion = (token, itemName) => {
    const itemKey = `${token}-${itemName}`;
    return tempQuantityChanges[itemKey] === 0;
  };

  const updateQuantity = async (token, itemName, newQuantity) => {
    // Validate quantity - minimum 1
    if (newQuantity < 1) {
      setError('Quantity cannot be less than 1');
      return;
    }
    
    setUpdatingItem(`${token}-${itemName}`);
    setError('');

    try {
      const sellerToken = localStorage.getItem('sellerToken');
      const response = await fetch(`/api/seller/orders/${token}/items/${encodeURIComponent(itemName)}/quantity`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${sellerToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ quantity: newQuantity })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update quantity');
      }

      const result = await response.json();
      console.log('Quantity update result:', result);

      // Show success message for item removal
      if (result.itemRemoved) {
        console.log('Item removed from order:', itemName);
      }

      // Refresh orders to get updated data
      await fetchOrders();
      
    } catch (err) {
      console.error('Quantity update error:', err);
      setError(err.message);
    } finally {
      setUpdatingItem(null);
    }
  };

  const handleQuantityChange = (token, itemName, currentQuantity, change) => {
    // Use temporary state only - no immediate API calls
    updateQuantityTemp(token, itemName, currentQuantity, change);
  };

  const verifyOrder = async (token) => {
    setVerifying(token);
    setError('');

    try {
      const sellerToken = localStorage.getItem('sellerToken');
      
      // Collect all quantity changes for this order
      const orderChanges = [];
      const order = orders.find(o => o.token === token);
      
      if (order) {
        for (const item of order.items) {
          const effectiveQuantity = getEffectiveQuantity(token, item.name, item.quantity);
          const isDeleted = isMarkedForDeletion(token, item.name);
          
          // Only include items that have changes
          if (effectiveQuantity !== item.quantity || isDeleted) {
            orderChanges.push({
              itemName: item.name,
              quantity: isDeleted ? 0 : effectiveQuantity
            });
          }
        }
      }

      // Apply all changes in a single API call
      const response = await fetch(`/api/seller/orders/${token}/verify-with-changes`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${sellerToken}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ 
          changes: orderChanges
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to verify order');
      }

      const result = await response.json();
      console.log('Order verification with changes result:', result);

      // Clear temporary changes for this order
      setTempQuantityChanges(prev => {
        const newChanges = { ...prev };
        Object.keys(newChanges).forEach(key => {
          if (key.startsWith(`${token}-`)) {
            delete newChanges[key];
          }
        });
        return newChanges;
      });

      // Refresh orders to get updated data
      await fetchOrders();
      setSelectedOrder(null); // Go back to list after verification
      
    } catch (err) {
      console.error('Order verification error:', err);
      setError(err.message);
    } finally {
      setVerifying(null);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'pending':
        return 'status-pending';
      case 'verified':
        return 'status-verified';
      default:
        return 'status-pending';
    }
  };

  const pendingOrders = orders
    .filter(order => order.status === 'pending')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at)); // Oldest first
  
  const historyOrders = orders
    .filter(order => order.status === 'verified')
    .sort((a, b) => new Date(b.created_at) - new Date(a.created_at)); // Newest first

  // Filter orders based on search query
  const filterOrders = (orders) => {
    if (!searchQuery.trim()) {
      return orders;
    }
    return orders.filter(order => 
      order.token.toLowerCase().includes(searchQuery.toLowerCase())
    );
  };

  const filteredPendingOrders = filterOrders(pendingOrders);
  const filteredHistoryOrders = filterOrders(historyOrders);

  const OrderList = ({ orders, showHistory = false }) => {
    if (orders.length === 0) {
      return (
        <div className="loading">
          {showHistory ? 'No verified orders found' : 'No pending orders found'}
        </div>
      );
    }

    return (
      <div className="card">
        <table className="table">
          <thead>
            <tr>
              <th>Token Number</th>
              <th>Items</th>
              <th>Order Date / Time</th>
              <th>{showHistory ? 'Order Status' : 'Action'}</th>
            </tr>
          </thead>
          <tbody>
            {orders.map(order => (
              <tr 
                key={order.token} 
                style={{ cursor: !showHistory ? 'pointer' : 'default', '&:hover': { backgroundColor: '#f8f9fa' } }}
              >
                <td style={{ fontWeight: '500', color: '#007bff' }}>{order.token}</td>
                <td>
                  {order.items.map((item, index) => (
                    <span key={index} style={{ 
                      display: 'inline-block', 
                      backgroundColor: '#f8f9fa', 
                      padding: '2px 6px', 
                      borderRadius: '3px', 
                      fontSize: '11px',
                      border: '1px solid #dee2e6',
                      whiteSpace: 'nowrap',
                      marginRight: '4px'
                    }}>
                      {item.name} x{item.quantity}
                    </span>
                  ))}
                </td>
                <td>{new Date(order.created_at).toLocaleString()}</td>
                <td>
                  {showHistory ? (
                    <span className={`status-badge ${getStatusBadgeClass(order.status)}`}>
                      {order.status}
                    </span>
                  ) : order.status === 'pending' ? (
                    <div className="action-column-container">
                      {order.items.map((item, itemIndex) => (
                        <div key={itemIndex} className="item-action-group">
                          <span style={{ marginRight: '4px' }}>{item.name}</span>
                          {(() => {
                            const effectiveQuantity = getEffectiveQuantity(order.token, item.name, item.quantity);
                            const isDeleted = isMarkedForDeletion(order.token, item.name);
                            
                            if (isDeleted) {
                              return (
                                <span style={{ 
                                  color: '#dc3545',
                                  fontWeight: 'bold',
                                  fontSize: '11px',
                                  padding: '2px 6px',
                                  borderRadius: '3px',
                                  border: '1px solid #dc3545',
                                  backgroundColor: '#f8d7da'
                                }}>
                                  Deleted
                                </span>
                              );
                            }
                            
                            return effectiveQuantity > 1 ? (
                              <button
                                className="btn btn-secondary"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  updateQuantityTemp(order.token, item.name, item.quantity, -1);
                                }}
                                disabled={updatingItem === `${order.token}-${item.name}`}
                                style={{ 
                                  padding: '1px 4px', 
                                  fontSize: '10px', 
                                  minWidth: '20px',
                                  height: '20px',
                                  lineHeight: '1',
                                  cursor: 'pointer'
                                }}
                                title="Decrease quantity"
                              >
                                -
                              </button>
                            ) : (
                              <button
                                className="btn btn-danger"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  deleteItemTemp(order.token, item.order_item_id, item.name);
                                }}
                                disabled={updatingItem === `${order.token}-${item.name}`}
                                style={{ 
                                  padding: '1px 4px', 
                                  fontSize: '10px', 
                                  minWidth: '40px',
                                  height: '20px',
                                  lineHeight: '1',
                                  cursor: 'pointer',
                                  backgroundColor: '#dc3545',
                                  borderColor: '#dc3545'
                                }}
                                title="Delete item"
                              >
                                Delete
                              </button>
                            );
                          })()}
                          <span style={{ 
                            minWidth: '25px', 
                            textAlign: 'center',
                            fontWeight: 'bold',
                            fontSize: '11px'
                          }}>
                            {(() => {
                              const effectiveQuantity = getEffectiveQuantity(order.token, item.name, item.quantity);
                              const isDeleted = isMarkedForDeletion(order.token, item.name);
                              if (isDeleted) return '0';
                              return updatingItem === `${order.token}-${item.name}` ? '...' : effectiveQuantity;
                            })()}
                          </span>
                          <button
                            className="btn btn-secondary"
                            onClick={(e) => {
                              e.stopPropagation();
                              updateQuantityTemp(order.token, item.name, item.quantity, 1);
                            }}
                            disabled={updatingItem === `${order.token}-${item.name}` || isMarkedForDeletion(order.token, item.name)}
                            style={{ 
                              padding: '1px 4px', 
                              fontSize: '10px', 
                              minWidth: '20px',
                              height: '20px',
                              lineHeight: '1',
                              cursor: 'pointer'
                            }}
                            title="Increase quantity"
                          >
                            +
                          </button>
                        </div>
                      ))}
                      <button
                        className="btn btn-success"
                        onClick={(e) => {
                          e.stopPropagation();
                          verifyOrder(order.token);
                        }}
                        disabled={verifying === order.token}
                        style={{ fontSize: '12px', padding: '4px 12px' }}
                      >
                        {verifying === order.token ? '...' : 'Verify'}
                      </button>
                    </div>
                  ) : (
                    <span className={`status-badge ${getStatusBadgeClass(order.status)}`}>
                      {order.status}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const OrderDetails = ({ order }) => {
    const orderTotal = order.items.reduce((sum, item) => sum + parseFloat(item.total_price), 0);

    return (
      <div>
        <div className="card">
          <div className="card-header">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h4 style={{ margin: 0 }}>Order Details: {order.token}</h4>
                <p style={{ margin: '5px 0 0 0', color: '#6c757d', fontSize: '14px' }}>
                  {new Date(order.created_at).toLocaleString()}
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className={`status-badge ${getStatusBadgeClass(order.status)}`}>
                  {order.status}
                </span>
                <button 
                  className="btn btn-secondary" 
                  onClick={() => setSelectedOrder(null)}
                >
                  ← Back to List
                </button>
              </div>
            </div>
          </div>
          
          <table className="table" style={{ margin: 0 }}>
            <thead>
              <tr>
                <th>Item</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {order.items.map((item, index) => (
                <tr key={index}>
                  <td>{item.name}</td>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {(() => {
                        const effectiveQuantity = getEffectiveQuantity(order.token, item.name, item.quantity);
                        const isDeleted = isMarkedForDeletion(order.token, item.name);
                        
                        if (isDeleted) {
                          return (
                            <span style={{ 
                              color: '#dc3545',
                              fontWeight: 'bold',
                              fontSize: '12px',
                              padding: '4px 8px',
                              borderRadius: '4px',
                              border: '1px solid #dc3545',
                              backgroundColor: '#f8d7da'
                            }}>
                              Deleted
                            </span>
                          );
                        }
                        
                        return effectiveQuantity > 1 ? (
                          <button
                            className="btn btn-secondary"
                            onClick={() => updateQuantityTemp(order.token, item.name, item.quantity, -1)}
                            disabled={updatingItem === `${order.token}-${item.name}`}
                            style={{ 
                              padding: '2px 6px', 
                              fontSize: '12px', 
                              minWidth: '30px',
                              cursor: 'pointer'
                            }}
                            title="Decrease quantity"
                          >
                            -
                          </button>
                        ) : (
                          <button
                            className="btn btn-danger"
                            onClick={() => deleteItemTemp(order.token, item.order_item_id, item.name)}
                            disabled={updatingItem === `${order.token}-${item.name}`}
                            style={{ 
                              padding: '2px 6px', 
                              fontSize: '12px', 
                              minWidth: '50px',
                              cursor: 'pointer',
                              backgroundColor: '#dc3545',
                              borderColor: '#dc3545'
                            }}
                            title="Delete item"
                          >
                            Delete
                          </button>
                        );
                      })()}
                      <span style={{ 
                        minWidth: '40px', 
                        textAlign: 'center',
                        fontWeight: 'bold',
                        fontSize: '14px'
                      }}>
                        {(() => {
                          const effectiveQuantity = getEffectiveQuantity(order.token, item.name, item.quantity);
                          const isDeleted = isMarkedForDeletion(order.token, item.name);
                          if (isDeleted) return '0';
                          return updatingItem === `${order.token}-${item.name}` ? '...' : effectiveQuantity;
                        })()}
                      </span>
                      <button
                        className="btn btn-secondary"
                        onClick={() => updateQuantityTemp(order.token, item.name, item.quantity, 1)}
                        disabled={updatingItem === `${order.token}-${item.name}` || isMarkedForDeletion(order.token, item.name)}
                        style={{ 
                          padding: '2px 6px', 
                          fontSize: '12px', 
                          minWidth: '30px',
                          cursor: 'pointer'
                        }}
                        title="Increase quantity"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td>₹{parseFloat(item.price).toFixed(2)}</td>
                  <td>₹{(parseFloat(item.price) * item.quantity).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan="3" style={{ textAlign: 'right', fontWeight: 'bold' }}>
                  Order Total:
                </td>
                <td style={{ fontWeight: 'bold', color: '#28a745' }}>
                  ₹{orderTotal.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
          
          {order.status === 'pending' && (
            <div style={{ padding: '20px', textAlign: 'center', borderTop: '1px solid #e9ecef' }}>
              <button
                className="btn btn-success"
                onClick={() => verifyOrder(order.token)}
                disabled={verifying === order.token}
                style={{ fontSize: '16px', padding: '12px 30px' }}
              >
                {verifying === order.token ? 'Verifying...' : '✓ Verify Order'}
              </button>
            </div>
          )}
          
          {order.status === 'verified' && (
            <div style={{ padding: '20px', backgroundColor: '#d4edda', textAlign: 'center' }}>
              <p style={{ margin: 0, color: '#155724', fontSize: '16px' }}>
                ✓ Order verified and completed
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading) {
    return <div className="loading">Loading orders...</div>;
  }

  if (selectedOrder) {
    return <OrderDetails order={selectedOrder} />;
  }

  return (
    <div className="seller-orders">
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3>My Orders</h3>
        <button className="btn btn-secondary" onClick={fetchOrders}>
          Refresh
        </button>
      </div>

      {/* Search Bar */}
      <div style={{ marginBottom: '20px' }}>
        <input
          type="text"
          placeholder="Search by Token Number"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{
            width: '100%',
            padding: '12px',
            fontSize: '14px',
            border: '1px solid #ddd',
            borderRadius: '6px',
            outline: 'none'
          }}
        />
      </div>

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {/* Date Picker for History Tab */}
      {activeTab === 'history' && (
        <div style={{ marginBottom: '20px' }}>
          <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>
            Select Date:
          </label>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            style={{
              padding: '8px 12px',
              fontSize: '14px',
              border: '1px solid #ddd',
              borderRadius: '6px',
              outline: 'none'
            }}
          />
        </div>
      )}

      <div style={{ borderBottom: '1px solid #e9ecef', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '10px' }}>
          <button
            className={`btn ${activeTab === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('pending')}
          >
            Pending Orders ({filteredPendingOrders.length})
          </button>
          <button
            className={`btn ${activeTab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setActiveTab('history')}
          >
            Order History ({filteredHistoryOrders.length})
          </button>
          {activeTab === 'history' && (
            <button
              className="btn btn-secondary"
              onClick={clearHistory}
              style={{ fontSize: '12px' }}
            >
              Clear History
            </button>
          )}
        </div>
      </div>

      {activeTab === 'pending' ? (
        <OrderList orders={filteredPendingOrders} />
      ) : (
        <OrderList orders={filteredHistoryOrders} showHistory={true} />
      )}
    </div>
  );
};

export default SellerOrders;
