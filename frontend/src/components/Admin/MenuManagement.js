import React, { useState, useEffect } from 'react';

const MenuManagement = () => {
  const [menuItems, setMenuItems] = useState([]);
  const [sellers, setSellers] = useState([]);
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [userRole, setUserRole] = useState('admin');
  const [selectedCenter, setSelectedCenter] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    price: '',
    description: '',
    is_active: true,
    sellerIds: [],
    centerId: '',
    hasPacking: 'no',
    packingCharges: ''
  });

  useEffect(() => {
    // Get user role from localStorage or admin data
    const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
    setUserRole(adminData.role || 'admin');
    
    fetchMenuItems();
    fetchSellers();
    fetchCenters();
  }, []);

  useEffect(() => {
    // Refetch menu items when center selection changes
    fetchMenuItems();
  }, [selectedCenter]);

  const fetchMenuItems = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      let url = '/api/admin/menu';
      const params = new URLSearchParams();
      
      // Add center filter if selected
      if (selectedCenter) {
        params.append('centerId', selectedCenter);
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await fetch(url, {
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
      console.error('Error fetching menu items:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSellers = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      let url = '/api/admin/sellers';
      const params = new URLSearchParams();
      
      // Filter sellers by center if user is center_admin or if center is selected
      if (userRole === 'center_admin') {
        // Center admin should only see sellers from their own center
        const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
        params.append('centerId', adminData.id);
      } else if (selectedCenter) {
        // Admin can filter by selected center
        params.append('centerId', selectedCenter);
      }
      
      if (params.toString()) {
        url += '?' + params.toString();
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch sellers');
      }
      
      const data = await response.json();
      setSellers(data);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching sellers:', err);
    }
  };

  const fetchCenters = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      const response = await fetch('/api/admin/centers', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch centers');
      }
      
      const data = await response.json();
      setCenters(data);
    } catch (err) {
      console.error('Error fetching centers:', err);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      console.log('FRONTEND - Submitting form:', { editingItem, formData });

      let response;
      if (editingItem) {
        // Update item
        console.log('FRONTEND - Updating item with sellerIds:', formData.sellerIds);
        response = await fetch(`/api/admin/menu/${editingItem.id}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            name: formData.name,
            price: formData.price,
            description: formData.description,
            is_active: formData.is_active,
            sellerIds: formData.sellerIds,
            centerId: formData.centerId || (userRole === 'center_admin' ? null : selectedCenter),
            hasPacking: formData.hasPacking,
            packingCharges: formData.hasPacking === 'yes' ? formData.packingCharges : null
          })
        });
      } else {
        // Add new item
        response = await fetch('/api/admin/menu', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            name: formData.name,
            price: formData.price,
            description: formData.description,
            is_active: formData.is_active,
            sellerIds: formData.sellerIds,
            centerId: formData.centerId || (userRole === 'center_admin' ? null : selectedCenter),
            hasPacking: formData.hasPacking,
            packingCharges: formData.hasPacking === 'yes' ? formData.packingCharges : null
          })
        });
      }

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save menu item');
      }

      console.log('FRONTEND - Item saved successfully, refreshing menu items');
      await fetchMenuItems();
      
      // If editing, refresh the form data to show updated seller assignments
      if (editingItem) {
        console.log('FRONTEND - Refreshing edit form with updated data');
        try {
          const sellerResponse = await fetch(`/api/admin/menu/${editingItem.id}/sellers`, {
            headers: {
              'Authorization': `Bearer ${token}`
            }
          });
          if (sellerResponse.ok) {
            const updatedSellers = await sellerResponse.json();
            setFormData(prev => ({
              ...prev,
              sellerIds: updatedSellers.map(s => s.id)
            }));
            console.log('FRONTEND - Edit form refreshed with new sellerIds:', updatedSellers.map(s => s.id));
          }
        } catch (error) {
          console.error('FRONTEND - Error refreshing seller assignments:', error);
        }
      }
      
      resetForm();
      
    } catch (err) {
      console.error('FRONTEND - Error saving menu item:', err);
      setError('Failed to save menu item');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = async (item) => {
    setEditingItem(item);
    
    // Fetch current seller assignments for this item
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      const response = await fetch(`/api/admin/menu/${item.id}/sellers`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (response.ok) {
        const assignedSellers = await response.json();
        console.log('FRONTEND - Edit item - fetched assigned sellers:', assignedSellers);
        setFormData({
          name: item.name,
          price: item.price,
          description: item.description || '',
          is_active: item.is_active,
          sellerIds: assignedSellers.map(s => s.id),
          hasPacking: item.has_packing || 'no',
          packingCharges: item.packing_charges || ''
        });
        console.log('FRONTEND - Edit item - form data set with sellerIds:', assignedSellers.map(s => s.id));
      } else {
        // Fallback if API fails
        setFormData({
          name: item.name,
          price: item.price,
          description: item.description || '',
          is_active: item.is_active,
          sellerIds: [],
          hasPacking: item.has_packing || 'no',
          packingCharges: item.packing_charges || ''
        });
      }
    } catch (error) {
      console.error('FRONTEND - Error fetching seller assignments:', error);
      // Fallback if API fails
      setFormData({
        name: item.name,
        price: item.price,
        description: item.description || '',
        is_active: item.is_active,
        sellerIds: [],
        hasPacking: item.has_packing || 'no',
        packingCharges: item.packing_charges || ''
      });
    }
    
    setShowAddForm(true);
  };

  const resetForm = () => {
    setFormData({
      name: '',
      price: '',
      description: '',
      is_active: true,
      sellerIds: [],
      centerId: '',
      hasPacking: 'no',
      packingCharges: ''
    });
    setEditingItem(null);
    setShowAddForm(false);
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    
    // Enforce integer-only for price
    if (name === 'price') {
      if (value.includes('.')) {
        return; // Block decimal input
      }
      const intValue = parseInt(value);
      if (isNaN(intValue) || intValue < 0) {
        return; // Block negative and non-numeric values
      }
    }
    
    // Enforce integer-only for packingCharges
    if (name === 'packingCharges') {
      if (value.includes('.')) {
        return; // Block decimal input
      }
      const intValue = parseInt(value);
      if (isNaN(intValue) || intValue < 0) {
        return; // Block negative and non-numeric values
      }
    }
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleDelete = async (item) => {
    if (window.confirm(`Are you sure you want to delete "${item.name}"?`)) {
      try {
        const token = localStorage.getItem('adminToken');
        if (!token) {
          throw new Error('Admin authentication required');
        }

        const response = await fetch(`/api/admin/menu/${item.id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });

        if (!response.ok) {
          throw new Error('Failed to delete menu item');
        }

        await fetchMenuItems();
      } catch (err) {
        console.error('Error deleting menu item:', err);
        setError('Failed to delete menu item');
      }
    }
  };

  const handleSellerChange = (sellerId) => {
    console.log('FRONTEND - Seller change:', sellerId, 'Current sellerIds:', formData.sellerIds);
    setFormData(prev => {
      const newSellerIds = prev.sellerIds.includes(sellerId)
        ? prev.sellerIds.filter(id => id !== sellerId)
        : [...prev.sellerIds, sellerId];
      console.log('FRONTEND - New sellerIds:', newSellerIds);
      return {
        ...prev,
        sellerIds: newSellerIds
      };
    });
  };

  if (loading) {
    return <div className="loading">Loading menu items...</div>;
  }

  return (
    <div>
      <div className="section-header">
        <h2>Menu Management</h2>
        <button className="btn btn-primary" onClick={() => setShowAddForm(true)}>
          Add Menu Item
        </button>
      </div>

      {/* Center Filter - Only show for admin users */}
      {userRole === 'admin' && (
        <div className="filter-section" style={{ marginBottom: '20px', padding: '15px', backgroundColor: '#f8f9fa', borderRadius: '5px' }}>
          <label style={{ marginRight: '10px', fontWeight: '500' }}>Filter by Center:</label>
          <select 
            value={selectedCenter} 
            onChange={(e) => setSelectedCenter(e.target.value)}
            style={{ padding: '5px 10px', borderRadius: '3px', border: '1px solid #ddd' }}
          >
            <option value="">All Centers</option>
            {centers.map(center => (
              <option key={center.id} value={center.id}>{center.name}</option>
            ))}
          </select>
        </div>
      )}

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      {showAddForm && (
        <div className="card" style={{ marginBottom: '20px' }}>
          <div className="card-header">
            <h3>{editingItem ? 'Edit Item' : 'Add New Item'}</h3>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="name">Item Name</label>
              <input
                type="text"
                id="name"
                name="name"
                className="form-control"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="price">Price (₹)</label>
              <input
                type="number"
                id="price"
                name="price"
                className="form-control"
                value={formData.price}
                onChange={handleChange}
                step="1"
                min="0"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="description">Description</label>
              <textarea
                id="description"
                name="description"
                className="form-control"
                value={formData.description}
                onChange={handleChange}
                rows="3"
              />
            </div>

            <div className="form-group">
              <label>Packing Charges</label>
              <div style={{ display: 'flex', gap: '20px', marginBottom: '10px' }}>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="hasPacking"
                    value="no"
                    checked={formData.hasPacking === 'no'}
                    onChange={handleChange}
                    style={{ marginRight: '8px' }}
                  />
                  No
                </label>
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="radio"
                    name="hasPacking"
                    value="yes"
                    checked={formData.hasPacking === 'yes'}
                    onChange={handleChange}
                    style={{ marginRight: '8px' }}
                  />
                  Yes
                </label>
              </div>
              
              {formData.hasPacking === 'yes' && (
                <div style={{ marginLeft: '20px', marginTop: '10px' }}>
                  <label htmlFor="packingCharges">Packing Price (₹)</label>
                  <input
                    type="number"
                    id="packingCharges"
                    name="packingCharges"
                    className="form-control"
                    value={formData.packingCharges}
                    onChange={handleChange}
                    step="1"
                    min="0"
                    placeholder="Enter packing charges"
                    style={{ width: '200px' }}
                    required={formData.hasPacking === 'yes'}
                  />
                </div>
              )}
            </div>

            {!editingItem && (
              <div className="form-group">
                <label>Assign to Sellers</label>
                {sellers.map(seller => (
                  <div key={seller.id} style={{ marginBottom: '5px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formData.sellerIds.includes(seller.id)}
                        onChange={() => handleSellerChange(seller.id)}
                        style={{ marginRight: '8px' }}
                      />
                      {seller.name}
                    </label>
                  </div>
                ))}
              </div>
            )}

            {editingItem && (
              <div className="form-group">
                <label>Assign to Sellers</label>
                {sellers.map(seller => (
                  <div key={seller.id} style={{ marginBottom: '5px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={formData.sellerIds.includes(seller.id)}
                        onChange={() => handleSellerChange(seller.id)}
                        style={{ marginRight: '8px' }}
                      />
                      {seller.name}
                    </label>
                  </div>
                ))}
              </div>
            )}

            {editingItem && (
              <div className="form-group">
                <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleChange}
                    style={{ marginRight: '8px' }}
                  />
                  Active
                </label>
              </div>
            )}

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Saving...' : (editingItem ? 'Update' : 'Add')}
              </button>
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {menuItems.length === 0 ? (
        <div className="loading">No menu items found</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Price</th>
              <th>Description</th>
              <th>Packing Charges</th>
              <th>Center</th>
              <th>Status</th>
              <th>Sellers</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {menuItems.map(item => (
              <tr key={item.id}>
                <td style={{ fontWeight: '500' }}>{item.name}</td>
                <td>₹{parseInt(item.price).toFixed(2)}</td>
                <td>{item.description || '-'}</td>
                <td>
                  {item.has_packing === 'yes' && item.packing_charges ? 
                    `₹${parseInt(item.packing_charges).toFixed(2)}` : 
                    '-'
                  }
                </td>
                <td>{item.center_name || '-'}</td>
                <td>
                  <span className={`status-badge ${item.is_active ? 'status-verified' : 'status-pending'}`}>
                    {item.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>{item.sellers || '-'}</td>
                <td>
                  <button
                    className="btn btn-warning"
                    onClick={() => handleEdit(item)}
                    style={{ marginRight: '5px' }}
                  >
                    Edit
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={() => handleDelete(item)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default MenuManagement;
