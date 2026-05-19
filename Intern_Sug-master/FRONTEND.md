# Frontend Setup Guide

## Installation Steps

### 1. Install Dependencies

```bash
cd frontend
npm install
```

This will install:

- **react** - UI library
- **react-dom** - DOM rendering
- **react-router-dom** - Page routing
- **axios** - HTTP requests

### 2. Start Development Server

```bash
npm start
```

Expected output:

```
Compiled successfully!
On Your Network: http://192.x.x.x:3000
Local: http://localhost:3000
```

App automatically opens in browser.

---

## 📁 File Structure

```
frontend/
├── public/
│   └── index.html           # HTML template
├── src/
│   ├── pages/
│   │   ├── Login.js         # Login page
│   │   ├── Register.js      # Registration form
│   │   └── Dashboard.js     # After login page
│   ├── services/
│   │   └── authService.js   # API calls
│   ├── styles/
│   │   ├── Login.css
│   │   ├── Register.css
│   │   └── Dashboard.css
│   ├── App.js               # Main routing
│   └── index.js             # React entry point
└── package.json
```

---

## 🗺️ Page Routing

```
/              → Login Page
/register      → Registration Form
/dashboard     → User Dashboard
```

---

## 📄 Component Explanations

### Login.js

Handles user login:

- Input: Registration Number, Password
- API Call: `POST /api/auth/login`
- Shows popup with success/failure message
- Stores user in localStorage
- Redirects to dashboard on success

### Register.js

Handles user registration:

- 10 form fields (including photo)
- Form validation before submit
- File upload for photo
- API Call: `POST /api/auth/register` (multipart)
- Shows success/error popup
- Redirects to login after success

### Dashboard.js

Shows after successful login:

- Retrieves user from localStorage
- Displays user information
- Logout button clears localStorage
- Redirects to login if not authenticated

### authService.js

Centralized API calls:

```javascript
registerUser(formData); // Register endpoint
loginUser(regNum, pass); // Login endpoint
getUserDetails(regNum); // Get user info
```

---

## 🎨 Styling

Each page has corresponding CSS:

- **Login.css** - Login form styling
- **Register.css** - Registration form styling
- **Dashboard.css** - Dashboard styling

Colors used:

- Primary: `#667eea` (Purple)
- Secondary: `#764ba2` (Dark Purple)
- Success: `#27ae60` (Green)
- Error: `#e74c3c` (Red)

---

## 🔄 Data Flow

### Registration Flow:

```
User fills form
       ↓
Click "Submit"
       ↓
Validate all fields
       ↓
Create FormData with photo
       ↓
POST to /api/auth/register
       ↓
Success? Show popup
       ↓
Redirect to /
```

### Login Flow:

```
User enters credentials
       ↓
Click "Login"
       ↓
POST to /api/auth/login
       ↓
API checks database
       ↓
Match?
  Yes → Show verified popup → Save user to localStorage → Redirect to /dashboard
  No  → Show not verified popup
```

---

## 💾 Local Storage

After successful login, user data stored:

```javascript
// In localStorage
{
  "user": {
    "id": "60d5ec49c1234567890abcd",
    "registrationNumber": "REG001",
    "name": "John Doe",
    "email": "1234-5678-9012"
  }
}
```

Retrieved in Dashboard:

```javascript
const userData = localStorage.getItem("user");
const user = JSON.parse(userData);
```

Cleared on logout:

```javascript
localStorage.removeItem("user");
```

---

## 🖼️ UI/UX Features

1. **Form Validation**
   - All fields required before submit
   - Real-time input feedback

2. **File Upload Preview**
   - Shows selected filename after choosing
   - Only image files accepted

3. **Loading States**
   - Button disabled during API call
   - Button text changes to "Loading..."

4. **Popup Messages**
   - Success: Green border with success text
   - Error: Red border with error text
   - Auto-dismiss on OK click

5. **Navigation Links**
   - "Register Now" on login page
   - "Login Here" on register page
   - React Router for seamless navigation

---

## 🔧 API Configuration

API base URL in `authService.js`:

```javascript
const API_BASE_URL = "http://localhost:5000/api";
```

To change backend URL:

1. Open `src/services/authService.js`
2. Change `API_BASE_URL` to your backend URL
3. Restart React app

---

## 📱 Form Fields

### Login

- Registration Number (text input)
- Password (password input)

### Register

- Registration Number
- Password
- Name
- Age
- Date of Birth
- Aadhaar Number
- Mobile Number
- Graduation
- Exam Name
- Exam Application Number
- Photo (file upload)

---

## 🧪 Testing

### Test Registration:

1. Go to `http://localhost:3000`
2. Click "Register Now"
3. Fill all fields
4. Upload an image
5. Click "Submit Registration"
6. Should see success popup and redirect to login

### Test Login:

1. Enter registered credentials
2. Click "Login"
3. Should see verified popup
4. Should redirect to dashboard

### Test Failed Login:

1. Enter wrong password
2. Click "Login"
3. Should see "not verified user" popup

---

## 🐛 Debugging

### Check Network Requests:

1. Open DevTools (F12)
2. Go to "Network" tab
3. Perform login/register
4. Click on request to see details

### Check Local Storage:

1. Open DevTools
2. Go to "Application" tab
3. Click "Local Storage"
4. Check `user` key after login

### Check Console:

1. Open DevTools
2. Go to "Console" tab
3. Look for error messages

---

## 🚀 Building for Production

```bash
npm run build
```

Creates optimized `build/` folder with:

- Minified code
- Optimized images
- Source maps

Deploy the `build/` folder to:

- Vercel
- Netlify
- GitHub Pages
- Any static hosting

---

## 📊 Environment Variables

Create `.env` file in frontend root:

```
REACT_APP_API_URL=http://localhost:5000/api
```

Access in code:

```javascript
const API_BASE_URL = process.env.REACT_APP_API_URL;
```

---

## 🎯 Common Tasks

### Change Button Color:

Edit `src/styles/*.css`:

```css
button {
  background: #667eea; /* Change this color */
}
```

### Add Form Field:

1. Add to state in component
2. Add input element
3. Add to FormData before submit
4. Update backend model

### Customize Layout:

Edit CSS files for responsive design changes.

---

## 🔐 Security Notes

1. **Never store passwords** in localStorage
2. **Use HTTPS** in production
3. **Validate on backend** - don't trust frontend
4. **Store sensitive data** server-side only
5. **Use JWT tokens** for long-term sessions (future enhancement)

---

Good luck building! 🎉
