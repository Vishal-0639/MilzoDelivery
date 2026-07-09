const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const multer = require('multer');
require('dotenv').config();

// Middleware
const { verifyToken } = require('./middleware/authMiddleware');

// Controllers
const { getDashboardSummary } = require('./controllers/dashboardController');
const {
  getAssignments,
  updateAssignmentStatus,
  generateOTP,
  verifyOTP,
  submitProof
} = require('./controllers/assignmentController');
const {
  getProfile,
  updateProfile,
  updateAvailability,
  changePassword,
  getZones
} = require('./controllers/profileController');
const { reportIssue, getIssues } = require('./controllers/issueController');
const {
  getNotifications,
  markRead,
  markAllRead,
  clearAll
} = require('./controllers/notificationController');

const app = express();
const PORT = process.env.PORT || 5000;

// Setup Multer for Memory Storage (useful for piping direct to Supabase Storage buffer)
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
});

// Apply Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ==========================================
// API Routing (Protected by verifyToken)
// ==========================================

// Dashboard Route
app.get('/api/agent/dashboard/summary', verifyToken, getDashboardSummary);

// Profile & Settings Routes
app.get('/api/agent/zones', verifyToken, getZones);
app.get('/api/agent/profile', verifyToken, getProfile);
app.put('/api/agent/profile', verifyToken, upload.single('profile_photo'), updateProfile);
app.put('/api/agent/availability', verifyToken, updateAvailability);
app.put('/api/agent/change-password', verifyToken, changePassword);

// Delivery Assignments & Execution Routes
app.get('/api/agent/assignments', verifyToken, getAssignments);
app.put('/api/agent/assignments/:id/status', verifyToken, updateAssignmentStatus);
app.post('/api/agent/assignments/:id/otp', verifyToken, generateOTP);
app.post('/api/agent/assignments/:id/verify-otp', verifyToken, verifyOTP);
app.post('/api/agent/assignments/:id/proof', verifyToken, upload.single('photo'), submitProof);

// Exceptions & Transit Issues Routes
app.post('/api/agent/issues', verifyToken, upload.single('photo'), reportIssue);
app.get('/api/agent/issues', verifyToken, getIssues);

// Notifications Routes
app.get('/api/agent/notifications', verifyToken, getNotifications);
app.put('/api/agent/notifications/:id/read', verifyToken, markRead);
app.put('/api/agent/notifications/read-all', verifyToken, markAllRead);
app.delete('/api/agent/notifications', verifyToken, clearAll);

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err.message || err);
  res.status(500).json({ error: 'Internal server error occurred.' });
});

// Start Server
app.listen(PORT, () => {
  console.log(`MILZO Delivery Agent Backend running on port ${PORT}`);
});
