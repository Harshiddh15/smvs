import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MenuManagement from '../Admin/MenuManagement';
import PaymentAdminManagement from './paymentadminmanagement';
import MobileSidebar from '../MobileSidebar';

const CenterAdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('menu');
  const [adminData, setAdminData] = useState(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Get admin data from localStorage
    const storedAdminData = localStorage.getItem('adminData');
    const token = localStorage.getItem('adminToken');
    
    if (!token || !storedAdminData) {
      navigate('/center-admin/login');
      return;
    }

    const admin = JSON.parse(storedAdminData);
    
    // Check if user is center admin
    if (admin.role !== 'center_admin') {
      navigate('/admin/login');
      return;
    }
    
    setAdminData(admin);
  }, [navigate]);

  const toggleMobileSidebar = () => {
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false);
  };

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminData');
    navigate('/center-admin/login');
  };

  if (!adminData) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div className="admin-dashboard">
      <header className="dashboard-header">
        <div className="header-left">
          <button className="mobile-menu-toggle" onClick={toggleMobileSidebar}>
            ☰
          </button>
          <h1>Center Admin Dashboard</h1>
          <div className="center-info">
            <span className="center-name">{adminData.username}</span>
          </div>
        </div>
        <div className="header-right">
          <button className="btn btn-logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      {/* Mobile Sidebar */}
      <MobileSidebar 
        isOpen={isMobileSidebarOpen} 
        onClose={closeMobileSidebar} 
        userRole="center_admin"
      />

      <div className="dashboard-content">
        <div className="tabs-container">
          <div className="tabs">
            <button
              className={`tab ${activeTab === 'menu' ? 'active' : ''}`}
              onClick={() => setActiveTab('menu')}
            >
              Menu Management
            </button>
            <button
              className={`tab ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => setActiveTab('orders')}
            >
              Orders
            </button>
            <button
              className={`tab ${activeTab === 'payment-admins' ? 'active' : ''}`}
              onClick={() => setActiveTab('payment-admins')}
            >
              Payment Admins
            </button>
          </div>
        </div>

        <div className="tab-content">
          {activeTab === 'menu' && (
            <div>
              <div className="welcome-section">
                <h3>Welcome, {adminData.username}!</h3>
                <p>Manage your center's menu items here. You can add, edit, and remove menu items for your center.</p>
              </div>
              <MenuManagement />
            </div>
          )}
          
          {activeTab === 'orders' && (
            <div>
              <h3>Orders Management</h3>
              <p>View and manage orders for your center. This feature will be implemented soon.</p>
            </div>
          )}
          
          {activeTab === 'payment-admins' && (
            <div>
              <div className="welcome-section">
                <h3>Payment Admin Management</h3>
                <p>Create and manage payment admins for your center. Payment admins can verify payments and manage payment-related operations.</p>
              </div>
              <PaymentAdminManagement />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default CenterAdminDashboard;
