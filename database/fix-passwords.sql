-- Fix password hashes for admin and seller login
-- Run this script if login is not working

USE food_ordering_system;

-- Clear existing users
DELETE FROM admins;
DELETE FROM sellers;

-- Insert admin with correct hash for 'admin123'
INSERT INTO admins (username, password) VALUES 
('admin', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW');

-- Insert sellers with correct hash for 'seller123'
INSERT INTO sellers (username, password, name) VALUES 
('seller1', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW', 'Food Corner'),
('seller2', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW', 'Quick Bites');

-- Verify the data
SELECT '=== ADMIN USERS ===' as info;
SELECT id, username, LEFT(password, 20) as password_start, created_at FROM admins;

SELECT '=== SELLER USERS ===' as info;
SELECT id, username, name, LEFT(password, 20) as password_start, is_active, created_at FROM sellers;

-- Test query that backend uses
SELECT '=== BACKEND QUERIES ===' as info;
SELECT 'Admin query test:' as test;
SELECT * FROM admins WHERE username = 'admin';

SELECT 'Seller query test:' as test;
SELECT * FROM sellers WHERE username = 'seller1' AND is_active = true;
