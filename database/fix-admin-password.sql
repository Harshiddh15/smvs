USE food_ordering_system;

-- Fix admin password hash for 'admin123'
UPDATE admins SET password = '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi' WHERE username = 'admin';

-- Verify
SELECT id, username, LEFT(password, 25) as password_start FROM admins WHERE username = 'admin';
