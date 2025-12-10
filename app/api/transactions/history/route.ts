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

    // Extract search params (for filtering)
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type"); // deposit, withdrawal, transfer

    let query = `SELECT * FROM transactions WHERE user_id = $1`;
    const values: any[] = [userId];

    if (type) {
      query += ` AND type = $2`;
      values.push(type);
    }

    query += ` ORDER BY created_at DESC`;

    const result = await pool.query(query, values);

    return NextResponse.json({
      success: true,
      count: result.rowCount,
      transactions: result.rows,
    });
  } catch (err: any) {
    console.error("Fetch History Error:", err.message);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  }
}
