import React, { useState, useEffect, useRef ,useCallback } from 'react';
import axios from 'axios';

// Types
type FileCategory = 'video' | 'audio' | 'code' | 'document';

type StoredFile = {
    _id: string;
    name: string;
    originalName: string;
    mimeType: string;
    size: number;
    path: string;
    description: string;
    tags: string[];
    category: FileCategory;
    thumbnail?: string;
    duration?: number;
    language?: string;
    pageCount?: number;
    createdAt: string;
    updatedAt: string;
};

type FileStats = {
    video: { count: number; totalSize: number };
    audio: { count: number; totalSize: number };
    code: { count: number; totalSize: number };
    document: { count: number; totalSize: number };
};

const FileStorage: React.FC = () => {
    const [files, setFiles] = useState<StoredFile[]>([]);
    const [stats, setStats] = useState<FileStats | null>(null);
    const [activeCategory, setActiveCategory] = useState<FileCategory | 'all'>('all');
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploadName, setUploadName] = useState('');
    const [uploadDescription, setUploadDescription] = useState('');
    const [uploadTags, setUploadTags] = useState('');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);
    const thumbnailInputRef = useRef<HTMLInputElement>(null);
    const REACT_APP_HOST_URL = process.env.REACT_APP_HOST_URL || 'http://localhost:5000';
    const API_URL = `${REACT_APP_HOST_URL}/api`;

    const fetchFiles = useCallback(async () => {
        try {
            let url = `${API_URL}/files`;
            const params = new URLSearchParams();

            if (activeCategory !== 'all') {
                params.append('category', activeCategory);
            }
            if (searchQuery) {
                params.append('search', searchQuery);
            }

            if (params.toString()) {
                url += `?${params.toString()}`;
            }

            const res = await axios.get(url);
            setFiles(res.data);
        } catch (err) {
            console.error('Error fetching files:', err);
        }
    },[API_URL, activeCategory, searchQuery]);

    const fetchStats = useCallback( async () => {
        try {
            const res = await axios.get(`${API_URL}/files/stats`);
            setStats(res.data);
        } catch (err) {
            console.error('Error fetching stats:', err);
        }
    },[API_URL]);

    useEffect(() => {
        fetchFiles();
        fetchStats();
    }, [activeCategory, searchQuery,fetchFiles, fetchStats]);

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setSelectedFile(file);
            setUploadName(file.name);
            setShowUploadModal(true);
        }
    };

    const handleThumbnailSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setThumbnailFile(file);
        }
    };

    const uploadFile = async () => {
        if (!selectedFile) return;

        setIsUploading(true);
        setUploadProgress(0);

        const formData = new FormData();
        formData.append('file', selectedFile);
        formData.append('name', uploadName || selectedFile.name);
        formData.append('description', uploadDescription);
        formData.append('tags', JSON.stringify(uploadTags.split(',').map(t => t.trim()).filter(Boolean)));

        try {
            const res = await axios.post(`${API_URL}/files`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
                onUploadProgress: (progressEvent) => {
                    if (progressEvent.total) {
                        const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
                        setUploadProgress(progress);
                    }
                }
            });

            // Upload thumbnail for videos
            if (thumbnailFile && res.data.category === 'video') {
                const thumbnailFormData = new FormData();
                thumbnailFormData.append('thumbnail', thumbnailFile);
                await axios.post(`${API_URL}/files/${res.data._id}/thumbnail`, thumbnailFormData, {
                    headers: { 'Content-Type': 'multipart/form-data' }
                });
            }

            setFiles([res.data, ...files]);
            fetchStats();
            resetUploadForm();
        } catch (err) {
            console.error('Error uploading file:', err);
        } finally {
            setIsUploading(false);
        }
    };

    const resetUploadForm = () => {
        setShowUploadModal(false);
        setSelectedFile(null);
        setThumbnailFile(null);
        setUploadName('');
        setUploadDescription('');
        setUploadTags('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        if (thumbnailInputRef.current) thumbnailInputRef.current.value = '';
    };

    const deleteFile = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this file?')) return;

        try {
            await axios.delete(`${API_URL}/files/${id}`);
            setFiles(files.filter(f => f._id !== id));
            fetchStats();
        } catch (err) {
            console.error('Error deleting file:', err);
        }
    };

    const downloadFile = async (id: string, filename: string) => {
        try {
            const res = await axios.get(`${API_URL}/files/download/${id}`, {
                responseType: 'blob'
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', filename);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            console.error('Error downloading file:', err);
        }
    };

    const formatFileSize = (bytes: number): string => {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
    };

    const formatDate = (dateString: string): string => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric'
        });
    };

    const getCategoryIcon = (category: FileCategory | 'all') => {
        switch (category) {
            case 'video':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                );
            case 'audio':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
                    </svg>
                );
            case 'code':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
                    </svg>
                );
            case 'document':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                );
            default:
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                    </svg>
                );
        }
    };

    const getCategoryColor = (category: FileCategory) => {
        switch (category) {
            case 'video': return 'bg-purple-500';
            case 'audio': return 'bg-pink-500';
            case 'code': return 'bg-green-500';
            case 'document': return 'bg-blue-500';
        }
    };

    const categories: { key: FileCategory | 'all'; label: string }[] = [
        { key: 'all', label: 'All Files' },
        { key: 'video', label: 'Videos' },
        { key: 'audio', label: 'Audio' },
        { key: 'code', label: 'Code' },
        { key: 'document', label: 'Documents' }
    ];

    const isVideoFile = (file: StoredFile) => file.category === 'video';

    return (
        <div className="space-y-6">
            {/* Stats Cards */}
            {stats && (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    {[
                        { key: 'video' as FileCategory, label: 'Videos', color: 'bg-purple-500', lightColor: 'bg-purple-100' },
                        { key: 'audio' as FileCategory, label: 'Audio', color: 'bg-pink-500', lightColor: 'bg-pink-100' },
                        { key: 'code' as FileCategory, label: 'Code', color: 'bg-green-500', lightColor: 'bg-green-100' },
                        { key: 'document' as FileCategory, label: 'Documents', color: 'bg-blue-500', lightColor: 'bg-blue-100' }
                    ].map((cat) => (
                        <div
                            key={cat.key}
                            className={`p-4 rounded-xl ${cat.lightColor} border border-gray-100 cursor-pointer transition hover:shadow-md ${activeCategory === cat.key ? 'ring-2 ring-offset-2 ring-indigo-500' : ''}`}
                            onClick={() => setActiveCategory(cat.key)}
                        >
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg ${cat.color} bg-opacity-20`}>
                                    <span className={`${cat.color.replace('bg-', 'text-')}`}>
                                        {getCategoryIcon(cat.key)}
                                    </span>
                                </div>
                                <div>
                                    <p className="text-sm font-medium text-gray-600">{cat.label}</p>
                                    <p className="text-xl font-bold text-gray-900">{stats[cat.key].count}</p>
                                    <p className="text-xs text-gray-500">{formatFileSize(stats[cat.key].totalSize)}</p>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Actions Bar */}
            <div className="flex flex-col sm:flex-row gap-4 items-center justify-between bg-white p-4 rounded-xl shadow-sm border border-gray-100">
                <div className="flex gap-2 flex-wrap">
                    {categories.map((cat) => (
                        <button
                            key={cat.key}
                            onClick={() => setActiveCategory(cat.key)}
                            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${activeCategory === cat.key
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                        >
                            {cat.label}
                        </button>
                    ))}
                </div>
                <div className="flex gap-3 w-full sm:w-auto">
                    <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search files..."
                        className="flex-1 sm:w-64 px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                    />
                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelect}
                        className="hidden"
                    />
                    <button
                        onClick={() => fileInputRef.current?.click()}
                        className="px-4 py-2 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 focus:ring-4 focus:ring-indigo-100 transition flex items-center gap-2"
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4" />
                        </svg>
                        Upload
                    </button>
                </div>
            </div>

            {/* Upload Modal */}
            {showUploadModal && (
                <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
                    <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-2xl">
                        <h3 className="text-xl font-bold text-gray-900 mb-4">Upload File</h3>

                        <div className="space-y-4">
                            <div className="p-4 bg-gray-50 rounded-xl border border-gray-200">
                                <p className="text-sm font-medium text-gray-700">{selectedFile?.name}</p>
                                <p className="text-xs text-gray-500">{selectedFile && formatFileSize(selectedFile.size)}</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Display Name</label>
                                <input
                                    type="text"
                                    value={uploadName}
                                    onChange={(e) => setUploadName(e.target.value)}
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                <textarea
                                    value={uploadDescription}
                                    onChange={(e) => setUploadDescription(e.target.value)}
                                    rows={3}
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none resize-none"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated)</label>
                                <input
                                    type="text"
                                    value={uploadTags}
                                    onChange={(e) => setUploadTags(e.target.value)}
                                    placeholder="e.g. project, tutorial, important"
                                    className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none"
                                />
                            </div>

                            {selectedFile?.type.startsWith('video/') && (
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Thumbnail (optional)</label>
                                    <input
                                        type="file"
                                        ref={thumbnailInputRef}
                                        onChange={handleThumbnailSelect}
                                        accept="image/*"
                                        className="w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-medium file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                    />
                                    {thumbnailFile && (
                                        <p className="mt-1 text-xs text-gray-500">Selected: {thumbnailFile.name}</p>
                                    )}
                                </div>
                            )}

                            {isUploading && (
                                <div className="w-full bg-gray-200 rounded-full h-2">
                                    <div
                                        className="bg-indigo-600 h-2 rounded-full transition-all duration-300"
                                        style={{ width: `${uploadProgress}%` }}
                                    />
                                </div>
                            )}
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                onClick={resetUploadForm}
                                disabled={isUploading}
                                className="flex-1 px-4 py-2 bg-gray-100 text-gray-700 font-medium rounded-xl hover:bg-gray-200 transition disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={uploadFile}
                                disabled={isUploading}
                                className="flex-1 px-4 py-2 bg-indigo-600 text-white font-medium rounded-xl hover:bg-indigo-700 transition disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {isUploading ? (
                                    <>
                                        <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                        </svg>
                                        Uploading...
                                    </>
                                ) : (
                                    'Upload'
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Files Grid */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-100">
                    <h3 className="text-lg font-semibold text-gray-900">
                        {activeCategory === 'all' ? 'All Files' : categories.find(c => c.key === activeCategory)?.label}
                    </h3>
                </div>

                {files.length === 0 ? (
                    <div className="p-12 text-center">
                        <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                            <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            </svg>
                        </div>
                        <p className="text-gray-500 mb-2">No files found</p>
                        <p className="text-sm text-gray-400">Upload your first file to get started</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-6">
                        {files.map((file) => (
                            <div
                                key={file._id}
                                className="group bg-gray-50 rounded-xl border border-gray-100 overflow-hidden hover:shadow-lg transition-all duration-300"
                            >
                                {/* Thumbnail/Preview */}
                                <div className="aspect-video bg-gray-200 relative overflow-hidden">
                                    {isVideoFile(file) && file.thumbnail ? (
                                        <img
                                            src={`${API_URL}${file.thumbnail}`}
                                            alt={file.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <div className={`w-full h-full flex items-center justify-center ${getCategoryColor(file.category)} bg-opacity-10`}>
                                            <span className={`${getCategoryColor(file.category).replace('bg-', 'text-')} transform scale-150`}>
                                                {getCategoryIcon(file.category)}
                                            </span>
                                        </div>
                                    )}

                                    {/* Category Badge */}
                                    <div className={`absolute top-2 left-2 px-2 py-1 rounded text-xs font-medium text-white ${getCategoryColor(file.category)}`}>
                                        {file.category.charAt(0).toUpperCase() + file.category.slice(1)}
                                    </div>

                                    {/* Actions Overlay */}
                                    <div className="absolute inset-0 bg-black bg-opacity-0 group-hover:bg-opacity-40 transition-all duration-300 flex items-center justify-center gap-2 opacity-0 group-hover:opacity-100">
                                        <button
                                            onClick={() => downloadFile(file._id, file.originalName)}
                                            className="p-2 bg-white rounded-full text-gray-700 hover:bg-gray-100 transition"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                            </svg>
                                        </button>
                                        <button
                                            onClick={() => deleteFile(file._id)}
                                            className="p-2 bg-white rounded-full text-red-500 hover:bg-red-50 transition"
                                        >
                                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                            </svg>
                                        </button>
                                    </div>
                                </div>

                                {/* File Info */}
                                <div className="p-4">
                                    <h4 className="font-medium text-gray-900 truncate" title={file.name}>
                                        {file.name}
                                    </h4>
                                    <div className="flex items-center justify-between mt-2">
                                        <span className="text-sm text-gray-500">{formatFileSize(file.size)}</span>
                                        <span className="text-xs text-gray-400">{formatDate(file.createdAt)}</span>
                                    </div>
                                    {file.language && (
                                        <span className="inline-block mt-2 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                                            {file.language}
                                        </span>
                                    )}
                                    {file.tags.length > 0 && (
                                        <div className="flex flex-wrap gap-1 mt-2">
                                            {file.tags.slice(0, 3).map((tag, i) => (
                                                <span key={i} className="px-2 py-0.5 bg-gray-200 text-gray-600 text-xs rounded-full">
                                                    {tag}
                                                </span>
                                            ))}
                                            {file.tags.length > 3 && (
                                                <span className="px-2 py-0.5 text-gray-400 text-xs">
                                                    +{file.tags.length - 3}
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default FileStorage;
