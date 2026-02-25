-- Add order verification columns to orders table
-- This migration adds support for admin payment verification flow

-- Add order_status column with default 'Pending' for existing orders
ALTER TABLE orders 
ADD COLUMN order_status ENUM('Pending', 'Verified') NOT NULL DEFAULT 'Pending';

-- Add payment_mode column with default 'Cash' for existing orders  
ALTER TABLE orders
ADD COLUMN payment_mode ENUM('Cash', 'Online') NOT NULL DEFAULT 'Cash';

-- Add verified_at column for tracking when order was verified
ALTER TABLE orders
ADD COLUMN verified_at TIMESTAMP NULL DEFAULT NULL;

-- Update existing orders to have 'Pending' status (they should already be set by default)
-- This ensures backward compatibility
UPDATE orders SET order_status = 'Pending' WHERE order_status IS NULL;

-- Show the updated table structure
DESCRIBE orders;
