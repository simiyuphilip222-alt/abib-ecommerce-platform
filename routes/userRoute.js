const express = require('express');
const router = express.Router();

const userController = require('../controllers/userController');
const { protect, adminOnly } = require('../middleware/authMiddleware');

/**
 * 👤 USER MANAGEMENT (ADMIN CONTROLLED)
 * Base: /api/users
 */

/* =========================
   ADMIN ONLY ROUTES
========================= */

// 📋 Get all users
router.get('/', protect, adminOnly, userController.getAllUsers);

// 👤 Get single user
router.get('/:id', protect, adminOnly, userController.getUserById);

// ✏️ Update user
router.put('/:id', protect, adminOnly, userController.updateUser);

// ❌ Delete user
router.delete('/:id', protect, adminOnly, userController.deleteUser);

module.exports = router;