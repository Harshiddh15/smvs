import React, { useState, useEffect } from 'react';

const SellerManagement = () => {
  const [sellers, setSellers] = useState([]);
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [userRole, setUserRole] = useState('admin');
  const [selectedCenter, setSelectedCenter] = useState('');
  const [togglingSeller, setTogglingSeller] = useState(null);
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    name: '',
    centerId: ''
  });

  useEffect(() => {
    // Get user role from localStorage or admin data
    const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
    setUserRole(adminData.role || 'admin');
    
    fetchSellers();
    fetchCenters();
  }, []);

  useEffect(() => {
    // Refetch sellers when center selection changes
    fetchSellers();
  }, [selectedCenter]);

  const fetchSellers = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      let url = '/api/admin/sellers';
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
        throw new Error('Failed to fetch sellers');
      }
      
      const data = await response.json();
      setSellers(data);
    } catch (err) {
      setError(err.message);
      console.error('Error fetching sellers:', err);
    } finally {
      setLoading(false);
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

      const response = await fetch('/api/admin/sellers', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
        username: formData.username,
        password: formData.password,
        name: formData.name,
        centerId: formData.centerId || (userRole === 'center_admin' ? null : selectedCenter)
      })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to create seller');
      }

      await fetchSellers();
      resetForm();
      
    } catch (err) {
      console.error('Error creating seller:', err);
      setError('Failed to create seller');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({
      username: '',
      password: '',
      name: '',
      centerId: ''
    });
    setShowAddForm(false);
  };

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const toggleSellerStatus = async (sellerId, currentStatus) => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      setTogglingSeller(sellerId);
      setError('');

      const response = await fetch(`/api/admin/sellers/${sellerId}/toggle`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to update seller status');
      }

      // Show success message briefly
      setError('Seller status updated successfully!');
      setTimeout(() => setError(''), 2000);
      
      await fetchSellers();
    } catch (err) {
      setError(err.message);
    } finally {
      setTogglingSeller(null);
    }
  };

  const handleDelete = async (seller) => {
    if (window.confirm(`Are you sure you want to delete seller "${seller.name}"?`)) {
      try {
        const token = localStorage.getItem('adminToken');
        if (!token) {
          throw new Error('Admin authentication required');
        }

        const response = await fetch(`/api/admin/sellers/${seller.id}`, {
          method: 'DELETE',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          }
        });

        if (!response.ok) {
          const errorData = await response.json();
          throw new Error(errorData.error || 'Failed to delete seller');
        }

        await fetchSellers();
      } catch (err) {
        setError('Failed to delete seller');
      }
    }
  };

  if (loading) {
    return <div className="loading">Loading sellers...</div>;
  }

  return (
    <div>
      <div className="section-header">
        <h2>Seller Management</h2>
        <button className="btn btn-primary" onClick={() => setShowAddForm(true)}>
          Add New Seller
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
            <h3>Add New Seller</h3>
          </div>
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label htmlFor="name">Seller Name</label>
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
              <label htmlFor="username">Username</label>
              <input
                type="text"
                id="username"
                name="username"
                className="form-control"
                value={formData.username}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                className="form-control"
                value={formData.password}
                onChange={handleChange}
                required
              />
            </div>

            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="btn btn-primary" disabled={loading}>
                {loading ? 'Creating...' : 'Create Seller'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={resetForm}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {sellers.length === 0 ? (
        <div className="loading">No sellers found</div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Username</th>
              <th>Center</th>
              <th>Status</th>
              <th>Created At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sellers.map(seller => (
              <tr key={seller.id}>
                <td style={{ fontWeight: '500' }}>{seller.name}</td>
                <td>{seller.username}</td>
                <td>{seller.center_name || '-'}</td>
                <td>
                  <span className={`status-badge ${seller.is_active ? 'status-verified' : 'status-pending'}`}>
                    {seller.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>{new Date(seller.created_at).toLocaleDateString()}</td>
                <td>
                  <button
                    className={`btn ${seller.is_active ? 'btn-warning' : 'btn-success'}`}
                    onClick={() => toggleSellerStatus(seller.id, seller.is_active)}
                    style={{ marginRight: '5px' }}
                    disabled={togglingSeller === seller.id}
                  >
                    {togglingSeller === seller.id 
                      ? 'Updating...' 
                      : (seller.is_active ? 'Deactivate' : 'Activate')
                    }
                  </button>
                  <button
                    className="btn btn-danger"
                    onClick={() => handleDelete(seller)}
                    disabled={togglingSeller === seller.id}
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

export default SellerManagement;
