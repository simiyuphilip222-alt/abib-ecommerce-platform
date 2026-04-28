import express from 'express';
import Feedback from '../models/feedback.js';
const router = express.Router();

// POST new feedback
router.post('/', async (req, res) => {
  try {
    const { customerName, message, language } = req.body;
    const feedback = await Feedback.create({ customerName, message, language });
    res.status(201).json({ message: 'Feedback saved', feedback });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET all feedbacks (for admin dashboard)
router.get('/', async (req, res) => {
  try {
    const feedbacks = await Feedback.find().sort({ createdAt: -1 }).limit(50);
    res.json(feedbacks);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;