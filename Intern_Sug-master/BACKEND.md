# Backend Setup Guide

## Installation Steps

### 1. Install Dependencies

```bash
cd backend
npm install
```

This will install:

- **express** - Web framework
- **mongoose** - MongoDB ODM
- **cors** - Cross-origin requests
- **multer** - File uploads
- **bcryptjs** - Password hashing
- **dotenv** - Environment variables
- **nodemon** - Auto-reload (dev)

### 2. Configure MongoDB

Edit `backend/.env`:

**For Local MongoDB:**

```
MONGODB_URI=mongodb://localhost:27017/exam_registration
PORT=5000
JWT_SECRET=your_super_secret_key_123
NODE_ENV=development
```

**For MongoDB Atlas:**

```
MONGODB_URI=mongodb+srv://yourUsername:yourPassword@cluster.mongodb.net/exam_registration?retryWrites=true&w=majority
PORT=5000
JWT_SECRET=your_super_secret_key_123
NODE_ENV=development
```

### 3. Start the Server

**Development Mode (with auto-reload):**

```bash
npm run dev
```

**Production Mode:**

```bash
npm start
```

Expected output:

```
Server running on port 5000
MongoDB connected successfully
```

---

## 📁 File Structure Explained

```
backend/
├── models/
│   └── User.js              # Database schema definition
├── routes/
│   └── auth.js              # API endpoints
├── middleware/
│   └── upload.js            # File upload configuration
├── uploads/                 # Stores uploaded photos
├── server.js                # Main application file
├── package.json             # Dependencies
└── .env                     # Secret configuration
```

---

## 🔌 API Endpoints

### POST `/api/auth/register`

Register a new user with details and photo

**Request:**

```
Content-Type: multipart/form-data

registrationNumber: "REG001"
password: "pass123"
name: "John Doe"
age: "25"
aadhaarNumber: "1234-5678-9012"
mobileNumber: "9876543210"
graduation: "B.Tech"
examName: "RRB NTPC"
examApplicationNumber: "APP123"
dateOfBirth: "1998-05-15"
photo: [file]
```

**Response (201):**

```json
{
  "message": "User registered successfully",
  "userId": "60d5ec49c1234567890abcd"
}
```

---

### POST `/api/auth/login`

Login with credentials

**Request:**

```json
{
  "registrationNumber": "REG001",
  "password": "pass123"
}
```

**Response (200):**

```json
{
  "message": "You are a verified user",
  "verified": true,
  "user": {
    "id": "60d5ec49c1234567890abcd",
    "registrationNumber": "REG001",
    "name": "John Doe",
    "email": "1234-5678-9012"
  }
}
```

---

### GET `/api/auth/user/:registrationNumber`

Get user details

**Response:**

```json
{
  "user": {
    "registrationNumber": "REG001",
    "name": "John Doe",
    "age": 25,
    "aadhaarNumber": "1234-5678-9012",
    "mobileNumber": "9876543210",
    "graduation": "B.Tech",
    "examName": "RRB NTPC",
    "examApplicationNumber": "APP123",
    "dateOfBirth": "1998-05-15T00:00:00.000Z",
    "photoPath": "uploads/photo-123.jpg",
    "isVerified": true
  }
}
```

---

## 🔐 Understanding the Code

### User Model (`models/User.js`)

Defines database structure with validation:

- Unique fields: `registrationNumber`, `aadhaarNumber`, `examApplicationNumber`
- Auto timestamps: `createdAt`, `updatedAt`
- Password stored hashed (never plaintext)

### Upload Middleware (`middleware/upload.js`)

Handles file uploads:

- Only image files allowed (jpeg, jpg, png, gif)
- Maximum file size: 5MB
- Files stored in `uploads/` folder with unique names

### Auth Routes (`routes/auth.js`)

Three main operations:

1. **Register:** Save new user with hashed password
2. **Login:** Compare hashed passwords, verify user
3. **GetUser:** Retrieve user details by registration number

---

## 🚨 Error Handling

The backend returns proper HTTP status codes:

| Code | Meaning                           |
| ---- | --------------------------------- |
| 200  | ✅ Success                        |
| 201  | ✅ Created                        |
| 400  | ❌ Bad request (validation error) |
| 401  | ❌ Unauthorized (wrong password)  |
| 404  | ❌ Not found (user doesn't exist) |
| 500  | ❌ Server error                   |

Example error response:

```json
{
  "message": "Registration number already exists",
  "error": "details..."
}
```

---

## 🔄 Password Hashing Flow

```
User enters password: "test123"
         ↓
      bcryptjs.hash() with 10 rounds
         ↓
Stored in DB: "$2a$10$KIXx.GthIixxx..."
         ↓
On login, user enters: "test123"
         ↓
      bcryptjs.compare() with stored hash
         ↓
Match? → Login success
No match? → Login failed
```

---

## 📝 Logging

Enable detailed logging by updating `server.js`:

```javascript
// Add this after each operation:
console.log("User registered:", newUser._id);
console.log("Login attempt:", registrationNumber);
```

---

## 🧪 Test with cURL or Postman

### Register User:

```bash
curl -X POST http://localhost:5000/api/auth/register \
  -F "registrationNumber=TEST001" \
  -F "password=test123" \
  -F "name=John Doe" \
  -F "age=25" \
  -F "aadhaarNumber=1234-5678-9012" \
  -F "mobileNumber=9876543210" \
  -F "graduation=B.Tech" \
  -F "examName=RRB NTPC" \
  -F "examApplicationNumber=APP123" \
  -F "dateOfBirth=1998-05-15" \
  -F "photo=@path/to/photo.jpg"
```

### Login:

```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"registrationNumber":"TEST001","password":"test123"}'
```

---

## 🚀 Production Deployment

Before deploying:

1. **Update `.env`:**
   - Use production MongoDB URI
   - Change `JWT_SECRET` to random string
   - Set `NODE_ENV=production`

2. **Install production dependencies only:**

   ```bash
   npm install --production
   ```

3. **Use process manager (PM2):**

   ```bash
   npm install -g pm2
   pm2 start server.js
   ```

4. **Or use containerization (Docker):**
   Create `Dockerfile` for consistent deployment

---

## 📊 Database Queries

View data in MongoDB:

```javascript
// Connect to MongoDB
mongosh;

// View all users
db.users.find({});

// Find specific user
db.users.findOne({ registrationNumber: "REG001" });

// Count total registrations
db.users.countDocuments();

// Delete user
db.users.deleteOne({ registrationNumber: "REG001" });
```

---

Good luck! 🎉
