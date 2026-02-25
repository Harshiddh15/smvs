import React, { useState, useEffect } from 'react';

const SellerMenu = () => {
  const [menuItems, setMenuItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchMenuItems();
  }, []);

  const fetchMenuItems = async () => {
    try {
      const token = localStorage.getItem('sellerToken');
      const response = await fetch('/api/seller/menu', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch menu items');
      }
      
      const data = await response.json();
      setMenuItems(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="loading">Loading menu items...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <h3>My Menu Items</h3>
        <button className="btn btn-secondary" onClick={fetchMenuItems}>
          Refresh
        </button>
      </div>

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {menuItems.length === 0 ? (
        <div className="loading">
          <p>No menu items assigned to you.</p>
          <p>Please contact the admin to get items assigned.</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Item Name</th>
              <th>Price</th>
              <th>Description</th>
            </tr>
          </thead>
          <tbody>
            {menuItems.map(item => (
              <tr key={item.id}>
                <td style={{ fontWeight: '500' }}>{item.name}</td>
                <td style={{ color: '#28a745', fontWeight: '500' }}>
                  ₹{parseFloat(item.price).toFixed(2)}
                </td>
                <td style={{ color: '#6c757d', fontSize: '14px' }}>
                  {item.description || '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default SellerMenu;
