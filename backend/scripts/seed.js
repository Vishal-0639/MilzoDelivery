const { supabase } = require('../config/supabaseClient');
require('dotenv').config();

const SEED_AGENT_EMAIL = 'agent@milzo.com';
const SEED_AGENT_PASSWORD = 'Password123';

async function seed() {
  console.log('Starting seed operations...');

  try {
    // 1. Create agent user in Supabase Auth via Admin API
    console.log(`Checking if seed user ${SEED_AGENT_EMAIL} exists...`);
    const { data: usersData, error: listError } = await supabase.auth.admin.listUsers();
    if (listError) throw listError;

    let authUser = usersData.users.find(u => u.email === SEED_AGENT_EMAIL);

    if (!authUser) {
      console.log(`Creating user ${SEED_AGENT_EMAIL} in Supabase Auth...`);
      const { data: newUser, error: createError } = await supabase.auth.admin.createUser({
        email: SEED_AGENT_EMAIL,
        password: SEED_AGENT_PASSWORD,
        email_confirm: true,
        user_metadata: { role: 'delivery_agent', name: 'Rajesh Kumar' }
      });

      if (createError) throw createError;
      authUser = newUser.user;
      console.log(`Successfully created Auth user with ID: ${authUser.id}`);
    } else {
      console.log(`Auth user ${SEED_AGENT_EMAIL} already exists (ID: ${authUser.id})`);
    }

    // 2. Create agent profile in public.delivery_agents
    console.log('Ensuring delivery agent profile exists in public.delivery_agents...');
    const { data: agentProfile, error: profileFetchError } = await supabase
      .from('delivery_agents')
      .select('*')
      .eq('id', authUser.id)
      .maybeSingle();

    if (profileFetchError) throw profileFetchError;

    let agentId = authUser.id;
    if (!agentProfile) {
      const { error: insertError } = await supabase
        .from('delivery_agents')
        .insert({
          id: agentId,
          name: 'Rajesh Kumar',
          phone: '+91 98765 43210',
          vehicle_details: 'TVS King (TN-01-AB-1234)',
          assigned_zone: 'Adyar, Chennai',
          availability: 'On Duty',
          profile_photo_url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&q=80&w=256'
        });

      if (insertError) throw insertError;
      console.log('Inserted agent profile successfully.');
    } else {
      console.log('Agent profile already exists.');
    }

    // 3. Clear previous assignments to avoid duplicate constraints
    console.log('Clearing old assignments and sample data...');
    // Fetch order IDs that we created earlier if any
    const { data: oldAssignments } = await supabase
      .from('delivery_assignments')
      .select('order_id')
      .eq('agent_id', agentId);
    
    if (oldAssignments && oldAssignments.length > 0) {
      const orderIds = oldAssignments.map(a => a.order_id);
      await supabase.from('delivery_assignments').delete().eq('agent_id', agentId);
      await supabase.from('orders').delete().in('id', orderIds);
    }

    // 4. Create sample orders in public.orders
    console.log('Inserting seed orders...');
    const ordersToCreate = [
      {
        customer_name: 'Anand Viswanathan',
        phone_number: '+91 94440 12345',
        delivery_address: 'Flat 4B, Ceebros Heights, Adyar, Chennai - 600020',
        product_details: 'A2 Desi Cow Milk (Pasteurized)',
        quantity: 2,
        status: 'Pending'
      },
      {
        customer_name: 'Meera Krishnan',
        phone_number: '+91 98401 23456',
        delivery_address: '12, Kasturibai Nagar 3rd Main Rd, Adyar, Chennai - 600020',
        product_details: 'Full Cream Buffalo Milk',
        quantity: 1,
        status: 'Pending'
      },
      {
        customer_name: 'Dr. Suresh Ram',
        phone_number: '+91 99620 98765',
        delivery_address: '25/2, Gandhi Nagar 1st Cross St, Adyar, Chennai - 600020',
        product_details: 'Organic Butter (Salted)',
        quantity: 1,
        status: 'Pending'
      },
      {
        customer_name: 'Srinivasan Iyer',
        phone_number: '+91 97909 54321',
        delivery_address: '18, Shastri Nagar 2nd Ave, Adyar, Chennai - 600020',
        product_details: 'A2 Desi Cow Milk (Pasteurized)',
        quantity: 3,
        status: 'Pending'
      }
    ];

    const { data: createdOrders, error: ordersError } = await supabase
      .from('orders')
      .insert(ordersToCreate)
      .select();

    if (ordersError) throw ordersError;
    console.log(`Created ${createdOrders.length} sample orders.`);

    // 5. Create delivery assignments mapping orders to the agent
    console.log('Assigning orders to agent...');
    const assignmentsToCreate = createdOrders.map((order, idx) => {
      // Assign first 3 to morning and last 1 to evening
      const slot = idx < 3 ? 'Morning' : 'Evening';
      return {
        order_id: order.id,
        agent_id: agentId,
        delivery_slot: slot,
        status: 'Assigned'
      };
    });

    const { data: createdAssignments, error: assignError } = await supabase
      .from('delivery_assignments')
      .insert(assignmentsToCreate)
      .select();

    if (assignError) throw assignError;
    console.log(`Created ${createdAssignments.length} delivery assignments.`);

    // 6. Create seed notifications for the agent
    console.log('Sending seed notifications...');
    await supabase.from('delivery_notifications').delete().eq('agent_id', agentId);
    const notificationsToCreate = [
      {
        agent_id: agentId,
        title: 'New Assignments Received',
        message: 'You have been assigned 4 deliveries for today.',
        type: 'assignment',
        is_read: false
      },
      {
        agent_id: agentId,
        title: 'Admin Announcement',
        message: 'Rain warning today evening. Please carry protective cover bags for milk packets.',
        type: 'announcement',
        is_read: false
      }
    ];

    await supabase.from('delivery_notifications').insert(notificationsToCreate);
    console.log('Created seed notifications.');

    console.log('*** Seeding completed successfully ***');
    console.log(`You can now log in with Email: ${SEED_AGENT_EMAIL} and Password: ${SEED_AGENT_PASSWORD}`);
  } catch (err) {
    console.error('Seeding failed:', err.message || err);
  }
}

seed();
