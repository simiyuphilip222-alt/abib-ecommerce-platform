// src/components/AdminLogin.js

import React, { useState } from "react";
import { supabase } from "../supabaseClient";

const AdminLogin = () => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [revenue, setRevenue] = useState(null);
  const [message, setMessage] = useState("");

  // Login function
  const handleLogin = async () => {
    setMessage("Logging in...");
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setMessage("Login error: " + error.message);
        return;
      }

      const token = data.session.access_token;
      localStorage.setItem("jwt_token", token);
      setMessage("Login successful ✅");

      // Call protected backend route
      fetchRevenue(token);
    } catch (err) {
      setMessage("Error: " + err.message);
    }
  };

  // Call backend revenue
  const fetchRevenue = async (token) => {
    setMessage("Fetching revenue...");
    try {
      const res = await fetch("http://localhost:5000/api/admin/revenue", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await res.json();

      if (res.ok) {
        setRevenue(result.totalRevenue);
        setMessage("Revenue fetched ✅");
      } else {
        setMessage("Error fetching revenue: " + result.message);
      }
    } catch (err) {
      setMessage("Error: " + err.message);
    }
  };

  return (
    <div style={{ maxWidth: 400, margin: "50px auto", textAlign: "center" }}>
      <h2>Admin Login</h2>
      <input
        type="email"
        placeholder="Email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />
      <input
        type="password"
        placeholder="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        style={{ width: "100%", padding: 8, marginBottom: 10 }}
      />
      <button onClick={handleLogin} style={{ padding: 10, width: "100%" }}>
        Login
      </button>

      {message && <p style={{ marginTop: 10 }}>{message}</p>}
      {revenue !== null && (
        <p style={{ marginTop: 10, fontWeight: "bold" }}>
          Total Revenue: ${revenue}
        </p>
      )}
    </div>
  );
};

export default AdminLogin;