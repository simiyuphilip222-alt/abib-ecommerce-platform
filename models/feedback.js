import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  customerName: { type: String, required: true },
  message: { type: String, required: true },
  language: { type: String, default: 'en' }
}, { timestamps: true });

export default mongoose.model('Feedback', feedbackSchema);