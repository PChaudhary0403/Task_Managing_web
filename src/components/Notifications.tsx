import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
const HOST_URL = process.env.REACT_APP_HOST_URL ;

type Task = {
    _id: string;
    text: string;
    schedule: string;
    completed: boolean;
};

type Notification = {
    _id: string;
    title: string;
    message: string;
    scheduledFor: string;
    isRead: boolean;
    isSent: boolean;
    type: 'reminder' | 'due' | 'overdue';
    task: Task;
    createdAt: string;
};

type NotificationsProps = {
    isOpen: boolean;
    onClose: () => void;
    onNotificationCount: (count: number) => void;
};

const Notifications: React.FC<NotificationsProps> = ({ isOpen, onClose, onNotificationCount }) => {
    const [notifications, setNotifications] = useState<Notification[]>([]);
    const [upcomingTasks, setUpcomingTasks] = useState<Task[]>([]);
    const [permissionStatus, setPermissionStatus] = useState<NotificationPermission>('default');
    const [notifyBefore, setNotifyBefore] = useState<number>(30);
    const [isLoading, setIsLoading] = useState(false);

    const API_URL = `${HOST_URL}/api`;

    // Request notification permission
    const requestPermission = async () => {
        if ('Notification' in window) {
            const permission = await Notification.requestPermission();
            setPermissionStatus(permission);
        }
    };

    // Show browser notification
    // const showBrowserNotification = useCallback((title: string, body: string, tag?: string) => {
    //     if (permissionStatus === 'granted') {
    //         const notification = new Notification(title, {
    //             body,
    //             icon: '/favicon.ico',
    //             tag,
    //             requireInteraction: true,
    //             vibrate: [200, 100, 200]
    //         });

    //         notification.onclick = () => {
    //             window.focus();
    //             notification.close();
    //         };

    //         // Auto close after 10 seconds
    //         setTimeout(() => notification.close(), 10000);
    //     }
    // }, [permissionStatus]);

    // Fetch notifications
    const fetchNotifications = useCallback(async () => {
        try {
            const res = await axios.get(`${API_URL}/notifications`);
            setNotifications(res.data);

            const unreadCount = res.data.filter((n: Notification) => !n.isRead).length;
            onNotificationCount(unreadCount);
        } catch (err) {
            console.error('Error fetching notifications:', err);
        }
    }, [onNotificationCount,API_URL]);

    // Fetch upcoming tasks
    const fetchUpcomingTasks = useCallback( async () => {
        try {
            const res = await axios.get(`${API_URL}/notifications/upcoming`);
            setUpcomingTasks(res.data);
        } catch (err) {
            console.error('Error fetching upcoming tasks:', err);
        }
    },[API_URL]);

    // Check for pending notifications
    // const checkPendingNotifications = useCallback(async () => {
    //     try {
    //         const res = await axios.get(`${API_URL}/notifications/pending`);
    //         const pendingNotifications: Notification[] = res.data;

    //         for (const notification of pendingNotifications) {
    //             // Show browser notification
    //             showBrowserNotification(notification.title, notification.message, notification._id);

    //             // Mark as sent
    //             await axios.put(`${API_URL}/notifications/${notification._id}/sent`);
    //         }

    //         // Refresh notifications
    //         if (pendingNotifications.length > 0) {
    //             fetchNotifications();
    //         }
    //     } catch (err) {
    //         console.error('Error checking pending notifications:', err);
    //     }
    // }, [fetchNotifications, showBrowserNotification,API_URL]);

    // Auto-create notifications for scheduled tasks
    const autoCreateNotifications = async () => {
        setIsLoading(true);
        try {
            const res = await axios.post(`${API_URL}/notifications/auto-create`, {
                notifyBefore
            });
            alert(`Created ${res.data.notifications.length} notification(s)`);
            fetchNotifications();
        } catch (err) {
            console.error('Error creating notifications:', err);
        } finally {
            setIsLoading(false);
        }
    };

    // Mark notification as read
    const markAsRead = async (id: string) => {
        try {
            await axios.put(`${API_URL}/notifications/${id}/read`);
            setNotifications(notifications.map(n =>
                n._id === id ? { ...n, isRead: true } : n
            ));
            onNotificationCount(notifications.filter(n => !n.isRead && n._id !== id).length);
        } catch (err) {
            console.error('Error marking notification as read:', err);
        }
    };

    // Mark all as read
    const markAllAsRead = async () => {
        try {
            await axios.put(`${API_URL}/notifications/mark-all-read`);
            setNotifications(notifications.map(n => ({ ...n, isRead: true })));
            onNotificationCount(0);
        } catch (err) {
            console.error('Error marking all as read:', err);
        }
    };

    // Delete notification
    const deleteNotification = async (id: string) => {
        try {
            await axios.delete(`${API_URL}/notifications/${id}`);
            const updatedNotifications = notifications.filter(n => n._id !== id);
            setNotifications(updatedNotifications);
            onNotificationCount(updatedNotifications.filter(n => !n.isRead).length);
        } catch (err) {
            console.error('Error deleting notification:', err);
        }
    };

    // Initial setup
    useEffect(() => {
        if ('Notification' in window) {
            setPermissionStatus(Notification.permission);
        }
        fetchNotifications();
        fetchUpcomingTasks();
    }, [fetchNotifications, fetchUpcomingTasks]);

    // Poll for pending notifications every minute
    // useEffect(() => {
    //     const interval = setInterval(() => {
    //         checkPendingNotifications();
    //         fetchUpcomingTasks();
    //     }, 60000); // Check every minute

    //     return () => clearInterval(interval);
    // }, [checkPendingNotifications, fetchUpcomingTasks]);

    // Check on initial load
    // useEffect(() => {
    //     checkPendingNotifications();
    // }, [checkPendingNotifications]);

    const formatDateTime = (dateString: string): string => {
        const date = new Date(dateString);
        const now = new Date();
        const diff = date.getTime() - now.getTime();
        const diffMinutes = Math.floor(diff / (1000 * 60));
        const diffHours = Math.floor(diff / (1000 * 60 * 60));

        if (diffMinutes >= 0 && diffMinutes < 60) {
            return `In ${diffMinutes} minutes`;
        } else if (diffHours >= 0 && diffHours < 24) {
            return `In ${diffHours} hours`;
        } else if (diffMinutes < 0 && diffMinutes > -60) {
            return `${Math.abs(diffMinutes)} minutes ago`;
        }

        return date.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    };

    const getNotificationTypeColor = (type: string) => {
        switch (type) {
            case 'reminder': return 'bg-blue-100 text-blue-700';
            case 'due': return 'bg-yellow-100 text-yellow-700';
            case 'overdue': return 'bg-red-100 text-red-700';
            default: return 'bg-gray-100 text-gray-700';
        }
    };

    if (!isOpen) return null;

    return (
        <div className="fixed inset-0 z-50">
            {/* Backdrop */}
            <div className="fixed inset-0 bg-black bg-opacity-25" onClick={onClose} />

            {/* Panel */}
            <div className="fixed right-0 top-0 h-full w-full max-w-md bg-white shadow-2xl overflow-hidden flex flex-col">
                {/* Header */}
                <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-gradient-to-r from-indigo-600 to-purple-600">
                    <h2 className="text-xl font-bold text-white">Notifications</h2>
                    <button
                        onClick={onClose}
                        className="p-2 text-white hover:bg-white hover:bg-opacity-20 rounded-lg transition"
                    >
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>

                {/* Permission Banner */}
                {permissionStatus !== 'granted' && (
                    <div className="px-6 py-4 bg-amber-50 border-b border-amber-100">
                        <div className="flex items-center gap-3">
                            <svg className="w-6 h-6 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                            </svg>
                            <div className="flex-1">
                                <p className="text-sm font-medium text-amber-800">Enable browser notifications</p>
                                <p className="text-xs text-amber-600">Get reminders for upcoming tasks</p>
                            </div>
                            <button
                                onClick={requestPermission}
                                className="px-3 py-1.5 bg-amber-500 text-white text-sm font-medium rounded-lg hover:bg-amber-600 transition"
                            >
                                Enable
                            </button>
                        </div>
                    </div>
                )}

                {/* Settings */}
                <div className="px-6 py-4 bg-gray-50 border-b border-gray-100">
                    <div className="flex items-center gap-3">
                        <div className="flex-1">
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Notify me before (minutes)
                            </label>
                            <select
                                value={notifyBefore}
                                onChange={(e) => setNotifyBefore(Number(e.target.value))}
                                className="w-full px-3 py-2 bg-white border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            >
                                <option value={5}>5 minutes</option>
                                <option value={10}>10 minutes</option>
                                <option value={15}>15 minutes</option>
                                <option value={30}>30 minutes</option>
                                <option value={60}>1 hour</option>
                                <option value={120}>2 hours</option>
                                <option value={1440}>1 day</option>
                            </select>
                        </div>
                        <button
                            onClick={autoCreateNotifications}
                            disabled={isLoading}
                            className="px-4 py-2 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition disabled:opacity-50 whitespace-nowrap mt-5"
                        >
                            {isLoading ? 'Creating...' : 'Auto-Create'}
                        </button>
                    </div>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-y-auto">
                    {/* Upcoming Tasks Section */}
                    {upcomingTasks.length > 0 && (
                        <div className="px-6 py-4 border-b border-gray-100">
                            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">
                                Upcoming Today
                            </h3>
                            <div className="space-y-2">
                                {upcomingTasks.map((task) => (
                                    <div
                                        key={task._id}
                                        className="p-3 bg-gradient-to-r from-indigo-50 to-purple-50 rounded-lg border border-indigo-100"
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-indigo-100 rounded-full flex items-center justify-center">
                                                <svg className="w-5 h-5 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                </svg>
                                            </div>
                                            <div className="flex-1">
                                                <p className="font-medium text-gray-900">{task.text}</p>
                                                <p className="text-sm text-indigo-600">
                                                    {formatDateTime(task.schedule)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Notifications List */}
                    <div className="px-6 py-4">
                        <div className="flex items-center justify-between mb-3">
                            <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide">
                                All Notifications
                            </h3>
                            {notifications.some(n => !n.isRead) && (
                                <button
                                    onClick={markAllAsRead}
                                    className="text-sm text-indigo-600 hover:text-indigo-700 font-medium"
                                >
                                    Mark all read
                                </button>
                            )}
                        </div>

                        {notifications.length === 0 ? (
                            <div className="text-center py-12">
                                <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                                    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                    </svg>
                                </div>
                                <p className="text-gray-500">No notifications yet</p>
                                <p className="text-sm text-gray-400 mt-1">Add scheduled tasks to get reminders</p>
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {notifications.map((notification) => (
                                    <div
                                        key={notification._id}
                                        className={`p-4 rounded-xl border transition-all ${notification.isRead
                                                ? 'bg-gray-50 border-gray-100'
                                                : 'bg-white border-indigo-100 shadow-sm'
                                            }`}
                                    >
                                        <div className="flex items-start gap-3">
                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${notification.isRead ? 'bg-gray-200' : 'bg-indigo-100'
                                                }`}>
                                                <svg className={`w-5 h-5 ${notification.isRead ? 'text-gray-500' : 'text-indigo-600'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                                </svg>
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2 mb-1">
                                                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getNotificationTypeColor(notification.type)}`}>
                                                        {notification.type}
                                                    </span>
                                                    {!notification.isRead && (
                                                        <span className="w-2 h-2 bg-indigo-500 rounded-full" />
                                                    )}
                                                </div>
                                                <h4 className={`font-medium truncate ${notification.isRead ? 'text-gray-600' : 'text-gray-900'}`}>
                                                    {notification.title}
                                                </h4>
                                                <p className="text-sm text-gray-500 mt-1 line-clamp-2">
                                                    {notification.message}
                                                </p>
                                                <p className="text-xs text-gray-400 mt-2">
                                                    {formatDateTime(notification.scheduledFor)}
                                                </p>
                                            </div>
                                            <div className="flex gap-1">
                                                {!notification.isRead && (
                                                    <button
                                                        onClick={() => markAsRead(notification._id)}
                                                        className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition"
                                                        title="Mark as read"
                                                    >
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                                                        </svg>
                                                    </button>
                                                )}
                                                <button
                                                    onClick={() => deleteNotification(notification._id)}
                                                    className="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                                                    title="Delete"
                                                >
                                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                                                    </svg>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Notifications;
