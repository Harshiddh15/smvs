import React, { useState, useEffect, useCallback } from 'react';



const OrderManagement = () => {

  const [orders, setOrders] = useState([]);

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState('');

  const [selectedOrder, setSelectedOrder] = useState(null);

  const [currentPage, setCurrentPage] = useState(1);

  const [searchTerm, setSearchTerm] = useState('');

  const [selectedDate, setSelectedDate] = useState('');

  const [selectedCenter, setSelectedCenter] = useState('');

  const [selectedSeller, setSelectedSeller] = useState('');

  const [centers, setCenters] = useState([]);

  const [sellers, setSellers] = useState([]);

  const [userRole, setUserRole] = useState('admin');

  const [orderCounts, setOrderCounts] = useState({ pending: 0, completed: 0 });

  const ordersPerPage = 10;



  useEffect(() => {

    // Get user role from localStorage

    const adminData = JSON.parse(localStorage.getItem('adminData') || '{}');

    setUserRole(adminData.role || 'admin');

    

    fetchOrders();

    fetchSellers();

    fetchCenters();

  }, [fetchOrders, fetchSellers]);



  useEffect(() => {

    // Refetch orders when filters change

    fetchOrders();

    setCurrentPage(1); // Reset to first page when filters change

  }, [selectedDate, selectedCenter, selectedSeller, fetchOrders]);



  useEffect(() => {

    // Refetch sellers when center changes

    fetchSellers();

    setSelectedSeller(''); // Reset seller selection when center changes

  }, [selectedCenter, fetchSellers]);



  const fetchSellers = useCallback(async () => {

    try {

      const token = localStorage.getItem('adminToken');

      if (!token) {

        throw new Error('Admin authentication required');

      }



      let url = '/api/admin/sellers';

      const params = new URLSearchParams();

      

      // Add center filter if center is selected

      if (selectedCenter) {

        params.append('centerId', selectedCenter);

      }

      

      if (params.toString()) {

        url += `?${params.toString()}`;

      }



      const response = await fetch(url, {

        headers: {

          'Authorization': `Bearer ${token}`

        }

      });

      

      if (!response.ok) {

        throw new Error('Failed to fetch sellers');

      }

      

      const data = await response.json();

      setSellers(data);

    } catch (error) {

      console.error('Error fetching sellers:', error);

    }

  }, [selectedCenter]);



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



  const fetchOrders = useCallback(async () => {

    try {

      const token = localStorage.getItem('adminToken');

      if (!token) {

        throw new Error('Admin authentication required');

      }



      // Build query parameters

      const params = new URLSearchParams();

      if (selectedDate) params.append('date', selectedDate);

      if (selectedCenter) params.append('centerId', selectedCenter);

      if (selectedSeller) params.append('sellerId', selectedSeller);

      

      console.log('ADMIN ORDERS - Fetching with filters:', {

        selectedDate,

        selectedCenter,

        selectedSeller,

        queryParams: params.toString()

      });

      

      const response = await fetch(`/api/admin/orders?${params.toString()}`, {

        headers: {

          'Authorization': `Bearer ${token}`

        }

      });

      

      if (!response.ok) {

        throw new Error('Failed to fetch orders');

      }

      

      const data = await response.json();

      

      // Group orders by token

      const groupedOrders = {};

      data.forEach(item => {

        if (!groupedOrders[item.token]) {

          groupedOrders[item.token] = {

            token: item.token,

            created_at: item.created_at,

            status: item.status,

            center_name: item.center_name, // Add center_name here

            items: []

          };

        }

        if (item.item_name) {

          groupedOrders[item.token].items.push({

            name: item.item_name,

            quantity: item.quantity,

            price: item.price,

            total_price: item.total_price,

            include_packing: item.include_packing,

            packing_charges: item.packing_charges,

            seller_name: item.seller_name

          });

        }

      });

      

      const ordersList = Object.values(groupedOrders);

      setOrders(ordersList);

      

      // Calculate order counts

      const pendingCount = ordersList.filter(order => order.status === 'pending').length;

      const completedCount = ordersList.filter(order => order.status === 'completed').length;

      setOrderCounts({ pending: pendingCount, completed: completedCount });

    } catch (error) {

      console.error('Error fetching orders:', error);

      setError('Failed to fetch orders');

    } finally {

      setLoading(false);

    }

  }, [selectedDate, selectedCenter, selectedSeller]);



  const getStatusBadgeClass = (status) => {

    switch (status) {

      case 'pending':

        return 'status-pending';

      case 'processing':

        return 'status-warning';

      case 'completed':

        return 'status-verified';

      default:

        return 'status-pending';

    }

  };



  const handleOrderClick = (order) => {

    setSelectedOrder(order);

  };



  const handleBackToList = () => {

    setSelectedOrder(null);

  };



  const handleDateChange = (e) => {

    setSelectedDate(e.target.value);

  };



  const handleCenterChange = (e) => {

    setSelectedCenter(e.target.value);

  };



  const handleSellerChange = (e) => {

    setSelectedSeller(e.target.value);

  };



  const handleClearFilters = () => {

    setSelectedDate('');

    setSelectedCenter('');

    setSelectedSeller('');

    setSearchTerm('');

  };



  const handleSearchChange = (e) => {

    setSearchTerm(e.target.value);

    setCurrentPage(1); // Reset to first page when searching

  };



  // Pagination calculations

  const indexOfLastOrder = currentPage * ordersPerPage;

  const indexOfFirstOrder = indexOfLastOrder - ordersPerPage;

  

  // Filter orders based on search term

  const filteredOrders = orders.filter(order => 

    order.token.toLowerCase().includes(searchTerm.toLowerCase())

  );

  

  const currentOrders = filteredOrders.slice(indexOfFirstOrder, indexOfLastOrder);

  const totalPages = Math.ceil(filteredOrders.length / ordersPerPage);



  const handlePageChange = (pageNumber) => {

    setCurrentPage(pageNumber);

  };



  const handlePreviousPage = () => {

    if (currentPage > 1) {

      setCurrentPage(currentPage - 1);

    }

  };



  const handleNextPage = () => {

    if (currentPage < totalPages) {

      setCurrentPage(currentPage + 1);

    }

  };



  if (loading) {

    return <div className="loading">Loading orders...</div>;

  }



  if (selectedOrder) {

    // Order Detail View

    return (

      <div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>

          <div>

            <button className="btn btn-secondary" onClick={handleBackToList} style={{ marginRight: '10px' }}>

              ← Back to Orders

            </button>

            <h3 style={{ display: 'inline', margin: 0 }}>Order Details: {selectedOrder.token}</h3>

          </div>

          <span className={`status-badge ${getStatusBadgeClass(selectedOrder.status)}`}>

            {selectedOrder.status}

          </span>

        </div>



        <div className="card">

          <div className="card-header">
          <div className="d-flex justify-content-between align-items-center">
            <div>
              <h4 className="mb-0">Order Token: {selectedOrder.token}</h4>
              <p className="mb-0 text-muted small">
                {new Date(selectedOrder.created_at).toLocaleString()}
              </p>
            </div>
          </div>
        </div>

          

          <table className="table" style={{ margin: 0 }}>

            <thead>

              <tr>

                <th>Item</th>

                <th>Quantity</th>

                <th>Price</th>

                <th>Packing</th>

                <th>Total</th>

                <th>Seller</th>

              </tr>

            </thead>

            <tbody>

              {selectedOrder.items.map((item, index) => (

                <tr key={index}>

                  <td>{item.name}</td>

                  <td>{item.quantity}</td>

                  <td>₹{parseFloat(item.price).toFixed(2)}</td>

                  <td>

                    {item.include_packing === 'yes' && item.packing_charges ? 

                      `₹${(parseFloat(item.packing_charges) * item.quantity).toFixed(2)}` : '-'}

                  </td>

                  <td>₹{parseFloat(item.total_price).toFixed(2)}</td>

                  <td>{item.seller_name}</td>

                </tr>

              ))}

            </tbody>

            <tfoot>

              <tr>

                <td colSpan="4" style={{ textAlign: 'right', fontWeight: 'bold' }}>

                  Order Total:

                </td>

                <td colSpan="2" style={{ fontWeight: 'bold', color: '#28a745' }}>

                  ₹{selectedOrder.items.reduce((sum, item) => sum + parseFloat(item.total_price), 0).toFixed(2)}

                </td>

              </tr>

            </tfoot>

          </table>

        </div>

      </div>

    );

  }



  // Orders List View

  return (

    <div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>

        <div>

          <h3>All Orders</h3>

          {userRole === 'center_admin' && (

            <p style={{ margin: '5px 0 0 0', color: '#6c757d', fontSize: '14px' }}>

              Showing orders for your center only

            </p>

          )}

        </div>

        

        {/* Order Counts Display */}

        <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>

          <div style={{ 

            display: 'flex', 

            flexDirection: 'column', 

            alignItems: 'center',

            padding: '10px 15px',

            backgroundColor: '#fff3cd',

            border: '1px solid #ffeaa7',

            borderRadius: '6px'

          }}>

            <span style={{ fontSize: '12px', color: '#856404', fontWeight: '500' }}>Pending Orders</span>

            <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#856404' }}>{orderCounts.pending}</span>

          </div>

          

          <div style={{ 

            display: 'flex', 

            flexDirection: 'column', 

            alignItems: 'center',

            padding: '10px 15px',

            backgroundColor: '#d4edda',

            border: '1px solid #c3e6cb',

            borderRadius: '6px'

          }}>

            <span style={{ fontSize: '12px', color: '#155724', fontWeight: '500' }}>Completed Orders</span>

            <span style={{ fontSize: '20px', fontWeight: 'bold', color: '#155724' }}>{orderCounts.completed}</span>

          </div>

          

          <div style={{ display: 'flex', gap: '10px' }}>

            <button className="btn btn-secondary" onClick={handleClearFilters}>

              Clear Filters

            </button>

            <button className="btn btn-secondary" onClick={fetchOrders}>

              Refresh

            </button>

          </div>

        </div>

      </div>



      {/* Search Bar and Filters - Single Row */}

      <div style={{ 

        marginBottom: '20px',

        display: 'flex',

        gap: '15px',

        alignItems: 'center',

        flexWrap: 'wrap'

      }}>

        <input

          type="text"

          value={searchTerm}

          onChange={handleSearchChange}

          placeholder="Search by Token Number"

          className="form-control"

          style={{ 

            maxWidth: '300px',

            flex: '1',

            minWidth: '200px'

          }}

        />

        

        <div>

          <label style={{ 

            display: 'block', 

            marginBottom: '5px', 

            fontSize: '12px', 

            fontWeight: '500',

            color: '#495057'

          }}>

            Date:

          </label>

          <input

            type="date"

            value={selectedDate}

            onChange={handleDateChange}

            className="form-control"

            style={{ 

              fontSize: '14px',

              padding: '5px 10px',

              width: '150px'

            }}

          />

        </div>

        

        {userRole === 'admin' && (

          <div>

            <label style={{ 

              display: 'block', 

              marginBottom: '5px', 

              fontSize: '12px', 

              fontWeight: '500',

              color: '#495057'

            }}>

              Center:

            </label>

            <select

              value={selectedCenter}

              onChange={handleCenterChange}

              className="form-control"

              style={{ 

                fontSize: '14px',

                padding: '5px 10px',

                width: '180px'

              }}

            >

              <option value="">All Centers</option>

              {centers.map(center => (

                <option key={center.id} value={center.id}>

                  {center.name}

                </option>

              ))}

            </select>

          </div>

        )}

        

        <div>

          <label style={{ 

            display: 'block', 

            marginBottom: '5px', 

            fontSize: '12px', 

            fontWeight: '500',

            color: '#495057'

          }}>

            Seller:

          </label>

          <select

            value={selectedSeller}

            onChange={handleSellerChange}

            className="form-control"

            style={{ 

              fontSize: '14px',

              padding: '5px 10px',

              width: '200px'

            }}

          >

            <option value="">All Sellers</option>

            {sellers.map(seller => (

              <option key={seller.id} value={seller.id}>

                {seller.name} ({seller.username})

              </option>

            ))}

          </select>

        </div>

        

        {(selectedDate || selectedSeller) && (

          <div style={{ 

            display: 'flex',

            alignItems: 'center',

            fontSize: '12px',

            color: '#6c757d',

            fontStyle: 'italic',

            whiteSpace: 'nowrap'

          }}>

            {selectedDate && <span>Date: {new Date(selectedDate).toLocaleDateString()}</span>}

            {selectedDate && selectedSeller && <span style={{ margin: '0 5px' }}>•</span>}

            {selectedSeller && <span>Seller: {sellers.find(s => s.id === selectedSeller)?.name}</span>}

          </div>

        )}

      </div>



      {error && (

        <div className="alert alert-error">

          {error}

        </div>

      )}



      {filteredOrders.length === 0 ? (

        <div className="loading">No orders found</div>

      ) : (

        <>

          <table className="table">

            <thead>

              <tr>

                <th>Token Number</th>

                <th>Order Date / Time</th>

                <th>Center</th>

                <th>Order Status</th>

              </tr>

            </thead>

            <tbody>

              {currentOrders.map(order => (

                <tr 

                  key={order.token} 

                  onClick={() => handleOrderClick(order)}

                  style={{ cursor: 'pointer', '&:hover': { backgroundColor: '#f8f9fa' } }}

                >

                  <td style={{ fontWeight: '500', color: '#007bff' }}>{order.token}</td>

                  <td>{new Date(order.created_at).toLocaleString()}</td>

                  <td>{order.center_name || '-'}</td>

                  <td>

                    <span className={`status-badge ${getStatusBadgeClass(order.status)}`}>

                      {order.status}

                    </span>

                  </td>

                </tr>

              ))}

            </tbody>

          </table>



          {/* Pagination */}

          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '20px', gap: '10px' }}>

            <button

              className="btn btn-secondary"

              onClick={handlePreviousPage}

              disabled={currentPage === 1}

            >

              Previous

            </button>

            

            <div style={{ display: 'flex', gap: '5px' }}>

              {Array.from({ length: totalPages }, (_, index) => index + 1).map(pageNumber => (

                <button

                  key={pageNumber}

                  className={`btn ${currentPage === pageNumber ? 'btn-primary' : 'btn-outline-secondary'}`}

                  onClick={() => handlePageChange(pageNumber)}

                  style={{ minWidth: '40px' }}

                >

                  {pageNumber}

                </button>

              ))}

            </div>

            

            <button

              className="btn btn-secondary"

              onClick={handleNextPage}

              disabled={currentPage === totalPages}

            >

              Next

            </button>

          </div>

        </>

      )}

    </div>

  );

};



export default OrderManagement;

