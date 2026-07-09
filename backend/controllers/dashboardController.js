const { supabase } = require('../config/supabaseClient');

const getDashboardSummary = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.query.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    // 1. Fetch all assignments for the agent
    const { data: assignments, error: assignmentsError } = await supabase
      .from('delivery_assignments')
      .select('*')
      .eq('agent_id', agentId);

    if (assignmentsError) {
      throw new Error(`Failed to fetch assignments: ${assignmentsError.message}`);
    }

    // 2. Fetch announcements
    const { data: announcements, error: announcementsError } = await supabase
      .from('delivery_notifications')
      .select('*')
      .eq('type', 'announcement')
      .order('created_at', { ascending: false })
      .limit(5);

    if (announcementsError) {
      throw new Error(`Failed to fetch announcements: ${announcementsError.message}`);
    }

    // Initialize stat counters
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

      // Increment slot-specific counts
      if (statusLower === 'assigned') slotObj.assigned++;
      else if (statusLower === 'accepted') slotObj.accepted++;
      else if (statusLower === 'out for delivery' || statusLower === 'out_for_delivery') slotObj.outForDelivery++;
      else if (statusLower === 'delivered') slotObj.delivered++;
      else if (statusLower === 'failed') slotObj.failed++;
      else if (statusLower === 'delayed') slotObj.delayed++;

      // Increment overall counts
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

    // Calculate rating / performance
    const totalFinished = stats.totalCompleted + stats.totalFailed;
    const completionRate = totalFinished > 0 ? Math.round((stats.totalCompleted / totalFinished) * 100) : 100;

    res.json({
      agent: req.agent,
      stats: {
        ...stats,
        completionRate
      },
      announcements,
      shiftTimings: {
        morning: '5:00 AM - 9:00 AM',
        evening: '4:00 PM - 7:00 PM'
      }
    });
  } catch (err) {
    console.error('Error fetching dashboard summary:', err);
    res.status(500).json({ error: 'Failed to retrieve dashboard summary.' });
  }
};

module.exports = { getDashboardSummary };
