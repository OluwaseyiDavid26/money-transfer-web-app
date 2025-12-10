"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type FormState = {
  name?: string;
  email: string;
  password: string;
  otp?: string;
  newPassword?: string;
};

type Stage = "login" | "signup" | "otp" | "forgot" | "reset";

export default function AuthPage() {
  const [stage, setStage] = useState<Stage>("login");
  const [form, setForm] = useState<FormState>({
    name: "",
    email: "",
    password: "",
    otp: "",
    newPassword: "",
  });
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage(null);

    try {
      let res: Response;
      let data: any;

      // ✅ LOGIN FLOW UPDATED
      if (stage === "login") {
        res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: form.email, password: form.password }),
        });

        data = await res.json();

        if (data.success) {
          localStorage.setItem("token", data.token);

          // localStorage.setItem("token", data.accessToken);
          localStorage.setItem("user", JSON.stringify(data.user));
          setMessage("Logged in successfully!");
          window.location.href = "/dashboard";
        } else {
          setMessage(data.message || "Invalid credentials.");
        }
      }

      // ✅ SIGNUP FLOW
      else if (stage === "signup") {
        res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        });
        data = await res.json();

        if (!data.success) setMessage(data.message || "Registration failed.");
        else {
          setMessage("OTP sent to your email. Please verify.");
          setStage("otp");
        }
      }

      // ✅ OTP VERIFICATION
      else if (stage === "otp") {
        res = await fetch("/api/auth/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: form.email, otp: form.otp }),
        });
        data = await res.json();

        if (!data.success)
          setMessage(data.message || "OTP verification failed.");
        else {
          localStorage.setItem("token", data.token || "");
          setMessage("Email verified! Redirecting...");
          window.location.href = "/dashboard";
        }
      }

      // ✅ FORGOT PASSWORD
      else if (stage === "forgot") {
        res = await fetch("/api/auth/forgot", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: form.email }),
        });
        data = await res.json();

        if (!data.success)
          setMessage(data.message || "Failed to send reset code.");
        else {
          setMessage("OTP sent to your email. Check your inbox.");
          setStage("reset");
        }
      }

      // ✅ RESET PASSWORD
      else if (stage === "reset") {
        res = await fetch("/api/auth/reset", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: form.email,
            otp: form.otp,
            newPassword: form.newPassword,
          }),
        });
        data = await res.json();

        setMessage(data.message || "Password reset request completed.");
        if (data.success) {
          setTimeout(() => {
            setStage("login");
            setForm({
              email: form.email,
              password: "",
              otp: "",
              newPassword: "",
            });
          }, 1500);
        }
      }
    } catch (err) {
      console.error("Error details:", err);
      setMessage(
        err instanceof Error ? err.message : "Server error. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900 p-4">
      <div className="bg-white p-8 rounded-2xl shadow-2xl w-full max-w-md">
        <h2 className="text-3xl font-bold mb-6 text-center text-gray-800">
          {stage === "login"
            ? "Welcome Back"
            : stage === "signup"
            ? "Create Account"
            : stage === "otp"
            ? "Verify Email"
            : stage === "forgot"
            ? "Forgot Password"
            : "Reset Password"}
        </h2>

        {message && (
          <div
            className={`mb-4 p-3 rounded-lg text-center text-sm font-medium ${
              message.toLowerCase().includes("success") ||
              message.toLowerCase().includes("sent")
                ? "bg-green-100 text-green-800 border border-green-200"
                : "bg-red-100 text-red-800 border border-red-200"
            }`}
          >
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {stage === "signup" && (
            <div>
              <label className="block mb-2 font-medium text-gray-700">
                Full Name
              </label>
              <input
                type="text"
                name="name"
                value={form.name}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="John Doe"
                required
              />
            </div>
          )}

          {(stage === "login" ||
            stage === "signup" ||
            stage === "forgot" ||
            stage === "reset") && (
            <div>
              <label className="block mb-2 font-medium text-gray-700">
                Email Address
              </label>
              <input
                type="email"
                name="email"
                value={form.email}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="you@example.com"
                required
              />
            </div>
          )}

          {(stage === "login" || stage === "signup") && (
            <div>
              <label className="block mb-2 font-medium text-gray-700">
                Password
              </label>
              <input
                type="password"
                name="password"
                value={form.password}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="••••••••"
                required
              />
            </div>
          )}

          {stage === "otp" && (
            <div>
              <label className="block mb-2 font-medium text-gray-700">
                Verification Code
              </label>
              <input
                type="text"
                name="otp"
                value={form.otp}
                onChange={handleChange}
                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-center text-2xl tracking-widest font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="000000"
                maxLength={6}
                required
              />
            </div>
          )}

          {stage === "reset" && (
            <>
              <div>
                <label className="block mb-2 font-medium text-gray-700">
                  Verification Code
                </label>
                <input
                  type="text"
                  name="otp"
                  value={form.otp}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-center text-2xl tracking-widest font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  placeholder="000000"
                  maxLength={6}
                  required
                />
              </div>
              <div>
                <label className="block mb-2 font-medium text-gray-700">
                  New Password
                </label>
                <input
                  type="password"
                  name="newPassword"
                  value={form.newPassword}
                  onChange={handleChange}
                  className="w-full border border-gray-300 rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                  placeholder="••••••••"
                  minLength={6}
                  required
                />
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed mt-6"
          >
            {loading
              ? "Processing..."
              : stage === "login"
              ? "Sign In"
              : stage === "signup"
              ? "Create Account"
              : stage === "otp"
              ? "Verify Email"
              : stage === "forgot"
              ? "Send Reset Code"
              : "Reset Password"}
          </button>
        </form>

        <div className="mt-6 text-center space-y-3">
          {stage === "login" && (
            <>
              <button
                type="button"
                className="text-blue-600 font-medium hover:underline block w-full"
                onClick={() => {
                  setStage("signup");
                  setMessage(null);
                }}
              >
                Don't have an account? Sign up
              </button>
              <button
                type="button"
                className="text-gray-600 hover:text-gray-800 hover:underline block w-full text-sm"
                onClick={() => {
                  setStage("forgot");
                  setMessage(null);
                }}
              >
                Forgot your password?
              </button>
            </>
          )}

          {stage === "signup" && (
            <button
              type="button"
              className="text-blue-600 font-medium hover:underline block w-full"
              onClick={() => {
                setStage("login");
                setMessage(null);
              }}
            >
              Already have an account? Sign in
            </button>
          )}

          {(stage === "reset" || stage === "forgot" || stage === "otp") && (
            <button
              type="button"
              className="text-gray-600 hover:text-gray-800 hover:underline block w-full text-sm"
              onClick={() => {
                setStage("login");
                setMessage(null);
              }}
            >
              ← Back to login
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
