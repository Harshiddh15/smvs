import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import SellerMenu from './SellerMenu';
import SellerOrders from './SellerOrders';
import MobileSidebar from '../MobileSidebar';

const SellerDashboard = () => {
  const [activeTab, setActiveTab] = useState('orders');
  const [sellerData, setSellerData] = useState(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const token = localStorage.getItem('sellerToken');
    const seller = localStorage.getItem('sellerData');
    
    if (!token || !seller) {
      navigate('/seller/login');
      return;
    }
    
    setSellerData(JSON.parse(seller));

    // Load active tab from localStorage
    const storedTab = localStorage.getItem('sellerActiveTab');
    if (storedTab) {
      setActiveTab(storedTab);
    }
  }, [navigate]);

  useEffect(() => {
    // Listen for tab change events from MobileSidebar
    const handleTabChange = (event) => {
      setActiveTab(event.detail);
    };

    window.addEventListener('sellerTabChange', handleTabChange);
    
    return () => {
      window.removeEventListener('sellerTabChange', handleTabChange);
    };
  }, []);

  useEffect(() => {
    // Save active tab to localStorage whenever it changes
    localStorage.setItem('sellerActiveTab', activeTab);
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.removeItem('sellerToken');
    localStorage.removeItem('sellerData');
    localStorage.removeItem('sellerActiveTab');
    navigate('/seller/login');
  };

  const toggleMobileSidebar = () => {
    console.log('Seller sidebar toggle clicked, current state:', isMobileSidebarOpen);
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const closeMobileSidebar = () => {
    console.log('Seller sidebar closing');
    setIsMobileSidebarOpen(false);
  };

  if (!sellerData) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div>
      {/* Mobile Sidebar */}
      <MobileSidebar 
        isOpen={isMobileSidebarOpen} 
        onClose={closeMobileSidebar} 
        userRole="seller"
      />

      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h2>Seller Dashboard</h2>
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
              <span style={{ color: '#6c757d' }}>Welcome, {sellerData.name}</span>
              <button className="btn btn-secondary" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
        </div>
        
        <div style={{ borderBottom: '1px solid #e9ecef', marginBottom: '20px' }}>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('orders')}
            >
              Orders
            </button>
            <button
              className={`btn ${activeTab === 'menu' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('menu')}
            >
              My Menu Items
            </button>
          </div>
        </div>
        
        <div>
          {activeTab === 'orders' && <SellerOrders />}
          {activeTab === 'menu' && <SellerMenu />}
        </div>
      </div>
    </div>
  );
};

export default SellerDashboard;
