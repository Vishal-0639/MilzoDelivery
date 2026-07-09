// =========================================================
// MILZO Mock Database Storage Layer (Offline-First Cache)
// =========================================================

export interface DeliveryAgent {
  id: string;
  name: string;
  phone: string;
  vehicle_details: string;
  assigned_zone: string;
  assigned_zone_id?: string;
  availability: 'On Duty' | 'Off Duty' | 'On Leave';
}

export interface MockZone {
  id: string;
  name: string;
  city: string;
  is_active: boolean;
}

export const DEFAULT_ZONES: MockZone[] = [
  { id: "zone-1", name: "Adyar, Chennai", city: "Chennai", is_active: true },
  { id: "zone-2", name: "Velachery, Chennai", city: "Chennai", is_active: true },
  { id: "zone-3", name: "Mylapore, Chennai", city: "Chennai", is_active: true },
  { id: "zone-4", name: "T. Nagar, Chennai", city: "Chennai", is_active: true },
  { id: "zone-5", name: "Nungambakkam, Chennai", city: "Chennai", is_active: true },
  { id: "zone-6", name: "Besant Nagar, Chennai", city: "Chennai", is_active: true },
  { id: "zone-7", name: "Royapettah, Chennai", city: "Chennai", is_active: true },
  { id: "zone-8", name: "Guindy, Chennai", city: "Chennai", is_active: true }
];

export interface DeliveryAssignment {
  id: string;
  order_id: string;
  customer_name: string;
  phone_number: string;
  delivery_address: string;
  latitude: number;
  longitude: number;
  product_details: string;
  quantity: number;
  delivery_slot: 'Morning' | 'Evening';
  status: 'Assigned' | 'Accepted' | 'Out for Delivery' | 'Delivered' | 'Failed';
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
  proof?: {
    method: 'OTP' | 'Photo' | 'Signature';
    otp_code?: string;
    photo_url?: string;
    signature_svg?: string;
    verified_at?: string;
  };
}

export interface DeliveryIssue {
  id: string;
  assignment_id: string;
  issue_type: 'Spillage' | 'Damage' | 'Delayed Delivery' | 'Wrong Address' | 'Customer Unavailable' | 'Vehicle Breakdown';
  description: string;
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  evidence_url?: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  reported_at: string;
}

export interface DeliveryNotification {
  id: string;
  title: string;
  message: string;
  type: 'assignment' | 'route_change' | 'reminder' | 'announcement';
  is_read: boolean;
  created_at: string;
}

// Default Seed Data
const DEFAULT_AGENT: DeliveryAgent = {
  id: "agent-101",
  name: "Rajesh Kumar",
  phone: "+91 98765 43210",
  vehicle_details: "TVS King (TN-01-AB-1234)",
  assigned_zone: "Adyar, Chennai",
  assigned_zone_id: "zone-1",
  availability: "On Duty"
};

const DEFAULT_ASSIGNMENTS: DeliveryAssignment[] = [
  {
    id: "assign-001",
    order_id: "ORD-9021",
    customer_name: "Anand Viswanathan",
    phone_number: "+91 94440 12345",
    delivery_address: "Flat 4B, Ceebros Heights, Adyar, Chennai - 600020",
    latitude: 13.0063,
    longitude: 80.2574,
    product_details: "A2 Desi Cow Milk (Pasteurized)",
    quantity: 2,
    delivery_slot: "Morning",
    status: "Assigned",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: "assign-002",
    order_id: "ORD-9022",
    customer_name: "Meera Krishnan",
    phone_number: "+91 98401 23456",
    delivery_address: "12, Kasturibai Nagar 3rd Main Rd, Adyar, Chennai - 600020",
    latitude: 13.0042,
    longitude: 80.2523,
    product_details: "Full Cream Buffalo Milk",
    quantity: 1,
    delivery_slot: "Morning",
    status: "Assigned",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: "assign-003",
    order_id: "ORD-9023",
    customer_name: "Dr. Suresh Ram",
    phone_number: "+91 99620 98765",
    delivery_address: "25/2, Gandhi Nagar 1st Cross St, Adyar, Chennai - 600020",
    latitude: 13.0115,
    longitude: 80.2511,
    product_details: "Organic Butter (Salted)",
    quantity: 1,
    delivery_slot: "Morning",
    status: "Assigned",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  },
  {
    id: "assign-004",
    order_id: "ORD-9024",
    customer_name: "Srinivasan Iyer",
    phone_number: "+91 97909 54321",
    delivery_address: "18, Shastri Nagar 2nd Ave, Adyar, Chennai - 600020",
    latitude: 12.9972,
    longitude: 80.2591,
    product_details: "A2 Desi Cow Milk (Pasteurized)",
    quantity: 3,
    delivery_slot: "Evening",
    status: "Assigned",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString()
  }
];

const DEFAULT_NOTIFICATIONS: DeliveryNotification[] = [
  {
    id: "notif-1",
    title: "New Assignments Received",
    message: "You have been assigned 4 deliveries for today.",
    type: "assignment",
    is_read: false,
    created_at: new Date(Date.now() - 3600000).toISOString() // 1 hour ago
  },
  {
    id: "notif-2",
    title: "Admin Announcement",
    message: "Rain warning today evening. Please carry protective cover bags for milk packets.",
    type: "announcement",
    is_read: false,
    created_at: new Date(Date.now() - 7200000).toISOString() // 2 hours ago
  }
];

// Helper functions for LocalStorage management
const isClient = typeof window !== 'undefined';

function getStored<T>(key: string, fallback: T): T {
  if (!isClient) return fallback;
  const data = localStorage.getItem(key);
  return data ? JSON.parse(data) : fallback;
}

function setStored<T>(key: string, value: T): void {
  if (isClient) {
    localStorage.setItem(key, JSON.stringify(value));
  }
}

// Database Actions
export const mockDb = {
  // Agent profile actions
  getAgent(): DeliveryAgent {
    return getStored('milzo_agent', DEFAULT_AGENT);
  },
  saveAgent(agent: DeliveryAgent): void {
    setStored('milzo_agent', agent);
  },

  // Assignment actions
  getAssignments(): DeliveryAssignment[] {
    return getStored('milzo_assignments', DEFAULT_ASSIGNMENTS);
  },
  saveAssignments(assignments: DeliveryAssignment[]): void {
    setStored('milzo_assignments', assignments);
  },
  updateAssignmentStatus(id: string, status: DeliveryAssignment['status'], rejectionReason?: string): DeliveryAssignment[] {
    const list = this.getAssignments();
    const updated = list.map(item => {
      if (item.id === id) {
        return {
          ...item,
          status,
          rejection_reason: rejectionReason || item.rejection_reason,
          updated_at: new Date().toISOString()
        };
      }
      return item;
    });
    this.saveAssignments(updated);
    this.addAuditLog(status === 'Failed' ? `Marked failed: ${rejectionReason}` : `Updated status to ${status}`, { id });
    return updated;
  },
  submitPOD(id: string, proof: NonNullable<DeliveryAssignment['proof']>): DeliveryAssignment[] {
    const list = this.getAssignments();
    const updated = list.map(item => {
      if (item.id === id) {
        return {
          ...item,
          status: 'Delivered' as const,
          proof: {
            ...proof,
            verified_at: new Date().toISOString()
          },
          updated_at: new Date().toISOString()
        };
      }
      return item;
    });
    this.saveAssignments(updated);
    this.addAuditLog(`Captured POD via ${proof.method}`, { id });
    return updated;
  },

  // Issue reporting
  getIssues(): DeliveryIssue[] {
    return getStored('milzo_issues', []);
  },
  reportIssue(issue: Omit<DeliveryIssue, 'id' | 'status' | 'reported_at'>): DeliveryIssue {
    const list = this.getIssues();
    const newIssue: DeliveryIssue = {
      ...issue,
      id: `issue-${Math.floor(Math.random() * 1000)}`,
      status: 'Open',
      reported_at: new Date().toISOString()
    };
    list.unshift(newIssue);
    setStored('milzo_issues', list);
    this.addAuditLog(`Reported transit issue: ${issue.issue_type}`, { id: newIssue.id });
    return newIssue;
  },

  // Notifications
  getNotifications(): DeliveryNotification[] {
    return getStored('milzo_notifications', DEFAULT_NOTIFICATIONS);
  },
  markNotificationRead(id: string): void {
    const list = this.getNotifications();
    const updated = list.map(n => n.id === id ? { ...n, is_read: true } : n);
    setStored('milzo_notifications', updated);
  },
  clearAllNotifications(): void {
    setStored('milzo_notifications', []);
  },

  // Audit Logging
  getAuditLogs(): any[] {
    return getStored('milzo_audit_logs', []);
  },
  addAuditLog(action: string, details?: any): void {
    const logs = this.getAuditLogs();
    logs.unshift({
      id: Date.now(),
      action,
      details,
      timestamp: new Date().toISOString()
    });
    setStored('milzo_audit_logs', logs);
  },

  // Offline Sync Queue
  getSyncQueue(): any[] {
    return getStored('milzo_sync_queue', []);
  },
  addToSyncQueue(action: string, payload: any): void {
    const queue = this.getSyncQueue();
    queue.push({
      id: `sync-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      action,
      payload,
      timestamp: new Date().toISOString()
    });
    setStored('milzo_sync_queue', queue);
  },
  clearSyncQueue(): void {
    setStored('milzo_sync_queue', []);
  }
};
