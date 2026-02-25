import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';

const UserCart = () => {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedCart = localStorage.getItem('cart');
    if (savedCart) {
      setCart(JSON.parse(savedCart));
    }
  }, []);

  const updateQuantity = (itemId, change) => {
    const updatedCart = cart.map(item => {
      if (item.id === itemId) {
        const newQuantity = item.quantity + change;
        return newQuantity > 0 ? { ...item, quantity: newQuantity } : null;
      }
      return item;
    }).filter(Boolean);

    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const removeFromCart = (itemId) => {
    const updatedCart = cart.filter(item => item.id !== itemId);
    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const updatePackingOption = (itemId, includePacking) => {
    const updatedCart = cart.map(item => {
      if (item.id === itemId) {
        return {
          ...item,
          includePacking: includePacking
        };
      }
      return item;
    });
    setCart(updatedCart);
    localStorage.setItem('cart', JSON.stringify(updatedCart));
  };

  const calculateTotal = () => {
    return cart.reduce((total, item) => total + (parseFloat(item.price) * item.quantity), 0);
  };

  const calculatePackingTotal = () => {
    return cart.reduce((total, item) => {
      if (item.includePacking && item.packingCharges) {
        return total + (item.packingCharges * item.quantity);
      }
      return total;
    }, 0);
  };

  const calculateGrandTotal = () => {
    return calculateTotal() + calculatePackingTotal();
  };

  const getTotalItems = () => {
    return cart.reduce((total, item) => total + item.quantity, 0);
  };

  if (cart.length === 0) {
    return (
      <div className="card">
        <div className="card-header">
          <h2>Your Cart</h2>
        </div>
        <div style={{ textAlign: 'center', padding: '40px' }}>
          <p style={{ color: '#6c757d', marginBottom: '20px' }}>Your cart is empty</p>
          <Link to="/" className="btn btn-primary">
            Browse Menu
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h2>Your Cart</h2>
          <p>{getTotalItems()} items</p>
        </div>
        
        <div>
          {cart.map(item => {
            const itemTotal = parseFloat(item.price) * item.quantity;
            const packingTotal = (item.includePacking && item.packingCharges) ? (item.packingCharges * item.quantity) : 0;
            const itemGrandTotal = itemTotal + packingTotal;
            
            return (
              <div key={item.id} style={{ 
                marginBottom: '20px', 
                padding: '20px', 
                border: '1px solid #e0e0e0', 
                borderRadius: '12px',
                backgroundColor: '#ffffff',
                boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
              }}>
                {/* Item Header */}
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'flex-start',
                  marginBottom: '15px'
                }}>
                  <div style={{ flex: 1 }}>
                    <h4 style={{ 
                      margin: '0 0 5px 0', 
                      fontSize: '18px', 
                      fontWeight: '600', 
                      color: '#2c3e50'
                    }}>
                      {item.name}
                    </h4>
                    <p style={{ 
                      margin: '0', 
                      fontSize: '14px', 
                      color: '#6c757d',
                      fontWeight: '500'
                    }}>
                      ₹{parseFloat(item.price).toFixed(2)} × {item.quantity} = ₹{itemTotal.toFixed(2)}
                    </p>
                  </div>
                </div>
                
                {/* Packing Option */}
                {item.has_packing === 'yes' && item.packingCharges && (
                  <div style={{ 
                    padding: '12px', 
                    backgroundColor: '#f8f9fa', 
                    borderRadius: '8px',
                    border: '1px solid #e9ecef',
                    marginBottom: '15px'
                  }}>
                    <label style={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      cursor: 'pointer',
                      margin: '0'
                    }}>
                      <input
                        type="checkbox"
                        checked={item.includePacking || false}
                        onChange={(e) => updatePackingOption(item.id, e.target.checked)}
                        style={{ 
                          marginRight: '12px',
                          width: '18px',
                          height: '18px',
                          cursor: 'pointer'
                        }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ 
                          fontSize: '14px', 
                          fontWeight: '500',
                          color: '#495057'
                        }}>
                          Add Packing
                        </div>
                        <div style={{ 
                          fontSize: '12px', 
                          color: '#28a745',
                          marginTop: '2px'
                        }}>
                          +₹{parseFloat(item.packingCharges).toFixed(2)} per item (₹{packingTotal.toFixed(2)} total)
                        </div>
                      </div>
                    </label>
                  </div>
                )}
                
                {/* Controls and Breakdown */}
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between', 
                  alignItems: 'center'
                }}>
                  <div className="quantity-controls" style={{ 
                    display: 'flex', 
                    alignItems: 'center', 
                    gap: '8px',
                    backgroundColor: '#f8f9fa',
                    padding: '8px',
                    borderRadius: '8px'
                  }}>
                    <button
                      className="quantity-btn"
                      onClick={() => updateQuantity(item.id, -1)}
                      style={{ 
                        padding: '8px 12px', 
                        border: '1px solid #dee2e6', 
                        backgroundColor: '#ffffff',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '16px',
                        fontWeight: 'bold'
                      }}
                    >
                      -
                    </button>
                    <span className="quantity-display" style={{ 
                      fontWeight: 'bold', 
                      minWidth: '40px', 
                      textAlign: 'center',
                      fontSize: '16px'
                    }}>
                      {item.quantity}
                    </span>
                    <button
                      className="quantity-btn"
                      onClick={() => updateQuantity(item.id, 1)}
                      style={{ 
                        padding: '8px 12px', 
                        border: '1px solid #dee2e6', 
                        backgroundColor: '#ffffff',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        fontSize: '16px',
                        fontWeight: 'bold'
                      }}
                    >
                      +
                    </button>
                  </div>
                  
                  <button
                    className="btn btn-danger"
                    onClick={() => removeFromCart(item.id)}
                    style={{ 
                      padding: '8px 16px',
                      backgroundColor: '#dc3545',
                      color: '#ffffff',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontSize: '14px',
                      fontWeight: '500'
                    }}
                  >
                    Remove
                  </button>
                </div>
                
                {/* Detailed Breakdown */}
                {(packingTotal > 0 || item.quantity > 1) && (
                  <div style={{ 
                    marginTop: '15px',
                    paddingTop: '15px',
                    borderTop: '1px solid #e9ecef',
                    fontSize: '13px'
                  }}>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      marginBottom: '5px',
                      color: '#6c757d'
                    }}>
                      <span>Item Price:</span>
                      <span>₹{parseFloat(item.price).toFixed(2)} × {item.quantity}</span>
                    </div>
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      marginBottom: '5px',
                      color: '#6c757d'
                    }}>
                      <span>Items Subtotal:</span>
                      <span>₹{itemTotal.toFixed(2)}</span>
                    </div>
                    {packingTotal > 0 && (
                      <div style={{ 
                        display: 'flex', 
                        justifyContent: 'space-between',
                        marginBottom: '5px',
                        color: '#28a745',
                        fontWeight: '500'
                      }}>
                        <span>Packing Charges:</span>
                        <span>₹{packingTotal.toFixed(2)}</span>
                      </div>
                    )}
                    <div style={{ 
                      display: 'flex', 
                      justifyContent: 'space-between',
                      fontWeight: 'bold',
                      fontSize: '14px',
                      color: '#2c3e50',
                      paddingTop: '8px',
                      borderTop: '1px solid #e9ecef'
                    }}>
                      <span>Item Total:</span>
                      <span>₹{itemGrandTotal.toFixed(2)}</span>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        
        <div className="cart-total" style={{ padding: '20px', backgroundColor: '#f8f9fa', borderRadius: '8px', marginTop: '20px' }}>
          <h3 style={{ marginBottom: '15px', color: '#333' }}>Order Summary</h3>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
            <span style={{ color: '#6c757d' }}>Items Total:</span>
            <span style={{ fontWeight: '500' }}>₹{calculateTotal().toFixed(2)}</span>
          </div>
          
          {calculatePackingTotal() > 0 && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
              <span style={{ color: '#28a745' }}>Packing Charges:</span>
              <span style={{ fontWeight: '500', color: '#28a745' }}>₹{calculatePackingTotal().toFixed(2)}</span>
            </div>
          )}
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '2px solid #ddd' }}>
            <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#333' }}>Grand Total:</span>
            <span style={{ fontSize: '18px', fontWeight: 'bold', color: '#28a745' }}>₹{calculateGrandTotal().toFixed(2)}</span>
          </div>
          
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '20px' }}>
            <Link to="/" className="btn btn-secondary">
              Continue Shopping
            </Link>
            <Link to="/checkout" className="btn btn-primary">
              Proceed to Checkout
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default UserCart;
