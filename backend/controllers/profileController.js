const { supabase } = require('../config/supabaseClient');

// Get agent profile
const getProfile = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.query.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    // 1. Fetch agent record with joined zone details
    const { data: agent, error: agentError } = await supabase
      .from('delivery_agents')
      .select('*, zones:assigned_zone_id(id, name, city)')
      .eq('id', agentId)
      .single();

    if (agentError || !agent) {
      return res.status(404).json({ error: 'Agent profile not found.' });
    }

    // 2. Fetch email from auth.users (using admin API since it's a backend)
    let email = '';
    const { data: authUser, error: authError } = await supabase.auth.admin.getUserById(agentId);
    if (!authError && authUser && authUser.user) {
      email = authUser.user.email;
    } else {
      // Fallback: If admin API fails due to permissions, use email from session token
      email = req.user ? req.user.email : '';
    }

    // Backward compatibility mapping
    const assigned_zone = agent.zones ? agent.zones.name : (agent.assigned_zone || '');

    res.json({
      ...agent,
      email,
      assigned_zone
    });
  } catch (err) {
    console.error('Error fetching profile:', err);
    res.status(500).json({ error: 'Failed to retrieve agent profile.' });
  }
};

// Update profile details
const updateProfile = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : null;
    if (!agentId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const { name, phone, vehicle_details, assigned_zone_id } = req.body;
    const file = req.file; // Uploaded profile photo

    let profilePhotoUrl = req.agent.profile_photo_url;
    let finalZoneId = assigned_zone_id || req.agent.assigned_zone_id;
    let finalZoneName = req.agent.assigned_zone;

    // Validate zone if assigned_zone_id is provided
    if (assigned_zone_id) {
      const { data: zone, error: zoneError } = await supabase
        .from('zones')
        .select('name, is_active')
        .eq('id', assigned_zone_id)
        .single();

      if (zoneError || !zone) {
        return res.status(400).json({ error: 'Selected zone does not exist.' });
      }

      if (!zone.is_active) {
        return res.status(400).json({ error: 'Selected zone is inactive.' });
      }

      finalZoneName = zone.name;
    }

    if (file) {
      const fileExt = file.originalname.split('.').pop();
      const fileName = `profile_${agentId}_${Date.now()}.${fileExt}`;
      const filePath = `profiles/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from('proofs') // Reusing same proofs bucket
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true
        });

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('proofs')
          .getPublicUrl(filePath);
        profilePhotoUrl = publicUrl;
      }
    }

    const { data: updatedAgent, error } = await supabase
      .from('delivery_agents')
      .update({
        name: name || req.agent.name,
        phone: phone || req.agent.phone,
        vehicle_details: vehicle_details || req.agent.vehicle_details,
        assigned_zone_id: finalZoneId,
        assigned_zone: finalZoneName,
        profile_photo_url: profilePhotoUrl,
        created_at: req.agent.created_at // Preserve
      })
      .eq('id', agentId)
      .select('*, zones:assigned_zone_id(id, name, city)')
      .single();

    if (error) throw error;

    // Map output for backward compatibility
    res.json({
      ...updatedAgent,
      assigned_zone: updatedAgent.zones ? updatedAgent.zones.name : (updatedAgent.assigned_zone || '')
    });
  } catch (err) {
    console.error('Error updating profile:', err);
    res.status(500).json({ error: 'Failed to update agent profile.' });
  }
};

// Update availability status
const updateAvailability = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : null;
    if (!agentId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const { availability } = req.body;

    if (!availability || !['On Duty', 'Off Duty', 'On Leave'].includes(availability)) {
      return res.status(400).json({ error: 'Valid availability status is required.' });
    }

    const { data: updatedAgent, error } = await supabase
      .from('delivery_agents')
      .update({ availability })
      .eq('id', agentId)
      .select()
      .single();

    if (error) throw error;

    res.json(updatedAgent);
  } catch (err) {
    console.error('Error updating availability:', err);
    res.status(500).json({ error: 'Failed to update availability status.' });
  }
};

// Change Password using Supabase Auth Admin API
const changePassword = async (req, res) => {
  try {
    const userId = req.user ? req.user.id : null;
    if (!userId) {
      return res.status(401).json({ error: 'Unauthorized.' });
    }

    const { new_password } = req.body;

    if (!new_password || new_password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters long.' });
    }

    // Call admin API to update user password
    const { data, error } = await supabase.auth.admin.updateUserById(userId, {
      password: new_password
    });

    if (error) {
      throw error;
    }

    res.json({ success: true, message: 'Password updated successfully.' });
  } catch (err) {
    console.error('Error changing password:', err);
    res.status(500).json({ error: 'Failed to change password. Make sure service role is configured.' });
  }
};

// Get list of active zones matching query
const getZones = async (req, res) => {
  try {
    const search = req.query.search ? req.query.search.toString().trim() : '';

    let query = supabase
      .from('zones')
      .select('id, name, city')
      .eq('is_active', true);

    if (search) {
      query = query.ilike('name', `%${search}%`);
    }

    const { data: zones, error } = await query
      .order('name', { ascending: true })
      .limit(8);

    if (error) throw error;

    res.json(zones);
  } catch (err) {
    console.error('Error fetching zones:', err);
    res.status(500).json({ error: 'Failed to retrieve delivery zones.' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateAvailability,
  changePassword,
  getZones
};
