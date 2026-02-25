import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import PaymentAdminVerification from '../Admin/PaymentVerification';

const PaymentAdminDashboard = () => {
  const [paymentAdminData, setPaymentAdminData] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    // Get payment admin data from localStorage
    const storedPaymentAdminData = localStorage.getItem('paymentAdminData');
    const token = localStorage.getItem('paymentAdminToken');
    
    if (!token || !storedPaymentAdminData) {
      navigate('/payment-admin/login');
      return;
    }

    const paymentAdmin = JSON.parse(storedPaymentAdminData);
    setPaymentAdminData(paymentAdmin);
  }, [navigate]);

  const handleLogout = () => {
    localStorage.removeItem('paymentAdminToken');
    localStorage.removeItem('paymentAdminData');
    navigate('/payment-admin/login');
  };

  if (!paymentAdminData) {
    return <div className="loading">Loading...</div>;
  }

  return (
    
    <div className="admin-dashboard">
        <div className="card">
      <header className="dashboard-header">
        
        <div className="header-left">
          <h1>Payment Admin Dashboard</h1>
        </div>
      </header>

      <div className="dashboard-content">
        
          <div className="card-header">
            <div className="header-left">
              <h3>Welcome, {paymentAdminData.name}!</h3>
              <p>Manage payment verification and other payment-related operations for your center.</p>
            </div>
            <div className="header-right">
              <button className="btn btn-logout" onClick={handleLogout}>
                Logout
              </button>
            </div>
          </div>
          <PaymentAdminVerification />
        </div>
      </div>
    </div>
  );
};

export default PaymentAdminDashboard;