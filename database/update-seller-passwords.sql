USE food_ordering_system;

-- Update seller passwords to correct hash for 'seller123'
DELETE FROM sellers;
INSERT INTO sellers (username, password, name, is_active) VALUES 
('seller1', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW', 'Food Corner', 1),
('seller2', '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW', 'Quick Bites', 1);

-- Verify
SELECT * FROM sellers;
