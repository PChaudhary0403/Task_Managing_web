const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const { MongoMemoryServer } = require('mongodb-memory-server');

dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Serve static files from uploads directory
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// DB Config and Connection
const connectDB = async () => {
    try {
        let dbUri = process.env.MONGO_URI;

        // If no external MONGO_URI is provided, start in-memory MongoDB
        // Note: Data will be lost when server stops!
        if (!dbUri) {
            console.log('No MONGO_URI found. Starting in-memory MongoDB...');
            const mongod = await MongoMemoryServer.create();
            dbUri = mongod.getUri();
            console.log(`In-memory MongoDB started at ${dbUri}`);
        }

        await mongoose.connect(dbUri, {
            useNewUrlParser: true,
            useUnifiedTopology: true,
        });
        console.log('MongoDB Connected...');
    } catch (err) {
        console.error('MongoDB Connection Error:', err);
    }
};

connectDB();

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/files', require('./routes/files'));
app.use('/api/notifications', require('./routes/notifications'));

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
