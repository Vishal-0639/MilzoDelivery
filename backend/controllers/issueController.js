const { supabase } = require('../config/supabaseClient');

// Report a new transit exception/issue
const reportIssue = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.body.agent_id;
    const { assignment_id, issue_type, description, priority } = req.body;
    const file = req.file; // Photo evidence if provided

    if (!assignment_id || !issue_type || !description) {
      return res.status(400).json({ error: 'Assignment ID, Issue Type, and Description are required.' });
    }

    let evidenceUrl = null;

    if (file) {
      const fileExt = file.originalname.split('.').pop();
      const fileName = `issue_${assignment_id}_${Date.now()}.${fileExt}`;
      const filePath = `issues/${fileName}`;

      const { data, error: uploadError } = await supabase.storage
        .from('proofs')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true
        });

      if (!uploadError) {
        const { data: { publicUrl } } = supabase.storage
          .from('proofs')
          .getPublicUrl(filePath);
        evidenceUrl = publicUrl;
      } else {
        console.warn('Storage upload for issue failed, simulating URL', uploadError.message);
        evidenceUrl = `https://supabase.placeholder.url/storage/v1/object/public/proofs/${filePath}`;
      }
    }

    // 1. Insert issue report
    const { data: issue, error: insertError } = await supabase
      .from('delivery_issues')
      .insert({
        assignment_id,
        agent_id: agentId,
        issue_type,
        description,
        priority: priority || 'Medium',
        evidence_url: evidenceUrl,
        status: 'Open'
      })
      .select()
      .single();

    if (insertError) {
      throw insertError;
    }

    // 2. Automatically notify Admin of the issue
    // We can insert a notification or trigger an event. In this system we insert into delivery_notifications or audit logs.
    await supabase.from('delivery_notifications').insert({
      agent_id: agentId,
      title: `Issue Reported: ${issue_type}`,
      message: `Agent reported ${issue_type} on assignment ${assignment_id}. Details: ${description}`,
      type: 'announcement',
      is_read: false
    });

    // 3. Mark the assignment status to 'Failed' or 'Delayed' depending on the issue
    let assignmentStatus = 'Failed';
    if (issue_type === 'Delayed Delivery') {
      assignmentStatus = 'Delayed';
    }

    await supabase
      .from('delivery_assignments')
      .update({
        status: assignmentStatus,
        updated_at: new Date().toISOString()
      })
      .eq('id', assignment_id);

    // Update parent order status
    await supabase
      .from('orders')
      .update({ status: assignmentStatus })
      .eq('id', (await supabase.from('delivery_assignments').select('order_id').eq('id', assignment_id).single()).data?.order_id);

    res.json({ success: true, message: 'Transit issue reported successfully.', issue });
  } catch (err) {
    console.error('Error reporting issue:', err);
    res.status(500).json({ error: 'Failed to file issue report.' });
  }
};

// Get issue history for agent
const getIssues = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.query.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    const { data: issues, error } = await supabase
      .from('delivery_issues')
      .select('*')
      .eq('agent_id', agentId)
      .order('reported_at', { ascending: false });

    if (error) throw error;

    res.json(issues);
  } catch (err) {
    console.error('Error fetching issues:', err);
    res.status(500).json({ error: 'Failed to retrieve issue history.' });
  }
};

module.exports = {
  reportIssue,
  getIssues
};
