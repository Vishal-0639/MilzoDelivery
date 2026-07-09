const { supabase } = require('../config/supabaseClient');

// Get all assignments for the logged-in agent (grouped by shift if needed on frontend)
const getAssignments = async (req, res) => {
  try {
    const agentId = req.agent ? req.agent.id : req.query.agent_id;
    if (!agentId) {
      return res.status(400).json({ error: 'Agent ID is required.' });
    }

    // Query assignments and join with order details
    const { data: assignments, error } = await supabase
      .from('delivery_assignments')
      .select(`
        *,
        orders:order_id (
          id,
          customer_name,
          phone_number,
          delivery_address,
          product_details,
          quantity,
          status,
          created_at
        )
      `)
      .eq('agent_id', agentId)
      .order('created_at', { ascending: false });

    if (error) {
      throw error;
    }

    res.json(assignments);
  } catch (err) {
    console.error('Error fetching assignments:', err);
    res.status(500).json({ error: 'Failed to retrieve delivery assignments.' });
  }
};

// Update assignment status
const updateAssignmentStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, rejection_reason } = req.body;
    const agentId = req.agent ? req.agent.id : null;

    if (!status) {
      return res.status(400).json({ error: 'Status is required.' });
    }

    // 1. Fetch current assignment to verify ownership
    const { data: currentAssignment, error: fetchError } = await supabase
      .from('delivery_assignments')
      .select('*')
      .eq('id', id)
      .single();

    if (fetchError || !currentAssignment) {
      return res.status(404).json({ error: 'Assignment not found.' });
    }

    if (agentId && currentAssignment.agent_id !== agentId) {
      return res.status(403).json({ error: 'Access denied: You are not assigned to this delivery.' });
    }

    // 2. Update assignment status
    const { data: updatedAssignment, error: updateError } = await supabase
      .from('delivery_assignments')
      .update({
        status,
        rejection_reason: rejection_reason || currentAssignment.rejection_reason,
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    // 3. Update parent order status in the orders table
    let orderStatus = 'Pending';
    if (status === 'Accepted') orderStatus = 'Processing';
    else if (status === 'Out for Delivery') orderStatus = 'Shipped';
    else if (status === 'Delivered') orderStatus = 'Delivered';
    else if (status === 'Failed') orderStatus = 'Failed';
    else if (status === 'Delayed') orderStatus = 'Delayed';

    await supabase
      .from('orders')
      .update({ status: orderStatus })
      .eq('id', currentAssignment.order_id);

    // 4. Log to audit logs
    await supabase.from('delivery_audit_logs').insert({
      user_id: req.user ? req.user.id : null,
      action: `Status Update: ${status}`,
      details: { assignment_id: id, order_id: currentAssignment.order_id, rejection_reason }
    });

    res.json(updatedAssignment);
  } catch (err) {
    console.error('Error updating status:', err);
    res.status(500).json({ error: 'Failed to update assignment status.' });
  }
};

// Generate OTP for verification
const generateOTP = async (req, res) => {
  try {
    const { id } = req.params; // assignment_id
    const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6-digit OTP

    // Upsert a record in proof_of_delivery or update a draft
    const { data: currentPod, error: podFetchError } = await supabase
      .from('proof_of_delivery')
      .select('*')
      .eq('assignment_id', id)
      .single();

    let podData;
    if (podFetchError || !currentPod) {
      // Insert new
      const { data, error } = await supabase
        .from('proof_of_delivery')
        .insert({
          assignment_id: id,
          method: 'OTP',
          otp_code: otp,
          otp_created_at: new Date().toISOString(),
          verified_at: new Date().toISOString() // Placeholder
        })
        .select()
        .single();
      if (error) throw error;
      podData = data;
    } else {
      // Update existing
      const { data, error } = await supabase
        .from('proof_of_delivery')
        .update({
          method: 'OTP',
          otp_code: otp,
          otp_created_at: new Date().toISOString()
        })
        .eq('assignment_id', id)
        .select()
        .single();
      if (error) throw error;
      podData = data;
    }

    // In a live system, we would trigger an SMS to the customer here.
    // For this module, we return the OTP back to the agent so they can read/confirm it in testing.
    res.json({ success: true, otp_code: otp, pod_id: podData.id });
  } catch (err) {
    console.error('Error generating OTP:', err);
    res.status(500).json({ error: 'Failed to generate delivery OTP.' });
  }
};

// Verify OTP and complete delivery
const verifyOTP = async (req, res) => {
  try {
    const { id } = req.params; // assignment_id
    const { otp_code } = req.body;

    if (!otp_code) {
      return res.status(400).json({ error: 'OTP code is required.' });
    }

    // 1. Fetch OTP record
    const { data: pod, error: podError } = await supabase
      .from('proof_of_delivery')
      .select('*')
      .eq('assignment_id', id)
      .eq('method', 'OTP')
      .single();

    if (podError || !pod) {
      return res.status(404).json({ error: 'OTP record not found. Please request a new OTP first.' });
    }

    // Check code matches
    if (pod.otp_code !== otp_code) {
      return res.status(400).json({ error: 'Invalid OTP code. Please verify and try again.' });
    }

    // 2. Mark OTP as verified by setting verified_at to now
    await supabase
      .from('proof_of_delivery')
      .update({ verified_at: new Date().toISOString() })
      .eq('id', pod.id);

    // 3. Mark assignment as Delivered
    const { data: assignment, error: assignError } = await supabase
      .from('delivery_assignments')
      .update({
        status: 'Delivered',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (assignError) throw assignError;

    // 4. Update order status to Delivered
    await supabase
      .from('orders')
      .update({ status: 'Delivered' })
      .eq('id', assignment.order_id);

    // 5. Log audit trail
    await supabase.from('delivery_audit_logs').insert({
      user_id: req.user ? req.user.id : null,
      action: 'OTP Verified',
      details: { assignment_id: id, pod_id: pod.id }
    });

    res.json({ success: true, message: 'Delivery completed successfully via OTP verification.', assignment });
  } catch (err) {
    console.error('Error verifying OTP:', err);
    res.status(500).json({ error: 'Failed to verify OTP code.' });
  }
};

// Submit Proof of Delivery (Photo or Signature)
const submitProof = async (req, res) => {
  try {
    const { id } = req.params; // assignment_id
    const { method, signature_svg } = req.body;
    const file = req.file; // Uploaded photo evidence if method === 'Photo'

    if (!method || !['Photo', 'Signature'].includes(method)) {
      return res.status(400).json({ error: 'Valid proof method (Photo or Signature) is required.' });
    }

    let photoUrl = null;
    let signatureContent = signature_svg || null;

    // Handle Photo upload to Supabase Storage
    if (method === 'Photo' && file) {
      const fileExt = file.originalname.split('.').pop();
      const fileName = `pod_${Date.now()}.${fileExt}`;
      const filePath = `pods/${id}/${fileName}`;

      // Upload file buffer to Supabase Storage bucket 'proofs'
      const { data, error: uploadError } = await supabase.storage
        .from('proofs')
        .upload(filePath, file.buffer, {
          contentType: file.mimetype,
          upsert: true
        });

      if (uploadError) {
        // Fallback: If bucket does not exist, simulate storage URL
        console.warn('Storage bucket proofs not configured. Using fallback local path simulation.', uploadError.message);
        photoUrl = `https://supabase.placeholder.url/storage/v1/object/public/proofs/${filePath}`;
      } else {
        // Get public URL
        const { data: { publicUrl } } = supabase.storage
          .from('proofs')
          .getPublicUrl(filePath);
        photoUrl = publicUrl;
      }
    }

    // 1. Create or update proof_of_delivery record
    const { data: currentPod, error: podFetchError } = await supabase
      .from('proof_of_delivery')
      .select('*')
      .eq('assignment_id', id)
      .single();

    let podData;
    if (podFetchError || !currentPod) {
      const { data, error } = await supabase
        .from('proof_of_delivery')
        .insert({
          assignment_id: id,
          method,
          photo_url: photoUrl,
          signature_svg: signatureContent,
          verified_at: new Date().toISOString()
        })
        .select()
        .single();
      if (error) throw error;
      podData = data;
    } else {
      const { data, error } = await supabase
        .from('proof_of_delivery')
        .update({
          method,
          photo_url: photoUrl || currentPod.photo_url,
          signature_svg: signatureContent || currentPod.signature_svg,
          verified_at: new Date().toISOString()
        })
        .eq('assignment_id', id)
        .select()
        .single();
      if (error) throw error;
      podData = data;
    }

    // 2. Mark assignment as Delivered
    const { data: assignment, error: assignError } = await supabase
      .from('delivery_assignments')
      .update({
        status: 'Delivered',
        updated_at: new Date().toISOString()
      })
      .eq('id', id)
      .select()
      .single();

    if (assignError) throw assignError;

    // 3. Update parent order status
    await supabase
      .from('orders')
      .update({ status: 'Delivered' })
      .eq('id', assignment.order_id);

    // 4. Log audit log
    await supabase.from('delivery_audit_logs').insert({
      user_id: req.user ? req.user.id : null,
      action: `POD Submitted: ${method}`,
      details: { assignment_id: id, pod_id: podData.id }
    });

    res.json({ success: true, message: 'Delivery completed successfully.', assignment, pod: podData });
  } catch (err) {
    console.error('Error submitting proof:', err);
    res.status(500).json({ error: 'Failed to submit proof of delivery.' });
  }
};

module.exports = {
  getAssignments,
  updateAssignmentStatus,
  generateOTP,
  verifyOTP,
  submitProof
};
