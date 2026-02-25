import React, { useState, useEffect } from 'react';

const PaymentAdminManagement = () => {
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    password: '',
    is_active: true
  });
  const [paymentAdmins, setPaymentAdmins] = useState([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [adminData, setAdminData] = useState(null);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingId, setEditingId] = useState(null);

  useEffect(() => {
    // Get admin data from localStorage
    const storedAdminData = localStorage.getItem('adminData');
    if (storedAdminData) {
      setAdminData(JSON.parse(storedAdminData));
    }
    
    fetchPaymentAdmins();
  }, []);

  const fetchPaymentAdmins = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch('/api/admin/payment-admins', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setPaymentAdmins(data);
      }
    } catch (error) {
      console.error('Error fetching payment admins:', error);
    }
  };

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch('/api/admin/payment-admins', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('Payment admin created successfully!');
        setFormData({
          name: '',
          username: '',
          password: '',
          is_active: true
        });
        fetchPaymentAdmins(); // Refresh the list
      } else {
        setMessage(data.error || 'Failed to create payment admin');
      }
    } catch (error) {
      setMessage('Error creating payment admin: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this payment admin?')) {
      return;
    }

    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`/api/admin/payment-admins/${id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.ok) {
        setMessage('Payment admin deleted successfully!');
        fetchPaymentAdmins();
      } else {
        const data = await response.json();
        setMessage(data.error || 'Failed to delete payment admin');
      }
    } catch (error) {
      setMessage('Error deleting payment admin: ' + error.message);
    }
  };

  const handleEdit = (admin) => {
    // Populate form with admin data for editing
    setFormData({
      name: admin.name,
      username: admin.username,
      password: '', // Don't pre-fill password for security
      is_active: admin.is_active
    });
    setShowCreateForm(true); // Show the form
    setEditingId(admin.id); // Track which admin is being edited
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`/api/admin/payment-admins/${editingId}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      const data = await response.json();

      if (response.ok) {
        setMessage('Payment admin updated successfully!');
        setFormData({
          name: '',
          username: '',
          password: '',
          is_active: true
        });
        setEditingId(null); // Clear editing state
        setShowCreateForm(false); // Hide form
        fetchPaymentAdmins(); // Refresh list
      } else {
        setMessage(data.error || 'Failed to update payment admin');
      }
    } catch (error) {
      setMessage('Error updating payment admin: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '1rem 2px 1rem 2px' }}>
      {/* Button to toggle create form */}
      <div style={{ marginBottom: '2rem' }}>
        <button
          className="btn btn-primary"
          onClick={() => setShowCreateForm(!showCreateForm)}
          style={{
            padding: '0.75rem 1.5rem',
            fontSize: '1rem',
            borderRadius: '4px',
            border: 'none',
            cursor: 'pointer'
          }}
        >
          {showCreateForm ? 'Hide Create Form' : 'Create New Payment Admin'}
        </button>
      </div>

      {/* Create Form - Show/Hide based on state */}
      {showCreateForm && (
        <div style={{ background: '#f8f9fa', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)', marginBottom: '2rem' }}>
          <h3>Create Payment Admin</h3>
          
          {message && (
            <div style={{ 
              padding: '0.75rem', 
              borderRadius: '4px', 
              marginBottom: '1rem',
              backgroundColor: message.includes('success') ? '#d4edda' : '#f8d7da',
              color: message.includes('success') ? '#155724' : '#721c24',
              border: `1px solid ${message.includes('success') ? '#c3e6cb' : '#f5c6cb'}`
            }}>
              {message}
            </div>
          )}

          <form onSubmit={editingId ? handleUpdate : handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label htmlFor="name" style={{ fontWeight: '600', color: '#333' }}>Name:</label>
              <input
                type="text"
                id="name"
                name="name"
                value={formData.name}
                onChange={handleChange}
                required
                style={{ padding: '0.75rem', border: '1px solid #ddd', borderRadius: '4px', fontSize: '1rem' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label htmlFor="username" style={{ fontWeight: '600', color: '#333' }}>Username:</label>
              <input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                required
                style={{ padding: '0.75rem', border: '1px solid #ddd', borderRadius: '4px', fontSize: '1rem' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label htmlFor="password" style={{ fontWeight: '600', color: '#333' }}>Password:</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                style={{ padding: '0.75rem', border: '1px solid #ddd', borderRadius: '4px', fontSize: '1rem' }}
              />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <input
                  type="checkbox"
                  name="is_active"
                  checked={formData.is_active}
                  onChange={handleChange}
                />
                Active
              </label>
            </div>

            <button 
              type="submit" 
              disabled={loading} 
              className="btn btn-primary"
              style={{ 
                padding: '0.75rem 1.5rem',
                border: 'none',
                borderRadius: '4px',
                cursor: loading ? 'not-allowed' : 'pointer',
                fontSize: '1rem',
                backgroundColor: loading ? '#6c757d' : '#007bff',
                color: 'white',
                opacity: loading ? 0.6 : 1
              }}
            >
              {loading ? (editingId ? 'Updating...' : 'Creating...') : (editingId ? 'Update Payment Admin' : 'Create Payment Admin')}
            </button>
          </form>
        </div>
      )}

      {/* Payment Admins List */}
      <div style={{ background: '#f8f9fa', padding: '1.5rem', borderRadius: '8px', boxShadow: '0 2px 4px rgba(0,0,0,0.1)' }}>
        <h3>Payment Admins</h3>
        
        {paymentAdmins.length === 0 ? (
          <p>No payment admins found.</p>
        ) : (
          <div className="table-responsive">
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Username</th>
                  <th>Center</th>
                  <th>Status</th>
                  <th>Created</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paymentAdmins.map((admin) => (
                  <tr key={admin.id}>
                    <td style={{ fontWeight: '500' }}>{admin.name}</td>
                    <td>{admin.username}</td>
                    <td>{admin.center_name || 'N/A'}</td>
                    <td>
                      <span className={`status-badge ${admin.is_active ? 'status-verified' : 'status-pending'}`}>
                        {admin.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>{new Date(admin.created_at).toLocaleDateString()}</td>
                    <td>
                      <button 
                        onClick={() => handleEdit(admin)}
                        className="btn btn-info"
                        style={{ marginRight: '5px', padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                      >
                        Edit
                      </button>
                      <button 
                        onClick={() => handleDelete(admin.id)}
                        className="btn btn-danger"
                        style={{ marginRight: '5px', padding: '0.25rem 0.5rem', fontSize: '0.875rem' }}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default PaymentAdminManagement;