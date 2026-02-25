import React, { useState, useEffect, useRef } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import UserMenu from './components/User/UserMenu';
import UserCart from './components/User/UserCart';
import UserCheckout from './components/User/UserCheckout';
import GetBill from './components/User/GetBill';
import WaitingStatus from './components/User/WaitingStatus';
import AdminLogin from './components/Admin/AdminLogin';
import AdminDashboard from './components/Admin/AdminDashboard';
import CenterAdminLogin from './components/CenterAdmin/CenterAdminLogin';
import CenterAdminDashboard from './components/CenterAdmin/CenterAdminDashboard';
import SellerLogin from './components/Seller/SellerLogin';
import SellerDashboard from './components/Seller/SellerDashboard';
import PaymentAdminLogin from './components/PaymentAdmin/PaymentAdminLogin';
import PaymentAdminDashboard from './components/PaymentAdmin/PaymentAdminDashboard';
import Navigation, { LoginDropdown } from './components/Navigation';
import MobileSidebar from './components/MobileSidebar';

function App() {
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [userRole, setUserRole] = useState('user'); // 'user', 'admin', 'seller'
  const [currentPathname, setCurrentPathname] = useState(window.location.pathname);
  const petalsCreatedRef = useRef(false);

  useEffect(() => {
    // Determine user role based on stored tokens
    const adminToken = localStorage.getItem('adminToken');
    const sellerToken = localStorage.getItem('sellerToken');
    const paymentAdminToken = localStorage.getItem('paymentAdminToken');
    
    if (adminToken) {
      const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
      if (adminData.role === 'center_admin') {
        setUserRole('center_admin');
      } else {
        setUserRole('admin');
      }
    } else if (sellerToken) {
      setUserRole('seller');
    } else if (paymentAdminToken) {
      setUserRole('payment_admin');
    } else {
      setUserRole('user');
    }

    // Create rose petals only once per login page visit
    console.log('Current pathname:', window.location.pathname);
    if ((window.location.pathname === '/payment-admin/login' || window.location.pathname === '/seller/login' || window.location.pathname === '/admin/login') && !petalsCreatedRef.current) {
      console.log('Creating rose petals...');
      createRosePetals();
      petalsCreatedRef.current = true; // Mark as created
    } else {
      console.log('Not on target login page or petals already created');
    }

    // Cleanup petals when page unloads
    const handleBeforeUnload = () => {
      console.log('Page unloading, cleaning up all petals...');
      cleanupAllPetals();
      petalsCreatedRef.current = false; // Reset for next visit
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [window.location.pathname]); // Only run when pathname changes

  // Cleanup petals when navigating away from login pages
  useEffect(() => {
    const newPathname = window.location.pathname;
    
    // If we navigated away from login pages, clean up all petals
    if ((currentPathname === '/payment-admin/login' || currentPathname === '/seller/login' || currentPathname === '/admin/login') && 
        (newPathname !== '/payment-admin/login' && newPathname !== '/seller/login' && newPathname !== '/admin/login')) {
      console.log('Navigating away from login page, cleaning up petals...');
      cleanupAllPetals();
    }
    
    setCurrentPathname(newPathname);
  }, [window.location.pathname]);

  const cleanupAllPetals = () => {
    // Remove all petal containers from the page
    const petalContainers = document.querySelectorAll('.petal-container');
    petalContainers.forEach(container => {
      if (document.body.contains(container)) {
        document.body.removeChild(container);
        console.log('Petals cleaned up during navigation');
      }
    });
  };

  const createRosePetals = () => {
    console.log('createRosePetals function called');
    
    // Create 3 batches with 2-second delays between them
    for (let batch = 0; batch < 3; batch++) {
      setTimeout(() => {
        // Create petal container for this batch
        const petalContainer = document.createElement('div');
        petalContainer.className = 'petal-container';
        
        // Create 25 petals for this batch
        for (let i = 0; i < 25; i++) {
          const petal = document.createElement('div');
          petal.className = 'petal';
          
          // Random starting position across the top
          const randomLeft = Math.random() * 100;
          petal.style.left = randomLeft + '%';
          
          // Random delay for natural falling
          const randomDelay = Math.random() * 2;
          petal.style.animationDelay = randomDelay + 's';
          
          console.log(`Creating petal ${i+1} at position ${randomLeft}% (batch ${batch+1})`);
          petalContainer.appendChild(petal);
        }
        
        // Add to body
        document.body.appendChild(petalContainer);
        console.log(`Batch ${batch+1} petal container added to body`);
        
        // Remove petals after animation (cleanup)
        setTimeout(() => {
          if (document.body.contains(petalContainer)) {
            document.body.removeChild(petalContainer);
            console.log(`Batch ${batch+1} petal container removed`);
          }
        }, 12000); // Remove after 12 seconds
        
      }, batch * 2000); // Each batch starts 2 seconds after the previous one
    }
  };

  const toggleMobileSidebar = () => {
    console.log('App sidebar toggle clicked, current state:', isMobileSidebarOpen);
    setIsMobileSidebarOpen(!isMobileSidebarOpen);
  };

  const closeMobileSidebar = () => {
    setIsMobileSidebarOpen(false);
  };

  return (
    <div className="App">
      <header className="header">
        <div className="header-left">
          <button className="mobile-menu-toggle" onClick={(e) => {
            console.log('Mobile menu toggle clicked!', e);
            e.preventDefault();
            e.stopPropagation();
            toggleMobileSidebar();
          }}>
            ☰
          </button>
          <h1>Food Ordering System</h1>
          <Navigation />
        </div>
        <div className="header-right">
          <div className="header-logo-container">
            <img src="/smvs_logo-de9d54d0.png" alt="Logo" className="header-logo" />
            <LoginDropdown />
          </div>
        </div>
      </header>

      {/* Mobile Sidebar - Only on mobile */}
      <MobileSidebar 
        isOpen={isMobileSidebarOpen} 
        onClose={closeMobileSidebar} 
        userRole={userRole}
      />

      <div className="container">
        <Routes>
          {/* User Routes */}
          <Route path="/" element={<UserMenu />} />
          <Route path="/cart" element={<UserCart />} />
          <Route path="/checkout" element={<UserCheckout />} />
          <Route path="/get-bill" element={<GetBill />} />
          <Route path="/waiting-status" element={<WaitingStatus />} />
          
          {/* Admin Routes */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          
          {/* Center Admin Routes */}
          <Route path="/center-admin/login" element={<CenterAdminLogin />} />
          <Route path="/center-admin/dashboard" element={<CenterAdminDashboard />} />
          
          {/* Seller Routes */}
          <Route path="/seller/login" element={<SellerLogin />} />
          <Route path="/seller/dashboard" element={<SellerDashboard />} />
          
          {/* Payment Admin Routes */}
          <Route path="/payment-admin/login" element={<PaymentAdminLogin />} />
          <Route path="/payment-admin/dashboard" element={<PaymentAdminDashboard />} />
          
          {/* Default redirect */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
    </div>
  );
}

export default App;
