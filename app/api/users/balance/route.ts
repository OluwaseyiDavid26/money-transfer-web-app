import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import jwt from "jsonwebtoken";

export async function GET(req: Request) {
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

    const result = await pool.query(
      `SELECT COALESCE(SUM(
        CASE
          WHEN type = 'deposit' THEN amount
          WHEN type = 'transfer' AND recipient_id = $1 THEN amount
          WHEN type = 'withdrawal' OR (type = 'transfer' AND user_id = $1) THEN -amount
          ELSE 0
        END
      ),0) AS balance FROM transactions WHERE user_id = $1 OR recipient_id = $1`,
      [userId]
    );

    return NextResponse.json({
      success: true,
      balance: result.rows[0].balance,
    });
  } catch (err: any) {
    console.error("Balance fetch error:", err);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}
