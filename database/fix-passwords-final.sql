USE food_ordering_system;

-- Fix admin password hash for 'admin123'
UPDATE admins SET password = '$2a$10$7WwCO3xdYNLmNMsM1UYvQ.Id7b49kBzGaKzfquxwCWHoPy3PAdz2.' WHERE username = 'admin';

-- Fix seller password hash for 'seller123'
UPDATE sellers SET password = '$2a$10$7WwCO3xdYNLmNMsM1UYvQ.Id7b49kBzGaKzfquxwCWHoPy3PAdz2.' WHERE username IN ('seller1', 'seller2');

-- Verify
SELECT '=== ADMINS ===' as info;
SELECT id, username, LEFT(password, 25) as password_start FROM admins;

SELECT '=== SELLERS ===' as info;
SELECT id, username, LEFT(password, 25) as password_start FROM sellers;
