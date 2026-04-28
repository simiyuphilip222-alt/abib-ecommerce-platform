import { supabase } from "./supabaseClient";

async function login(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    console.error("Login error:", error.message);
    return null;
  }

  // JWT token
  const token = data.session.access_token;
  console.log("JWT Token:", token);
  return token;
}