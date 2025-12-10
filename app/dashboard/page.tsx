"use client";

import { useEffect, useState } from "react";

export default function DashboardPage() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem("token"); // ✅ stored during login
        if (!token) {
          setError("No token found — please log in again.");
          setLoading(false);
          return;
        }

        const res = await fetch("/api/users/profile", {
          headers: {
            Authorization: `Bearer ${token}`, // ✅ required header
          },
        });

        const data = await res.json();
        if (!data.success) {
          throw new Error(data.message);
        }

        setUser(data.user);
      } catch (err: any) {
        console.error("Dashboard fetch error:", err.message);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  if (loading) return <p>Loading dashboard...</p>;
  if (error) return <p style={{ color: "red" }}>Error: {error}</p>;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold">Welcome, {user.full_name}</h1>
      <p className="text-lg mt-2">
        Available Balance: ₦{user.balance?.toLocaleString()}
      </p>
    </div>
  );
}
