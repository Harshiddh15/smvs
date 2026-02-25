# Setup Instructions

## Prerequisites
- Node.js (v14 or higher)
- MySQL Server
- Git

## 1. Database Setup

### Create Database
```sql
CREATE DATABASE food_ordering_system;
```

### Import Schema
Run the following command in MySQL:
```bash
mysql -u root -p food_ordering_system < database/schema.sql
```

Or copy and paste the contents of `database/schema.sql` into your MySQL client.

## 2. Backend Setup

```bash
cd backend
npm install
```

### Configure Environment
Edit `backend/.env` file with your MySQL credentials:
```
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=food_ordering_system
JWT_SECRET=your_jwt_secret_key_here
PORT=5000
```

### Start Backend Server
```bash
npm start
```

Or for development with auto-restart:
```bash
npm run dev
```

The backend will run on `http://localhost:5000`

## 3. Frontend Setup

```bash
cd frontend
npm install
```

### Start Frontend Server
```bash
npm start
```

The frontend will run on `http://localhost:3000`

## 4. Default Credentials

### Admin Login
- Username: `admin`
- Password: `admin123`

### Seller Login
- Username: `seller1` or `seller2`
- Password: `seller123`

## 5. Testing the Complete Flow

### User Flow (No Login Required)
1. Go to `http://localhost:3000`
2. Browse menu items
3. Click ADD on items to add to cart
4. Use quantity controls (+/-) to adjust quantities
5. Click Cart to view items
6. Proceed to checkout
7. Place order and receive token

### Admin Flow
1. Go to `http://localhost:3000/admin/login`
2. Login with admin credentials
3. Manage menu items (add/edit/activate/deactivate)
4. Create and manage sellers
5. View all orders with seller assignments

### Seller Flow
1. Go to `http://localhost:3000/seller/login`
2. Login with seller credentials
3. View assigned menu items only
4. View orders containing your items
5. Verify orders (moves to history)
6. Each seller only sees their own items

## Key Features Demonstrated

✅ **Multi-seller order splitting**: Orders are automatically split by seller
✅ **Token-based verification**: Each order gets a unique numeric token
✅ **Role-based access**: Admin, Seller, and User modules with proper authentication
✅ **Real database**: All data stored in MySQL, no mock data
✅ **Excel-style tables**: Clean, responsive table layouts
✅ **Inline quantity controls**: Direct quantity adjustment in menu
✅ **Order status tracking**: Pending → Verified → Completed workflow
✅ **Seller isolation**: Sellers only see their assigned items and orders

## Troubleshooting

### Backend Issues
- Check MySQL connection in `.env` file
- Ensure MySQL server is running
- Check console logs for detailed error messages

### Frontend Issues
- Clear browser cache and localStorage
- Check browser console for JavaScript errors
- Ensure backend is running on port 5000

### Database Issues
- Verify database was created correctly
- Check if all tables exist
- Ensure sample data was inserted

## API Endpoints

### User (No Auth)
- `GET /api/menu` - Get active menu items
- `POST /api/orders` - Create new order

### Admin
- `POST /api/admin/login` - Admin login
- `GET /api/admin/menu` - Get all menu items
- `POST /api/admin/menu` - Add menu item
- `PUT /api/admin/menu/:id` - Update menu item
- `GET /api/admin/sellers` - Get all sellers
- `POST /api/admin/sellers` - Create seller
- `PUT /api/admin/sellers/:id/toggle` - Toggle seller status
- `GET /api/admin/orders` - Get all orders

### Seller
- `POST /api/seller/login` - Seller login
- `GET /api/seller/menu` - Get seller's menu items
- `GET /api/seller/orders` - Get seller's orders
- `POST /api/seller/orders/:token/verify` - Verify order
