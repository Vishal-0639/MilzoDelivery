import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import { 
  Bell, 
  Sun, 
  Moon, 
  X, 
  Info, 
  CheckCheck,
  Trash2,
  Calendar,
  AlertTriangle,
  ClipboardList
} from 'lucide-react';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'assignment' | 'route_change' | 'reminder' | 'announcement';
  is_read: boolean;
  created_at: string;
}

export const Navbar: React.FC = () => {
  const { user } = useAuth();
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    return localStorage.getItem('milzo_theme') === 'dark' ? 'dark' : 'light';
  });
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  // Initialize Theme
  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('milzo_theme', theme);
  }, [theme]);

  // Fetch Notifications
  const fetchNotifications = async () => {
    try {
      const res = await api.get('/agent/notifications');
      setNotifications(res.data || []);
    } catch (err) {
      console.warn('Failed to load notifications from server.');
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 15000); // Poll every 15s for realtime simulation
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    setUnreadCount(notifications.filter(n => !n.is_read).length);
  }, [notifications]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const markAsRead = async (id: string) => {
    try {
      await api.put(`/agent/notifications/${id}/read`);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (err) {
      // Local state fallback
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/agent/notifications/read-all');
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (err) {
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    }
  };

  const clearAllNotifications = async () => {
    try {
      await api.delete('/agent/notifications');
      setNotifications([]);
    } catch (err) {
      setNotifications([]);
    }
  };

  const getNotifIcon = (type: Notification['type']) => {
    switch (type) {
      case 'assignment':
        return <ClipboardList className="text-blue-500" size={18} />;
      case 'route_change':
        return <Info className="text-amber-500" size={18} />;
      case 'reminder':
        return <Calendar className="text-purple-500" size={18} />;
      case 'announcement':
        return <AlertTriangle className="text-rose-500" size={18} />;
      default:
        return <Info className="text-slate-500" size={18} />;
    }
  };

  return (
    <header className="sticky top-0 bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800/80 backdrop-blur-md px-6 py-4 flex items-center justify-between z-10">
      <div>
        <h2 className="text-lg font-bold text-slate-800 dark:text-white font-sans">
          Welcome back, <span className="text-brand-500">{user?.user_metadata?.name || 'Agent'}</span>
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Manage your daily shifts and delivery operations</p>
      </div>

      <div className="flex items-center space-x-3">
        {/* Dark/Light Mode Toggle */}
        <button
          onClick={toggleTheme}
          className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors duration-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300"
          title="Toggle Light/Dark Mode"
        >
          {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
        </button>

        {/* Notification Bell */}
        <div className="relative">
          <button
            onClick={() => setIsNotifOpen(!isNotifOpen)}
            className="p-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors duration-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-300"
          >
            <Bell size={18} className={unreadCount > 0 ? 'animate-bounce' : ''} />
            {unreadCount > 0 && (
              <span className="absolute -top-1 -right-1 h-5 w-5 bg-rose-500 text-white rounded-full flex items-center justify-center text-[10px] font-extrabold ring-2 ring-white dark:ring-slate-900 animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Notifications Panel Side Drawer */}
          {isNotifOpen && (
            <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white dark:bg-slate-950 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800/80 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200 glass-shadow">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-850">
                <h3 className="font-bold text-sm text-slate-800 dark:text-white flex items-center">
                  Notifications
                  {unreadCount > 0 && (
                    <span className="ml-2 px-2 py-0.5 bg-brand-100 dark:bg-brand-950 text-brand-600 dark:text-brand-400 rounded-full text-[10px] font-bold">
                      {unreadCount} New
                    </span>
                  )}
                </h3>
                <div className="flex items-center space-x-1">
                  {notifications.length > 0 && (
                    <>
                      <button 
                        onClick={markAllAsRead}
                        className="p-1 hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-lg"
                        title="Mark all as read"
                      >
                        <CheckCheck size={16} />
                      </button>
                      <button 
                        onClick={clearAllNotifications}
                        className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/20 text-rose-500 dark:text-rose-400 rounded-lg"
                        title="Clear all"
                      >
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                  <button 
                    onClick={() => setIsNotifOpen(false)}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-850 text-slate-500 dark:text-slate-400 rounded-lg"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Notification list */}
              <div className="mt-3 max-h-80 overflow-y-auto space-y-2 pr-1">
                {notifications.length === 0 ? (
                  <div className="py-8 text-center text-slate-400 dark:text-slate-500">
                    <p className="text-xs">You have no new alerts</p>
                  </div>
                ) : (
                  notifications.map((notif) => (
                    <div 
                      key={notif.id} 
                      onClick={() => !notif.is_read && markAsRead(notif.id)}
                      className={`flex items-start p-3 rounded-xl border transition-all cursor-pointer ${
                        notif.is_read 
                          ? 'bg-slate-50/50 dark:bg-slate-900/10 border-slate-100 dark:border-slate-850' 
                          : 'bg-brand-50/40 dark:bg-brand-950/10 border-brand-100 dark:border-brand-900/30 font-medium'
                      }`}
                    >
                      <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-900 mr-3">
                        {getNotifIcon(notif.type)}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start">
                          <p className="text-xs font-bold text-slate-800 dark:text-white truncate">
                            {notif.title}
                          </p>
                          <span className="text-[9px] text-slate-400 dark:text-slate-500 shrink-0">
                            {new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed line-clamp-2">
                          {notif.message}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
