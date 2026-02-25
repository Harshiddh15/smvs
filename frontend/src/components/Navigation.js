import React, { useState, useEffect, useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';

const LoginDropdown = () => {
  const location = useLocation();
  const [showLoginDropdown, setShowLoginDropdown] = useState(false);
  const dropdownRef = useRef(null);

  const isActive = (path) => {
    return location.pathname === path;
  };

  const toggleLoginDropdown = (e) => {
    e.stopPropagation();
    setShowLoginDropdown(!showLoginDropdown);
  };

  const closeLoginDropdown = () => {
    setShowLoginDropdown(false);
  };

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        closeLoginDropdown();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  return (
    <div style={{ position: 'relative' }} ref={dropdownRef}>
      <button
        onClick={toggleLoginDropdown}
        style={{
          background: 'none',
          border: 'none',
          color: 'white',
          cursor: 'pointer',
          fontSize: '16px',
          padding: '8px 12px',
          borderRadius: '4px',
          display: 'flex',
          alignItems: 'center',
          gap: '5px'
        }}
      >
        👤 Login
      </button>
      {showLoginDropdown && (
        <div
          style={{
            position: 'absolute',
            top: '100%',
            right: '0',
            background: 'white',
            border: '1px solid #ddd',
            borderRadius: '4px',
            boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
            zIndex: 1000,
            minWidth: '150px'
          }}
        >
          <Link
            to="/admin/login"
            style={{
              display: 'block',
              padding: '10px 15px',
              color: '#333',
              textDecoration: 'none',
              borderBottom: '1px solid #eee'
            }}
            onClick={closeLoginDropdown}
          >
            Admin Login
          </Link>
          <Link
            to="/seller/login"
            style={{
              display: 'block',
              padding: '10px 15px',
              color: '#333',
              textDecoration: 'none'
            }}
            onClick={closeLoginDropdown}
          >
            Seller Login
          </Link>
          <Link
            to="/payment-admin/login"
            style={{
              display: 'block',
              padding: '10px 15px',
              color: '#333',
              textDecoration: 'none',
              borderBottom: '1px solid #eee'
            }}
            onClick={closeLoginDropdown}
          >
            Payment Admin Login
          </Link>
        </div>
      )}
    </div>
  );
};

const Navigation = () => {
  const location = useLocation();

  const isActive = (path) => {
    return location.pathname === path;
  };

  return (
    <nav className="nav">
      <div className="nav-container">
        <ul className="nav-links">
          <li>
            <Link 
              to="/" 
              className={isActive('/') ? 'active' : ''}
            >
              Menu
            </Link>
          </li>
          <li>
            <Link 
              to="/cart" 
              className={isActive('/cart') ? 'active' : ''}
            >
              Cart
            </Link>
          </li>
          <li>
            <Link 
              to="/get-bill" 
              className={isActive('/get-bill') ? 'active' : ''}
            >
              Get Token
            </Link>
          </li>
          <li>
            <Link 
              to="/waiting-status" 
              className={isActive('/waiting-status') ? 'active' : ''}
            >
              Waiting Status
            </Link>
          </li>
        </ul>
      </div>
    </nav>
  );
};

export { LoginDropdown };
export default Navigation;
