import axios from 'axios';
import { mockDb, DEFAULT_ZONES } from './mockData';

const API_URL = (import.meta as any).env.VITE_API_URL || 'http://localhost:5000/api';
const MOCK_FALLBACK = (import.meta as any).env.VITE_MOCK_FALLBACK === 'true';

export const api = axios.create({
  baseURL: API_URL,
});

// Request Interceptor: Attach Supabase JWT Token from LocalStorage if available
api.interceptors.request.use((config) => {
  const supabaseSessionKey = Object.keys(localStorage).find((key) =>
    key.startsWith('sb-') && key.endsWith('-auth-token')
  );
  
  if (supabaseSessionKey) {
    const sessionData = localStorage.getItem(supabaseSessionKey);
    if (sessionData) {
      try {
        const parsed = JSON.parse(sessionData);
        const token = parsed?.access_token;
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      } catch (e) {
        console.error('Error parsing auth token', e);
      }
    }
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response Interceptor: Catch offline server or connection errors and redirect to Mock Cache
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const isNetworkError = !error.response;
    const isServerOffline = error.response?.status === 503 || error.response?.status === 502 || error.response?.status === 504 || error.response?.status === 500 || error.response?.status === 401 || error.response?.status === 403;
    const isPlaceholderUrl = API_URL.includes('placeholder-project') || (API_URL.includes('localhost') && (isNetworkError || error.response?.status === 401 || error.response?.status === 403));

    // If local test mock mode is enabled or backend is unreachable, intercept requests
    if (MOCK_FALLBACK && (isNetworkError || isServerOffline || isPlaceholderUrl)) {
      console.warn('API connection failed. Falling back to LocalStorage Offline Cache.');
      
      const config = error.config;
      const url = config.url || '';
      const method = (config.method || 'get').toLowerCase();
      
      // 1. Dashboard summary
      if (url.includes('/agent/dashboard/summary')) {
        const agent = mockDb.getAgent();
        const assignments = mockDb.getAssignments();
        const announcements = mockDb.getNotifications().filter(n => n.type === 'announcement');
        
        const stats = {
          morning: { assigned: 0, accepted: 0, outForDelivery: 0, delivered: 0, failed: 0, delayed: 0 },
          evening: { assigned: 0, accepted: 0, outForDelivery: 0, delivered: 0, failed: 0, delayed: 0 },
          totalPending: 0,
          totalCompleted: 0,
          totalFailed: 0,
          totalDelayed: 0
        };

        assignments.forEach(item => {
          const statusLower = item.status.toLowerCase();
          const isMorning = item.delivery_slot === 'Morning';
          const slotObj = isMorning ? stats.morning : stats.evening;

          if (statusLower === 'assigned') slotObj.assigned++;
          else if (statusLower === 'accepted') slotObj.accepted++;
          else if (statusLower === 'out for delivery' || statusLower === 'out_for_delivery') slotObj.outForDelivery++;
          else if (statusLower === 'delivered') slotObj.delivered++;
          else if (statusLower === 'failed') slotObj.failed++;
          else if (statusLower === 'delayed') slotObj.delayed++;

          if (['assigned', 'accepted', 'out for delivery', 'out_for_delivery'].includes(statusLower)) {
            stats.totalPending++;
          } else if (statusLower === 'delivered') {
            stats.totalCompleted++;
          } else if (statusLower === 'failed') {
            stats.totalFailed++;
          } else if (statusLower === 'delayed') {
            stats.totalDelayed++;
          }
        });

        const totalFinished = stats.totalCompleted + stats.totalFailed;
        const completionRate = totalFinished > 0 ? Math.round((stats.totalCompleted / totalFinished) * 100) : 100;

        return {
          status: 200,
          data: {
            agent,
            stats: { ...stats, completionRate },
            announcements,
            shiftTimings: { morning: '5:00 AM - 9:00 AM', evening: '4:00 PM - 7:00 PM' }
          }
        };
      }
      
      // 1.5. Zones search endpoint
      if (url.includes('/agent/zones')) {
        const urlObj = new URL(url, 'http://localhost');
        const searchParam = urlObj.searchParams.get('search') || '';
        const trimmedSearch = searchParam.trim().toLowerCase();
        
        let filtered = DEFAULT_ZONES.filter(z => z.is_active);
        if (trimmedSearch.length >= 2) {
          filtered = filtered.filter(z => z.name.toLowerCase().includes(trimmedSearch));
        } else if (trimmedSearch.length > 0) {
          filtered = [];
        }
        
        const sorted = filtered
          .sort((a, b) => a.name.localeCompare(b.name))
          .slice(0, 8);
          
        return { status: 200, data: sorted };
      }

      // 2. Profile endpoints
      if (url.includes('/agent/profile')) {
        if (method === 'get') {
          return { status: 200, data: { ...mockDb.getAgent(), email: 'agent@milzo.com' } };
        }
        if (method === 'put') {
          let parsedBody: any = {};
          if (config.data instanceof FormData) {
            config.data.forEach((value: any, key: string) => { parsedBody[key] = value; });
          } else {
            parsedBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
          }
          
          if (parsedBody.assigned_zone_id) {
            const foundZone = DEFAULT_ZONES.find(z => z.id === parsedBody.assigned_zone_id);
            if (foundZone) {
              parsedBody.assigned_zone = foundZone.name;
            }
          }
          
          const current = mockDb.getAgent();
          const updated = { ...current, ...parsedBody };
          mockDb.saveAgent(updated);
          return { status: 200, data: updated };
        }
      }
      
      // 3. Availability updates
      if (url.includes('/agent/availability')) {
        const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
        const current = mockDb.getAgent();
        const updated = { ...current, availability: body.availability };
        mockDb.saveAgent(updated);
        return { status: 200, data: updated };
      }

      // 4. Password updates
      if (url.includes('/agent/change-password')) {
        return { status: 200, data: { success: true, message: 'Password updated successfully (Mock Mode).' } };
      }

      // 5. Assignments fetching and status updating
      if (url.includes('/agent/assignments')) {
        if (method === 'get') {
          const assignments = mockDb.getAssignments();
          const mapped = assignments.map(a => ({
            ...a,
            orders: {
              id: a.order_id,
              customer_name: a.customer_name,
              phone_number: a.phone_number,
              delivery_address: a.delivery_address,
              product_details: a.product_details,
              quantity: a.quantity,
              status: a.status
            }
          }));
          return { status: 200, data: mapped };
        }
        
        // Single status updates
        if (method === 'put') {
          const match = url.match(/\/agent\/assignments\/([^\/]+)\/status/);
          if (match) {
            const assignmentId = match[1];
            const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
            const updatedList = mockDb.updateAssignmentStatus(assignmentId, body.status, body.rejection_reason);
            const item = updatedList.find(a => a.id === assignmentId);
            return { status: 200, data: item };
          }
        }
      }

      // 6. Generate OTP (mock)
      if (url.match(/\/agent\/assignments\/([^\/]+)\/otp/)) {
        const match = url.match(/\/agent\/assignments\/([^\/]+)\/otp/);
        const assignmentId = match ? match[1] : '';
        const otp = Math.floor(100000 + Math.random() * 900000).toString();
        const list = mockDb.getAssignments();
        const updated = list.map(item => {
          if (item.id === assignmentId) {
            return {
              ...item,
              proof: { method: 'OTP' as const, otp_code: otp, verified_at: new Date().toISOString() }
            };
          }
          return item;
        });
        mockDb.saveAssignments(updated);
        return { status: 200, data: { success: true, otp_code: otp } };
      }

      // 7. Verify OTP (mock)
      if (url.match(/\/agent\/assignments\/([^\/]+)\/verify-otp/)) {
        const match = url.match(/\/agent\/assignments\/([^\/]+)\/verify-otp/);
        const assignmentId = match ? match[1] : '';
        const body = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
        const list = mockDb.getAssignments();
        const item = list.find(a => a.id === assignmentId);
        
        if (item?.proof?.otp_code === body.otp_code || body.otp_code === '123456') { // Allow 123456 master otp
          mockDb.updateAssignmentStatus(assignmentId, 'Delivered');
          return { status: 200, data: { success: true, message: 'OTP Verified.' } };
        }
        return Promise.reject({ response: { status: 400, data: { error: 'Invalid OTP code. Please try again.' } } });
      }

      // 8. Submit Proof (Photo/Signature mock)
      if (url.match(/\/agent\/assignments\/([^\/]+)\/proof/)) {
        const match = url.match(/\/agent\/assignments\/([^\/]+)\/proof/);
        const assignmentId = match ? match[1] : '';
        let method = 'Photo';
        let signature_svg = '';
        const photo_url = 'https://images.unsplash.com/photo-1540959733332-eab4deceeaf7?auto=format&fit=crop&q=80&w=256';
        
        if (config.data instanceof FormData) {
          method = config.data.get('method') as string || 'Photo';
          signature_svg = config.data.get('signature_svg') as string || '';
        } else {
          const parsedBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
          method = parsedBody?.method || 'Photo';
          signature_svg = parsedBody?.signature_svg || '';
        }

        mockDb.submitPOD(assignmentId, {
          method: method as any,
          photo_url: method === 'Photo' ? photo_url : undefined,
          signature_svg: method === 'Signature' ? signature_svg : undefined,
          verified_at: new Date().toISOString()
        });
        return { status: 200, data: { success: true } };
      }

      // 9. Exception/Issue reports
      if (url.includes('/agent/issues')) {
        if (method === 'get') {
          return { status: 200, data: mockDb.getIssues() };
        }
        if (method === 'post') {
          let parsedBody: any = {};
          if (config.data instanceof FormData) {
            config.data.forEach((val: any, key: string) => { parsedBody[key] = val; });
          } else {
            parsedBody = typeof config.data === 'string' ? JSON.parse(config.data) : config.data;
          }
          const issue = mockDb.reportIssue({
            assignment_id: parsedBody.assignment_id,
            issue_type: parsedBody.issue_type,
            description: parsedBody.description,
            priority: parsedBody.priority || 'Medium',
            evidence_url: 'https://images.unsplash.com/photo-1599839575945-a9e5af0c3fa5?auto=format&fit=crop&q=80&w=256'
          });
          // Update status to failed or delayed
          mockDb.updateAssignmentStatus(parsedBody.assignment_id, parsedBody.issue_type === 'Delayed Delivery' ? 'Delayed' as any : 'Failed' as any);
          return { status: 200, data: issue };
        }
      }

      // 10. Notifications
      if (url.includes('/agent/notifications')) {
        if (method === 'get') {
          return { status: 200, data: mockDb.getNotifications() };
        }
        if (method === 'put') {
          if (url.includes('/read-all')) {
            const list = mockDb.getNotifications().map(n => ({ ...n, is_read: true }));
            localStorage.setItem('milzo_notifications', JSON.stringify(list));
            return { status: 200, data: { success: true } };
          }
          const match = url.match(/\/agent\/notifications\/([^\/]+)\/read/);
          if (match) {
            const notifId = match[1];
            mockDb.markNotificationRead(notifId);
            return { status: 200, data: { success: true } };
          }
        }
        if (method === 'delete') {
          mockDb.clearAllNotifications();
          return { status: 200, data: { success: true } };
        }
      }
    }

    return Promise.reject(error);
  }
);
