const express = require('express');
const router = express.Router();
const auth = require('../middleware/auth');
const Task = require('../models/Task');
const Activity = require('../models/Activity');

// @route   GET api/tasks
// @desc    Get all users tasks
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const tasks = await Task.find({ user: req.user.id }).sort({ createdAt: -1 });
        res.json(tasks);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/tasks
// @desc    Add new task
// @access  Private
router.post('/', auth, async (req, res) => {
    const { text, category, schedule } = req.body;

    try {
        const newTask = new Task({
            text,
            category,
            schedule,
            user: req.user.id
        });

        const task = await newTask.save();

        // Log Activity
        await new Activity({
            user: req.user.id,
            action: `Added task "${text}"`
        }).save();

        res.json(task);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/tasks/:id
// @desc    Update task
// @access  Private
router.put('/:id', auth, async (req, res) => {
    const { text, completed, category, schedule } = req.body;

    // Build task object
    const taskFields = {};
    if (text) taskFields.text = text;
    if (completed !== undefined) taskFields.completed = completed;
    if (category) taskFields.category = category;
    if (schedule) taskFields.schedule = schedule;

    try {
        let task = await Task.findById(req.params.id);

        if (!task) return res.status(404).json({ msg: 'Task not found' });

        // Make sure user owns task
        if (task.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        task = await Task.findByIdAndUpdate(
            req.params.id,
            { $set: taskFields },
            { new: true }
        );

        // Log Activity if completed status changed or updated
        if (completed !== undefined) {
            await new Activity({
                user: req.user.id,
                action: completed ? `Completed task "${task.text}"` : `Marked task "${task.text}" as incomplete`
            }).save();
        }

        res.json(task);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/tasks/:id
// @desc    Delete task
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        let task = await Task.findById(req.params.id);

        if (!task) return res.status(404).json({ msg: 'Task not found' });

        // Make sure user owns task
        if (task.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        await Task.findByIdAndRemove(req.params.id);

        // Activity
        await new Activity({
            user: req.user.id,
            action: `Deleted task "${task.text}"`
        }).save();

        res.json({ msg: 'Task removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
