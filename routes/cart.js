import { supabase } from './supabaseClient';

async function captureOrder(orderID, items) {
  try {
    const session = supabase.auth.session();
    if (!session?.access_token) throw new Error('User not logged in');

    const token = session.access_token;

    const response = await fetch('/api/capture-order', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        orderID,
        items
      })
    });

    const data = await response.json();

    if (!response.ok) {
      console.error('Error capturing order:', data);
      return data;
    }

    console.log('Order captured successfully:', data);
    return data;

  } catch (err) {
    console.error('Failed to capture order:', err);
    return { error: err.message };
  }
}