import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import FileStorage from './FileStorage';
import Notifications from './Notifications';
const HOST_URL = process.env.HOST_URL || 'http://localhost:5000';

// Types
type Todo = {
    _id: string; // MongoDB ID
    text: string;
    completed: boolean;
    category?: string;
    schedule?: string;
};

type TabType = 'tasks' | 'files';

const DashboardOverview: React.FC = () => {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [todos, setTodos] = useState<Todo[]>([]);
    const [text, setText] = useState<string>("");
    const [schedule, setSchedule] = useState<string>("");
    const [scheduleTime, setScheduleTime] = useState<string>("");
    const [activeTab, setActiveTab] = useState<TabType>('tasks');
    const [showNotifications, setShowNotifications] = useState(false);
    const [notificationCount, setNotificationCount] = useState(0);

    useEffect(() => {
        const fetchTodos = async () => {
            try {
                const res = await axios.get(`${HOST_URL}/api/tasks`);
                setTodos(res.data);
            } catch (err) {
                console.error("Error fetching tasks", err);
            }
        };
        fetchTodos();
    }, []);

    const addTodo = async () => {
        if (!text) return;
        try {
            // Combine date and time for full schedule
            let fullSchedule = schedule;
            if (schedule && scheduleTime) {
                fullSchedule = `${schedule}T${scheduleTime}`;
            }

            const res = await axios.post('HOST_URL/api/tasks', {
                text,
                category: 'General',
                schedule: fullSchedule || undefined
            });
            setTodos([res.data, ...todos]);
            setText("");
            setSchedule("");
            setScheduleTime("");

            // Auto-create notification for the new task if it has a schedule
            if (fullSchedule) {
                try {
                    await axios.post(`${HOST_URL}/api/notifications`, {
                        taskId: res.data._id,
                        notifyBefore: 30,
                        type: 'reminder'
                    });
                } catch (notifErr) {
                    console.error("Error creating notification", notifErr);
                }
            }
        } catch (err) {
            console.error("Error adding task", err);
        }
    };

    const toggleTodo = async (id: string, currentCompleted: boolean) => {
        try {
            const res = await axios.put(`${HOST_URL}/api/tasks/${id}`, {
                completed: !currentCompleted
            });
            setTodos(todos.map(todo => todo._id === id ? res.data : todo));
        } catch (err) {
            console.error("Error toggling task", err);
        }
    };

    const deleteTodo = async (id: string) => {
        try {
            await axios.delete(`${HOST_URL}/api/tasks/${id}`);
            setTodos(todos.filter(todo => todo._id !== id));
        } catch (err) {
            console.error("Error deleting task", err);
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    // Derived state
    const totalTasks = todos.length;
    const completedTasks = todos.filter(t => t.completed).length;
    const pendingTasks = totalTasks - completedTasks;
    const completionRate = totalTasks === 0 ? 0 : Math.round((completedTasks / totalTasks) * 100);

    // Get upcoming tasks (due within 24 hours)
    const upcomingTasks = todos.filter(t => {
        if (!t.schedule || t.completed) return false;
        const scheduleDate = new Date(t.schedule);
        const now = new Date();
        const tomorrow = new Date(now);
        tomorrow.setDate(tomorrow.getDate() + 1);
        return scheduleDate >= now && scheduleDate <= tomorrow;
    });

    const formatSchedule = (scheduleStr: string) => {
        const date = new Date(scheduleStr);
        const now = new Date();
        const isToday = date.toDateString() === now.toDateString();

        if (isToday) {
            return `Today at ${date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
        }

        return date.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit'
        });
    };

    return (
        <div className="min-h-screen bg-gray-50 flex font-sans text-gray-800">
            {/* Sidebar */}
            <aside className="w-64 bg-white border-r border-gray-200 hidden md:flex flex-col">
                <div className="p-6 flex items-center gap-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-purple-600 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z"></path></svg>
                    </div>
                    <h1 className="text-xl font-bold tracking-tight text-gray-900">TaskFlow</h1>
                </div>

                <nav className="flex-1 px-4 py-4 space-y-1">
                    <button
                        onClick={() => setActiveTab('tasks')}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition text-left ${activeTab === 'tasks'
                                ? 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-700 border border-indigo-100'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path></svg>
                        Tasks
                        {pendingTasks > 0 && (
                            <span className="ml-auto bg-indigo-100 text-indigo-700 text-xs font-bold px-2 py-0.5 rounded-full">
                                {pendingTasks}
                            </span>
                        )}
                    </button>
                    <button
                        onClick={() => setActiveTab('files')}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-xl transition text-left ${activeTab === 'files'
                                ? 'bg-gradient-to-r from-indigo-50 to-purple-50 text-indigo-700 border border-indigo-100'
                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            }`}
                    >
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4"></path></svg>
                        File Storage
                    </button>
                </nav>

                {/* Upcoming Tasks Preview */}
                {upcomingTasks.length > 0 && (
                    <div className="px-4 py-4 border-t border-gray-100">
                        <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Due Soon</h3>
                        <div className="space-y-2">
                            {upcomingTasks.slice(0, 3).map(task => (
                                <div key={task._id} className="p-2 bg-amber-50 border border-amber-100 rounded-lg">
                                    <p className="text-sm font-medium text-gray-800 truncate">{task.text}</p>
                                    <p className="text-xs text-amber-600 mt-0.5">{formatSchedule(task.schedule!)}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                <div className="p-4 border-t border-gray-200">
                    <div className="flex items-center gap-3 justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-400 to-purple-500 flex items-center justify-center text-white font-bold shadow-md">
                                {user?.username?.charAt(0).toUpperCase()}
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-700">{user?.username}</p>
                                <button onClick={handleLogout} className="text-xs text-red-500 hover:text-red-700 font-medium transition">Logout</button>
                            </div>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto">
                <header className="bg-white border-b border-gray-200 px-8 py-4 flex justify-between items-center sticky top-0 z-10">
                    <div className="flex items-center gap-4">
                        <h2 className="text-2xl font-semibold text-gray-800">
                            {activeTab === 'tasks' ? 'Task Dashboard' : 'File Storage'}
                        </h2>
                        {/* Mobile Tab Switcher */}
                        <div className="md:hidden flex gap-2">
                            <button
                                onClick={() => setActiveTab('tasks')}
                                className={`px-3 py-1 text-sm font-medium rounded-lg ${activeTab === 'tasks' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500'}`}
                            >
                                Tasks
                            </button>
                            <button
                                onClick={() => setActiveTab('files')}
                                className={`px-3 py-1 text-sm font-medium rounded-lg ${activeTab === 'files' ? 'bg-indigo-100 text-indigo-700' : 'text-gray-500'}`}
                            >
                                Files
                            </button>
                        </div>
                    </div>
                    <div className="flex items-center gap-4">
                        <button
                            onClick={() => setShowNotifications(true)}
                            className="relative p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition"
                        >
                            {notificationCount > 0 && (
                                <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-red-500 text-white text-xs font-bold">
                                    {notificationCount > 9 ? '9+' : notificationCount}
                                </span>
                            )}
                            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"></path></svg>
                        </button>
                    </div>
                </header>

                <div className="p-8 max-w-7xl mx-auto space-y-8">
                    {activeTab === 'tasks' ? (
                        <>
                            {/* Stats Grid */}
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                {[
                                    { label: 'Total Tasks', value: totalTasks, icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', color: 'bg-blue-500', gradient: 'from-blue-400 to-blue-600' },
                                    { label: 'In Progress', value: pendingTasks, icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', color: 'bg-yellow-500', gradient: 'from-amber-400 to-orange-500' },
                                    { label: 'Completed', value: completedTasks, icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z', color: 'bg-green-500', gradient: 'from-emerald-400 to-green-600' },
                                    { label: 'Efficiency', value: `${completionRate}%`, icon: 'M13 7h8m0 0v8m0-8l-8 8-4-4-6 6', color: 'bg-indigo-500', gradient: 'from-indigo-400 to-purple-600' },
                                ].map((stat, i) => (
                                    <div key={i} className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 flex items-center justify-between transition hover:shadow-lg hover:-translate-y-1">
                                        <div>
                                            <p className="text-sm font-medium text-gray-500">{stat.label}</p>
                                            <p className="text-3xl font-bold text-gray-900 mt-1">{stat.value}</p>
                                        </div>
                                        <div className={`p-3 rounded-xl bg-gradient-to-br ${stat.gradient} shadow-lg`}>
                                            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d={stat.icon}></path></svg>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Task Input Area */}
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                                <h3 className="text-lg font-semibold text-gray-900 mb-4">Add New Task</h3>
                                <div className="flex gap-4 flex-col lg:flex-row">
                                    <input
                                        type="text"
                                        value={text}
                                        onChange={(e) => setText(e.target.value)}
                                        onKeyDown={(e) => e.key === 'Enter' && addTodo()}
                                        placeholder="What needs to be done?"
                                        className="flex-1 px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition"
                                    />
                                    <div className="flex gap-2">
                                        <input
                                            type="date"
                                            value={schedule}
                                            onChange={(e) => setSchedule(e.target.value)}
                                            className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition text-gray-600"
                                        />
                                        <input
                                            type="time"
                                            value={scheduleTime}
                                            onChange={(e) => setScheduleTime(e.target.value)}
                                            className="px-4 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition text-gray-600"
                                        />
                                    </div>
                                    <button
                                        onClick={addTodo}
                                        className="px-6 py-3 bg-gradient-to-r from-indigo-600 to-purple-600 text-white font-medium rounded-xl hover:from-indigo-700 hover:to-purple-700 focus:ring-4 focus:ring-indigo-100 transition shadow-lg shadow-indigo-200"
                                    >
                                        Add Task
                                    </button>
                                </div>
                                <p className="text-xs text-gray-400 mt-3 flex items-center gap-1">
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                    Set a date and time to receive notifications before the task is due
                                </p>
                            </div>

                            {/* Recent Tasks */}
                            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                                <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                                    <h3 className="text-lg font-semibold text-gray-900">All Tasks</h3>
                                    <span className="text-sm text-gray-500">{todos.length} tasks</span>
                                </div>
                                <ul className="divide-y divide-gray-100">
                                    {todos.length === 0 ? (
                                        <li className="px-6 py-12 text-center">
                                            <div className="w-16 h-16 mx-auto mb-4 bg-gray-100 rounded-full flex items-center justify-center">
                                                <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01"></path></svg>
                                            </div>
                                            <p className="text-gray-500 mb-1">No tasks yet</p>
                                            <p className="text-sm text-gray-400">Add your first task above!</p>
                                        </li>
                                    ) : (
                                        todos.map((todo) => (
                                            <li key={todo._id} className="px-6 py-4 flex items-center justify-between hover:bg-gray-50 transition group">
                                                <div className="flex items-center gap-4 flex-1 min-w-0">
                                                    <button
                                                        onClick={() => toggleTodo(todo._id, todo.completed)}
                                                        className={`w-6 h-6 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition ${todo.completed ? 'bg-gradient-to-br from-emerald-400 to-green-500 border-green-500' : 'border-gray-300 hover:border-indigo-500'}`}
                                                    >
                                                        {todo.completed && <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7"></path></svg>}
                                                    </button>
                                                    <span className={`text-base truncate ${todo.completed ? 'text-gray-400 line-through' : 'text-gray-900 font-medium'}`}>
                                                        {todo.text}
                                                    </span>
                                                    <div className="flex items-center gap-2 flex-shrink-0">
                                                        {todo.schedule && (
                                                            <span className={`flex items-center gap-1 text-xs px-2 py-1 rounded-md ${new Date(todo.schedule) < new Date() && !todo.completed
                                                                    ? 'bg-red-100 text-red-600'
                                                                    : 'bg-gray-100 text-gray-500'
                                                                }`}>
                                                                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                                                                {formatSchedule(todo.schedule)}
                                                            </span>
                                                        )}
                                                        {todo.category && (
                                                            <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-600">
                                                                {todo.category}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => deleteTodo(todo._id)}
                                                    className="p-2 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition opacity-0 group-hover:opacity-100 focus:opacity-100"
                                                >
                                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                                                </button>
                                            </li>
                                        ))
                                    )}
                                </ul>
                            </div>
                        </>
                    ) : (
                        <FileStorage />
                    )}
                </div>
            </main>

            {/* Notifications Panel */}
            <Notifications
                isOpen={showNotifications}
                onClose={() => setShowNotifications(false)}
                onNotificationCount={setNotificationCount}
            />
        </div>
    );
};

export default DashboardOverview;
