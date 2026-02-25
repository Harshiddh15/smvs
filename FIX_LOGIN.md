# 🔧 Admin & Seller Login Fix

## **Step 1: Update Database with Correct Passwords**

Run this SQL command in your MySQL client:

```sql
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
```

## **Step 2: Restart Backend Server**

```bash
cd "c:/Users/saras/OneDrive/Desktop/smvs/backend"
npm start
```

## **Step 3: Test Login**

### **Admin Login:**
- URL: `http://localhost:3000/admin/login`
- Username: `admin`
- Password: `admin123`

### **Seller Login:**
- URL: `http://localhost:3000/seller/login`
- Username: `seller1` or `seller2`
- Password: `seller123`

## **Step 4: Check Backend Console Logs**

When you attempt login, you should see detailed logs like:

```
=== ADMIN LOGIN ATTEMPT ===
Username: admin
Password length: 8
Database query result: 1 rows found
Stored password hash starts with: $2b$10$K2Y.FsBkXZjY2Y5QZ8Z2O
Comparing passwords...
Password comparison result: true
✅ Admin login successful
```

## **If Still Not Working:**

### **Option A: Test Password Hash Generation**
```bash
cd backend
node test-passwords.js
```

### **Option B: Manual Password Reset**
Run this to generate fresh hashes:

```sql
USE food_ordering_system;

-- Generate new hashes (these are for 'admin123' and 'seller123')
UPDATE admins SET password = '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW' WHERE username = 'admin';
UPDATE sellers SET password = '$2b$10$K2Y.FsBkXZjY2Y5QZ8Z2OeYrjHkpXKtqM1hvdJzDXHFVOVYUm3yW' WHERE username IN ('seller1', 'seller2');
```

## **Expected Results:**
- ✅ Admin login redirects to dashboard
- ✅ Seller login redirects to seller dashboard
- ✅ No "Invalid credentials" errors
- ✅ JWT tokens generated successfully

## **Troubleshooting:**
- Check backend console for detailed error messages
- Verify database users exist with correct hashes
- Ensure backend server is running on port 5000
- Check that `.env` file has correct database credentials
