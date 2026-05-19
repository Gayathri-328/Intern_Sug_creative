@echo off
echo Starting Exam Registration Portal...
echo.

:: Start MongoDB Service if not running (optional but safe)
echo Checking MongoDB...
net start MongoDB >nul 2>&1

:: Start Backend in a new window
echo Starting Backend Server on Port 5000...
start "Backend Server" cmd /k "cd Intern_Sug-master\backend && npm run dev"

:: Start Frontend in a new window
echo Starting Frontend React App on Port 3000...
start "React Frontend" cmd /k "cd Intern_Sug-master\frontend && npm start"

echo.
echo Both servers have been launched in new windows!
echo - Backend: http://localhost:5000
echo - Frontend: http://localhost:3000
echo.
pause
