import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { pool } from "@/lib/db";
import nodemailer from "nodemailer";

export async function POST(req: Request) {
  const client = await pool.connect();
  try {
    const { name, email, password } = await req.json();

    if (!name || !email || !password) {
      return NextResponse.json(
        { success: false, message: "All fields required" },
        { status: 400 }
      );
    }

    // ✅ Check if user already exists
    const existing = await client.query(
      "SELECT * FROM users WHERE email = $1",
      [email]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { success: false, message: "User already exists" },
        { status: 400 }
      );
    }

    const hashed = await bcrypt.hash(password, 10);
    const otp = Math.floor(100000 + Math.random() * 900000).toString();

    await client.query("BEGIN");

    // ✅ Step 1 — Create user (start with ₦0)
    const result = await client.query(
      `INSERT INTO users (full_name, email, password_hash, otp, is_verified, balance)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, full_name, email, balance`,
      [name, email, hashed, otp, false, 0]
    );

    const user = result.rows[0];

    // ✅ Step 2 — Credit ₦1000 welcome bonus
    await client.query(
      `UPDATE users SET balance = balance + 1000 WHERE id = $1`,
      [user.id]
    );

    // ✅ Step 3 — Save welcome transaction
    await client.query(
      `INSERT INTO transactions (user_id, type, amount, status)
       VALUES ($1, $2, $3, $4)`,
      [user.id, "deposit", 1000, "success"]
    );

    // ✅ Step 4 — Create welcome notification
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, $4)`,
      [
        user.id,
        "Welcome Bonus",
        "₦1000 has been credited to your account as a welcome bonus!",
        "credit",
      ]
    );

    // ✅ Step 5 — Send OTP email
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: true,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });

    await transporter.sendMail({
      from: `"Money Transfer App" <${process.env.SMTP_USER}>`,
      to: email,
      subject: "Your OTP Code",
      html: `<p>Your verification code is <b>${otp}</b></p>`,
    });

    await client.query("COMMIT");

    // ✅ Step 6 — Fetch updated user with the ₦1000 bonus
    const updatedUser = (
      await client.query(
        "SELECT id, full_name, email, balance FROM users WHERE id = $1",
        [user.id]
      )
    ).rows[0];

    // ✅ Move the console.log HERE instead
    console.log("✅ New user inserted:", updatedUser);

    // ✅ Return the updated user
    return NextResponse.json({
      success: true,
      message: "User registered successfully. Check your email for OTP.",
      user: updatedUser,
    });
  } catch (err: any) {
    await client.query("ROLLBACK");
    console.error("❌ Register error:", err.message);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
