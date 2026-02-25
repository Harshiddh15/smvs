import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import jsPDF from 'jspdf';

const UserCheckout = () => {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [orderComplete, setOrderComplete] = useState(false);
  const [orderToken, setOrderToken] = useState('');
  const [selectedCenter, setSelectedCenter] = useState('');
  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [downloadPDF, setDownloadPDF] = useState('no');
  const [orderDataForPDF, setOrderDataForPDF] = useState([]); // Store order data for PDF
  const [shouldAutoDownloadPDF, setShouldAutoDownloadPDF] = useState(false); // Flag for auto download
  const navigate = useNavigate();

  useEffect(() => {
    const savedCart = localStorage.getItem('cart');
    const savedCenter = localStorage.getItem('selectedCenter');
    
    if (savedCart) {
      const cartData = JSON.parse(savedCart);
      setCart(cartData);
    } else {
      navigate('/cart');
    }
    
    if (savedCenter) {
      setSelectedCenter(savedCenter);
    } else {
      navigate('/'); // Redirect to home if no center selected
    }
  }, [navigate]);

  // useEffect to handle auto PDF download when all data is ready
  useEffect(() => {
    console.log('Auto download useEffect triggered');
    console.log('shouldAutoDownloadPDF:', shouldAutoDownloadPDF);
    console.log('orderToken:', orderToken);
    console.log('orderDataForPDF length:', orderDataForPDF.length);
    
    if (shouldAutoDownloadPDF && orderToken && orderDataForPDF.length > 0) {
      console.log('All conditions met - triggering auto PDF download');
      handleDownloadPDF();
      setShouldAutoDownloadPDF(false); // Reset flag
    }
  }, [shouldAutoDownloadPDF, orderToken, orderDataForPDF]);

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

  const handlePrintToken = () => {
    // Get center name from localStorage or use selectedCenter
    const centerName = localStorage.getItem('selectedCenterName') || selectedCenter || 'Unknown Center';
    
    const printWindow = window.open('', '_blank');
    const printContent = `
      <html>
        <head>
          <title>Order Token - ${orderToken}</title>
          <style>
            body { 
              font-family: Arial, sans-serif; 
              margin: 0; 
              padding: 40px;
              position: relative;
              min-height: 100vh;
              background-color: #f5f5f5;
            }
            .date-top-left {
              position: absolute;
              top: 20px;
              left: 20px;
              font-size: 14px;
              color: #6c757d;
              z-index: 1000;
            }
            .token-container {
              background: white;
              padding: 40px;
              border-radius: 10px;
              box-shadow: 0 4px 6px rgba(0,0,0,0.1);
              text-align: center;
              border: 2px solid #007bff;
              width: 400px;
              margin: 60px auto 0;
            }
            .center-name {
              font-size: 20px;
              font-weight: bold;
              color: #007bff;
              margin-bottom: 15px;
              text-transform: uppercase;
            }
            .token-label {
              font-size: 18px;
              color: #6c757d;
              margin-bottom: 10px;
              text-transform: uppercase;
              letter-spacing: 1px;
            }
            .token-number {
              font-size: 36px;
              font-weight: bold;
              color: #007bff;
              margin-bottom: 20px;
              letter-spacing: 2px;
            }
            .items-table {
              width: 100%;
              border-collapse: collapse;
              margin-top: 20px;
              font-size: 12px;
            }
            .items-table th, .items-table td {
              border: 1px solid #ddd;
              padding: 8px;
              text-align: left;
            }
            .items-table th {
              background-color: #f8f9fa;
              font-weight: bold;
            }
            .footer {
              margin-top: 20px;
              font-size: 12px;
              color: #999;
            }
          </style>
        </head>
        <body>
          <div class="date-top-left">Date: ${new Date().toLocaleDateString()}</div>
          <div class="token-container">
            <div class="center-name">${centerName}</div>
            <div class="token-label">Order Token</div>
            <div class="token-number">${orderToken}</div>
            
            <table class="items-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>Qty</th>
                  <th>Price</th>
                  <th>Pack</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                ${cart && cart.length > 0 ? cart.map(item => {
                  const itemTotal = parseFloat(item.price) * item.quantity;
                  const packingTotal = (item.includePacking && item.packingCharges) ? item.packingCharges * item.quantity : 0;
                  const grandTotal = itemTotal + packingTotal;
                  return `
                    <tr>
                      <td>${item.name || 'Unknown Item'}</td>
                      <td>${item.quantity || 0}</td>
                      <td>₹${itemTotal.toFixed(2)}</td>
                      <td>₹${packingTotal.toFixed(2)}</td>
                      <td>₹${grandTotal.toFixed(2)}</td>
                    </tr>
                  `;
                }).join('') : '<tr><td colspan="5" style="text-align: center;">No items found</td></tr>'}
              </tbody>
            </table>
            
            <div class="footer">This is your order token. Please keep it safe for order tracking.</div>
          </div>
        </body>
      </html>
    `;

    printWindow.document.write(printContent);
    printWindow.document.close();
    printWindow.print();
  };

  const processPayment = async () => {
    // Show confirmation modal instead of processing directly
    setShowConfirmationModal(true);
  };

  const confirmOrder = async () => {
    setLoading(true);
    setError('');

    try {
      // If user selected "No", cancel order and go back to center selection
      if (downloadPDF === 'no') {
        setShowConfirmationModal(false);
        setLoading(false);
        // Go back to center selection automatically
        handleBackToCenter();
        return;
      }

      // If user selected "Yes", process the order
      const orderData = {
        items: cart.map(item =>({
          id: item.id,
          quantity: item.quantity,
          includePacking: item.includePacking || false,
          packingCharges: (item.includePacking && item.packingCharges) ? item.packingCharges : 0
        })),
        centerId: selectedCenter
      };

      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderData)
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to place order');
      }

      const result = await response.json();
      setOrderToken(result.token);
      setOrderComplete(true);
      setShowConfirmationModal(false);
      
      // Store order data for PDF before clearing cart
      setOrderDataForPDF([...cart]);
      
      // Clear cart after successful order
      localStorage.removeItem('cart');
      setCart([]);

      // Auto download PDF if user selected yes
      if (downloadPDF === 'yes') {
        console.log('Setting auto download flag to true');
        setShouldAutoDownloadPDF(true);
      }
    } catch (err) {
      setError(err.message);
      setShowConfirmationModal(false);
    } finally {
      setLoading(false);
    }
  };

  const cancelOrder = () => {
    setShowConfirmationModal(false);
    setDownloadPDF('no');
    // Go back to center selection automatically
    handleBackToCenter();
  };

  const handleBackToCenter = () => {
    // Clear everything and go back to center selection
    localStorage.removeItem('cart');
    localStorage.removeItem('selectedCenter');
    localStorage.removeItem('selectedCenterName');
    setCart([]);
    setOrderToken('');
    setOrderComplete(false);
    navigate('/');
  };

  const handleDownloadPDF = () => {
    // Get center name from localStorage or use selectedCenter
    const centerName = localStorage.getItem('selectedCenterName') || selectedCenter || 'Unknown Center';
    
    try {
      console.log('PDF Generation Started - Token:', orderToken);
      console.log('Cart Items:', cart);
      console.log('Center Name:', centerName);
      
      // Create PDF document
      const doc = new jsPDF();
      
      // Add custom font for better Unicode support
      doc.addFont('https://cdnjs.cloudflare.com/ajax/libs/pdfmake/0.1.66/fonts/Roboto/Roboto-Regular.ttf', 'Roboto', 'normal');
      doc.setFont('helvetica'); // Fallback to default font
      
      // PDF Content
      let yPosition = 20;
      
      // Title
      doc.setFontSize(24);
      doc.setTextColor(0, 123, 255);
      doc.text(centerName.toUpperCase(), 105, yPosition, { align: 'center' });
      yPosition += 15;
      
      doc.setFontSize(18);
      doc.setTextColor(102, 102, 102);
      doc.text('ORDER TOKEN', 105, yPosition, { align: 'center' });
      yPosition += 20;
      
      // Token Number
      doc.setFontSize(48);
      doc.setTextColor(40, 167, 69);
      doc.setDrawColor(40, 167, 69);
      doc.setFillColor(248, 249, 250);
      doc.rect(30, yPosition, 150, 35, 'F');
      doc.setTextColor(0, 0, 0); // Reset text color for token
      doc.text(orderToken, 105, yPosition + 25, { align: 'center' });
      yPosition += 50;
      
      // Order Details Header
      doc.setFontSize(16);
      doc.setTextColor(0, 0, 0);
      doc.text('Order Details', 20, yPosition);
      yPosition += 20;
      
      // Table Headers
      doc.setFontSize(12);
      doc.setTextColor(0, 0, 0);
      const headers = ['Item', 'Qty', 'Price', 'Packing', 'Total'];
      const headerX = [20, 80, 120, 150, 180];
      const colWidth = [60, 40, 30, 30, 30];
      
      headers.forEach((header, index) => {
        doc.text(header, headerX[index], yPosition);
      });
      yPosition += 15;
      
      // Draw table header line
      doc.setDrawColor(0, 0, 0);
      doc.line(20, yPosition, 190, yPosition);
      yPosition += 10;
      
      // Table Data - Show all items from stored order data
      const orderItems = orderDataForPDF.length > 0 ? orderDataForPDF : cart;
      console.log('Processing order items for PDF:', orderItems.length);
      orderItems.forEach((item, index) => {
        console.log(`Processing item ${index}:`, item);
        
        const itemTotal = parseFloat(item.price) * item.quantity;
        const packingTotal = (item.includePacking && item.packingCharges) ? (item.packingCharges * item.quantity) : 0;
        const itemGrandTotal = itemTotal + packingTotal;
        
        // Item name (truncate if too long)
        let itemName = item.name || 'Unknown Item';
        if (itemName.length > 15) {
          itemName = itemName.substring(0, 12) + '...';
        }
        
        console.log(`Item ${index} - Name: ${itemName}, Total: ${itemGrandTotal}`);
        
        doc.text(itemName, 20, yPosition);
        
        // Quantity
        const quantityText = (item.quantity || 0).toString();
        doc.text(quantityText, 80, yPosition, { align: 'center' });
        
        // Price
        const priceText = 'Rs ' + itemTotal.toFixed(2);
        doc.text(priceText, 120, yPosition, { align: 'right' });
        
        // Packing
        const packingText = packingTotal > 0 ? 'Rs ' + packingTotal.toFixed(2) : '-';
        doc.text(packingText, 150, yPosition, { align: 'right' });
        
        // Total
        doc.setFontSize(12);
        doc.setFont('helvetica', 'bold');
        const totalText = 'Rs ' + itemGrandTotal.toFixed(2);
        doc.text(totalText, 180, yPosition, { align: 'right' });
        doc.setFont('helvetica', 'normal');
        
        yPosition += 15;
      });
      
      // Draw table bottom line
      doc.setDrawColor(0, 0, 0);
      doc.line(20, yPosition, 190, yPosition);
      yPosition += 20;
      
      // Calculate and display order summary using stored data
      const orderSubtotal = orderItems.reduce((total, item) => total + (parseFloat(item.price) * item.quantity), 0);
      const orderPacking = orderItems.reduce((total, item) => {
        if (item.includePacking && item.packingCharges) {
          return total + (item.packingCharges * item.quantity);
        }
        return total;
      }, 0);
      const orderGrandTotal = orderSubtotal + orderPacking;
      
      console.log('Order Summary - Subtotal:', orderSubtotal, 'Packing:', orderPacking, 'Grand Total:', orderGrandTotal);
      
      // Order Summary Section
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.text('Order Summary:', 20, yPosition);
      yPosition += 20;
      
      doc.setFontSize(12);
      const subtotalText = 'Rs ' + orderSubtotal.toFixed(2);
      doc.text('Items Subtotal: ' + subtotalText, 20, yPosition);
      yPosition += 15;
      
      if (orderPacking > 0) {
        const packingText = 'Rs ' + orderPacking.toFixed(2);
        doc.text('Packing Charges: ' + packingText, 20, yPosition);
        yPosition += 15;
      }
      
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(40, 167, 69);
      const grandTotalText = 'Rs ' + orderGrandTotal.toFixed(2);
      doc.text('Grand Total: ' + grandTotalText, 20, yPosition);
      yPosition += 30;
      
      // Footer
      doc.setFontSize(10);
      doc.setTextColor(102, 102, 102);
      doc.text('Thank you for your order!', 105, yPosition, { align: 'center' });
      yPosition += 10;
      doc.text('Please show this token at the counter', 105, yPosition, { align: 'center' });
      yPosition += 10;
      doc.text('Generated on: ' + new Date().toLocaleString('en-IN'), 105, yPosition, { align: 'center' });
      
      // Save the PDF
      const fileName = `Order-Token-${orderToken}.pdf`;
      console.log('Saving PDF with filename:', fileName);
      
      doc.save(fileName);
      console.log('PDF Generation Completed Successfully');
      
    } catch (error) {
      console.error('PDF Generation Error:', error);
      alert('Error generating PDF: ' + error.message);
    }
  };

  if (cart.length === 0 && !orderComplete) {
    return (
      <div className="card">
        <div className="card-header">
          <h2>Checkout</h2>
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

  if (orderComplete) {
    return (
      <div className="card">
        <div className="card-header">
          <h2>Order Placed Successfully!</h2>
        </div>
        
        <div className="token-display">
          <p style={{ fontSize: '18px', color: '#6c757d', marginBottom: '20px' }}>
            Your order has been placed successfully. Please save your order token:
          </p>
          
          <div className="token-number">
            {orderToken}
          </div>
          
          <p style={{ color: '#6c757d', marginTop: '20px' }}>
            You can use this token to track your order status with the respective sellers.
          </p>
          
          <div style={{ marginTop: '30px', display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button 
              onClick={handleBackToCenter}
              className="btn btn-secondary"
            >
              Back to Center Selection
            </button>
            <button 
              className="btn btn-secondary"
              onClick={() => {
                navigator.clipboard.writeText(orderToken);
                alert('Token copied to clipboard!');
              }}
            >
              Copy Token
            </button>
            <button 
              className="btn btn-info"
              onClick={handlePrintToken}
              title="Print order token"
            >
              Print
            </button>
            <button 
              className="btn btn-success"
              onClick={handleDownloadPDF}
              title="Download order token as PDF"
            >
              Download PDF
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Confirmation Modal
  if (showConfirmationModal) {
    return (
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000
      }}>
        <div style={{
          backgroundColor: 'white',
          padding: '30px',
          borderRadius: '10px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.15)',
          maxWidth: '500px',
          width: '90%'
        }}>
          <h3 style={{ marginBottom: '20px', textAlign: 'center', color: '#333' }}>
            Confirm Your Order
          </h3>
          
          <p style={{ marginBottom: '25px', textAlign: 'center', color: '#6c757d', fontSize: '16px' }}>
            Do you want to place order and download token as PDF?
          </p>
          
          <div style={{ marginBottom: '25px' }}>
            <label style={{ 
              display: 'flex', 
              alignItems: 'center', 
              marginBottom: '15px',
              cursor: 'pointer',
              fontSize: '16px'
            }}>
              <input
                type="radio"
                name="pdfDownload"
                value="yes"
                checked={downloadPDF === 'yes'}
                onChange={(e) => setDownloadPDF(e.target.value)}
                style={{ marginRight: '10px' }}
              />
              <span>Yes, place order and download PDF with token number</span>
            </label>
            
            <label style={{ 
              display: 'flex', 
              alignItems: 'center',
              cursor: 'pointer',
              fontSize: '16px'
            }}>
              <input
                type="radio"
                name="pdfDownload"
                value="no"
                checked={downloadPDF === 'no'}
                onChange={(e) => setDownloadPDF(e.target.value)}
                style={{ marginRight: '10px' }}
              />
              <span>No, cancel order and go back to center selection</span>
            </label>
          </div>
          
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button
              className="btn btn-secondary"
              onClick={cancelOrder}
              style={{ minWidth: '120px' }}
            >
              Cancel
            </button>
            <button
              className="btn btn-primary"
              onClick={confirmOrder}
              disabled={loading}
              style={{ minWidth: '120px' }}
            >
              {loading ? 'Placing Order...' : 'Confirm Order'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <h2>Checkout</h2>
          <p style={{ color: '#6c757d', fontSize: '14px', margin: '10px 0' }}>
            Center ID: {selectedCenter}
          </p>
        </div>
        
        <div style={{ marginBottom: '30px' }}>
          <h3 style={{ marginBottom: '15px' }}>Order Summary</h3>
          <table className="table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Quantity</th>
                <th>Price</th>
                <th>Packing</th>
                <th>Total</th>
              </tr>
            </thead>
            <tbody>
              {cart.map(item => {
                const itemTotal = parseFloat(item.price) * item.quantity;
                const packingTotal = (item.includePacking && item.packingCharges) ? (item.packingCharges * item.quantity) : 0;
                const itemGrandTotal = itemTotal + packingTotal;
                
                return (
                  <tr key={item.id}>
                    <td>{item.name}</td>
                    <td>{item.quantity}</td>
                    <td>₹{parseFloat(item.price).toFixed(2)}</td>
                    <td>
                      {item.includePacking && item.packingCharges ? 
                        `₹${packingTotal.toFixed(2)}` : 
                        '-'
                      }
                    </td>
                    <td>₹{itemGrandTotal.toFixed(2)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        
        <div className="cart-total" style={{ 
          padding: '20px', 
          backgroundColor: '#f8f9fa', 
          borderRadius: '8px',
          marginTop: '20px'
        }}>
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
        </div>
        
        {error && (
          <div className="alert alert-error">
            {error}
          </div>
        )}
        
        <div style={{ display: 'flex', gap: '10px', justifyContent: 'space-between', marginTop: '30px' }}>
          <Link to="/cart" className="btn btn-secondary">
            Back to Cart
          </Link>
          
          <button
            className="btn btn-primary"
            onClick={processPayment}
            disabled={loading}
            style={{ minWidth: '150px' }}
          >
            {loading ? 'Processing...' : 'Place Order'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserCheckout;
