import { NextResponse } from "next/server";
import { pool } from "@/lib/db"; // We'll use the pool from db.ts

export async function GET() {
  try {
    const result = await pool.query("SELECT NOW()");
    return NextResponse.json({
      success: true,
      time: result.rows[0].now,
    });
  } catch (error: any) {
    console.error("DB connection error:", error);
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 }
    );
  }
}
