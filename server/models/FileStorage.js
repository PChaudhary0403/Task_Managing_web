const mongoose = require('mongoose');

// Base File Schema with common fields
const FileSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    originalName: { type: String, required: true },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true }, // in bytes
    path: { type: String, required: true },
    description: { type: String, default: '' },
    tags: [{ type: String }],
    category: {
        type: String,
        enum: ['video', 'audio', 'code', 'document'],
        required: true
    },
    // Video specific fields
    thumbnail: { type: String }, // Path to thumbnail for videos
    duration: { type: Number }, // Duration in seconds for audio/video
    // Code specific fields
    language: { type: String }, // Programming language for code files
    // Document specific fields
    pageCount: { type: Number }, // Number of pages for documents
    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

// Update the updatedAt timestamp on save
FileSchema.pre('save', function (next) {
    this.updatedAt = new Date();
    next();
});

// Indexes for efficient querying
FileSchema.index({ user: 1, category: 1 });
FileSchema.index({ user: 1, tags: 1 });
FileSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model('FileStorage', FileSchema);
