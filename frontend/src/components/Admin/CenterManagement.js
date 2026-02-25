import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';

const CenterManagement = () => {
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingCenter, setEditingCenter] = useState(null);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [qrCodes, setQrCodes] = useState({}); // Store QR codes for centers
  const [formData, setFormData] = useState({
    username: '',
    name: '',
    password: '',
    is_active: true
  });
  const [passwordData, setPasswordData] = useState({
    password: '',
    confirmPassword: ''
  });

  useEffect(() => {
    fetchCenters();
  }, []);

  const fetchCenters = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch('/api/admin/centers', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        setCenters(data);
        
        // Extract QR codes from database response
        const qrCodesFromDB = {};
        data.forEach(center => {
          if (center.qr_code) {
            qrCodesFromDB[center.id] = center.qr_code;
          }
        });
        setQrCodes(qrCodesFromDB);
      } else {
        console.error('Failed to fetch centers');
      }
    } catch (error) {
      console.error('Error fetching centers:', error);
    } finally {
      setLoading(false);
    }
  };

  const generateQRCode = async (center) => {
    try {
      console.log('Generating QR code for center:', center);
      
      // Create center data for QR code
      const centerData = {
        id: center.id,
        name: center.name,
        username: center.username,
        role: center.role,
        created_at: center.created_at,
        is_active: center.is_active
      };
      
      console.log('Center data for QR:', centerData);
      
      // Generate QR code
      const qrDataUrl = await QRCode.toDataURL(JSON.stringify(centerData), {
        width: 200,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      });
      
      console.log('QR code generated successfully for center:', center.id);
      
      // Store QR code in state
      setQrCodes(prev => ({
        ...prev,
        [center.id]: qrDataUrl
      }));
      
      return qrDataUrl;
      
    } catch (error) {
      console.error('Error generating QR code:', error);
      return null;
    }
  };

  const handlePrintQRCode = async (center) => {
    console.log('Print QR Code clicked for center:', center);
    console.log('Available QR codes:', qrCodes);
    
    try {
      let qrCodeDataUrl = qrCodes[center.id];
      
      // If QR code not available, generate it
      if (!qrCodeDataUrl) {
        console.log('Generating QR code for center:', center.name);
        qrCodeDataUrl = await generateQRCode(center);
        
        // Wait a bit for state to update
        if (qrCodeDataUrl) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }
      
      // Final check for QR code
      const finalQRCode = qrCodes[center.id] || qrCodeDataUrl;
      console.log('Final QR Code for printing:', finalQRCode ? 'Available' : 'Not available');
      
      if (!finalQRCode) {
        alert('QR Code generation failed. Please try again.');
        return;
      }
      
      const printWindow = window.open('', '_blank');
      const printContent = `
        <html>
          <head>
            <title>Center QR Code - ${center.name}</title>
            <style>
              body { 
                font-family: Arial, sans-serif; 
                margin: 0; 
                padding: 20px;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                background-color: #f5f5f5;
              }
              .qr-container {
                background: white;
                padding: 40px;
                border-radius: 10px;
                box-shadow: 0 4px 6px rgba(0,0,0,0.1);
                text-align: center;
                border: 2px solid #007bff;
                width: 100%;
                max-width: 800px;
              }
              .center-name {
                font-size: 32px;
                font-weight: bold;
                color: #007bff;
                margin-bottom: 20px;
              }
              .center-info {
                font-size: 16px;
                color: #6c757d;
                margin-bottom: 30px;
                line-height: 1.5;
              }
              .qr-code {
                margin: 30px 0;
                display: flex;
                justify-content: center;
              }
              .qr-code img {
                max-width: 500px;
                width: 100%;
                height: auto;
                border: 2px solid #ddd;
                padding: 20px;
                background: white;
                border-radius: 8px;
              }
              .footer {
                margin-top: 30px;
                font-size: 16px;
                color: #666;
              }
            </style>
          </head>
          <body>
            <div class="qr-container">
              <div class="center-name">${center.name}</div>
              <div class="qr-code">
                <img src="${finalQRCode}" alt="QR Code for ${center.name}" />
              </div>
              <div class="footer">Scan this QR code for center information</div>
            </div>
          </body>
        </html>
      `;

      printWindow.document.write(printContent);
      printWindow.document.close();
      
      // Wait for content to load before printing
      setTimeout(() => {
        printWindow.print();
      }, 500);
      
    } catch (error) {
      console.error('Error in handlePrintQRCode:', error);
      alert('Failed to print QR code. Please try again.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    try {
      const token = localStorage.getItem('adminToken');
      const url = editingCenter ? `/api/admin/centers/${editingCenter.id}` : '/api/admin/centers';
      const method = editingCenter ? 'PUT' : 'POST';
      
      const response = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        const result = await response.json();
        alert(editingCenter ? 'Center updated successfully!' : 'Center created successfully!');
        
        // Handle QR code from backend response
        if (!editingCenter && result.qr_code) {
          // Store QR code from backend
          setQrCodes(prev => ({
            ...prev,
            [result.id]: result.qr_code
          }));
        }
        
        resetForm();
        fetchCenters();
      } else {
        const error = await response.json();
        alert('Error: ' + error.error);
      }
    } catch (error) {
      console.error('Error saving center:', error);
      alert('Failed to save center');
    }
  };

  const handlePasswordUpdate = async (e) => {
    e.preventDefault();
    
    if (passwordData.password !== passwordData.confirmPassword) {
      alert('Passwords do not match!');
      return;
    }

    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`/api/admin/centers/${editingCenter.id}/password`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ password: passwordData.password })
      });

      if (response.ok) {
        alert('Password updated successfully!');
        setShowPasswordForm(false);
        setPasswordData({ password: '', confirmPassword: '' });
        setEditingCenter(null);
      } else {
        const error = await response.json();
        alert('Error: ' + error.error);
      }
    } catch (error) {
      console.error('Error updating password:', error);
      alert('Failed to update password');
    }
  };

  const handleEdit = (center) => {
    setEditingCenter(center);
    setFormData({
      username: center.username,
      name: center.name,
      password: '',
      is_active: center.is_active
    });
    setShowAddForm(true);
  };

  const handleDelete = async (center) => {
    if (!window.confirm(`Are you sure you want to delete ${center.name}?`)) {
      return;
    }

    try {
      const token = localStorage.getItem('adminToken');
      const response = await fetch(`/api/admin/centers/${center.id}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        alert('Center deleted successfully!');
        fetchCenters();
      } else {
        const error = await response.json();
        alert('Error: ' + error.error);
      }
    } catch (error) {
      console.error('Error deleting center:', error);
      alert('Failed to delete center');
    }
  };

  const resetForm = () => {
    setFormData({
      username: '',
      name: '',
      password: '',
      is_active: true
    });
    setEditingCenter(null);
    setShowAddForm(false);
  };

  const resetPasswordForm = () => {
    setPasswordData({ password: '', confirmPassword: '' });
    setShowPasswordForm(false);
  };

  if (loading) {
    return <div className="loading">Loading centers...</div>;
  }

  return (
    <div className="center-management">
      <div className="section-header">
        <h2>Center Management</h2>
        <button 
          className="btn btn-primary"
          onClick={() => setShowAddForm(true)}
        >
          Add New Center
        </button>
      </div>

      {/* Centers Table */}
      <div className="table-container">
        <table className="table table-striped table-hover">
          <thead>
            <tr>
              <th>ID</th>
              <th>Name</th>
              <th>Username</th>
              <th>Role</th>
              <th>Status</th>
              <th>Created At</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {centers.map((center) => (
              <tr key={center.id}>
                <td>{center.id}</td>
                <td>{center.name}</td>
                <td>{center.username}</td>
                <td>{center.role}</td>
                <td>
                  <span className={`status-badge ${center.is_active ? 'active' : 'inactive'}`}>
                    {center.is_active ? 'Active' : 'Inactive'}
                  </span>
                </td>
                <td>{new Date(center.created_at).toLocaleDateString()}</td>
                <td className="actions">
                  <button 
                    className="btn btn-sm btn-edit"
                    onClick={() => handleEdit(center)}
                  >
                    Edit
                  </button>
                  <button 
                    className="btn btn-sm btn-password"
                    onClick={() => {
                      setEditingCenter(center);
                      setShowPasswordForm(true);
                    }}
                  >
                    Password
                  </button>
                  <button 
                    className="btn btn-sm btn-info"
                    onClick={() => handlePrintQRCode(center)}
                    title="Print QR Code"
                  >
                    QR
                  </button>
                  <button 
                    className="btn btn-sm btn-delete"
                    onClick={() => handleDelete(center)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        
        {centers.length === 0 && (
          <div className="no-data">No centers found</div>
        )}
      </div>

      {/* Add/Edit Form Modal */}
      {showAddForm && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>{editingCenter ? 'Edit Center' : 'Add New Center'}</h3>
              <button className="close-btn" onClick={resetForm}>×</button>
            </div>
            <form onSubmit={handleSubmit} className="modal-form">
              <div className="form-group">
                <label>Center Name:</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                  required
                />
              </div>
              <div className="form-group">
                <label>Username:</label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({...formData, username: e.target.value})}
                  required
                />
              </div>
              {!editingCenter && (
                <div className="form-group">
                  <label>Password:</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({...formData, password: e.target.value})}
                    required
                  />
                </div>
              )}
              <div className="form-group">
                <label>
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({...formData, is_active: e.target.checked})}
                  />
                  Active
                </label>
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  {editingCenter ? 'Update' : 'Create'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={resetForm}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Password Update Modal */}
      {showPasswordForm && editingCenter && (
        <div className="modal-overlay">
          <div className="modal">
            <div className="modal-header">
              <h3>Update Password - {editingCenter.name}</h3>
              <button className="close-btn" onClick={resetPasswordForm}>×</button>
            </div>
            <form onSubmit={handlePasswordUpdate} className="modal-form">
              <div className="form-group">
                <label>New Password:</label>
                <input
                  type="password"
                  value={passwordData.password}
                  onChange={(e) => setPasswordData({...passwordData, password: e.target.value})}
                  required
                />
              </div>
              <div className="form-group">
                <label>Confirm Password:</label>
                <input
                  type="password"
                  value={passwordData.confirmPassword}
                  onChange={(e) => setPasswordData({...passwordData, confirmPassword: e.target.value})}
                  required
                />
              </div>
              <div className="form-actions">
                <button type="submit" className="btn btn-primary">
                  Update Password
                </button>
                <button type="button" className="btn btn-secondary" onClick={resetPasswordForm}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CenterManagement;
