const { supabase } = require('../config/supabaseClient');

const verifyToken = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' });
  }

  const token = authHeader.split(' ')[1];

  try {
    // 1. Verify token with Supabase Auth
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ error: 'Invalid token or session expired', details: error?.message });
    }

    // Attach user information to request
    req.user = user;

    // 2. Query delivery_agents table to check if this user is a registered delivery agent
    const { data: agent, error: agentError } = await supabase
      .from('delivery_agents')
      .select('*')
      .eq('id', user.id)
      .single();

    if (agentError || !agent) {
      // Check if user has an admin role in user_metadata or app_metadata
      const role = user.app_metadata?.role || user.user_metadata?.role;
      const isAdmin = role === 'admin' || role === 'super_admin';
      
      if (isAdmin) {
        req.agent = null;
        req.isAdmin = true;
        return next();
      }
      
      return res.status(403).json({ error: 'Access denied: User is not a registered delivery agent.' });
    }

    req.agent = agent;
    req.isAdmin = false;
    next();
  } catch (err) {
    console.error('Authentication middleware error:', err);
    return res.status(500).json({ error: 'Internal server error during authentication.' });
  }
};

module.exports = { verifyToken };
