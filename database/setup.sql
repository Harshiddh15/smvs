-- Quick Database Setup Script
-- Run this if you're having issues with the database

-- Drop existing database and recreate
DROP DATABASE IF EXISTS food_ordering_system;
CREATE DATABASE food_ordering_system;
USE food_ordering_system;

-- Admins table
CREATE TABLE admins (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Sellers table
CREATE TABLE sellers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    name VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- Menu items table
CREATE TABLE menu_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Item to seller assignment table
CREATE TABLE item_sellers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    item_id INT NOT NULL,
    seller_id INT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES menu_items(id) ON DELETE CASCADE,
    FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE CASCADE,
    UNIQUE KEY unique_item_seller (item_id, seller_id)
);

-- Orders table
CREATE TABLE orders (
    id INT AUTO_INCREMENT PRIMARY KEY,
    token VARCHAR(20) UNIQUE NOT NULL,
    total_amount DECIMAL(10, 2) NOT NULL,
    status ENUM('pending', 'processing', 'completed') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Order items table
CREATE TABLE order_items (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    item_id INT NOT NULL,
    seller_id INT NOT NULL,
    quantity INT NOT NULL,
    price DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (item_id) REFERENCES menu_items(id),
    FOREIGN KEY (seller_id) REFERENCES sellers(id)
);

-- Seller order status table
CREATE TABLE seller_order_status (
    id INT AUTO_INCREMENT PRIMARY KEY,
    order_id INT NOT NULL,
    seller_id INT NOT NULL,
    status ENUM('pending', 'verified') DEFAULT 'pending',
    verified_at TIMESTAMP NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
    FOREIGN KEY (seller_id) REFERENCES sellers(id) ON DELETE CASCADE,
    UNIQUE KEY unique_order_seller (order_id, seller_id)
);

-- Indexes for better performance
CREATE INDEX idx_orders_token ON orders(token);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_seller ON order_items(seller_id);
CREATE INDEX idx_seller_order_status_order ON seller_order_status(order_id);
CREATE INDEX idx_seller_order_status_seller ON seller_order_status(seller_id);
CREATE INDEX idx_menu_items_active ON menu_items(is_active);
CREATE INDEX idx_item_sellers_active ON item_sellers(is_active);

-- Insert default admin (password: admin123)
INSERT INTO admins (username, password) VALUES ('admin', '$2b$10$N9qo8uLOickgx2ZMRZoMye9YrjHkpXKtqM1hvdJzDXHFVOVYUm3yW');

-- Insert sample sellers (password: seller123)
INSERT INTO sellers (username, password, name) VALUES 
('seller1', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW', 'Food Corner'),
('seller2', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW', 'Quick Bites');

-- Insert sample menu items
INSERT INTO menu_items (name, price, description) VALUES 
('Burger', 120.00, 'Classic beef burger with lettuce and tomato'),
('Pizza', 250.00, 'Medium size pizza with cheese and toppings'),
('Pasta', 180.00, 'Italian pasta with white sauce'),
('Sandwich', 80.00, 'Grilled vegetable sandwich'),
('Salad', 100.00, 'Fresh garden salad with dressing'),
('Juice', 60.00, 'Fresh fruit juice');

-- Assign items to sellers
INSERT INTO item_sellers (item_id, seller_id) VALUES 
(1, 1), (2, 1), (3, 1),
(4, 2), (5, 2), (6, 2);

-- Verify data was inserted
SELECT 'Admin users:' as info;
SELECT id, username, created_at FROM admins;

SELECT 'Seller users:' as info;
SELECT id, username, name, is_active, created_at FROM sellers;

SELECT 'Menu items:' as info;
SELECT id, name, price, is_active FROM menu_items;

SELECT 'Item assignments:' as info;
SELECT mi.name as item_name, s.name as seller_name 
FROM item_sellers iss
JOIN menu_items mi ON iss.item_id = mi.id
JOIN sellers s ON iss.seller_id = s.id
WHERE iss.is_active = true;
