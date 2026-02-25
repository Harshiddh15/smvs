@echo off
echo Starting Food Ordering System...
echo.

echo Step 1: Setting up database...
cd database
mysql -u root -p < setup.sql
if %errorlevel% neq 0 (
    echo Database setup failed! Make sure MySQL is running.
    pause
    exit /b 1
)

echo Step 2: Starting backend server...
cd ..\backend
start "Backend Server" cmd /k "npm install && npm start"

echo Step 3: Starting frontend server...
cd ..\frontend
start "Frontend Server" cmd /k "npm install && npm start"

echo.
echo System starting up...
echo Frontend: http://localhost:3000
echo Backend: http://localhost:5000
echo.
echo Press any key to exit...
pause
