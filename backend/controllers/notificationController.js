const { supabase } = require('../config/supabaseClient');

// Get all notifications for the agent
const getNotifications = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.query.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    const { data: notifications, error } = await supabase
      .from('delivery_notifications')
      .select('*')
      .eq('agent_id', agentId)
      .order('created_at', { ascending: false });

    if (error) throw error;

    res.json(notifications);
  } catch (err) {
    console.error('Error fetching notifications:', err);
    res.status(500).json({ error: 'Failed to retrieve notifications.' });
  }
};

// Mark a single notification as read
const markRead = async (req, res) => {
  try {
    const { id } = req.params;
    const agentId = req.agent ? req.agent.id : null;

    // Validate ownership if token is present
    if (agentId) {
      const { data: notif } = await supabase
        .from('delivery_notifications')
        .select('agent_id')
        .eq('id', id)
        .single();
      
      if (notif && notif.agent_id !== agentId) {
        return res.status(403).json({ error: 'Access denied.' });
      }
    }

    const { data, error } = await supabase
      .from('delivery_notifications')
      .update({ is_read: true })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    res.json(data);
  } catch (err) {
    console.error('Error marking notification read:', err);
    res.status(500).json({ error: 'Failed to mark notification as read.' });
  }
};

// Mark all notifications as read for the agent
const markAllRead = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.body.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    const { error } = await supabase
      .from('delivery_notifications')
      .update({ is_read: true })
      .eq('agent_id', agentId);

    if (error) throw error;

    res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    console.error('Error marking all read:', err);
    res.status(500).json({ error: 'Failed to mark all notifications as read.' });
  }
};

// Clear all notifications
const clearAll = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.body.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    const { error } = await supabase
      .from('delivery_notifications')
      .delete()
      .eq('agent_id', agentId);

    if (error) throw error;

    res.json({ success: true, message: 'All notifications cleared.' });
  } catch (err) {
    console.error('Error clearing notifications:', err);
    res.status(500).json({ error: 'Failed to clear notifications.' });
  }
};

module.exports = {
  getNotifications,
  markRead,
  markAllRead,
  clearAll
};
