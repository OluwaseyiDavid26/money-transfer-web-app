import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import jwt from "jsonwebtoken";

export async function POST(req: Request) {
  try {
    const { refreshToken } = await req.json();

    if (!refreshToken) {
      return NextResponse.json(
        { success: false, message: "Refresh token required" },
        { status: 400 }
      );
    }

    // ✅ Find user with this refresh token
    const userRes = await pool.query(
      "SELECT * FROM users WHERE refresh_token = $1",
      [refreshToken]
    );
    const user = userRes.rows[0];

    if (!user) {
      return NextResponse.json(
        { success: false, message: "Invalid refresh token" },
        { status: 403 }
      );
    }

    // ✅ Verify refresh token
    try {
      jwt.verify(refreshToken, process.env.JWT_SECRET as string);
    } catch (err) {
      return NextResponse.json(
        { success: false, message: "Expired or invalid refresh token" },
        { status: 403 }
      );
    }

    // ✅ Generate new access token
    const accessToken = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET as string,
      { expiresIn: "15m" }
    );

    // Optional: rotate refresh token
    const newRefreshToken = jwt.sign(
      { id: user.id, email: user.email },
      process.env.JWT_SECRET as string,
      { expiresIn: "7d" }
    );

    await pool.query("UPDATE users SET refresh_token=$1 WHERE id=$2", [
      newRefreshToken,
      user.id,
    ]);

    return NextResponse.json({
      success: true,
      accessToken,
      refreshToken: newRefreshToken,
    });
  } catch (err: any) {
    console.error("Refresh token error:", err);
    return NextResponse.json(
      { success: false, message: "Server error during token refresh." },
      { status: 500 }
    );
  }
}
