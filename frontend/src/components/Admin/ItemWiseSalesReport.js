import React, { useState, useEffect } from 'react';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';

const ItemWiseSalesReport = () => {
  const [salesData, setSalesData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(new Date().toISOString().split('T')[0]);
  const [dateRangeMode, setDateRangeMode] = useState(false);
  const [selectedCenters, setSelectedCenters] = useState([]);
  const [centers, setCenters] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [userRole, setUserRole] = useState('admin');

  useEffect(() => {
    // Get user role from localStorage
    const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');
    setUserRole(adminData.role || 'admin');
    
    fetchCenters();
    fetchSalesReport();
  }, [selectedDate, startDate, endDate, dateRangeMode, selectedCenters]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (showDropdown && !event.target.closest('.center-dropdown')) {
        setShowDropdown(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showDropdown]);

  const fetchSalesReport = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      let url;
      if (dateRangeMode) {
        url = `/api/admin/reports/item-wise-sales?startDate=${startDate}&endDate=${endDate}`;
      } else {
        url = `/api/admin/reports/item-wise-sales?date=${selectedDate}`;
      }
      
      // Add center IDs to URL if centers are selected
      if (selectedCenters.length > 0) {
        const centerIds = selectedCenters.join(',');
        url += `&centerIds=${centerIds}`;
      }

      const response = await fetch(url, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch sales report');
      }
      
      const data = await response.json();
      console.log('Sales report data received:', data);
      
      // Handle grouped data (multiple centers) vs regular data
      if (data.grouped && data.centers) {
        setSalesData(data.centers);
      } else {
        setSalesData(data);
      }
    } catch (err) {
      console.error('Error fetching sales report:', err);
      setError('Failed to fetch sales report');
    } finally {
      setLoading(false);
    }
  };

  const fetchCenters = async () => {
    try {
      const token = localStorage.getItem('adminToken');
      if (!token) {
        throw new Error('Admin authentication required');
      }

      const response = await fetch('/api/admin/centers', {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (!response.ok) {
        throw new Error('Failed to fetch centers');
      }
      
      const data = await response.json();
      setCenters(data);
    } catch (error) {
      console.error('Error fetching centers:', error);
    }
  };

  const handlePrint = () => {
    const printContent = document.getElementById('printable-report');
    const printWindow = window.open('', '_blank');
    
    printWindow.document.write(`
      <html>
        <head>
          <title>Item Wise Sales Report - ${!dateRangeMode ? selectedDate : `${startDate}-to-${endDate}`}</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            h1 { text-align: center; color: #333; }
            h2 { color: #666; }
            table { width: 100%; border-collapse: collapse; margin: 20px 0; }
            th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
            th { background-color: #f5f5f5; font-weight: bold; }
            .total-row { font-weight: bold; background-color: #f9f9f9; }
            .text-right { text-align: right; }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    
    printWindow.document.close();
    printWindow.print();
  };

  const handleDownloadPDF = async () => {
    // Create a fixed-size container for PDF rendering
    const pdfContainer = document.createElement('div');
    pdfContainer.style.position = 'absolute';
    pdfContainer.style.left = '-9999px';
    pdfContainer.style.top = '0';
    pdfContainer.style.width = '794px'; // 210mm * 96DPI / 25.4mm/inch = 794px
    pdfContainer.style.minHeight = '1123px'; // 297mm * 96DPI / 25.4mm/inch = 1123px
    pdfContainer.style.backgroundColor = '#ffffff';
    pdfContainer.style.padding = '20px';
    pdfContainer.style.boxSizing = 'border-box';
    pdfContainer.style.fontFamily = 'Arial, sans-serif';
    
    // Clone content and apply A4-specific styles
    const originalElement = document.getElementById('printable-report');
    const clonedElement = originalElement.cloneNode(true);
    
    // Fix all widths to fit A4
    clonedElement.style.width = '754px'; // 794px - 40px padding
    clonedElement.style.maxWidth = '754px';
    clonedElement.style.margin = '0';
    clonedElement.style.boxSizing = 'border-box';
    
    // Fix table width
    const tables = clonedElement.getElementsByTagName('table');
    for (let table of tables) {
      table.style.width = '100%';
      table.style.tableLayout = 'fixed';
    }
    
    pdfContainer.appendChild(clonedElement);
    document.body.appendChild(pdfContainer);
    
    try {
      // Wait for styles to apply
      await new Promise(resolve => setTimeout(resolve, 50));
      
      const canvas = await html2canvas(pdfContainer, {
        scale: 2,
        logging: false,
        useCORS: true,
        backgroundColor: '#ffffff',
        width: 794,
        height: pdfContainer.scrollHeight,
        windowWidth: 794,
        windowHeight: pdfContainer.scrollHeight
      });
      
      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      // A4 dimensions in mm
      const A4_WIDTH_MM = 210;
      const A4_HEIGHT_MM = 297;
      
      // Calculate image dimensions to fit A4 width with margins
      const pageMargin = 10; // 10mm margins on each side
      const contentWidth = A4_WIDTH_MM - (2 * pageMargin);
      const imgWidth = contentWidth;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      let position = 0;
      let pageCount = 0;
      
      // Add pages until all content is rendered
      while (position < imgHeight) {
        if (pageCount > 0) {
          pdf.addPage();
        }
        
        // Calculate how much of the image fits on this page
        const pageSpace = A4_HEIGHT_MM - (2 * pageMargin);
        const pageImgHeight = Math.min(pageSpace, imgHeight - position);
        
        // Calculate the source crop for this page
        const sourceY = (position / imgHeight) * canvas.height;
        const sourceHeight = (pageImgHeight / imgHeight) * canvas.height;
        
        // Create a temporary canvas for this page
        const pageCanvas = document.createElement('canvas');
        pageCanvas.width = canvas.width;
        pageCanvas.height = sourceHeight;
        const ctx = pageCanvas.getContext('2d');
        ctx.drawImage(canvas, 0, sourceY, canvas.width, sourceHeight, 0, 0, canvas.width, sourceHeight);
        
        const pageImgData = pageCanvas.toDataURL('image/png');
        
        // Add to PDF
        pdf.addImage(pageImgData, 'PNG', pageMargin, pageMargin, imgWidth, pageImgHeight);
        
        position += pageImgHeight;
        pageCount++;
      }
      
      pdf.save(`Item-Wise-Sales-Report-${!dateRangeMode ? selectedDate : `${startDate}-to-${endDate}`}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
      setError('Failed to generate PDF');
    } finally {
      // Clean up
      if (pdfContainer.parentNode) {
        pdfContainer.parentNode.removeChild(pdfContainer);
      }
    }
  };

  const calculateTotalRevenue = () => {
    if (salesData && typeof salesData === 'object' && !Array.isArray(salesData)) {
      // Grouped data (multiple centers)
      return Object.values(salesData).reduce((total, center) => {
        return total + center.items.reduce((centerTotal, item) => centerTotal + parseFloat(item.total_revenue), 0);
      }, 0);
    } else {
      // Regular array data
      const total = salesData.reduce((total, item) => total + parseFloat(item.total_revenue), 0);
      return total;
    }
  };

  const calculateTotalCashRevenue = () => {
    if (salesData && typeof salesData === 'object' && !Array.isArray(salesData)) {
      // Grouped data (multiple centers)
      return Object.values(salesData).reduce((total, center) => {
        return total + center.items.reduce((centerTotal, item) => centerTotal + parseFloat(item.cash_amount || 0), 0);
      }, 0);
    } else {
      // Regular array data
      const total = salesData.reduce((total, item) => total + parseFloat(item.cash_amount || 0), 0);
      return total;
    }
  };

  const calculateTotalOnlineRevenue = () => {
    if (salesData && typeof salesData === 'object' && !Array.isArray(salesData)) {
      // Grouped data (multiple centers)
      return Object.values(salesData).reduce((total, center) => {
        return total + center.items.reduce((centerTotal, item) => centerTotal + parseFloat(item.online_amount || 0), 0);
      }, 0);
    } else {
      // Regular array data
      const total = salesData.reduce((total, item) => total + parseFloat(item.online_amount || 0), 0);
      return total;
    }
  };

  const calculateTotalQuantity = () => {
    if (salesData && typeof salesData === 'object' && !Array.isArray(salesData)) {
      // Grouped data (multiple centers)
      return Object.values(salesData).reduce((total, center) => {
        return total + center.items.reduce((centerTotal, item) => centerTotal + parseInt(item.total_quantity), 0);
      }, 0);
    } else {
      // Regular array data
      return salesData.reduce((total, item) => total + parseInt(item.total_quantity), 0);
    }
  };

  if (loading) {
    return <div className="loading">Loading sales report...</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
        <div>
          <h3>Item Wise Sales Report</h3>
          {userRole === 'center_admin' && (
            <p style={{ margin: '5px 0 0 0', color: '#6c757d', fontSize: '14px' }}>
              Showing sales data for your center only
            </p>
          )}
        </div>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={!dateRangeMode}
                  onChange={() => setDateRangeMode(false)}
                  style={{ cursor: 'pointer' }}
                />
                <span>Single Date</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: '5px', cursor: 'pointer' }}>
                <input
                  type="radio"
                  checked={dateRangeMode}
                  onChange={() => setDateRangeMode(true)}
                  style={{ cursor: 'pointer' }}
                />
                <span>Date Range</span>
              </label>
            </div>
            
            {!dateRangeMode ? (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                style={{ padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
              />
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  style={{ padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
                />
                <span>to</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  min={startDate}
                  style={{ padding: '8px', border: '1px solid #ddd', borderRadius: '4px' }}
                />
              </div>
            )}
          </div>
          
          {userRole === 'admin' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <label style={{ fontSize: '14px', fontWeight: '500' }}>Select Centers:</label>
              <div className="center-dropdown" style={{ position: 'relative' }}>
                <div 
                  style={{
                    width: '200px',
                    padding: '8px',
                    border: '1px solid #ddd',
                    borderRadius: '4px',
                    backgroundColor: '#fff',
                    cursor: 'pointer',
                    fontSize: '14px',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                  onClick={() => setShowDropdown(!showDropdown)}
                >
                  <span>
                    {selectedCenters.length === 0 
                      ? 'Select Centers' 
                      : `${selectedCenters.length} center${selectedCenters.length > 1 ? 's' : ''} selected`
                    }
                  </span>
                  <span style={{ color: '#6c757d' }}>▼</span>
                </div>
                
                {showDropdown && (
                  <div style={{
                    position: 'absolute',
                    top: '100%',
                    left: 0,
                    right: 0,
                    backgroundColor: '#fff',
                    border: '1px solid #ddd',
                    borderTop: 'none',
                    borderRadius: '0 0 4px 4px',
                    maxHeight: '200px',
                    overflowY: 'auto',
                    zIndex: 1000,
                    boxShadow: '0 4px 6px rgba(0,0,0,0.1)'
                  }}>
                    {centers.map(center => (
                      <label
                        key={center.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: '8px',
                          padding: '8px 12px',
                          cursor: 'pointer',
                          fontSize: '14px',
                          borderBottom: '1px solid #f0f0f0',
                          transition: 'background-color 0.2s'
                        }}
                        onMouseEnter={(e) => e.target.style.backgroundColor = '#f8f9fa'}
                        onMouseLeave={(e) => e.target.style.backgroundColor = '#fff'}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          value={center.id}
                          checked={selectedCenters.includes(center.id.toString())}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedCenters(prev => [...prev, center.id.toString()]);
                            } else {
                              setSelectedCenters(prev => prev.filter(id => id !== center.id.toString()));
                            }
                          }}
                          style={{ cursor: 'pointer' }}
                          onClick={(e) => e.stopPropagation()}
                        />
                        {center.name}
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
          
          <button className="btn btn-secondary" onClick={fetchSalesReport}>
            Refresh
          </button>
          <button className="btn btn-primary" onClick={handlePrint}>
            Print Report
          </button>
          <button className="btn btn-success" onClick={handleDownloadPDF}>
            Download PDF
          </button>
        </div>
      </div>

      {error && (
        <div className="alert alert-error">
          {error}
        </div>
      )}

      <div id="printable-report">
        <h1 style={{ textAlign: 'center', marginBottom: '10px' }}>Item Wise Sales Report</h1>
        <h2 style={{ textAlign: 'center', marginBottom: '30px', color: '#666' }}>
          {!dateRangeMode ? (
            <>Date: {new Date(selectedDate).toLocaleDateString()}</>
          ) : (
            <>Date Range: {new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}</>
          )}
          {userRole === 'admin' && selectedCenters.length > 0 && (
            <span style={{ marginLeft: '20px', fontSize: '14px' }}>
              | Centers: {selectedCenters.map(id => {
                const center = centers.find(c => c.id.toString() === id);
                return center ? center.name : '';
              }).filter(Boolean).join(', ')}
            </span>
          )}
        </h2>

        {salesData.length === 0 ? (
          <div className="loading" style={{ textAlign: 'center', padding: '40px' }}>
            No sales data found for the selected date
          </div>
        ) : (
          <>
            {salesData && typeof salesData === 'object' && !Array.isArray(salesData) ? (
              // Multiple centers selected - show center-wise cards
              Object.entries(salesData).map(([centerId, centerData]) => (
                <div key={centerId} style={{ marginBottom: '30px' }}>
                  <div className="card" style={{ 
                    border: '1px solid #ddd', 
                    borderRadius: '8px', 
                    boxShadow: '0 2px 4px rgba(0,0,0,0.1)' 
                  }}>
                    <div className="card-header" style={{ 
                      backgroundColor: '#f8f9fa', 
                      padding: '15px', 
                      borderBottom: '1px solid #ddd',
                      borderRadius: '8px 8px 0 0'
                    }}>
                      <h3 style={{ margin: 0, color: '#2c3e50', fontSize: '1.2rem' }}>
                        {centerData.center_name}
                      </h3>
                      <p style={{ margin: '5px 0 0 0', color: '#6c757d', fontSize: '14px' }}>
                        Center ID: {centerId} | Items: {centerData.items.length}
                      </p>
                    </div>
                    <div style={{ padding: '20px' }}>
                      {centerData.items.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '40px', color: '#6c757d' }}>
                          No sales data found for this center on selected date
                        </div>
                      ) : (
                        <table className="table" style={{ marginBottom: 0 }}>
                          <thead>
                            <tr>
                              <th>Item Name</th>
                              <th style={{ textAlign: 'right' }}>Total Quantity Sold</th>
                              <th style={{ textAlign: 'right' }}>Cash Amount (₹)</th>
                              <th style={{ textAlign: 'right' }}>Online Amount (₹)</th>
                              <th style={{ textAlign: 'right' }}>Total Revenue (₹)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {centerData.items.map((item, index) => (
                              <tr key={index}>
                                <td style={{ fontWeight: '500' }}>{item.item_name}</td>
                                <td style={{ textAlign: 'right' }}>{item.total_quantity}</td>
                                <td style={{ textAlign: 'right' }}>₹{parseFloat(item.cash_amount || 0).toFixed(2)}</td>
                                <td style={{ textAlign: 'right' }}>₹{parseFloat(item.online_amount || 0).toFixed(2)}</td>
                                <td style={{ textAlign: 'right' }}>₹{parseFloat(item.total_revenue).toFixed(2)}</td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="total-row">
                              <td><strong>Total</strong></td>
                              <td style={{ textAlign: 'right' }}><strong>
                                {centerData.items.reduce((total, item) => total + parseInt(item.total_quantity), 0)}
                              </strong></td>
                              <td style={{ textAlign: 'right' }}><strong>
                                ₹{centerData.items.reduce((total, item) => total + parseFloat(item.cash_amount || 0), 0).toFixed(2)}
                              </strong></td>
                              <td style={{ textAlign: 'right' }}><strong>
                                ₹{centerData.items.reduce((total, item) => total + parseFloat(item.online_amount || 0), 0).toFixed(2)}
                              </strong></td>
                              <td style={{ textAlign: 'right' }}><strong>
                                ₹{centerData.items.reduce((total, item) => total + parseFloat(item.total_revenue), 0).toFixed(2)}
                              </strong></td>
                            </tr>
                          </tfoot>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              // Single center or no center filter - show regular table
              <table className="table">
                <thead>
                  <tr>
                    <th>Item Name</th>
                    <th style={{ textAlign: 'right' }}>Total Quantity Sold</th>
                    <th style={{ textAlign: 'right' }}>Cash Amount (₹)</th>
                    <th style={{ textAlign: 'right' }}>Online Amount (₹)</th>
                    <th style={{ textAlign: 'right' }}>Total Revenue (₹)</th>
                  </tr>
                </thead>
                <tbody>
                  {salesData.map((item, index) => (
                    <tr key={index}>
                      <td style={{ fontWeight: '500' }}>{item.item_name}</td>
                      <td style={{ textAlign: 'right' }}>{item.total_quantity}</td>
                      <td style={{ textAlign: 'right' }}>₹{parseFloat(item.cash_amount || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right' }}>₹{parseFloat(item.online_amount || 0).toFixed(2)}</td>
                      <td style={{ textAlign: 'right' }}>₹{parseFloat(item.total_revenue).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="total-row">
                    <td><strong>Total</strong></td>
                    <td style={{ textAlign: 'right' }}><strong>{calculateTotalQuantity()}</strong></td>
                    <td style={{ textAlign: 'right' }}><strong>₹{calculateTotalCashRevenue().toFixed(2)}</strong></td>
                    <td style={{ textAlign: 'right' }}><strong>₹{calculateTotalOnlineRevenue().toFixed(2)}</strong></td>
                    <td style={{ textAlign: 'right' }}><strong>₹{calculateTotalRevenue().toFixed(2)}</strong></td>
                  </tr>
                </tfoot>
              </table>
            )}

            <div style={{ marginTop: '30px', padding: '20px', border: '1px solid #ddd', borderRadius: '4px' }}>
              <h4 style={{ margin: '0 0 10px 0' }}>Summary</h4>
              <p style={{ margin: '5px 0' }}><strong>Total Items Sold:</strong> {calculateTotalQuantity()}</p>
              <p style={{ margin: '5px 0' }}><strong>Total Cash Revenue:</strong> ₹{calculateTotalCashRevenue().toFixed(2)}</p>
              <p style={{ margin: '5px 0' }}><strong>Total Online Revenue:</strong> ₹{calculateTotalOnlineRevenue().toFixed(2)}</p>
              <p style={{ margin: '5px 0' }}><strong>Total Revenue:</strong> ₹{calculateTotalRevenue().toFixed(2)}</p>
              <p style={{ margin: '5px 0' }}><strong>Report Date:</strong> {!dateRangeMode ? new Date(selectedDate).toLocaleDateString() : `${new Date(startDate).toLocaleDateString()} - ${new Date(endDate).toLocaleDateString()}`}</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default ItemWiseSalesReport;
