const supabase = require('./supabaseClient');

async function insertOrder(totalAmount = 100, status = 'pending') {
  const { data, error } = await supabase
    .from('orders')
    .insert({
      user_id: 'ca406cdc-bacb-4f3f-808f-92d2d0f196f4', // current test user
      total_amount: totalAmount,
      status: status
    });

  if (error) console.error('Error inserting order:', error);
  else console.log('Order inserted successfully:', data);
}

// Call the function to test
insertOrder(150, 'pending');