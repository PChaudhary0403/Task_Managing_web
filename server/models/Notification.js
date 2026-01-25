const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    task: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    scheduledFor: { type: Date, required: true },
    notifyBefore: { type: Number, default: 30 }, // Minutes before task to notify
    isRead: { type: Boolean, default: false },
    isSent: { type: Boolean, default: false },
    sentAt: { type: Date },
    type: {
        type: String,
        enum: ['reminder', 'due', 'overdue'],
        default: 'reminder'
    },
    createdAt: { type: Date, default: Date.now }
});

// Indexes for efficient querying
NotificationSchema.index({ user: 1, isRead: 1 });
NotificationSchema.index({ user: 1, isSent: 1, scheduledFor: 1 });
NotificationSchema.index({ scheduledFor: 1, isSent: 1 });

module.exports = mongoose.model('Notification', NotificationSchema);
