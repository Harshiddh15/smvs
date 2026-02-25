import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import MenuManagement from './MenuManagement';
import SellerManagement from './SellerManagement';
import OrderManagement from './OrderManagement';
import ItemWiseSalesReport from './ItemWiseSalesReport';
import PaymentVerification from './PaymentVerification';
import CenterManagement from './CenterManagement';
import PaymentAdminManagement from '../CenterAdmin/paymentadminmanagement';
import MobileSidebar from '../MobileSidebar';

const AdminDashboard = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [adminData, setAdminData] = useState(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [dashboardData, setDashboardData] = useState({
    totalCenters: 0,
    totalSellers: 0,
    totalOrders: 0,
    totalRevenue: 0,
    pendingPayments: 0,
    recentOrders: [],
    topSellingItems: [],
    orderStatusStats: {}
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  useEffect(() => {
    // Get admin data from localStorage
    const storedAdminData = localStorage.getItem('adminData');
    if (storedAdminData) {
      const parsedAdminData = JSON.parse(storedAdminData);
      setAdminData(parsedAdminData);
      console.log('Admin data loaded:', parsedAdminData);
    }
    
    // Only fetch dashboard data if adminData is available
    if (storedAdminData) {
      fetchDashboardData();
    }
  }, []);

  const fetchDashboardData = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('adminToken');
      const currentAdminData = JSON.parse(localStorage.getItem('adminData') || '{}');
      
      if (!token) {
        throw new Error('Admin authentication required');
      }

      console.log('Starting dashboard data fetch with adminData:', currentAdminData);

      // Fetch total centers or menu items based on role
      if (currentAdminData?.role === 'admin') {
        console.log('Fetching centers for admin role...');
        const centersResponse = await fetch('/api/admin/centers', {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        
        console.log('Centers API response status:', centersResponse.status);
        
        if (centersResponse.ok) {
          const centers = await centersResponse.json();
          console.log('Centers fetched successfully:', centers);
          console.log('Centers count:', centers.length);
          
          setDashboardData(prev => ({
            ...prev,
            totalCenters: centers.length
          }));
          
          // Also update adminData state
          setAdminData(currentAdminData);
        } else {
        console.error('Failed to fetch centers:', centersResponse.status, centersResponse.statusText);
        const errorText = await centersResponse.text();
        console.error('Error response:', errorText);
        
        // Fallback: set 0 and show error
        setDashboardData(prev => ({
          ...prev,
          totalCenters: 0
        }));
      }
      } else {
        // For center admin, fetch menu items count for their center
        const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
        const menuResponse = await fetch(`/api/menu?centerId=${adminData.id}`, {
          headers: {
            'Authorization': `Bearer ${token}`
          }
        });
        if (menuResponse.ok) {
          const menuItems = await menuResponse.json();
          setDashboardData(prev => ({
            ...prev,
            totalCenters: menuItems.length // Using same state but showing menu items count
          }));
        }
      }

      // Fetch total sellers
      const sellersResponse = await fetch('/api/admin/sellers', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (sellersResponse.ok) {
        const sellers = await sellersResponse.json();
        setDashboardData(prev => ({
          ...prev,
          totalSellers: sellers.length
        }));
      }

      // Fetch total orders and revenue
      const ordersResponse = await fetch('/api/admin/dashboard/stats', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      if (ordersResponse.ok) {
        const ordersData = await ordersResponse.json();
        setDashboardData(prev => ({
          ...prev,
          totalOrders: ordersData.totalOrders || 0,
          totalRevenue: ordersData.totalRevenue || 0,
          pendingPayments: ordersData.pendingPayments || 0
        }));
      }

    } catch (error) {
      console.error('Error in fetchDashboardData:', error);
      setError('Failed to load dashboard data');
      
      // Set fallback values to prevent UI crashes
      setDashboardData(prev => ({
        ...prev,
        totalCenters: 0,
        totalSellers: 0,
        totalOrders: 0,
        totalRevenue: 0
      }));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('adminToken');
    const admin = localStorage.getItem('adminData');
    
    if (!token || !admin) {
      navigate('/admin/login');
      return;
    }
    
    setAdminData(JSON.parse(admin));

    // Load active tab from localStorage
    const storedTab = localStorage.getItem('adminActiveTab');
    if (storedTab) {
      setActiveTab(storedTab);
    }

    // Fetch dashboard data when component mounts
    fetchDashboardData();
  }, [navigate]);

  useEffect(() => {
    // Listen for tab change events from MobileSidebar
    const handleTabChange = (event) => {
      setActiveTab(event.detail);
    };

    window.addEventListener('adminTabChange', handleTabChange);
    
    return () => {
      window.removeEventListener('adminTabChange', handleTabChange);
    };
  }, []);

  useEffect(() => {
    // Save active tab to localStorage whenever it changes
    localStorage.setItem('adminActiveTab', activeTab);
  }, [activeTab]);

  const handleLogout = () => {
    localStorage.removeItem('adminToken');
    localStorage.removeItem('adminData');
    localStorage.removeItem('adminActiveTab');
    navigate('/admin/login');
  };

  const toggleMobileSidebar = () => {
    console.log('Admin sidebar toggle clicked, current state:', isMobileSidebarOpen);
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const closeMobileSidebar = () => {
    console.log('Admin sidebar closing');
    setIsMobileSidebarOpen(false);
  };

  if (!adminData) {
    return <div className="loading">Loading...</div>;
  }

  return (
    <div style={{ 
      maxWidth: '100vw', 
      overflowX: 'hidden',
      minHeight: '100vh'
    }}>
      {/* Mobile Sidebar */}
      <MobileSidebar 
        isOpen={isMobileSidebarOpen} 
        onClose={closeMobileSidebar} 
        userRole="admin"
      />

      <div className="card" style={{ 
        maxWidth: '100%', 
        overflow: 'hidden',
        boxSizing: 'border-box'
      }}>
        <div className="card-header" style={{ 
          padding: '15px',
          boxSizing: 'border-box'
        }}>
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px'
          }}>
            <h2 style={{ 
              fontSize: 'clamp(1.2rem, 4vw, 1.8rem)',
              margin: 0,
              flex: '1',
              minWidth: '150px'
            }}>Admin Dashboard</h2>
            <div style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '10px',
              flexWrap: 'wrap'
            }}>
              <span style={{ 
                color: '#6c757d',
                fontSize: 'clamp(0.8rem, 2vw, 0.9rem)',
                whiteSpace: 'nowrap'
              }}>Welcome, {adminData.username}</span>
              <button 
                className="btn btn-secondary" 
                onClick={() => fetchDashboardData()}
                style={{ 
                  fontSize: 'clamp(0.8rem, 2vw, 0.9rem)',
                  padding: '8px 12px'
                }}
              >
                Refresh Data
              </button>
              <button 
                className="btn btn-secondary" 
                onClick={handleLogout}
                style={{ 
                  fontSize: 'clamp(0.8rem, 2vw, 0.9rem)',
                  padding: '8px 12px'
                }}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
        
        <div className="sidebar" style={{ 
          maxWidth: '100%', 
          overflow: 'hidden',
          boxSizing: 'border-box'
        }}>
          <div className="sidebar-header">
            <h4>Admin Panel</h4>
            <p style={{ fontSize: '12px', color: '#6c757d', margin: '5px 0 15px 0' }}>
              {adminData?.name}
            </p>
          </div>
          <div 
            className="sidebar-nav" 
            style={{ 
              paddingBottom: '20px',
              overflowX: 'auto',
              overflowY: 'hidden',
              whiteSpace: 'nowrap',
              WebkitOverflowScrolling: 'touch',
              scrollbarWidth: 'thin',
              msOverflowStyle: 'thin'
            }}
          >
            <button
              className={`btn ${activeTab === 'dashboard' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('dashboard')}
              style={{ 
                marginBottom: '10px',
                marginRight: '10px',
                display: 'inline-block',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              Dashboard
            </button>
            
            {/* Show Menu Management only for center_admin */}
            {adminData?.role === 'center_admin' && (
              <button
                className={`btn ${activeTab === 'menu' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('menu')}
                style={{ 
                  marginBottom: '10px',
                  marginRight: '10px',
                  display: 'inline-block',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                Menu Management
              </button>
            )}
            
            {/* Show Seller Management only for center_admin */}
            {adminData?.role === 'center_admin' && (
              <button
                className={`btn ${activeTab === 'sellers' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('sellers')}
                style={{ 
                  marginBottom: '10px',
                  marginRight: '10px',
                  display: 'inline-block',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                Seller Management
              </button>
            )}
            
            {/* Show Center Management only for admin */}
            {adminData?.role === 'admin' && (
              <button
                className={`btn ${activeTab === 'centers' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('centers')}
                style={{ 
                  marginBottom: '10px',
                  marginRight: '10px',
                  display: 'inline-block',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                Center Management
              </button>
            )}
            
            <button
              className={`btn ${activeTab === 'orders' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('orders')}
              style={{ 
                marginBottom: '10px',
                marginRight: '10px',
                display: 'inline-block',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              Orders
            </button>
            
            {/* Show Payment Verification only for center_admin */}
            {adminData?.role === 'center_admin' && (
              <button
                className={`btn ${activeTab === 'verification' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('verification')}
                style={{ 
                  marginBottom: '10px',
                  marginRight: '10px',
                  display: 'inline-block',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                Payment Verification
              </button>
            )}
            
            {/* Show Payment Admin Management only for center_admin */}
            {adminData?.role === 'center_admin' && (
              <button
                className={`btn ${activeTab === 'payment-admins' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setActiveTab('payment-admins')}
                style={{ 
                  marginBottom: '10px',
                  marginRight: '10px',
                  display: 'inline-block',
                  whiteSpace: 'nowrap',
                  flexShrink: 0
                }}
              >
                Payment Admin Management
              </button>
            )}
            
            <button
              className={`btn ${activeTab === 'sales' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setActiveTab('sales')}
              style={{ 
                marginBottom: '10px',
                marginRight: '10px',
                display: 'inline-block',
                whiteSpace: 'nowrap',
                flexShrink: 0
              }}
            >
              Sales Report
            </button>
          </div>
        </div>
        
        <div style={{ 
          maxWidth: '100%', 
          overflow: 'hidden',
          boxSizing: 'border-box',
          padding: '0 10px'
        }}>
          {activeTab === 'dashboard' && (
            <div>
              {loading ? (
                <div className="loading">Loading dashboard data...</div>
              ) : error ? (
                <div style={{ 
                  textAlign: 'center', 
                  padding: '20px', 
                  color: '#dc3545',
                  backgroundColor: '#f8d7da',
                  border: '1px solid #f5c6cb',
                  borderRadius: '4px',
                  margin: '20px 0'
                }}>
                  <strong>Error:</strong> {error}
                  <br />
                  <small>Please try refreshing the page or contact support.</small>
                </div>
              ) : (
                <>
                  {/* Stats Cards */}
                  <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
                    gap: '15px', 
                    marginBottom: '30px',
                    width: '100%',
                    boxSizing: 'border-box'
                  }}>
                    <div className="card" style={{ 
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      color: 'white',
                      textAlign: 'center',
                      minWidth: '0',
                      overflow: 'hidden',
                      boxSizing: 'border-box',
                      cursor: 'pointer',
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                    onClick={() => adminData?.role === 'center_admin' ? setActiveTab('menu') : setActiveTab('centers')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(102, 126, 234, 0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                      <div style={{ fontSize: '2.5rem', fontWeight: 'bold', marginBottom: '10px' }}>
                        {dashboardData.totalCenters}
                      </div>
                      <div style={{ fontSize: '1.1rem', opacity: 0.9 }}>
                        {adminData?.role === 'admin' ? 'Total Centers' : 'Total Menu Items'}
                      </div>
                      <div style={{ fontSize: '0.8rem', opacity: 0.7, marginTop: '5px' }}>
                        {adminData?.role === 'admin' ? 'Click to manage centers' : 'Click to manage menu'}
                      </div>
                    </div>
                    
                    <div className="card" style={{ 
                      background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                      color: 'white',
                      textAlign: 'center',
                      minWidth: '0',
                      overflow: 'hidden',
                      boxSizing: 'border-box',
                      cursor: 'pointer',
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                    onClick={() => setActiveTab('sellers')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(240, 147, 251, 0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                      <div style={{ fontSize: 'clamp(1.5rem, 5vw, 2.5rem)', fontWeight: 'bold', marginBottom: '10px' }}>
                        {dashboardData.totalSellers}
                      </div>
                      <div style={{ fontSize: 'clamp(0.9rem, 3vw, 1.1rem)', opacity: 0.9 }}>
                        Total Sellers
                      </div>
                      <div style={{ fontSize: '0.8rem', opacity: 0.7, marginTop: '5px' }}>
                        Click to manage sellers
                      </div>
                    </div>
                    
                    <div className="card" style={{ 
                      background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                      color: 'white',
                      textAlign: 'center',
                      minWidth: '0',
                      overflow: 'hidden',
                      boxSizing: 'border-box',
                      cursor: 'pointer',
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                    onClick={() => setActiveTab('orders')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(79, 172, 254, 0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                      <div style={{ fontSize: 'clamp(1.5rem, 5vw, 2.5rem)', fontWeight: 'bold', marginBottom: '10px' }}>
                        {dashboardData.totalOrders}
                      </div>
                      <div style={{ fontSize: 'clamp(0.9rem, 3vw, 1.1rem)', opacity: 0.9 }}>
                        Total Orders
                      </div>
                      <div style={{ fontSize: '0.8rem', opacity: 0.7, marginTop: '5px' }}>
                        Click to manage orders
                      </div>
                    </div>
                    
                    <div className="card" style={{ 
                      background: 'linear-gradient(135deg, #fa709a 0%, #fee140 100%)',
                      color: 'white',
                      textAlign: 'center',
                      minWidth: '0',
                      overflow: 'hidden',
                      boxSizing: 'border-box',
                      cursor: 'pointer',
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                    onClick={() => setActiveTab('sales')}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 4px 12px rgba(250, 112, 154, 0.3)';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = 'none';
                    }}
                  >
                      <div style={{ fontSize: 'clamp(1.5rem, 5vw, 2.5rem)', fontWeight: 'bold', marginBottom: '10px' }}>
                        ₹{parseFloat(dashboardData.totalRevenue || 0).toFixed(2)}
                      </div>
                      <div style={{ fontSize: 'clamp(0.9rem, 3vw, 1.1rem)', opacity: 0.9 }}>
                        Total Revenue
                      </div>
                      <div style={{ fontSize: '0.8rem', opacity: 0.7, marginTop: '5px' }}>
                        Click to view sales report
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}
          {activeTab === 'menu' && <MenuManagement />}
          {activeTab === 'sellers' && <SellerManagement />}
          {activeTab === 'centers' && <CenterManagement />}
          {activeTab === 'orders' && <OrderManagement />}
          {activeTab === 'verification' && <PaymentVerification />}
          {activeTab === 'payment-admins' && <PaymentAdminManagement />}
          {activeTab === 'sales' && <ItemWiseSalesReport />}
          {activeTab === 'stock' && (
            <div>
              <h3>Stock Management</h3>
              <p>Stock management functionality will be implemented here.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;
