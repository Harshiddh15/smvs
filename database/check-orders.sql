USE food_ordering_system;

-- Check existing orders
SELECT '=== ORDERS ===' as info;
SELECT id, token, status, created_at FROM orders ORDER BY created_at DESC LIMIT 10;

-- Check order items for a specific token (replace with actual token)
SELECT '=== ORDER ITEMS ===' as info;
SELECT o.token, oi.item_id, mi.name as item_name, oi.quantity, oi.price
FROM orders o
JOIN order_items oi ON o.id = oi.order_id
JOIN menu_items mi ON oi.item_id = mi.id
WHERE o.token = 'YOUR_TOKEN_HERE'
ORDER BY o.created_at DESC;
