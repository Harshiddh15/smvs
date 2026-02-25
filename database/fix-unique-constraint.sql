-- Fix for duplicate entry bug in seller_order_status table
-- Remove the incorrect UNIQUE constraint that prevents sellers from having multiple items

-- First, check if the constraint exists
SELECT CONSTRAINT_NAME 
FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS 
WHERE TABLE_SCHEMA = DATABASE() 
AND TABLE_NAME = 'seller_order_status' 
AND CONSTRAINT_TYPE = 'UNIQUE';

-- Drop the incorrect UNIQUE constraint
ALTER TABLE seller_order_status DROP INDEX unique_order_seller;

-- Verify the constraint has been removed
SHOW INDEX FROM seller_order_status;

-- Note: The PRIMARY KEY (id) remains unique as intended
-- seller_id can now appear multiple times (one seller can have multiple orders)
-- order_id can appear multiple times (one order can have multiple sellers)
-- This allows the correct data model: One seller → MANY items/orders
