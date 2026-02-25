import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import loginBg from '../../login-bg.png';
const mobileBg = '/mobile.mp4';

const PaymentAdminLogin = () => {
  const [formData, setFormData] = useState({
    username: '',
    password: ''
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const navigate = useNavigate();

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth <= 768);
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    console.log('FRONTEND PAYMENT ADMIN LOGIN - formData:', formData);

    // Case-sensitive validation - convert username to exact case as stored
    const sanitizedFormData = {
      ...formData,
      username: formData.username.trim() // Keep exact case, just trim whitespace
    };

    try {
      const response = await fetch('/api/payment-admin/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(sanitizedFormData)
      });

      console.log('FRONTEND RESPONSE STATUS:', response.status);

      if (!response.ok) {
        const errorData = await response.json();
        console.log('FRONTEND ERROR RESPONSE:', errorData);
        throw new Error(errorData.error || 'Login failed');
      }

      const result = await response.json();
      console.log('FRONTEND SUCCESS RESPONSE:', result);
      
      localStorage.setItem('paymentAdminToken', result.token);
      localStorage.setItem('paymentAdminData', JSON.stringify(result.paymentAdmin));
      navigate('/payment-admin/dashboard');

    } catch (err) {
      console.error('FRONTEND PAYMENT ADMIN LOGIN ERROR:', err);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page" style={{
      width: '100vw',
      height: '100vh',
      position: 'fixed',
      top: 0,
      left: 0,
      overflow: 'hidden'
    }}>
      {isMobile && (
        <video
          autoPlay
          loop
          muted
          playsInline
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            zIndex: -1
          }}
        >
          <source src={mobileBg} type="video/mp4" />
        </video>
      )}
      {!isMobile && (
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            backgroundImage: `url(${loginBg})`,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
            backgroundRepeat: 'no-repeat',
            backgroundAttachment: 'fixed',
            zIndex: -1
          }}
        />
      )}
      <div className="login-card">
        <h2>Payment Admin Login</h2>
        
        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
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
          
          <button
            type="submit"
            className="btn btn-primary"
            style={{ width: '100%' }}
            disabled={loading}
          >
            {loading ? 'Logging in...' : 'Login'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default PaymentAdminLogin;