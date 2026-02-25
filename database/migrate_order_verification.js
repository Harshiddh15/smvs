const mysql = require('mysql2/promise');

const dbConfig = {
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'food_ordering_system',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

async function runMigration() {
  let connection;
  try {
    connection = await mysql.createConnection(dbConfig);
    console.log('Connected to database for migration');

    // Check if columns already exist
    const [columns] = await connection.execute(`
      SELECT COLUMN_NAME 
      FROM INFORMATION_SCHEMA.COLUMNS 
      WHERE TABLE_SCHEMA = 'food_ordering_system' 
      AND TABLE_NAME = 'orders'
      AND COLUMN_NAME IN ('order_status', 'payment_mode', 'verified_at')
    `);

    const existingColumns = columns.map(col => col.COLUMN_NAME);
    console.log('Existing columns:', existingColumns);

    // Add order_status column if it doesn't exist
    if (!existingColumns.includes('order_status')) {
      console.log('Adding order_status column...');
      await connection.execute(`
        ALTER TABLE orders 
        ADD COLUMN order_status ENUM('Pending', 'Verified') NOT NULL DEFAULT 'Pending'
      `);
      console.log('order_status column added successfully');
    } else {
      console.log('order_status column already exists');
    }

    // Add payment_mode column if it doesn't exist
    if (!existingColumns.includes('payment_mode')) {
      console.log('Adding payment_mode column...');
      await connection.execute(`
        ALTER TABLE orders
        ADD COLUMN payment_mode ENUM('Cash', 'Online') NOT NULL DEFAULT 'Cash'
      `);
      console.log('payment_mode column added successfully');
    } else {
      console.log('payment_mode column already exists');
    }

    // Add verified_at column if it doesn't exist
    if (!existingColumns.includes('verified_at')) {
      console.log('Adding verified_at column...');
      await connection.execute(`
        ALTER TABLE orders
        ADD COLUMN verified_at TIMESTAMP NULL DEFAULT NULL
      `);
      console.log('verified_at column added successfully');
    } else {
      console.log('verified_at column already exists');
    }

    // Show updated table structure
    const [describe] = await connection.execute('DESCRIBE orders');
    console.log('\nUpdated orders table structure:');
    console.table(describe);

    console.log('\nMigration completed successfully!');

  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

runMigration();
