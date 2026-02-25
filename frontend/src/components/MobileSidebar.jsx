import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';

const MobileSidebar = ({ isOpen, onClose, userRole }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [adminActiveTab, setAdminActiveTab] = useState('dashboard');
  const [sellerActiveTab, setSellerActiveTab] = useState('orders');
  const [adminData, setAdminData] = useState(null);
  const [paymentAdminData, setPaymentAdminData] = useState(null);

  useEffect(() => {
    // Store tab state in localStorage to persist across navigation
    const storedAdminTab = localStorage.getItem('adminActiveTab');
    const storedSellerTab = localStorage.getItem('sellerActiveTab');
    
    if (storedAdminTab) setAdminActiveTab(storedAdminTab);
    if (storedSellerTab) setSellerActiveTab(storedSellerTab);
    
    // Get admin data for role-based navigation
    if (userRole === 'admin') {
      const storedAdminData = localStorage.getItem('adminData');
      if (storedAdminData) {
        setAdminData(JSON.parse(storedAdminData));
      }
    } else if (userRole === 'payment_admin') {
      const storedPaymentAdminData = localStorage.getItem('paymentAdminData');
      if (storedPaymentAdminData) {
        setPaymentAdminData(JSON.parse(storedPaymentAdminData));
      }
    }
  }, [userRole]);

  const handleNavigation = (path) => {
    navigate(path);
    onClose();
  };

  const handleAdminTabChange = (tab) => {
    setAdminActiveTab(tab);
    localStorage.setItem('adminActiveTab', tab);
    // Emit custom event for AdminDashboard to listen to
    window.dispatchEvent(new CustomEvent('adminTabChange', { detail: tab }));
    onClose();
  };

  const handleSellerTabChange = (tab) => {
    setSellerActiveTab(tab);
    localStorage.setItem('sellerActiveTab', tab);
    // Emit custom event for SellerDashboard to listen to
    window.dispatchEvent(new CustomEvent('sellerTabChange', { detail: tab }));
    onClose();
  };

  const handleLogout = () => {
    if (userRole === 'admin') {
      localStorage.removeItem('adminToken');
      localStorage.removeItem('adminData');
      localStorage.removeItem('adminActiveTab');
    } else if (userRole === 'seller') {
      localStorage.removeItem('sellerToken');
      localStorage.removeItem('sellerData');
      localStorage.removeItem('sellerActiveTab');
    } else if (userRole === 'payment_admin') {
      localStorage.removeItem('paymentAdminToken');
      localStorage.removeItem('paymentAdminData');
    }
    navigate('/');
    onClose();
  };

  const isActive = (path) => {
    return location.pathname === path;
  };

  const renderUserSidebar = () => (
    <>
      <li>
        <a 
          href="/" 
          onClick={(e) => { e.preventDefault(); handleNavigation('/'); }}
          className={isActive('/') ? 'active' : ''}
        >
          Menu
        </a>
      </li>
      <li>
        <a 
          href="/cart" 
          onClick={(e) => { e.preventDefault(); handleNavigation('/cart'); }}
          className={isActive('/cart') ? 'active' : ''}
        >
          Cart
        </a>
      </li>
      <li>
        <a 
          href="/get-bill" 
          onClick={(e) => { e.preventDefault(); handleNavigation('/get-bill'); }}
          className={isActive('/get-bill') ? 'active' : ''}
        >
          Get Token
        </a>
      </li>
      <li>
        <a 
          href="/waiting-status" 
          onClick={(e) => { e.preventDefault(); handleNavigation('/waiting-status'); }}
          className={isActive('/waiting-status') ? 'active' : ''}
        >
          Waiting Status
        </a>
      </li>
      <li>
        <a 
          href="/admin/login" 
          onClick={(e) => { e.preventDefault(); handleNavigation('/admin/login'); }}
          className={isActive('/admin/login') ? 'active' : ''}
        >
          Login
        </a>
      </li>
    </>
  );

  const renderAdminSidebar = () => (
    <>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleAdminTabChange('dashboard'); }}
          className={adminActiveTab === 'dashboard' ? 'active' : ''}
        >
          Dashboard
        </a>
      </li>
      
      {/* Show Menu Management only for center_admin */}
      {adminData?.role === 'center_admin' && (
        <li>
          <a 
            href="#" 
            onClick={(e) => { e.preventDefault(); handleAdminTabChange('menu'); }}
            className={adminActiveTab === 'menu' ? 'active' : ''}
          >
            Menu Management
          </a>
        </li>
      )}
      
      {/* Show Seller Management only for center_admin */}
      {adminData?.role === 'center_admin' && (
        <li>
          <a 
            href="#" 
            onClick={(e) => { e.preventDefault(); handleAdminTabChange('sellers'); }}
            className={adminActiveTab === 'sellers' ? 'active' : ''}
          >
            Seller Management
          </a>
        </li>
      )}
      
      {/* Show Center Management only for admin */}
      {adminData?.role === 'admin' && (
        <li>
          <a 
            href="#" 
            onClick={(e) => { e.preventDefault(); handleAdminTabChange('centers'); }}
            className={adminActiveTab === 'centers' ? 'active' : ''}
          >
            Center Management
          </a>
        </li>
      )}
      
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleAdminTabChange('orders'); }}
          className={adminActiveTab === 'orders' ? 'active' : ''}
        >
          Orders
        </a>
      </li>
      
      {/* Show Payment Verification only for center_admin */}
      {adminData?.role === 'center_admin' && (
        <li>
          <a 
            href="#" 
            onClick={(e) => { e.preventDefault(); handleAdminTabChange('verification'); }}
            className={adminActiveTab === 'verification' ? 'active' : ''}
          >
            Payment Verification
          </a>
        </li>
      )}
      
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleAdminTabChange('sales'); }}
          className={adminActiveTab === 'sales' ? 'active' : ''}
        >
          Sales Report
        </a>
      </li>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleAdminTabChange('stock'); }}
          className={adminActiveTab === 'stock' ? 'active' : ''}
        >
          Stock
        </a>
      </li>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleLogout(); }}
          style={{ color: '#dc3545' }}
        >
          Logout
        </a>
      </li>
    </>
  );

  const renderSellerSidebar = () => (
    <>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleSellerTabChange('orders'); }}
          className={sellerActiveTab === 'orders' ? 'active' : ''}
        >
          Dashboard
        </a>
      </li>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleSellerTabChange('orders'); }}
          className={sellerActiveTab === 'orders' ? 'active' : ''}
        >
          Orders (Pending)
        </a>
      </li>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleSellerTabChange('menu'); }}
          className={sellerActiveTab === 'menu' ? 'active' : ''}
        >
          My Menu Items
        </a>
      </li>
      <li>
        <a 
          href="#" 
          onClick={(e) => { e.preventDefault(); handleLogout(); }}
          style={{ color: '#dc3545' }}
        >
          Logout
        </a>
      </li>
    </>
  );

  const getSidebarContent = () => {
    if (userRole === 'payment_admin') {
      return (
        <>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleNavigation('/payment-admin/dashboard'); }}
              className={isActive('/payment-admin/dashboard') ? 'active' : ''}
            >
              Dashboard
            </a>
          </li>
          <li>
            <a 
              href="#" 
              onClick={(e) => { e.preventDefault(); handleLogout(); }}
              style={{ color: '#dc3545' }}
            >
              Logout
            </a>
          </li>
        </>
      );
    }
    // Always show user sidebar content for all panels
    return renderUserSidebar();
  };

  const getSidebarTitle = () => {
    if (userRole === 'payment_admin') {
      return 'Payment Admin';
    }
    // Always show "Menu" since we're showing user content for all panels
    return 'Menu';
  };

  if (!isOpen) return null;

  return (
    <>
      <div className={`mobile-sidebar-overlay ${isOpen ? 'active' : ''}`} onClick={onClose}></div>
      <div className={`mobile-sidebar ${isOpen ? 'active' : ''}`}>
        <div className="mobile-sidebar-header">
          {getSidebarTitle()}
        </div>
        <ul className="mobile-sidebar-nav">
          {getSidebarContent()}
        </ul>
      </div>
    </>
  );
};

export default MobileSidebar;
