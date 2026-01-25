const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const auth = require('../middleware/auth');
const FileStorage = require('../models/FileStorage');
const Activity = require('../models/Activity');

// Create upload directories if they don't exist
const uploadDirs = ['videos', 'audios', 'codes', 'documents', 'thumbnails'];
uploadDirs.forEach(dir => {
    const dirPath = path.join(__dirname, '..', 'uploads', dir);
    if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
    }
});

// Configure multer storage
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        let folder = 'documents';
        const mimeType = file.mimetype;

        if (mimeType.startsWith('video/')) {
            folder = 'videos';
        } else if (mimeType.startsWith('audio/')) {
            folder = 'audios';
        } else if (isCodeFile(file.originalname)) {
            folder = 'codes';
        }

        cb(null, path.join(__dirname, '..', 'uploads', folder));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

// Check if file is a code file
function isCodeFile(filename) {
    const codeExtensions = [
        '.js', '.ts', '.jsx', '.tsx', '.py', '.java', '.c', '.cpp', '.h', '.hpp',
        '.cs', '.go', '.rb', '.php', '.swift', '.kt', '.rs', '.scala', '.vue',
        '.html', '.css', '.scss', '.sass', '.less', '.json', '.xml', '.yaml', '.yml',
        '.sql', '.sh', '.bash', '.ps1', '.bat', '.md', '.r', '.m', '.lua'
    ];
    const ext = path.extname(filename).toLowerCase();
    return codeExtensions.includes(ext);
}

// Get file category based on mime type and extension
function getFileCategory(file) {
    const mimeType = file.mimetype;

    if (mimeType.startsWith('video/')) return 'video';
    if (mimeType.startsWith('audio/')) return 'audio';
    if (isCodeFile(file.originalname)) return 'code';
    return 'document';
}

// Get language from code file extension
function getLanguageFromExtension(filename) {
    const extensionMap = {
        '.js': 'JavaScript', '.ts': 'TypeScript', '.jsx': 'React JSX', '.tsx': 'React TSX',
        '.py': 'Python', '.java': 'Java', '.c': 'C', '.cpp': 'C++', '.h': 'C Header',
        '.hpp': 'C++ Header', '.cs': 'C#', '.go': 'Go', '.rb': 'Ruby', '.php': 'PHP',
        '.swift': 'Swift', '.kt': 'Kotlin', '.rs': 'Rust', '.scala': 'Scala',
        '.vue': 'Vue', '.html': 'HTML', '.css': 'CSS', '.scss': 'SCSS', '.sass': 'Sass',
        '.less': 'Less', '.json': 'JSON', '.xml': 'XML', '.yaml': 'YAML', '.yml': 'YAML',
        '.sql': 'SQL', '.sh': 'Shell', '.bash': 'Bash', '.ps1': 'PowerShell',
        '.bat': 'Batch', '.md': 'Markdown', '.r': 'R', '.m': 'MATLAB', '.lua': 'Lua'
    };
    const ext = path.extname(filename).toLowerCase();
    return extensionMap[ext] || 'Unknown';
}

const upload = multer({
    storage,
    limits: { fileSize: 100 * 1024 * 1024 }, // 100MB limit
    fileFilter: (req, file, cb) => {
        // Accept all file types for now
        cb(null, true);
    }
});

// Thumbnail upload configuration
const thumbnailStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, path.join(__dirname, '..', 'uploads', 'thumbnails'));
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, uniqueSuffix + path.extname(file.originalname));
    }
});

const uploadThumbnail = multer({
    storage: thumbnailStorage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit for thumbnails
    fileFilter: (req, file, cb) => {
        if (file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only image files are allowed for thumbnails'), false);
        }
    }
});

// @route   GET api/files
// @desc    Get all files for user (with optional category filter)
// @access  Private
router.get('/', auth, async (req, res) => {
    try {
        const { category, search, tag } = req.query;
        let query = { user: req.user.id };

        if (category && ['video', 'audio', 'code', 'document'].includes(category)) {
            query.category = category;
        }

        if (search) {
            query.$or = [
                { name: { $regex: search, $options: 'i' } },
                { originalName: { $regex: search, $options: 'i' } },
                { description: { $regex: search, $options: 'i' } }
            ];
        }

        if (tag) {
            query.tags = tag;
        }

        const files = await FileStorage.find(query).sort({ createdAt: -1 });
        res.json(files);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/files/stats
// @desc    Get file storage statistics
// @access  Private
router.get('/stats', auth, async (req, res) => {
    try {
        const stats = await FileStorage.aggregate([
            { $match: { user: req.user.id } },
            {
                $group: {
                    _id: '$category',
                    count: { $sum: 1 },
                    totalSize: { $sum: '$size' }
                }
            }
        ]);

        const formattedStats = {
            video: { count: 0, totalSize: 0 },
            audio: { count: 0, totalSize: 0 },
            code: { count: 0, totalSize: 0 },
            document: { count: 0, totalSize: 0 }
        };

        stats.forEach(stat => {
            formattedStats[stat._id] = {
                count: stat.count,
                totalSize: stat.totalSize
            };
        });

        res.json(formattedStats);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/files/:id
// @desc    Get single file by ID
// @access  Private
router.get('/:id', auth, async (req, res) => {
    try {
        const file = await FileStorage.findById(req.params.id);

        if (!file) {
            return res.status(404).json({ msg: 'File not found' });
        }

        if (file.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        res.json(file);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/files
// @desc    Upload a new file
// @access  Private
router.post('/', auth, upload.single('file'), async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ msg: 'No file uploaded' });
        }

        const category = getFileCategory(req.file);
        const folder = category === 'video' ? 'videos' :
            category === 'audio' ? 'audios' :
                category === 'code' ? 'codes' : 'documents';

        const newFile = new FileStorage({
            user: req.user.id,
            name: req.body.name || req.file.originalname,
            originalName: req.file.originalname,
            mimeType: req.file.mimetype,
            size: req.file.size,
            path: `/uploads/${folder}/${req.file.filename}`,
            description: req.body.description || '',
            tags: req.body.tags ? JSON.parse(req.body.tags) : [],
            category,
            language: category === 'code' ? getLanguageFromExtension(req.file.originalname) : undefined,
            duration: req.body.duration ? parseFloat(req.body.duration) : undefined,
            pageCount: req.body.pageCount ? parseInt(req.body.pageCount) : undefined
        });

        const file = await newFile.save();

        await new Activity({
            user: req.user.id,
            action: `Uploaded ${category} file "${file.name}"`
        }).save();

        res.json(file);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   POST api/files/:id/thumbnail
// @desc    Upload thumbnail for a video file
// @access  Private
router.post('/:id/thumbnail', auth, uploadThumbnail.single('thumbnail'), async (req, res) => {
    try {
        let file = await FileStorage.findById(req.params.id);

        if (!file) {
            return res.status(404).json({ msg: 'File not found' });
        }

        if (file.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        if (file.category !== 'video') {
            return res.status(400).json({ msg: 'Thumbnails can only be added to video files' });
        }

        if (!req.file) {
            return res.status(400).json({ msg: 'No thumbnail uploaded' });
        }

        // Delete old thumbnail if exists
        if (file.thumbnail) {
            const oldThumbnailPath = path.join(__dirname, '..', file.thumbnail);
            if (fs.existsSync(oldThumbnailPath)) {
                fs.unlinkSync(oldThumbnailPath);
            }
        }

        file.thumbnail = `/uploads/thumbnails/${req.file.filename}`;
        await file.save();

        res.json(file);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   PUT api/files/:id
// @desc    Update file metadata
// @access  Private
router.put('/:id', auth, async (req, res) => {
    try {
        let file = await FileStorage.findById(req.params.id);

        if (!file) {
            return res.status(404).json({ msg: 'File not found' });
        }

        if (file.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        const { name, description, tags } = req.body;

        if (name) file.name = name;
        if (description !== undefined) file.description = description;
        if (tags) file.tags = tags;

        await file.save();

        res.json(file);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   DELETE api/files/:id
// @desc    Delete a file
// @access  Private
router.delete('/:id', auth, async (req, res) => {
    try {
        const file = await FileStorage.findById(req.params.id);

        if (!file) {
            return res.status(404).json({ msg: 'File not found' });
        }

        if (file.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        // Delete physical file
        const filePath = path.join(__dirname, '..', file.path);
        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        // Delete thumbnail if exists
        if (file.thumbnail) {
            const thumbnailPath = path.join(__dirname, '..', file.thumbnail);
            if (fs.existsSync(thumbnailPath)) {
                fs.unlinkSync(thumbnailPath);
            }
        }

        await FileStorage.findByIdAndRemove(req.params.id);

        await new Activity({
            user: req.user.id,
            action: `Deleted ${file.category} file "${file.name}"`
        }).save();

        res.json({ msg: 'File removed' });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

// @route   GET api/files/download/:id
// @desc    Download a file
// @access  Private
router.get('/download/:id', auth, async (req, res) => {
    try {
        const file = await FileStorage.findById(req.params.id);

        if (!file) {
            return res.status(404).json({ msg: 'File not found' });
        }

        if (file.user.toString() !== req.user.id) {
            return res.status(401).json({ msg: 'Not authorized' });
        }

        const filePath = path.join(__dirname, '..', file.path);

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ msg: 'File not found on server' });
        }

        res.download(filePath, file.originalName);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server Error');
    }
});

module.exports = router;
