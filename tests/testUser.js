require('dotenv').config();
const supabase = require('../supabaseClient');

async function run() {
  try {
    const { data: users, error } = await supabase.from('users').select('*').limit(1);
    if (error) throw new Error('Supabase error: ' + error.message);
    if (!users || users.length === 0) throw new Error('No users found in Supabase');

    const user = users[0];
    console.log('First user ID:', user.id);
    console.log('First user email:', user.email);
    console.log('Created at:', user.created_at);
  } catch (err) {
    console.error('Test failed:', err);
  }
}

run();