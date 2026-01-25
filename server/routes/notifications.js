const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Notification = require('../models/Notification');
const Task = require('../models/Task');

// @route   GET api/notifications
// @desc    Get all notifications for user
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const { unreadOnly } = req.query;
        let query = { user: req.user.id };

        if (unreadOnly === 'true') {
            query.isRead = false;
        }

        const notifications = await Notification.find(query)
            .populate('task', 'text schedule completed')
            .sort({ scheduledFor: -1 })
            .limit(50);

        res.json(notifications);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/notifications/pending
// @desc    Get pending notifications that should be sent now
// @access  Private
router.get('/pending', auth, async (req, res) => {
    try {
        const now = new Date();

        const pendingNotifications = await Notification.find({
            user: req.user.id,
            isSent: false,
            scheduledFor: { $lte: now }
        }).populate('task', 'text schedule completed');

        res.json(pendingNotifications);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/notifications/upcoming
// @desc    Get upcoming tasks that are due soon
// @access  Private
router.get('/upcoming', auth, async (req, res) => {
    try {
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(23, 59, 59, 999);

        const upcomingTasks = await Task.find({
            user: req.user.id,
            completed: false,
            schedule: { $gte: now, $lte: tomorrow }
        }).sort({ schedule: 1 });

        res.json(upcomingTasks);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/notifications
// @desc    Create a notification for a task
// @access  Private
router.post('/', auth, async (req, res) => {
    try {
        const { taskId, notifyBefore, type } = req.body;

        const task = await Task.findById(taskId);

        if (!task) {
            return res.status(404).json({ msg: 'Task not found' });
        }

        if (task.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        if (!task.schedule) {
            return res.status(400).json({ msg: 'Task has no schedule date' });
        }

        // Calculate notification time
        const scheduleDate = new Date(task.schedule);
        const notifyBeforeMinutes = notifyBefore || 30;
        const notificationTime = new Date(scheduleDate.getTime() - (notifyBeforeMinutes * 60 * 1000));

        const notification = new Notification({
            user: req.user.id,
            task: taskId,
            title: `Upcoming Task: ${task.text}`,
            message: `Your task "${task.text}" is due in ${notifyBeforeMinutes} minutes`,
            scheduledFor: notificationTime,
            notifyBefore: notifyBeforeMinutes,
            type: type || 'reminder'
        });

        await notification.save();

        res.json(notification);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/notifications/auto-create
// @desc    Auto-create notifications for all scheduled tasks
// @access  Private
router.post('/auto-create', auth, async (req, res) => {
    try {
        const { notifyBefore } = req.body;
        const notifyBeforeMinutes = notifyBefore || 30;

        // Find all scheduled tasks that don't have notifications
        const now = new Date();
        const tasks = await Task.find({
            user: req.user.id,
            completed: false,
            schedule: { $gte: now }
        });

        const createdNotifications = [];

        for (const task of tasks) {
            // Check if notification already exists for this task
            const existingNotification = await Notification.findOne({
                user: req.user.id,
                task: task._id,
                type: 'reminder'
            });

            if (!existingNotification) {
                const scheduleDate = new Date(task.schedule);
                const notificationTime = new Date(scheduleDate.getTime() - (notifyBeforeMinutes * 60 * 1000));

                // Only create if notification time is in the future
                if (notificationTime > now) {
                    const notification = new Notification({
                        user: req.user.id,
                        task: task._id,
                        title: `Upcoming Task: ${task.text}`,
                        message: `Your task "${task.text}" is due in ${notifyBeforeMinutes} minutes`,
                        scheduledFor: notificationTime,
                        notifyBefore: notifyBeforeMinutes,
                        type: 'reminder'
                    });

                    await notification.save();
                    createdNotifications.push(notification);
                }
            }
        }

        res.json({
            message: `Created ${createdNotifications.length} notifications`,
            notifications: createdNotifications
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/notifications/:id/read
// @desc    Mark notification as read
// @access  Private
router.put('/:id/read', auth, async (req, res) => {
    try {
        let notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ msg: 'Notification not found' });
        }

        if (notification.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        notification.isRead = true;
        await notification.save();

        res.json(notification);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/notifications/:id/sent
// @desc    Mark notification as sent
// @access  Private
router.put('/:id/sent', auth, async (req, res) => {
    try {
        let notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ msg: 'Notification not found' });
        }

        if (notification.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        notification.isSent = true;
        notification.sentAt = new Date();
        await notification.save();

        res.json(notification);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/notifications/mark-all-read
// @desc    Mark all notifications as read
// @access  Private
router.put('/mark-all-read', auth, async (req, res) => {
    try {
        await Notification.updateMany(
            { user: req.user.id, isRead: false },
            { isRead: true }
        );

        res.json({ msg: 'All notifications marked as read' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/notifications/:id
// @desc    Delete a notification
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        const notification = await Notification.findById(req.params.id);

        if (!notification) {
            return res.status(404).json({ msg: 'Notification not found' });
        }

        if (notification.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        await Notification.findByIdAndRemove(req.params.id);

        res.json({ msg: 'Notification removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/notifications/count
// @desc    Get unread notification count
// @access  Private
router.get('/count', auth, async (req, res) => {
    try {
        const count = await Notification.countDocuments({
            user: req.user.id,
            isRead: false
        });

        res.json({ count });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
