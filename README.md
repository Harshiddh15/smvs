# Food Ordering System

A complete food ordering system with User, Admin, and Seller modules.

## Tech Stack
- Frontend: React.js (functional components, hooks only)
- Backend: Node.js + Express.js
- Database: MySQL
- Authentication: JWT (Admin & Seller)

## Modules
1. **User Module**: Browse menu, add to cart, checkout (no login required)
2. **Admin Module**: Manage menu, sellers, and view orders (login required)
3. **Seller Module**: View assigned items and verify orders (login required)

## Setup Instructions

### Database Setup
1. Create MySQL database named `food_ordering_system`
2. Run the SQL script from `database/schema.sql`

### Backend Setup
```bash
cd backend
npm install
npm start
```

### Frontend Setup
```bash
cd frontend
npm install
npm start
```

## Features
- Real-time menu management
- Multi-seller order splitting
- Token-based order verification
- Excel-style tables
- Responsive design
