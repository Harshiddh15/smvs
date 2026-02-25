import React, { useState, useRef, useEffect } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const GetBill = () => {
  const [token, setToken] = useState('');
  const [orderData, setOrderData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [downloadStatus, setDownloadStatus] = useState('');
  
  // Store PDF container reference
  const pdfContainerRef = useRef(null);

  const handleFetchOrder = async () => {
    if (!token.trim()) {
      setError('Please enter a token number');
      return;
    }

    setLoading(true);
    setError('');
    setOrderData(null);

    try {
      const response = await fetch(`/api/user/order/${token}`);
      
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        
        if (response.status === 404) {
          setError('Order not found');
        } else if (response.status === 400) {
          setError('Order cancelled, bill unavailable');
        } else if (response.status === 403) {
          setError(errorData.error || 'Please complete payment verification from admin panel');
          return; // Don't set orderData for unverified orders
        } else {
          setError('Failed to fetch order');
        }
        return;
      }
      
      const data = await response.json();
      console.log('Full order data:', data); // Debug full API response
      setOrderData(data);
    } catch (err) {
      setError('Failed to fetch order');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadBill = async () => {
    if (!orderData) return;

    try {
      setDownloadStatus('Generating PDF...');
      
      // Calculate A4 dimensions in pixels at 96 DPI
      const A4_WIDTH_MM = 210;
      const A4_HEIGHT_MM = 297;
      const MM_TO_PIXEL = 96 / 25.4; // 96 DPI, 25.4mm per inch
      
      const pdfWidthPx = A4_WIDTH_MM * MM_TO_PIXEL;
      const pdfHeightPx = A4_HEIGHT_MM * MM_TO_PIXEL;

      // Set fixed dimensions for PDF container
      const pdfContainer = pdfContainerRef.current;
      pdfContainer.style.width = `${pdfWidthPx}px`;
      pdfContainer.style.minHeight = 'auto';
      pdfContainer.style.position = 'absolute';
      pdfContainer.style.left = '-9999px';
      pdfContainer.style.top = '0';
      pdfContainer.style.backgroundColor = '#ffffff';

      // Force a reflow
      await new Promise(resolve => setTimeout(resolve, 100));

      const canvas = await html2canvas(pdfContainer, {
        scale: 2, // Higher scale for better quality
        useCORS: true,
        backgroundColor: '#ffffff',
        logging: false,
        width: pdfWidthPx,
        height: pdfContainer.scrollHeight,
        windowWidth: pdfWidthPx,
        windowHeight: pdfContainer.scrollHeight
      });

      // Reset container styles
      pdfContainer.style.width = '';
      pdfContainer.style.position = '';
      pdfContainer.style.left = '';
      pdfContainer.style.top = '';
      pdfContainer.style.minHeight = '';

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      // Calculate dimensions for PDF
      const imgWidth = A4_WIDTH_MM;
      const pageHeight = A4_HEIGHT_MM;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;

      let heightLeft = imgHeight;
      let position = 0;

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Add additional pages if content overflows
      while (heightLeft > 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`Bill-${orderData.token}.pdf`);
      setDownloadStatus('PDF bill downloaded successfully!');
      
    } catch (error) {
      console.error('Error generating PDF:', error);
      setError('Failed to generate bill');
      setDownloadStatus('');
    }
  };

  const calculateGrandTotal = () => {
    if (!orderData || !orderData.items) return 0;
    return orderData.items.reduce(
      (total, item) => total + parseFloat(item.total_price),
      0
    );
  };

  // Calculate packing total for each item
  const calculatePackingTotal = (item) => {
    if (item.include_packing === 'yes' && item.packing_charges) {
      return parseFloat(item.packing_charges) * item.quantity;
    }
    return 0;
  };

  // Render PDF content component
  const renderPDFContent = () => {
    if (!orderData) return null;

    return (
      <div 
        ref={pdfContainerRef}
        id="pdf-content"
        className="pdf-content"
        style={{
          fontFamily: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif",
          padding: '20mm',
          boxSizing: 'border-box',
          backgroundColor: '#ffffff'
        }}
      >
        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: '24px', paddingBottom: '16px', borderBottom: '2px solid #e0e0e0' }}>
          <div style={{ 
            display: 'inline-block', 
            backgroundColor: '#4a6bff', 
            color: 'white', 
            padding: '12px',
            borderRadius: '50%',
            marginBottom: '12px'
          }}>
            <span style={{ fontSize: '20px' }}>🍽️</span>
          </div>
          <h1 style={{ 
            color: '#2d3748', 
            margin: '8px 0',
            fontSize: '28px',
            fontWeight: '700'
          }}>Food Ordering System</h1>
          <p style={{ 
            color: '#718096', 
            margin: 0,
            fontSize: '16px',
            fontWeight: '500'
          }}>Bill/Invoice</p>
        </div>

        {/* Order Info */}
        <div style={{ 
          backgroundColor: '#f8fafc', 
          borderRadius: '8px',
          padding: '20px',
          marginBottom: '24px',
          border: '1px solid #e2e8f0'
        }}>
          <h2 style={{ 
            color: '#2d3748', 
            marginBottom: '16px',
            fontSize: '18px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <span>📋</span>
            Token Number: 
            <span style={{ 
              backgroundColor: '#4a6bff', 
              color: 'white',
              padding: '4px 12px',
              borderRadius: '4px',
              marginLeft: '8px',
              fontSize: '16px'
            }}>
              {orderData.token}
            </span>
          </h2>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap' }}>
            <div>
              <p style={{ margin: '8px 0', color: '#4a5568', fontSize: '14px' }}>
                <strong>Date:</strong> {new Date(orderData.created_at).toLocaleDateString()}
              </p>
              <p style={{ margin: '8px 0', color: '#4a5568', fontSize: '14px' }}>
                <strong>Time:</strong> {new Date(orderData.created_at).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </p>
            </div>
            <div>
              <p style={{ margin: '8px 0', color: '#4a5568', fontSize: '14px' }}>
                <strong>Status:</strong>
                <span style={{ 
                  backgroundColor: orderData.status === 'completed' ? '#48bb78' : '#ed8936',
                  color: 'white',
                  padding: '4px 12px',
                  borderRadius: '4px',
                  marginLeft: '8px',
                  fontSize: '14px'
                }}>
                  {orderData.status === 'completed' ? 'Paid' : orderData.status}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Order Items Table */}
        <div style={{ marginBottom: '24px' }}>
          <table style={{ 
            width: '100%', 
            borderCollapse: 'collapse',
            fontSize: '14px'
          }}>
            <thead>
              <tr style={{ 
                backgroundColor: '#4a6bff', 
                color: 'white',
                textAlign: 'left'
              }}>
                <th style={{ padding: '12px 16px', border: '1px solid #e2e8f0' }}>Item Name</th>
                <th style={{ padding: '12px 16px', border: '1px solid #e2e8f0', textAlign: 'center' }}>Quantity</th>
                <th style={{ padding: '12px 16px', border: '1px solid #e2e8f0', textAlign: 'right' }}>Unit Price</th>
                <th style={{ padding: '12px 16px', border: '1px solid #e2e8f0', textAlign: 'right' }}>Packing Charges</th>
                <th style={{ padding: '12px 16px', border: '1px solid #e2e8f0', textAlign: 'right' }}>Total</th>
              </tr>
            </thead>
            <tbody>
              {orderData.items.map((item, index) => (
                <tr key={index} style={{ 
                  borderBottom: '1px solid #e2e8f0',
                  backgroundColor: index % 2 === 0 ? '#ffffff' : '#f8fafc'
                }}>
                  <td style={{ padding: '12px 16px', color: '#2d3748', fontWeight: '500' }}>
                    {item.item_name}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'center' }}>
                    <span style={{ 
                      backgroundColor: '#4299e1', 
                      color: 'white',
                      padding: '4px 12px',
                      borderRadius: '4px',
                      fontWeight: '600'
                    }}>
                      {item.quantity}
                    </span>
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: '#4a5568' }}>
                    ₹{parseFloat(item.price).toFixed(2)}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: '#9f7aea' }}>
                    {item.include_packing === 'yes' && item.packing_charges ? 
                      `₹${calculatePackingTotal(item).toFixed(2)}` : '-'}
                  </td>
                  <td style={{ padding: '12px 16px', textAlign: 'right', color: '#4a6bff', fontWeight: '600' }}>
                    ₹{parseFloat(item.total_price).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr style={{ 
                backgroundColor: '#f0f4f8',
                fontWeight: '600'
              }}>
                <td colSpan="4" style={{ 
                  padding: '12px 16px',
                  textAlign: 'right',
                  border: '1px solid #e2e8f0',
                  color: '#2d3748'
                }}>
                  Subtotal:
                </td>
                <td style={{ 
                  padding: '12px 16px',
                  textAlign: 'right',
                  border: '1px solid #e2e8f0',
                  color: '#4a6bff',
                  fontWeight: '600'
                }}>
                  ₹{calculateGrandTotal().toFixed(2)}
                </td>
              </tr>
              <tr style={{ 
                backgroundColor: '#c6f6d5',
                fontWeight: '700',
                fontSize: '16px'
              }}>
                <td colSpan="4" style={{ 
                  padding: '16px',
                  textAlign: 'right',
                  border: '1px solid #e2e8f0',
                  color: '#2f855a',
                  fontSize: '18px'
                }}>
                  Grand Total:
                </td>
                <td style={{ 
                  padding: '16px',
                  textAlign: 'right',
                  border: '1px solid #e2e8f0',
                  color: '#2f855a',
                  fontSize: '18px'
                }}>
                  ₹{calculateGrandTotal().toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Payment Status */}
        <div style={{ 
          backgroundColor: '#f0fff4',
          border: '2px solid #9ae6b4',
          borderRadius: '8px',
          padding: '16px',
          marginBottom: '24px'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div style={{ 
              backgroundColor: '#48bb78',
              color: 'white',
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              ✓
            </div>
            <div>
              <h3 style={{ 
                color: '#276749', 
                margin: 0,
                fontSize: '16px',
                fontWeight: '600'
              }}>
                Payment Status
              </h3>
              <p style={{ 
                color: '#276749', 
                margin: '4px 0 0 0',
                fontSize: '14px',
                fontWeight: '500'
              }}>
                Payment Completed Successfully
              </p>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ 
          textAlign: 'center',
          marginTop: '32px',
          paddingTop: '24px',
          borderTop: '1px solid #e2e8f0'
        }}>
          <div style={{ marginBottom: '12px', color: '#e53e3e', fontSize: '20px' }}>
            ❤️
          </div>
          <h3 style={{ 
            color: '#4a5568', 
            margin: '8px 0',
            fontSize: '16px',
            fontWeight: '600'
          }}>
            Thank you for your order!
          </h3>
          <p style={{ 
            color: '#718096', 
            margin: 0,
            fontSize: '14px'
          }}>
            We appreciate your business. Visit us again soon!
          </p>
        </div>
      </div>
    );
  };

  return (
    <div className="container">
      <div className="row justify-content-center">
        <div className="col-lg-8 col-md-10">
          <div className="card shadow-lg border-0 overflow-hidden">
            <div className="card-header bg-gradient-primary text-white py-4">
              <div className="d-flex align-items-center">
                <div className="d-inline-flex align-items-center justify-content-center bg-white bg-opacity-20 rounded-circle me-3" style={{width: '40px', height: '40px'}}>
                  <i className="fas fa-file-invoice-dollar text-white"></i>
                </div>
                <div>
                  <h4 className="mb-0 fw-bold">Get Token</h4>
                  <p className="mb-0 opacity-75 small">Download your order Token in PDF format</p>
                </div>
              </div>
            </div>
            <div className="card-body p-4 p-md-5">
              {/* Token Input Section */}
              <div className="mb-5">
                <label htmlFor="token" className="form-label fw-bold text-dark mb-3">
                  <i className="fas fa-hashtag text-primary me-2"></i>
                  Token Number
                </label>
                <div className="input-group input-group-lg shadow-sm">
                  <span className="input-group-text bg-white border-end-0">
                    <i className="fas fa-receipt text-primary"></i>
                  </span>
                  <input
                    type="text"
                    id="token"
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    placeholder="Enter your token number..."
                    className="form-control border-start-0 border-end-0 py-3"
                    onKeyPress={(e) => e.key === 'Enter' && handleFetchOrder()}
                  />
                  <button
                    className="btn btn-primary px-4"
                    onClick={handleFetchOrder}
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2"></span>
                        <span>Fetching...</span>
                      </>
                    ) : (
                      <>
                        <i className="fas fa-search me-2"></i>
                        <span>Get Order</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="form-text text-muted mt-2">
                  <i className="fas fa-info-circle me-1"></i>
                  Enter token number from your order confirmation
                </div>
              </div>

              {/* Alerts */}
              {error && (
                <div className="alert alert-danger alert-dismissible fade show d-flex align-items-center mb-4 shadow-sm" role="alert">
                  <i className="fas fa-exclamation-triangle me-3 fs-5"></i>
                  <div className="flex-grow-1">{error}</div>
                  <button type="button" className="btn-close" onClick={() => setError('')}></button>
                </div>
              )}

              {/* Verification Required Message */}
              {error && error.includes('payment verification') && (
                <div className="alert alert-warning alert-dismissible fade show d-flex align-items-center mb-4 shadow-sm" role="alert">
                  <i className="fas fa-clock me-3 fs-5"></i>
                  <div className="flex-grow-1">
                    <h6 className="alert-heading mb-2">Payment Verification Required</h6>
                    <p className="mb-2">
                      Your order has been placed but payment verification is pending.
                    </p>
                    <p className="mb-0">
                      <strong>Next Steps:</strong> Please contact related person and confirm your payment.
                    </p>
                  </div>
                  <button type="button" className="btn-close" onClick={() => setError('')}></button>
                </div>
              )}

              {downloadStatus && (
                <div className="alert alert-success alert-dismissible fade show d-flex align-items-center mb-4 shadow-sm" role="alert">
                  <i className="fas fa-check-circle me-3 fs-5"></i>
                  <div className="flex-grow-1">{downloadStatus}</div>
                  <button type="button" className="btn-close" onClick={() => setDownloadStatus('')}></button>
                </div>
              )}

              {/* Order Display Section */}
              {orderData && (
                <>
                  <div className="text-center mb-5">
                    <div className="d-inline-block p-3 bg-primary bg-gradient rounded-circle mb-3 shadow">
                      <i className="fas fa-file-pdf text-white fs-2"></i>
                    </div>
                    <h3 className="text-dark mb-2">Order Ready for Download</h3>
                    <p className="text-muted mb-4">Click below to download your bill as a PDF</p>
                    <button
                      className="btn btn-success btn-lg px-5 py-3 shadow-sm hover-lift"
                      onClick={handleDownloadBill}
                    >
                      <i className="fas fa-download me-2"></i>
                      Download PDF Bill
                    </button>
                  </div>

                  {/* Order Summary Preview */}
                  <div className="card border-0 shadow-sm mb-4">
                    <div className="card-header bg-light py-3">
                      <h5 className="mb-0 text-dark">
                        <i className="fas fa-clipboard-list me-2 text-primary"></i>
                        Order Summary Preview
                      </h5>
                    </div>
                    <div className="card-body">
                      <div className="row mb-3">
                        <div className="col-md-6">
                          <p className="mb-2">
                            <strong>Token:</strong>
                            <span className="badge bg-primary ms-2">{orderData.token}</span>
                          </p>
                          <p className="mb-0">
                            <strong>Date:</strong>
                            <span className="ms-2">{new Date(orderData.created_at).toLocaleDateString()}</span>
                          </p>
                        </div>
                        <div className="col-md-6">
                          <p className="mb-2">
                            <strong>Status:</strong>
                            <span className={`badge ms-2 ${orderData.status === 'completed' ? 'bg-success' : 'bg-warning'}`}>
                              {orderData.status === 'completed' ? 'Paid' : orderData.status}
                            </span>
                          </p>
                          <p className="mb-0">
                            <strong>Total:</strong>
                            <span className="ms-2 fw-bold text-success">₹{calculateGrandTotal().toFixed(2)}</span>
                          </p>
                        </div>
                      </div>
                      
                      <div className="table-responsive">
                        <table className="table table-sm table-hover">
                          <thead>
                            <tr>
                              <th>Item</th>
                              <th className="text-center">Qty</th>
                              <th className="text-end">Unit Price</th>
                              <th className="text-end">Packing</th>
                              <th className="text-end">Total</th>
                            </tr>
                          </thead>
                          <tbody>
                            {orderData.items.map((item, index) => (
                              <tr key={index}>
                                <td>{item.item_name}</td>
                                <td className="text-center">{item.quantity}</td>
                                <td className="text-end">₹{parseFloat(item.price).toFixed(2)}</td>
                                <td className="text-end">
                                  {item.include_packing === 'yes' && item.packing_charges ? 
                                    `₹${calculatePackingTotal(item).toFixed(2)}` : '-'}
                                </td>
                                <td className="text-end fw-medium">₹{parseFloat(item.total_price).toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
      
      {/* Hidden PDF Container */}
      <div style={{ position: 'absolute', left: '-9999px', top: 0 }}>
        {renderPDFContent()}
      </div>
    </div>
  );
};

export default GetBill;
