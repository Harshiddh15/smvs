const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const QRCode = require('qrcode');
const https = require('https');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

const app = express();

// CORS configuration for network access (including HTTPS)
const corsOptions = {
  origin: [
    'http://localhost:3001',           // Local development
    'http://192.168.43.169:3001',    // Network IP access
    'http://127.0.0.1:3001',         // Alternative localhost
    'https://localhost:3001',         // HTTPS localhost
    'https://192.168.43.169:3001',   // HTTPS Network IP
    'https://127.0.0.1:3001'         // HTTPS Alternative localhost
  ],
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true
};

app.use(cors(corsOptions));
app.use(express.json());

// Database connection
const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'food_ordering_system',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

let db;

async function initDB() {
  try {
    db = mysql.createPool(dbConfig);
    console.log('Connected to MySQL database');
  } catch (error) {
    console.error('Database connection failed:', error);
    process.exit(1);
  }
}

// JWT middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, 'food_ordering_jwt_secret_key_2024_secure_change_in_production', async (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid token' });
    }
    
    // For center_admin role, check if still active in database
    if (user.role === 'center_admin') {
      try {
        const [adminRows] = await db.execute(
          'SELECT is_active FROM admins WHERE id = ?',
          [user.id]
        );
        
        if (adminRows.length === 0 || adminRows[0].is_active === false || adminRows[0].is_active === 0) {
          return res.status(403).json({ error: 'Your account has been deactivated. Please contact administrator.' });
        }
      } catch (error) {
        console.error('Error checking admin status:', error);
        return res.status(500).json({ error: 'Authentication check failed' });
      }
    }
    
    req.user = user;
    next();
  });
};

// Utility function to generate random alphanumeric token (4 characters)
// Each character can be A-Z, a-z, or 0-9
// Total possible combinations: 62^4 = 14,776,336 (1.47 crore)
function generateOrderToken() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let token = '';
  for (let i = 0; i < 4; i++) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return token;
}

// Get order by token for bill generation
app.get('/api/user/order/:token', async (req, res) => {
  const { token } = req.params;
  
  try {
    console.log('GET BILL - Token received:', token);
    console.log('GET BILL - Token type:', typeof token);
    console.log('GET BILL - Token length:', token.length);
    
    // Direct token lookup - include order_status for verification check
    const [orderRows] = await db.execute(`
      SELECT id, token, created_at, status, total_amount, order_status, payment_mode, verified_at, center_id
      FROM orders 
      WHERE token = ?
    `, [token]);

    console.log('GET BILL - SQL query result count:', orderRows.length);

    if (orderRows.length === 0) {
      console.log('GET BILL - No order found for token:', token);
      
      // Show all existing tokens for debugging
      const [allOrders] = await db.execute(`
        SELECT id, token, status, order_status, created_at FROM orders ORDER BY created_at DESC
      `);
      console.log('GET BILL - All orders in database:');
      allOrders.forEach(o => {
        console.log(`  ID: ${o.id}, Token: "${o.token}", Status: ${o.status}, Order Status: ${o.order_status}, Created: ${o.created_at}`);
      });
      
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderRows[0];
    console.log('GET BILL - Order found:', {
      id: order.id, 
      token: order.token, 
      status: order.status, 
      order_status: order.order_status,
      payment_mode: order.payment_mode
    });

    // Block cancelled orders
    if (order.status === 'cancelled') {
      console.log('GET BILL - Order is cancelled');
      return res.status(400).json({ error: 'Order cancelled, bill unavailable' });
    }

    // Check payment verification - NEW REQUIREMENT
    if (order.order_status !== 'Verified') {
      console.log('GET BILL - Order not verified:', order.order_status);
      return res.status(403).json({ 
        error: 'Please complete payment verification from admin panel',
        requires_verification: true,
        current_status: order.order_status
      });
    }

    // Get order items
    const [itemRows] = await db.execute(`
      SELECT mi.name as item_name, oi.quantity, oi.price, oi.total_price, oi.include_packing, oi.packing_charges
      FROM order_items oi
      JOIN menu_items mi ON oi.item_id = mi.id
      WHERE oi.order_id = ?
      ORDER BY mi.name
    `, [order.id]);

    console.log('GET BILL - Items found:', itemRows.length);

    res.json({
      token: order.token,
      created_at: order.created_at,
      status: order.status,
      order_status: order.order_status,
      payment_mode: order.payment_mode,
      verified_at: order.verified_at,
      center_id: order.center_id,
      total_amount: order.total_amount,
      items: itemRows
    });

  } catch (error) {
    console.error('Error fetching order for bill:', error);
    res.status(500).json({ error: 'Failed to fetch order: ' + error.message });
  }
});

// ============= USER ROUTES (NO AUTH) =============

// Get all active centers for user selection
app.get('/api/centers', async (req, res) => {
  try {
    const [rows] = await db.execute(
      'SELECT id, name, username FROM admins WHERE role = "center_admin" AND is_active = true ORDER BY name'
    );
    res.json(rows);
  } catch (error) {
    console.error('Error fetching centers:', error);
    res.status(500).json({ error: 'Failed to fetch centers' });
  }
});

// Get today's menu - with center filtering
app.get('/api/menu', async (req, res) => {
  try {
    const { centerId } = req.query;
    let query = `
      SELECT mi.id, mi.name, mi.price, mi.description, mi.has_packing, mi.packing_charges, a.name as center_name, a.id as center_id
      FROM menu_items mi
      LEFT JOIN admins a ON mi.center_id = a.id
      WHERE mi.is_active = true
    `;
    
    const params = [];
    
    // Filter by center if centerId is provided
    if (centerId) {
      query += ' AND mi.center_id = ?';
      params.push(centerId);
    }
    
    query += ' ORDER BY mi.name';
    
    console.log('BACKEND - User menu query:', query);
    console.log('BACKEND - User menu params:', params);
    
    const [rows] = await db.execute(query, params);
    console.log('BACKEND - User menu items fetched:', rows.length);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching menu:', error);
    res.status(500).json({ error: 'Failed to fetch menu: ' + error.message });
  }
});

// Create order
app.post('/api/orders', async (req, res) => {
  const { items, centerId } = req.body;
  
  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'No items in order' });
  }

  if (!centerId) {
    return res.status(400).json({ error: 'Center ID is required' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Calculate total amount and get seller assignments
    let totalAmount = 0;
    const orderItems = [];

    for (const item of items) {
      const [itemRows] = await connection.execute(
        'SELECT price, has_packing, packing_charges FROM menu_items WHERE id = ? AND is_active = true AND center_id = ?',
        [item.id, centerId]
      );

      if (itemRows.length === 0) {
        throw new Error(`Item ${item.id} not found or inactive in this center`);
      }

      const menuItem = itemRows[0];
      const price = menuItem.price;
      const itemTotal = price * item.quantity;
      
      // Calculate packing charges if applicable
      const packingTotal = (item.includePacking && menuItem.has_packing === 'yes' && menuItem.packing_charges) ? 
        (menuItem.packing_charges * item.quantity) : 0;
      
      const finalItemTotal = itemTotal + packingTotal;
      totalAmount += finalItemTotal;

      // Get seller for this item
      const [sellerRows] = await connection.execute(
        'SELECT seller_id FROM item_sellers WHERE item_id = ? AND is_active = true LIMIT 1',
        [item.id]
      );

      if (sellerRows.length === 0) {
        throw new Error(`No seller assigned to item ${item.id}`);
      }

      orderItems.push({
        item_id: item.id,
        seller_id: sellerRows[0].seller_id,
        quantity: item.quantity,
        price: price,
        total_price: finalItemTotal,
        include_packing: item.includePacking || 'no',
        packing_charges: (item.includePacking && menuItem.has_packing === 'yes' && menuItem.packing_charges) ? 
          menuItem.packing_charges : null
      });
    }

    // Generate unique token
    let token;
    let tokenExists = true;
    let attempts = 0;
    const maxAttempts = 100; // Increased attempts for 4-character token with 1.47 crore possibilities
    
    while (tokenExists && attempts < maxAttempts) {
      token = generateOrderToken();
      const [existingToken] = await connection.execute(
        'SELECT id FROM orders WHERE token = ?',
        [token]
      );
      tokenExists = existingToken.length > 0;
      attempts++;
    }

    if (tokenExists) {
      throw new Error('Failed to generate unique token after multiple attempts');
    }

    // Create order with verification columns
    const [result] = await connection.execute(
      'INSERT INTO orders (token, center_id, total_amount, order_status, payment_mode) VALUES (?, ?, ?, ?, ?)',
      [token, centerId, totalAmount, 'Pending', 'Cash']
    );

    const orderId = result.insertId;
    console.log('Order created with ID:', orderId, 'Token:', token);

    // Insert order items with packing charges
    for (const orderItem of orderItems) {
      await connection.execute(
        'INSERT INTO order_items (order_id, item_id, seller_id, quantity, price, total_price, include_packing, packing_charges) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [orderId, orderItem.item_id, orderItem.seller_id, orderItem.quantity, orderItem.price, orderItem.total_price, orderItem.include_packing, orderItem.packing_charges]
      );
    }

    await connection.commit();
    res.json({ token: token, message: 'Order created successfully' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    console.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create order: ' + error.message });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Get waiting status for a user's token
app.get('/api/user/waiting-status/:token', async (req, res) => {
  const { token } = req.params;
  
  try {
    console.log('WAITING STATUS - Token received:', token);
    
    // 1. Token-Based Access: Fetch order using token
    const [orderRows] = await db.execute(`
      SELECT o.id, o.token, o.created_at, o.order_status, o.verified_at, o.status
      FROM orders o
      WHERE o.token = ?
    `, [token]);

    if (orderRows.length === 0) {
      console.log('WAITING STATUS - Order not found:', token);
      return res.status(404).json({ error: 'Order not found' });
    }

    const order = orderRows[0];
    console.log('WAITING STATUS - Order found:', {
      id: order.id,
      token: order.token,
      order_status: order.order_status,
      status: order.status,
      created_at: order.created_at
    });

    // 2. Payment Verification Gate: Allow waiting status ONLY if payment is verified
    // Using existing fields: order_status === 'Verified' and verified_at is not null
    const isPaymentVerified = order.order_status === 'Verified' && order.verified_at !== null;
    
    if (!isPaymentVerified) {
      console.log('WAITING STATUS - Payment not verified:', order.order_status);
      return res.status(403).json({ 
        error: 'Payment verification pending. Please wait for admin to verify your payment.',
        requires_verification: true
      });
    }

    // 3. Waiting Count Logic: Recalculated EVERY TIME data is fetched
    // Get all items for this order
    const [itemRows] = await db.execute(`
      SELECT oi.id as order_item_id, oi.item_id, oi.quantity, oi.price, oi.total_price,
             mi.name as item_name
      FROM order_items oi
      JOIN menu_items mi ON oi.item_id = mi.id
      WHERE oi.order_id = ?
      ORDER BY mi.name
    `, [order.id]);

    console.log('WAITING STATUS - Items found:', itemRows.length);

    // 5. Item-Level Processing: Calculate waiting count SEPARATELY for EACH item
    const itemsWithWaiting = await Promise.all(
      itemRows.map(async (item) => {
        console.log(`WAITING CALC - Item: ${item.item_name} (ID: ${item.item_id})`);
        console.log(`WAITING CALC - Order created: ${order.created_at}, Order ID: ${order.id}`);
        
        // 3. Completion Override Rule: Check if current item is already completed by seller
        const [currentItemStatus] = await db.execute(`
          SELECT sos.status as seller_status
          FROM seller_order_status sos
          JOIN order_items oi ON sos.order_id = oi.order_id
          JOIN menu_items mi ON oi.item_id = mi.id
          WHERE sos.order_id = ? 
            AND oi.seller_id = sos.seller_id
            AND LOWER(TRIM(mi.name)) = LOWER(TRIM(?))
          LIMIT 1
        `, [order.id, item.item_name]);

        const isCurrentItemCompleted = currentItemStatus.length > 0 && currentItemStatus[0].seller_status === 'verified';
        
        console.log(`COMPLETION CHECK - ${item.item_name}: is_completed=${isCurrentItemCompleted}`);

        // 4. Waiting Count Logic: If current item is completed, waiting count is FORCED to ZERO
        // Otherwise, calculate waiting count from scratch with item-specific isolation
        let waitingCountValue = 0;
        
        if (!isCurrentItemCompleted) {
          // Calculate waiting count ONLY for items that are NOT completed
          // Count ONLY orders that meet ALL criteria:
          // - Have SAME item name (case-insensitive, trimmed)
          // - Are admin-VERIFIED (order_status = 'Verified')
          // - Are NOT completed at order level (status != 'completed')
          // - Are NOT cancelled (status != 'cancelled')
          // - Are NOT verified by seller for this specific item
          // - Were created BEFORE current order (strict queue position)
          // - Belong to DIFFERENT token
          const [waitingCount] = await db.execute(`
            SELECT COUNT(DISTINCT o.id) as waiting_count
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN menu_items mi ON oi.item_id = mi.id
            WHERE LOWER(TRIM(mi.name)) = LOWER(TRIM(?))          -- Same item name (case-insensitive, trimmed)
              AND o.order_status = 'Verified'                   -- Are admin-VERIFIED
              AND o.status != 'completed'                        -- NOT completed at order level
              AND o.status != 'cancelled'                        -- NOT cancelled
              AND o.created_at < ?                               -- Created BEFORE current order (strict queue position)
              AND o.token != ?                                   -- Different token
              AND NOT EXISTS (
                SELECT 1
                FROM seller_order_status sos
                JOIN order_items oi2 ON sos.order_id = oi2.order_id
                JOIN menu_items mi2 ON oi2.item_id = mi2.id
                WHERE sos.order_id = o.id 
                  AND oi2.seller_id = sos.seller_id
                  AND LOWER(TRIM(mi2.name)) = LOWER(TRIM(?))    -- Same item name
                  AND sos.status = 'verified'                   -- Seller verified this item
              )
          `, [item.item_name, order.created_at, order.token, item.item_name]);
          
          waitingCountValue = waitingCount[0].waiting_count;
        }

        console.log(`WAITING CALC - ${item.item_name} final waiting count: ${waitingCountValue}`);

        // 6. Status Determination: Calculate status based on completion and waiting count
        let itemStatus = 'Waiting';
        if (isCurrentItemCompleted) {
          itemStatus = 'Completed';
        } else if (waitingCountValue === 0 && order.status !== 'completed') {
          itemStatus = 'In Progress';
        } else if (order.status === 'completed') {
          itemStatus = 'Completed';
        }

        return {
          order_item_id: item.order_item_id,
          item_id: item.item_id,
          item_name: item.item_name,
          quantity: item.quantity,
          price: item.price,
          total_price: item.total_price,
          waiting_count: waitingCountValue,
          status: itemStatus
        };
      })
    );

    console.log('WAITING STATUS - Waiting counts calculated');

    res.json({
      token: order.token,
      order_status: order.order_status,
      created_at: order.created_at,
      verified_at: order.verified_at,
      items: itemsWithWaiting,
      total_items: itemsWithWaiting.length,
      total_waiting: itemsWithWaiting.reduce((sum, item) => sum + item.waiting_count, 0)
    });

  } catch (error) {
    console.error('WAITING STATUS - Error:', error);
    res.status(500).json({ error: 'Failed to fetch waiting status' });
  }
});

// ============= ADMIN ROUTES =============

// Admin login
app.post('/api/admin/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    const [rows] = await db.execute(
      'SELECT * FROM admins WHERE BINARY username = ?',
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const admin = rows[0];
    const isValidPassword = await bcrypt.compare(password, admin.password);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Check if admin is active (for center_admin role)
    if (admin.role === 'center_admin' && (admin.is_active === false || admin.is_active === 0)) {
      return res.status(403).json({ error: 'Your account has been deactivated. Please contact administrator.' });
    }

    const token = jwt.sign(
      { id: admin.id, username: admin.username, role: admin.role || 'admin' },
      'food_ordering_jwt_secret_key_2024_secure_change_in_production',
      { expiresIn: '24h' }
    );

    res.json({ token, admin: { id: admin.id, username: admin.username, role: admin.role || 'admin' } });

  } catch (error) {
    console.error('ADMIN LOGIN ERROR:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get all menu items (admin) - with center filtering
app.get('/api/admin/menu', authenticateToken, async (req, res) => {
  try {
    const { centerId } = req.query;
    let query = `
      SELECT mi.id, mi.name, mi.price, mi.description, mi.is_active, mi.center_id, 
             mi.has_packing, mi.packing_charges,
             GROUP_CONCAT(s.name) as sellers, a.name as center_name
      FROM menu_items mi
      LEFT JOIN item_sellers iss ON mi.id = iss.item_id AND iss.is_active = true
      LEFT JOIN sellers s ON iss.seller_id = s.id
      LEFT JOIN admins a ON mi.center_id = a.id
    `;
    
    const params = [];
    
    // Filter by center if centerId is provided or if user is center_admin
    if (centerId) {
      query += ' WHERE mi.center_id = ?';
      params.push(centerId);
    } else if (req.user.role === 'center_admin') {
      query += ' WHERE mi.center_id = ?';
      params.push(req.user.id);
    }
    
    query += ' GROUP BY mi.id ORDER BY mi.name';
    
    console.log('BACKEND - Menu query:', query);
    console.log('BACKEND - Menu params:', params);
    
    const [rows] = await db.execute(query, params);
    console.log('BACKEND - Menu items fetched:', rows.length);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching admin menu:', error);
    res.status(500).json({ error: 'Failed to fetch menu: ' + error.message });
  }
});

// Add menu item
app.post('/api/admin/menu', authenticateToken, async (req, res) => {
  const { name, price, description, sellerIds, centerId, hasPacking, packingCharges } = req.body;
  
  console.log('ADD MENU ITEM - Request body:', { name, price, description, sellerIds, centerId, hasPacking, packingCharges });

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Determine center_id based on user role
    let finalCenterId = centerId;
    if (req.user.role === 'center_admin') {
      finalCenterId = req.user.id; // Center admin can only create items for their own center
    } else if (req.user.role === 'admin' && !finalCenterId) {
      return res.status(400).json({ error: 'Center ID is required for admin users' });
    }

    const [result] = await connection.execute(
      'INSERT INTO menu_items (name, price, description, center_id, has_packing, packing_charges) VALUES (?, ?, ?, ?, ?, ?)',
      [name, price, description, finalCenterId, hasPacking || 'no', packingCharges || null]
    );

    const itemId = result.insertId;
    console.log('Menu item created with ID:', itemId);

    if (sellerIds && sellerIds.length > 0) {
      for (const sellerId of sellerIds) {
        await connection.execute(
          'INSERT INTO item_sellers (item_id, seller_id) VALUES (?, ?)',
          [itemId, sellerId]
        );
      }
      console.log('Assigned to sellers:', sellerIds);
    }

    await connection.commit();
    console.log('Menu item added successfully');
    res.json({ id: itemId, message: 'Menu item added successfully' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    
    console.error('Error adding menu item:', error);
    res.status(500).json({ error: 'Failed to add menu item: ' + error.message });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Delete menu item
app.delete('/api/admin/menu/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Check if user has permission to delete this menu item
    const [existingItem] = await connection.execute(
      'SELECT center_id FROM menu_items WHERE id = ?',
      [id]
    );

    if (existingItem.length === 0) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    // Check permission for center_admin
    if (req.user.role === 'center_admin') {
      if (existingItem[0].center_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only delete items for your own center' });
      }
    }

    // Delete from item_sellers first (foreign key constraint)
    await connection.execute(
      'DELETE FROM item_sellers WHERE item_id = ?',
      [id]
    );

    // Delete from order_items (foreign key constraint)
    await connection.execute(
      'DELETE FROM order_items WHERE item_id = ?',
      [id]
    );

    // Delete the menu item
    const [result] = await connection.execute(
      'DELETE FROM menu_items WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      throw new Error('Menu item not found');
    }

    await connection.commit();
    res.json({ message: 'Menu item deleted successfully' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    
    console.error('Error deleting menu item:', error);
    res.status(500).json({ error: 'Failed to delete menu item: ' + error.message });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Get sellers assigned to a menu item
app.get('/api/admin/menu/:id/sellers', async (req, res) => {
  const { id } = req.params;
  
  try {
    const [rows] = await db.execute(`
      SELECT s.id, s.name
      FROM sellers s
      JOIN item_sellers is_ ON s.id = is_.seller_id
      WHERE is_.item_id = ? AND s.is_active = true
    `, [id]);

    res.json(rows);
  } catch (error) {
    console.error('Error fetching item sellers:', error);
    res.status(500).json({ error: 'Failed to fetch item sellers: ' + error.message });
  }
});

// Update menu item
app.put('/api/admin/menu/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, price, description, is_active, sellerIds, centerId, hasPacking, packingCharges } = req.body;

  console.log('BACKEND - Update menu item START:', { id, name, price, description, is_active, sellerIds, centerId, hasPacking, packingCharges });

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Check if user has permission to update this menu item
    const [existingItem] = await connection.execute(
      'SELECT center_id FROM menu_items WHERE id = ?',
      [id]
    );

    if (existingItem.length === 0) {
      return res.status(404).json({ error: 'Menu item not found' });
    }

    // Determine center_id based on user role
    let finalCenterId = centerId;
    if (req.user.role === 'center_admin') {
      if (existingItem[0].center_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only update items for your own center' });
      }
      finalCenterId = req.user.id; // Center admin can only update items for their own center
    }

    // Update menu item
    const [result] = await connection.execute(
      'UPDATE menu_items SET name = ?, price = ?, description = ?, is_active = ?, center_id = ?, has_packing = ?, packing_charges = ? WHERE id = ?',
      [name, price, description, is_active, finalCenterId, hasPacking || 'no', packingCharges || null, id]
    );

    if (result.affectedRows === 0) {
      throw new Error('Menu item not found');
    }

    console.log('BACKEND - Menu item basic info updated');

    // Update seller assignments - CRITICAL PART
    console.log('BACKEND - Starting seller assignment update');
    
    // First, remove ALL existing assignments for this item
    const [deleteResult] = await connection.execute(
      'DELETE FROM item_sellers WHERE item_id = ?',
      [id]
    );
    console.log('BACKEND - Deleted existing assignments:', deleteResult.affectedRows, 'rows');

    // Then add NEW assignments if any provided
    if (sellerIds && sellerIds.length > 0) {
      console.log('BACKEND - Adding new seller assignments:', sellerIds);
      for (const sellerId of sellerIds) {
        const [insertResult] = await connection.execute(
          'INSERT INTO item_sellers (item_id, seller_id, is_active) VALUES (?, ?, ?)',
          [id, sellerId, true]
        );
        console.log('BACKEND - Added seller assignment:', { itemId: id, sellerId, insertId: insertResult.insertId });
      }
    } else {
      console.log('BACKEND - No sellerIds provided, item will have no sellers assigned');
    }

    await connection.commit();
    console.log('BACKEND - Transaction COMMITTED successfully');
    
    // Verify the update by reading back the assignments
    const [verifyRows] = await connection.execute(`
      SELECT seller_id FROM item_sellers WHERE item_id = ? AND is_active = true
    `, [id]);
    console.log('BACKEND - Verification - current seller assignments:', verifyRows.map(r => r.seller_id));
    
    res.json({ message: 'Menu item updated successfully' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
        console.log('BACKEND - Transaction ROLLED BACK due to error');
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    
    console.error('BACKEND - Error updating menu item:', error);
    res.status(500).json({ error: 'Failed to update menu item: ' + error.message });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Get all sellers - with center filtering
app.get('/api/admin/sellers', authenticateToken, async (req, res) => {
  try {
    const { centerId } = req.query;
    let query = `
      SELECT s.*, a.name as center_name
      FROM sellers s
      LEFT JOIN admins a ON s.center_id = a.id
    `;
    
    const params = [];
    
    // Filter by center if centerId is provided or if user is center_admin
    if (centerId) {
      query += ' WHERE s.center_id = ?';
      params.push(centerId);
    } else if (req.user.role === 'center_admin') {
      query += ' WHERE s.center_id = ?';
      params.push(req.user.id);
    }
    
    query += ' ORDER BY s.name';
    
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching sellers:', error);
    res.status(500).json({ error: 'Failed to fetch sellers' });
  }
});


// Get all centers (admins with center_admin role)
app.get('/api/admin/centers', authenticateToken, async (req, res) => {
  try {
    console.log('BACKEND - Fetching centers for user:', req.user);
    console.log('BACKEND - User role:', req.user.role);
    
    // Allow both admin and center_admin roles to view centers
    // Admin can see all centers, center_admin can see all centers for dropdown
    // Try to get QR codes if column exists, otherwise get without QR codes
    let rows;
    try {
      [rows] = await db.execute(
        'SELECT id, username, name, role, is_active, created_at, updated_at, qr_code FROM admins WHERE role = "center_admin" ORDER BY name'
      );
    } catch (error) {
      // If qr_code column doesn't exist, fallback to query without it
      console.log('QR code column not found, fetching centers without QR codes');
      [rows] = await db.execute(
        'SELECT id, username, name, role, is_active, created_at, updated_at FROM admins WHERE role = "center_admin" ORDER BY name'
      );
    }
    
    console.log('BACKEND - Centers query result:', rows);
    console.log('BACKEND - Number of centers found:', rows.length);
    
    res.json(rows);
  } catch (error) {
    console.error('Error fetching centers:', error);
    res.status(500).json({ error: 'Failed to fetch centers: ' + error.message });
  }
});

// Create center admin
app.post('/api/admin/centers', authenticateToken, async (req, res) => {
  const { username, password, name } = req.body;

  try {
    // Only allow admin role to create centers
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin role required.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await db.execute(
      'INSERT INTO admins (username, password, name, role) VALUES (?, ?, ?, "center_admin")',
      [username, hashedPassword, name]
    );

    const centerId = result.insertId;
    
    // Generate QR code for the new center
    const centerData = {
      id: centerId,
      name: name,
      username: username,
      role: 'center_admin',
      created_at: new Date().toISOString(),
      is_active: true
    };
    
    const qrCodeDataUrl = await QRCode.toDataURL(JSON.stringify(centerData), {
      width: 200,
      margin: 2,
      color: {
        dark: '#000000',
        light: '#FFFFFF'
      }
    });
    
    // Update database with QR code (if column exists)
    try {
      await db.execute(
        'UPDATE admins SET qr_code = ? WHERE id = ? AND role = "center_admin"',
        [qrCodeDataUrl, centerId]
      );
    } catch (qrError) {
      // If qr_code column doesn't exist yet, log but don't fail
      console.log('QR code column not found, skipping QR storage:', qrError.message);
    }

    res.json({ 
      id: centerId, 
      message: 'Center created successfully',
      qr_code: qrCodeDataUrl // Send QR code to frontend for immediate use
    });

  } catch (error) {
    console.error('Error creating center:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create center: ' + error.message });
    }
  }
});

// Update center admin
app.put('/api/admin/centers/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { username, name, is_active } = req.body;

  try {
    // Only allow admin role to update centers
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin role required.' });
    }

    const [result] = await db.execute(
      'UPDATE admins SET username = ?, name = ?, is_active = ? WHERE id = ? AND role = "center_admin"',
      [username, name, is_active, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Center not found' });
    }

    res.json({ message: 'Center updated successfully' });

  } catch (error) {
    console.error('Error updating center:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Failed to update center: ' + error.message });
    }
  }
});

// Update center password
app.put('/api/admin/centers/:id/password', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { password } = req.body;

  try {
    // Only allow admin role to update center passwords
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin role required.' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await db.execute(
      'UPDATE admins SET password = ? WHERE id = ? AND role = "center_admin"',
      [hashedPassword, id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Center not found' });
    }

    res.json({ message: 'Center password updated successfully' });

  } catch (error) {
    console.error('Error updating center password:', error);
    res.status(500).json({ error: 'Failed to update center password: ' + error.message });
  }
});

// Delete center admin
app.delete('/api/admin/centers/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // Only allow admin role to delete centers
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied. Admin role required.' });
    }

    const [result] = await db.execute(
      'DELETE FROM admins WHERE id = ? AND role = "center_admin"',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Center not found' });
    }

    res.json({ message: 'Center deleted successfully' });

  } catch (error) {
    console.error('Error deleting center:', error);
    res.status(500).json({ error: 'Failed to delete center: ' + error.message });
  }
});

// Create seller
app.post('/api/admin/sellers', authenticateToken, async (req, res) => {
  const { username, password, name, centerId } = req.body;

  try {
    // Determine center_id based on user role
    let finalCenterId = centerId;
    if (req.user.role === 'center_admin') {
      finalCenterId = req.user.id; // Center admin can only create sellers for their own center
    } else if (req.user.role === 'admin' && !finalCenterId) {
      return res.status(400).json({ error: 'Center ID is required for admin users' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const [result] = await db.execute(
      'INSERT INTO sellers (username, password, name, center_id) VALUES (?, ?, ?, ?)',
      [username, hashedPassword, name, finalCenterId]
    );

    res.json({ id: result.insertId, message: 'Seller created successfully' });

  } catch (error) {
    console.error('Error creating seller:', error);
    res.status(500).json({ error: 'Failed to create seller: ' + error.message });
  }
});

// Delete seller
app.delete('/api/admin/sellers/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Check if user has permission to delete this seller
    const [existingSeller] = await connection.execute(
      'SELECT center_id FROM sellers WHERE id = ?',
      [id]
    );

    if (existingSeller.length === 0) {
      return res.status(404).json({ error: 'Seller not found' });
    }

    // Check permission for center_admin
    if (req.user.role === 'center_admin') {
      if (existingSeller[0].center_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only delete sellers for your own center' });
      }
    }

    // Delete from item_sellers first (foreign key constraint)
    await connection.execute(
      'DELETE FROM item_sellers WHERE seller_id = ?',
      [id]
    );

    // Delete from seller_order_status (foreign key constraint)
    await connection.execute(
      'DELETE FROM seller_order_status WHERE seller_id = ?',
      [id]
    );

    // Delete from order_items (foreign key constraint)
    await connection.execute(
      'DELETE FROM order_items WHERE seller_id = ?',
      [id]
    );

    // Delete the seller
    const [result] = await connection.execute(
      'DELETE FROM sellers WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      throw new Error('Seller not found');
    }

    await connection.commit();
    res.json({ message: 'Seller deleted successfully' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    
    console.error('Error deleting seller:', error);
    res.status(500).json({ error: 'Failed to delete seller: ' + error.message });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Toggle seller status
app.put('/api/admin/sellers/:id/toggle', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // Check if user has permission to update this seller
    const [existingSeller] = await db.execute(
      'SELECT center_id FROM sellers WHERE id = ?',
      [id]
    );

    if (existingSeller.length === 0) {
      return res.status(404).json({ error: 'Seller not found' });
    }

    // Check permission for center_admin
    if (req.user.role === 'center_admin') {
      if (existingSeller[0].center_id !== req.user.id) {
        return res.status(403).json({ error: 'You can only update sellers for your own center' });
      }
    }

    const [result] = await db.execute(
      'UPDATE sellers SET is_active = NOT is_active WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Seller not found' });
    }

    res.json({ message: 'Seller status updated successfully' });

  } catch (error) {
    console.error('Error updating seller status:', error);
    res.status(500).json({ error: 'Failed to update seller status: ' + error.message });
  }
});

// Get dashboard statistics
app.get('/api/admin/dashboard/stats', authenticateToken, async (req, res) => {
  try {
    // First get total orders count
    let ordersQuery = `
      SELECT COUNT(DISTINCT id) as totalOrders
      FROM orders
    `;
    
    let ordersParams = [];
    
    // Add center filter for center_admin
    if (req.user.role === 'center_admin') {
      ordersQuery += ' WHERE center_id = ?';
      ordersParams.push(req.user.id);
    }
    
    const [ordersRows] = await db.execute(ordersQuery, ordersParams);
    
    // Then get total revenue from order items
    let revenueQuery = `
      SELECT COALESCE(SUM(oi.total_price), 0) as totalRevenue
      FROM orders o
      LEFT JOIN order_items oi ON o.id = oi.order_id
    `;
    
    let revenueParams = [];
    
    // Add center filter for center_admin
    if (req.user.role === 'center_admin') {
      revenueQuery += ' WHERE o.center_id = ?';
      revenueParams.push(req.user.id);
    }
    
    const [revenueRows] = await db.execute(revenueQuery, revenueParams);
    
    // Get pending payments count
    let pendingQuery = `
      SELECT COUNT(DISTINCT id) as pendingPayments
      FROM orders
      WHERE order_status = 'Pending'
    `;
    
    let pendingParams = [];
    
    // Add center filter for center_admin
    if (req.user.role === 'center_admin') {
      pendingQuery += ' AND center_id = ?';
      pendingParams.push(req.user.id);
    }
    
    const [pendingRows] = await db.execute(pendingQuery, pendingParams);
    
    res.json({
      totalOrders: ordersRows[0]?.totalOrders || 0,
      totalRevenue: revenueRows[0]?.totalRevenue || 0,
      pendingPayments: pendingRows[0]?.pendingPayments || 0
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard stats: ' + error.message });
  }
});

app.get('/api/admin/reports/item-wise-sales', authenticateToken, async (req, res) => {
  const { date, startDate, endDate, centerIds } = req.query;
  
  try {
    let query = `
      SELECT 
        mi.name as item_name,
        SUM(oi.quantity) as total_quantity,
        SUM(oi.total_price) as total_revenue,
        SUM(CASE WHEN o.payment_mode = 'Cash' THEN oi.total_price ELSE 0 END) as cash_amount,
        SUM(CASE WHEN o.payment_mode = 'Online' THEN oi.total_price ELSE 0 END) as online_amount,
        COUNT(CASE WHEN o.payment_mode = 'Cash' THEN 1 ELSE NULL END) as cash_orders,
        COUNT(CASE WHEN o.payment_mode = 'Online' THEN 1 ELSE NULL END) as online_orders
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN menu_items mi ON oi.item_id = mi.id
      WHERE o.status = 'completed'
    `;
    
    let params = [];
    
    // Add date filter
    if (startDate && endDate) {
      // Date range mode
      query += ' AND DATE(o.created_at) BETWEEN ? AND ?';
      params.push(startDate, endDate);
    } else if (date) {
      // Single date mode
      query += ' AND DATE(o.created_at) = ?';
      params.push(date);
    }
    
    // Add center filter for center_admin
    if (req.user.role === 'center_admin') {
      query += ' AND o.center_id = ?';
      params.push(req.user.id);
    }
    // Add center filter for admin if centerIds are provided
    else if (centerIds) {
      const centerIdArray = centerIds.split(',').map(id => id.trim());
      const placeholders = centerIdArray.map(() => '?').join(',');
      query += ` AND o.center_id IN (${placeholders})`;
      params.push(...centerIdArray);
    }
    
    query += ' GROUP BY mi.id, mi.name ORDER BY total_revenue DESC';
    
    const [rows] = await db.execute(query, params);
    
    // Group data by center if multiple centers are selected
    if (centerIds && req.user.role === 'admin') {
      const centerIdArray = centerIds.split(',').map(id => id.trim());
      const groupedByCenter = {};
      
      // Fetch centers data to get center names
      const [centersData] = await db.execute('SELECT id, name FROM admins WHERE role = "center_admin"');
      
      // For each selected center, fetch data separately with proper center filtering
      for (const centerId of centerIdArray) {
        const center = centersData.find(c => c.id.toString() === centerId);
        if (center) {
          // Build query for this specific center
          let centerQuery = `
            SELECT 
              mi.name as item_name,
              SUM(oi.quantity) as total_quantity,
              SUM(oi.total_price) as total_revenue,
              SUM(CASE WHEN o.payment_mode = 'Cash' THEN oi.total_price ELSE 0 END) as cash_amount,
              SUM(CASE WHEN o.payment_mode = 'Online' THEN oi.total_price ELSE 0 END) as online_amount,
              COUNT(CASE WHEN o.payment_mode = 'Cash' THEN 1 ELSE NULL END) as cash_orders,
              COUNT(CASE WHEN o.payment_mode = 'Online' THEN 1 ELSE NULL END) as online_orders
            FROM orders o
            JOIN order_items oi ON o.id = oi.order_id
            JOIN menu_items mi ON oi.item_id = mi.id
            WHERE o.status = 'completed'
              AND o.center_id = ?
          `;
          
          let centerParams = [centerId];
          
          // Add date filter for center query
          if (startDate && endDate) {
            // Date range mode
            centerQuery += ' AND DATE(o.created_at) BETWEEN ? AND ?';
            centerParams.push(startDate, endDate);
          } else if (date) {
            // Single date mode
            centerQuery += ' AND DATE(o.created_at) = ?';
            centerParams.push(date);
          }
          
          centerQuery += ' GROUP BY mi.id, mi.name ORDER BY total_revenue DESC';
          
          const [centerRows] = await db.execute(centerQuery, centerParams);
          
          groupedByCenter[centerId] = {
            center_name: center.name,
            center_id: centerId,
            items: centerRows
          };
        }
      }
      
      res.json({
        grouped: true,
        centers: groupedByCenter,
        allItems: rows
      });
    } else {
      res.json(rows);
    }
  } catch (error) {
    console.error('Error fetching item-wise sales report:', error);
    res.status(500).json({ error: 'Failed to fetch sales report: ' + error.message });
  }
});

// Get all orders for admin verification - with center filtering
app.get('/api/admin/orders/pending', authenticateToken, async (req, res) => {
  try {
    const { centerId } = req.query;
    let query = `
      SELECT o.id, o.token, o.created_at, o.order_status, o.payment_mode,
             mi.name as item_name, oi.quantity, oi.price, oi.total_price,
             oi.include_packing, oi.packing_charges,
             a.name as center_name
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN menu_items mi ON oi.item_id = mi.id
      LEFT JOIN admins a ON o.center_id = a.id
      WHERE o.order_status = 'Pending'
    `;
    
    const params = [];
    
    // Filter by center if centerId is provided or if user is center_admin
    if (centerId) {
      query += ' AND o.center_id = ?';
      params.push(centerId);
    } else if (req.user.role === 'center_admin') {
      query += ' AND o.center_id = ?';
      params.push(req.user.id);
    }
    
    query += ' ORDER BY o.created_at DESC';
    
    console.log('BACKEND - Pending orders query:', query);
    console.log('BACKEND - Pending orders params:', params);
    
    const [rows] = await db.execute(query, params);
    console.log('BACKEND - Pending orders fetched:', rows.length);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching pending orders:', error);
    res.status(500).json({ error: 'Failed to fetch pending orders: ' + error.message });
  }
});

// Get verified orders history for admin - with center filtering
app.get('/api/admin/orders/verified', authenticateToken, async (req, res) => {
  const { date, centerId } = req.query;
  
  try {
    let query = `
      SELECT o.id, o.token, o.created_at, o.order_status, o.payment_mode, o.verified_at,
             mi.name as item_name, oi.quantity, oi.price, oi.total_price,
             oi.include_packing, oi.packing_charges,
             a.name as center_name
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN menu_items mi ON oi.item_id = mi.id
      LEFT JOIN admins a ON o.center_id = a.id
      WHERE o.order_status = 'Verified'
    `;
    let params = [];
    
    // Filter by center if centerId is provided or if user is center_admin
    if (centerId) {
      query += ' AND o.center_id = ?';
      params.push(centerId);
    } else if (req.user.role === 'center_admin') {
      query += ' AND o.center_id = ?';
      params.push(req.user.id);
    }
    
    if (date) {
      query += ' AND DATE(o.created_at) = ?';
      params.push(date);
    }
    
    query += ' ORDER BY o.verified_at DESC';
    
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching verified orders:', error);
    res.status(500).json({ error: 'Failed to fetch verified orders: ' + error.message });
  }
});

// Verify order payment and send to sellers
app.post('/api/admin/orders/:token/verify', async (req, res) => {
  const { token } = req.params;
  const { payment_mode } = req.body;
  
  if (!payment_mode || !['Cash', 'Online'].includes(payment_mode)) {
    return res.status(400).json({ error: 'Invalid payment mode' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get order details
    const [orderRows] = await connection.execute(
      'SELECT id FROM orders WHERE token = ? AND order_status = ?',
      [token, 'Pending']
    );

    if (orderRows.length === 0) {
      throw new Error('Order not found or already verified');
    }

    const orderId = orderRows[0].id;

    // Update order with payment mode and verification status
    await connection.execute(
      'UPDATE orders SET order_status = ?, payment_mode = ?, verified_at = NOW() WHERE id = ?',
      ['Verified', payment_mode, orderId]
    );

    // Get all sellers for this order and create seller order status
    const [sellerItems] = await connection.execute(
      'SELECT DISTINCT seller_id FROM order_items WHERE order_id = ?',
      [orderId]
    );

    for (const seller of sellerItems) {
      // Use INSERT IGNORE to avoid duplicate key errors
      await connection.execute(
        'INSERT IGNORE INTO seller_order_status (order_id, seller_id, status) VALUES (?, ?, ?)',
        [orderId, seller.seller_id, 'pending']
      );
    }

    await connection.commit();
    res.json({ message: 'Order verified successfully and sent to sellers' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    console.error('Error verifying order:', error);
    res.status(500).json({ error: error.message || 'Failed to verify order' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Delete order globally
app.delete('/api/admin/orders/:token/delete', authenticateToken, async (req, res) => {
  const { token } = req.params;
  
  console.log('DELETE ORDER - Token received:', token);
  
  // Set response header to ensure JSON
  res.setHeader('Content-Type', 'application/json');
  
  if (!token) {
    return res.status(400).json({ success: false, message: 'Order token is required' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get order details first
    const [orderRows] = await connection.execute(
      'SELECT id FROM orders WHERE token = ?',
      [token]
    );

    if (orderRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const orderId = orderRows[0].id;

    // Delete from all related tables in correct order to respect foreign keys
    // Delete from seller_order_status first
    await connection.execute(
      'DELETE FROM seller_order_status WHERE order_id = ?',
      [orderId]
    );

    // Delete from order_items
    await connection.execute(
      'DELETE FROM order_items WHERE order_id = ?',
      [orderId]
    );

    // Finally delete the main order
    await connection.execute(
      'DELETE FROM orders WHERE id = ?',
      [orderId]
    );

    await connection.commit();
    
    console.log('DELETE ORDER - Successfully deleted order:', token);
    const response = { 
      success: true, 
      message: `Order ${token} deleted successfully` 
    };
    console.log('DELETE ORDER - Response:', response);
    return res.json(response);

  } catch (error) {
    if (connection) {
      await connection.rollback();
    }
    console.error('DELETE ORDER ERROR:', error);
    const errorResponse = { 
      success: false, 
      message: 'Failed to delete order' 
    };
    console.log('DELETE ORDER - Error Response:', errorResponse);
    return res.status(500).json(errorResponse);
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Get all orders with optional date and seller filtering - with center filtering
app.get('/api/admin/orders', authenticateToken, async (req, res) => {
  try {
    const { date, sellerId, centerId } = req.query;
    
    let query = `
      SELECT o.*, oi.item_name, oi.quantity, oi.price, oi.total_price, oi.include_packing, oi.packing_charges, s.name as seller_name, a.name as center_name
      FROM orders o
      LEFT JOIN (
        SELECT oi.order_id, mi.name as item_name, oi.quantity, oi.price, oi.total_price, oi.include_packing, oi.packing_charges, oi.seller_id
        FROM order_items oi
        JOIN menu_items mi ON oi.item_id = mi.id
      ) oi ON o.id = oi.order_id
      LEFT JOIN sellers s ON oi.seller_id = s.id
      LEFT JOIN admins a ON o.center_id = a.id
    `;
    
    let params = [];
    let whereConditions = [];
    
    // Add center filter for center_admin
    if (req.user.role === 'center_admin') {
      whereConditions.push('o.center_id = ?');
      params.push(req.user.id);
    }
    // Add center filter if provided (for admin role)
    else if (centerId) {
      whereConditions.push('o.center_id = ?');
      params.push(centerId);
    }
    // For admin role, show all centers (no center filter)
    
    // Add date filter if provided - use proper date comparison
    if (date) {
      whereConditions.push('DATE(o.created_at) = DATE(?)');
      params.push(date);
    }
    
    // Add seller filter if provided - ensure proper handling with LEFT JOIN
    if (sellerId) {
      whereConditions.push('oi.seller_id = ?');
      params.push(sellerId);
    }
    
    // Add WHERE clause if there are conditions
    if (whereConditions.length > 0) {
      query += ' WHERE ' + whereConditions.join(' AND ');
    }
    
    query += ' ORDER BY o.created_at DESC';
    
    console.log('ADMIN ORDERS - Final Query:', query);
    console.log('ADMIN ORDERS - Parameters:', params);
    
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders: ' + error.message });
  }
});

// ============= SELLER ROUTES =============

// Seller login
app.post('/api/seller/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    console.log('SELLER LOGIN ATTEMPT - username:', username);
    
    const [rows] = await db.execute(
      'SELECT * FROM sellers WHERE BINARY username = ? AND is_active = true',
      [username]
    );

    console.log('DB RESULT - found rows:', rows.length);
    if (rows.length > 0) {
      console.log('DB USERNAME:', rows[0].username);
      console.log('DB PASSWORD START:', rows[0].password.substring(0, 20));
      console.log('DB IS_ACTIVE:', rows[0].is_active);
    }

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const seller = rows[0];
    const isValidPassword = await bcrypt.compare(password, seller.password);
    
    console.log('PASSWORD COMPARE RESULT:', isValidPassword);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = jwt.sign(
      { id: seller.id, username: seller.username, role: 'seller' },
      'food_ordering_jwt_secret_key_2024_secure_change_in_production',
      { expiresIn: '24h' }
    );

    console.log('SELLER LOGIN SUCCESS');
    res.json({ token, seller: { id: seller.id, username: seller.username, name: seller.name } });

  } catch (error) {
    console.error('SELLER LOGIN ERROR:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// Get seller's menu items
app.get('/api/seller/menu', authenticateToken, async (req, res) => {
  const sellerId = req.user.id;

  try {
    const [rows] = await db.execute(`
      SELECT mi.id, mi.name, mi.price, mi.description
      FROM menu_items mi
      JOIN item_sellers iss ON mi.id = iss.item_id
      WHERE iss.seller_id = ? AND mi.is_active = true AND iss.is_active = true
      ORDER BY mi.name
    `, [sellerId]);

    res.json(rows);
  } catch (error) {
    console.error('Error fetching seller menu:', error);
    res.status(500).json({ error: 'Failed to fetch menu' });
  }
});

// Get seller's orders (only verified orders)
app.get('/api/seller/orders', authenticateToken, async (req, res) => {
  const sellerId = req.user.id;

  try {
    const [rows] = await db.execute(`
      SELECT o.token, o.created_at, o.status as order_status, o.payment_mode, o.verified_at,
             oi.id as order_item_id, mi.name as item_name, oi.quantity, oi.price, oi.total_price, 
             (SELECT status FROM seller_order_status sos 
              WHERE sos.order_id = o.id AND sos.seller_id = oi.seller_id 
              LIMIT 1) as seller_status
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      JOIN menu_items mi ON oi.item_id = mi.id
      WHERE oi.seller_id = ? AND o.order_status IN ('Pending', 'Verified')
      ORDER BY o.created_at DESC
    `, [sellerId]);

    res.json(rows);
  } catch (error) {
    console.error('Error fetching seller orders:', error);
    res.status(500).json({ error: 'Failed to fetch orders: ' + error.message });
  }
});

// Verify seller's order items
app.post('/api/seller/orders/:token/verify', authenticateToken, async (req, res) => {
  const { token } = req.params;
  const sellerId = req.user.id;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get order ID from token
    const [orderRows] = await connection.execute(
      'SELECT id FROM orders WHERE token = ?',
      [token]
    );

    if (orderRows.length === 0) {
      throw new Error('Order not found');
    }

    const orderId = orderRows[0].id;

    // Update seller order status
    const [result] = await connection.execute(
      'UPDATE seller_order_status SET status = ?, verified_at = NOW() WHERE order_id = ? AND seller_id = ?',
      ['verified', orderId, sellerId]
    );

    if (result.affectedRows === 0) {
      throw new Error('No items found for this seller in this order');
    }

    // Check if all sellers have verified
    const [pendingRows] = await connection.execute(
      'SELECT COUNT(*) as pending_count FROM seller_order_status WHERE order_id = ? AND status = ?',
      [orderId, 'pending']
    );

    if (pendingRows[0].pending_count === 0) {
      // All sellers verified, mark order as completed
      await connection.execute(
        'UPDATE orders SET status = ? WHERE id = ?',
        ['completed', orderId]
      );
    }

    await connection.commit();
    res.json({ message: 'Order verified successfully' });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    console.error('Error verifying order:', error);
    res.status(500).json({ error: error.message || 'Failed to verify order' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Verify order with quantity changes
app.post('/api/seller/orders/:token/verify-with-changes', authenticateToken, async (req, res) => {
  const { token } = req.params;
  const { changes } = req.body;
  const sellerId = req.user.id;

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get order ID from token
    const [orderRows] = await connection.execute(
      'SELECT id FROM orders WHERE token = ?',
      [token]
    );

    if (orderRows.length === 0) {
      throw new Error('Order not found');
    }

    const orderId = orderRows[0].id;

    // Apply each quantity change
    for (const change of changes) {
      if (change.quantity === 0) {
        // Delete item
        const [itemRows] = await connection.execute(
          'SELECT oi.id FROM order_items oi JOIN menu_items mi ON oi.item_id = mi.id WHERE oi.order_id = ? AND mi.name = ?',
          [orderId, change.itemName]
        );

        if (itemRows.length > 0) {
          await connection.execute(
            'DELETE FROM order_items WHERE id = ?',
            [itemRows[0].id]
          );
        }
      } else {
        // Update quantity
        const [itemRows] = await connection.execute(
          'SELECT oi.id, mi.price FROM order_items oi JOIN menu_items mi ON oi.item_id = mi.id WHERE oi.order_id = ? AND mi.name = ?',
          [orderId, change.itemName]
        );

        if (itemRows.length > 0) {
          const itemId = itemRows[0].id;
          const itemPrice = itemRows[0].price;
          
          await connection.execute(
            'UPDATE order_items SET quantity = ?, total_price = ? * ? WHERE id = ?',
            [change.quantity, itemPrice, change.quantity, itemId]
          );
        }
      }
    }

    // Recalculate order total
    const [totalRows] = await connection.execute(
      'SELECT SUM(total_price) as new_total FROM order_items WHERE order_id = ?',
      [orderId]
    );

    const newOrderTotal = totalRows[0].new_total || 0;

    // Update order total amount
    await connection.execute(
      'UPDATE orders SET total_amount = ? WHERE id = ?',
      [newOrderTotal, orderId]
    );

    // Update seller order status
    const [result] = await connection.execute(
      'UPDATE seller_order_status SET status = ?, verified_at = NOW() WHERE order_id = ? AND seller_id = ?',
      ['verified', orderId, sellerId]
    );

    if (result.affectedRows === 0) {
      throw new Error('No items found for this seller in this order');
    }

    // Check if all sellers have verified
    const [pendingRows] = await connection.execute(
      'SELECT COUNT(*) as pending_count FROM seller_order_status WHERE order_id = ? AND status = ?',
      [orderId, 'pending']
    );

    if (pendingRows[0].pending_count === 0) {
      // All sellers verified, mark order as completed
      await connection.execute(
        'UPDATE orders SET status = ? WHERE id = ?',
        ['completed', orderId]
      );
    }

    await connection.commit();
    res.json({ 
      message: 'Order verified with changes successfully',
      changesApplied: changes.length,
      newOrderTotal: newOrderTotal
    });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    console.error('Error verifying order with changes:', error);
    res.status(500).json({ error: error.message || 'Failed to verify order with changes' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Delete seller order item by primary key
app.delete('/api/seller/order-items/:orderItemId', authenticateToken, async (req, res) => {
  const { orderItemId } = req.params;
  const sellerId = req.user.id;

  // Validate orderItemId parameter
  if (!orderItemId || isNaN(orderItemId)) {
    return res.status(400).json({ 
      success: false, 
      error: 'Valid order item ID required' 
    });
  }

  console.log('DELETE ORDER ITEM - orderItemId:', orderItemId, 'sellerId:', sellerId);

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get item details and validate seller ownership
    const [itemRows] = await connection.execute(
      'SELECT oi.order_id, oi.item_id, oi.quantity, oi.price, oi.total_price, o.token FROM order_items oi JOIN orders o ON oi.order_id = o.id WHERE oi.id = ? AND oi.seller_id = ?',
      [orderItemId, sellerId]
    );

    if (itemRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ 
        success: false, 
        error: 'Item not found or access denied' 
      });
    }

    const { order_id: orderId, token } = itemRows[0];

    // Delete the item
    await connection.execute(
      'DELETE FROM order_items WHERE id = ?',
      [orderItemId]
    );

    // Recalculate order total
    const [totalRows] = await connection.execute(
      'SELECT SUM(total_price) as new_total FROM order_items WHERE order_id = ?',
      [orderId]
    );

    const newOrderTotal = totalRows[0].new_total || 0;

    // Update order total amount
    await connection.execute(
      'UPDATE orders SET total_amount = ? WHERE id = ?',
      [newOrderTotal, orderId]
    );

    // Check if order has no items left, if so, delete the entire order
    const [remainingItems] = await connection.execute(
      'SELECT COUNT(*) as count FROM order_items WHERE order_id = ?',
      [orderId]
    );

    if (remainingItems[0].count === 0) {
      await connection.execute(
        'DELETE FROM seller_order_status WHERE order_id = ?',
        [orderId]
      );
      await connection.execute(
        'DELETE FROM orders WHERE id = ?',
        [orderId]
      );
    }

    await connection.commit();
    
    return res.status(200).json({ 
      success: true,
      message: 'Item deleted successfully',
      orderToken: token,
      newOrderTotal: newOrderTotal,
      orderDeleted: remainingItems[0].count === 0
    });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    console.error('Error deleting order item:', error);
    return res.status(500).json({ 
      success: false, 
      error: error.message || 'Failed to delete item' 
    });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// Update seller order item quantity
app.patch('/api/seller/orders/:token/items/:itemName/quantity', authenticateToken, async (req, res) => {
  const { token, itemName } = req.params;
  const { quantity } = req.body;
  const sellerId = req.user.id;

  // Validate quantity
  if (quantity < 0) {
    return res.status(400).json({ error: 'Quantity cannot be negative' });
  }

  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();

    // Get order ID from token
    const [orderRows] = await connection.execute(
      'SELECT id FROM orders WHERE token = ?',
      [token]
    );

    if (orderRows.length === 0) {
      throw new Error('Order not found');
    }

    const orderId = orderRows[0].id;

    // Get item details including price by joining with menu_items and validating seller
    const [itemRows] = await connection.execute(
      'SELECT oi.id, oi.price FROM order_items oi JOIN menu_items mi ON oi.item_id = mi.id WHERE oi.order_id = ? AND mi.name = ? AND oi.seller_id = ?',
      [orderId, decodeURIComponent(itemName), sellerId]
    );

    if (itemRows.length === 0) {
      throw new Error('Item not found in order');
    }

    const itemId = itemRows[0].id;
    const itemPrice = itemRows[0].price;

    if (quantity === 0) {
      // Remove item if quantity is 0
      await connection.execute(
        'DELETE FROM order_items WHERE id = ?',
        [itemId]
      );
    } else {
      // Update item quantity and total price
      const [updateResult] = await connection.execute(
        'UPDATE order_items SET quantity = ?, total_price = ? * ? WHERE id = ?',
        [quantity, itemPrice, quantity, itemId]
      );

      if (updateResult.affectedRows === 0) {
        throw new Error('Failed to update item quantity');
      }
    }

    // Recalculate order total
    const [totalRows] = await connection.execute(
      'SELECT SUM(total_price) as new_total FROM order_items WHERE order_id = ?',
      [orderId]
    );

    // Handle case where order has no items left
    const newOrderTotal = totalRows[0].new_total || 0;

    // Update order total amount
    await connection.execute(
      'UPDATE orders SET total_amount = ? WHERE id = ?',
      [newOrderTotal, orderId]
    );

    await connection.commit();
    res.json({ 
      message: quantity === 0 ? 'Item removed successfully' : 'Item quantity updated successfully',
      newQuantity: quantity,
      newOrderTotal: newOrderTotal,
      itemRemoved: quantity === 0
    });

  } catch (error) {
    if (connection) {
      try {
        await connection.rollback();
      } catch (rollbackError) {
        console.error('Rollback failed:', rollbackError);
      }
    }
    console.error('Error updating item quantity:', error);
    res.status(500).json({ error: error.message || 'Failed to update item quantity' });
  } finally {
    if (connection) {
      connection.release();
    }
  }
});

// ============= PAYMENT ADMIN ROUTES =============

// Payment Admin Login
app.post('/api/payment-admin/login', async (req, res) => {
  const { username, password } = req.body;

  try {
    if (!username || !password) {
      return res.status(400).json({ error: 'Username and password are required' });
    }

    // Find payment admin in database
    const [rows] = await db.execute(
      'SELECT pa.*, a.name as center_name FROM payment_admins pa LEFT JOIN admins a ON pa.center_id = a.id WHERE BINARY pa.username = ? AND pa.is_active = true',
      [username]
    );

    if (rows.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const paymentAdmin = rows[0];
    const isValidPassword = await bcrypt.compare(password, paymentAdmin.password);

    if (!isValidPassword) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Create JWT token
    const token = jwt.sign(
      { 
        id: paymentAdmin.id, 
        username: paymentAdmin.username, 
        role: 'payment_admin',
        center_id: paymentAdmin.center_id 
      },
      'food_ordering_jwt_secret_key_2024_secure_change_in_production',
      { expiresIn: '24h' }
    );

    res.json({ 
      token, 
      paymentAdmin: {
        id: paymentAdmin.id,
        username: paymentAdmin.username,
        name: paymentAdmin.name,
        center_id: paymentAdmin.center_id,
        center_name: paymentAdmin.center_name,
        is_active: paymentAdmin.is_active
      }
    });

  } catch (error) {
    console.error('Payment admin login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

// ============= PAYMENT ADMIN ROUTES =============

// Get all payment admins
app.get('/api/admin/payment-admins', authenticateToken, async (req, res) => {
  try {
    let query = `
      SELECT pa.*, a.name as center_name 
      FROM payment_admins pa
      LEFT JOIN admins a ON pa.center_id = a.id
    `;
    
    const params = [];
    
    // Filter by center if user is center_admin
    if (req.user.role === 'center_admin') {
      query += ' WHERE pa.center_id = ?';
      params.push(req.user.id);
    }
    
    query += ' ORDER BY pa.created_at DESC';
    
    const [rows] = await db.execute(query, params);
    res.json(rows);
  } catch (error) {
    console.error('Error fetching payment admins:', error);
    res.status(500).json({ error: 'Failed to fetch payment admins: ' + error.message });
  }
});

// Create payment admin
app.post('/api/admin/payment-admins', authenticateToken, async (req, res) => {
  const { name, username, password, is_active } = req.body;

  try {
    // Validate required fields
    if (!name || !username || !password) {
      return res.status(400).json({ error: 'Name, username, and password are required' });
    }

    // Determine center_id based on user role
    let centerId;
    if (req.user.role === 'center_admin') {
      centerId = req.user.id; // Center admin can only create payment admins for their own center
    } else if (req.user.role === 'admin') {
      return res.status(400).json({ error: 'Center ID is required for admin users' });
    } else {
      return res.status(403).json({ error: 'Access denied' });
    }

    // Check if username already exists
    const [existingAdmin] = await db.execute(
      'SELECT id FROM payment_admins WHERE username = ?',
      [username]
    );

    if (existingAdmin.length > 0) {
      return res.status(400).json({ error: 'Username already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create payment admin
    const [result] = await db.execute(
      'INSERT INTO payment_admins (name, username, password, center_id, is_active) VALUES (?, ?, ?, ?, ?)',
      [name, username, hashedPassword, centerId, is_active !== undefined ? is_active : true]
    );

    const paymentAdminId = result.insertId;
    
    console.log('Payment admin created with ID:', paymentAdminId);
    res.json({ 
      id: paymentAdminId, 
      message: 'Payment admin created successfully' 
    });

  } catch (error) {
    console.error('Error creating payment admin:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(400).json({ error: 'Username already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create payment admin: ' + error.message });
    }
  }
});

// Update payment admin
app.put('/api/admin/payment-admins/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;
  const { name, username, password, is_active } = req.body;

  try {
    // Check if payment admin exists and user has permission
    let query = 'SELECT center_id FROM payment_admins WHERE id = ?';
    const params = [id];
    
    // If center_admin, only allow updating payment admins from their own center
    if (req.user.role === 'center_admin') {
      query += ' AND center_id = ?';
      params.push(req.user.id);
    }
    
    const [existingAdmin] = await db.execute(query, params);

    if (existingAdmin.length === 0) {
      return res.status(404).json({ error: 'Payment admin not found or access denied' });
    }

    // Build update query dynamically based on provided fields
    let updateQuery = 'UPDATE payment_admins SET ';
    const updateFields = [];
    const updateParams = [];

    if (name !== undefined) {
      updateFields.push('name = ?');
      updateParams.push(name);
    }

    if (username !== undefined) {
      updateFields.push('username = ?');
      updateParams.push(username);
    }

    if (password !== undefined && password !== '') {
      const hashedPassword = await bcrypt.hash(password, 10);
      updateFields.push('password = ?');
      updateParams.push(hashedPassword);
    }

    if (is_active !== undefined) {
      updateFields.push('is_active = ?');
      updateParams.push(is_active);
    }

    updateQuery += updateFields.join(', ') + ' WHERE id = ?';
    updateParams.push(id);

    const [result] = await db.execute(updateQuery, updateParams);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Payment admin not found' });
    }

    res.json({ message: 'Payment admin updated successfully' });

  } catch (error) {
    console.error('Error updating payment admin:', error);
    res.status(500).json({ error: 'Failed to update payment admin: ' + error.message });
  }
});

// Delete payment admin
app.delete('/api/admin/payment-admins/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // Check if payment admin exists and user has permission
    let query = 'SELECT center_id FROM payment_admins WHERE id = ?';
    const params = [id];
    
    // If center_admin, only allow deleting payment admins from their own center
    if (req.user.role === 'center_admin') {
      query += ' AND center_id = ?';
      params.push(req.user.id);
    }
    
    const [existingAdmin] = await db.execute(query, params);

    if (existingAdmin.length === 0) {
      return res.status(404).json({ error: 'Payment admin not found or access denied' });
    }

    // Delete the payment admin
    const [result] = await db.execute(
      'DELETE FROM payment_admins WHERE id = ?',
      [id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Payment admin not found' });
    }

    res.json({ message: 'Payment admin deleted successfully' });

  } catch (error) {
    console.error('Error deleting payment admin:', error);
    res.status(500).json({ error: 'Failed to delete payment admin: ' + error.message });
  }
});

// Global error handler to ensure JSON responses only
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error'
  });
});

// 404 handler to ensure JSON responses for unknown routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error: 'Route not found'
  });
});

// Temporary route to check database structure
app.get('/api/debug/admins-structure', async (req, res) => {
  try {
    const [structure] = await db.execute('DESCRIBE admins');
    const [sampleData] = await db.execute('SELECT * FROM admins LIMIT 5');
    res.json({
      structure: structure,
      sampleData: sampleData
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Route to run migration for admins table
app.get('/api/debug/run-migration', async (req, res) => {
  try {
    // Add is_active column if it doesn't exist
    await db.execute('ALTER TABLE admins ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT TRUE');
    
    // Add role column if it doesn't exist
    await db.execute('ALTER TABLE admins ADD COLUMN IF NOT EXISTS role ENUM(\'admin\', \'center_admin\') DEFAULT \'center_admin\' AFTER password');
    
    // Add name column if it doesn't exist
    await db.execute('ALTER TABLE admins ADD COLUMN IF NOT EXISTS name VARCHAR(100) AFTER username');
    
    // Update existing admin records
    await db.execute('UPDATE admins SET role = \'admin\' WHERE username IN (\'admin\', \'administrator\', \'root\') AND role IS NULL');
    
    // Set all existing center admins to active by default
    await db.execute('UPDATE admins SET is_active = TRUE WHERE is_active IS NULL');
    
    // Check final structure
    const [structure] = await db.execute('DESCRIBE admins');
    const [sampleData] = await db.execute('SELECT * FROM admins LIMIT 5');
    
    res.json({
      message: 'Migration completed successfully',
      structure: structure,
      sampleData: sampleData
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Start server
const PORT = process.env.PORT || 5000;
const HOST = process.env.HOST || '0.0.0.0'; // Bind to all interfaces for network access

// Check if SSL certificates exist
const sslKeyPath = path.join(__dirname, 'ssl', 'server.key');
const sslCertPath = path.join(__dirname, 'ssl', 'server.cert');
const sslExists = fs.existsSync(sslKeyPath) && fs.existsSync(sslCertPath);

initDB().then(() => {
  // Try HTTPS only if SSL certificates exist
  if (sslExists) {
    try {
      const sslOptions = {
        key: fs.readFileSync(sslKeyPath),
        cert: fs.readFileSync(sslCertPath)
      };
      
      // HTTPS Server
      https.createServer(sslOptions, app).listen(PORT + 1, HOST, () => {
        console.log(`HTTPS Server running on ${HOST}:${PORT + 1}`);
        console.log(`HTTPS Local access: https://localhost:${PORT + 1}`);
        console.log(`HTTPS Network access: https://[your-ip]:${PORT + 1}`);
        console.log('\nFor mobile camera access, use HTTPS URLs above');
      });
    } catch (sslError) {
      console.log('Error starting HTTPS server:', sslError.message);
      console.log('Falling back to HTTP only...');
    }
  } else {
    console.log('SSL certificates not found. To enable HTTPS for mobile camera access:');
    console.log('1. Create ssl folder in backend directory');
    console.log('2. Add server.key and server.cert files');
    console.log('3. Run: openssl req -nodes -new -x509 -keyout ssl/server.key -out ssl/server.cert -days 365');
    console.log('4. Restart the server');
    console.log('');
  }
  
  // HTTP Server (always start)
  app.listen(PORT, HOST, () => {
    console.log(`HTTP Server running on ${HOST}:${PORT}`);
    console.log(`HTTP Local access: http://localhost:${PORT}`);
    console.log(`HTTP Network access: http://[your-ip]:${PORT}`);
    
    if (!sslExists) {
      console.log('\n⚠️  Camera access on mobile may require HTTPS');
      console.log('📱 For mobile QR scanning, generate SSL certificates as shown above');
    }
  });
});