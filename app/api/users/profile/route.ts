import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import jwt from "jsonwebtoken";

export async function GET(req: Request) {
  const client = await pool.connect();
  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, message: "No token provided" },
        { status: 401 }
      );
    }

    const token = authHeader.split(" ")[1];
    const decoded: any = jwt.verify(token, process.env.JWT_SECRET!);
    const userId = decoded.id;

    // ✅ Fetch user info (correct column names)
    const userRes = await client.query(
      `SELECT id, full_name, email, balance, created_at 
       FROM users 
       WHERE id = $1`,
      [userId]
    );

    if (userRes.rowCount === 0) {
      return NextResponse.json(
        { success: false, message: "User not found" },
        { status: 404 }
      );
    }

    const user = userRes.rows[0];

    // ✅ Fetch latest 5 transactions
    const txRes = await client.query(
      `SELECT id, type, amount, recipient_id, status, created_at
       FROM transactions
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [userId]
    );

    // ✅ Fetch latest 5 notifications
    const notifRes = await client.query(
      `SELECT id, title, message, type, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [userId]
    );

    return NextResponse.json({
      success: true,
      user,
      transactions: txRes.rows,
      notifications: notifRes.rows,
    });
  } catch (err: any) {
    console.error("Profile error:", err.message);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
