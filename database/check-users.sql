USE food_ordering_system;

-- Check existing users
SELECT '=== ADMINS ===' as info;
SELECT id, username, LEFT(password, 25) as password_start, created_at FROM admins;

SELECT '=== SELLERS ===' as info;
SELECT id, username, name, LEFT(password, 25) as password_start, is_active, created_at FROM sellers;

-- Check for duplicates
SELECT '=== DUPLICATE CHECK ===' as info;
SELECT username, COUNT(*) as count FROM admins GROUP BY username HAVING COUNT(*) > 1;
SELECT username, COUNT(*) as count FROM sellers GROUP BY username HAVING COUNT(*) > 1;
