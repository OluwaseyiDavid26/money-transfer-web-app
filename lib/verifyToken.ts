import jwt from "jsonwebtoken";
import { NextResponse } from "next/server";

export function verifyToken(req: Request) {
  try {
    // 1️⃣ Try to read token from "Authorization" header (Bearer ...)
    const authHeader = req.headers.get("authorization");
    let token = null;

    if (authHeader && authHeader.startsWith("Bearer ")) {
      token = authHeader.split(" ")[1];
    } else {
      // 2️⃣ Or from cookies (optional if you’re storing it there)
      const cookieHeader = req.headers.get("cookie");
      if (cookieHeader) {
        const match = cookieHeader.match(/token=([^;]+)/);
        if (match) token = match[1];
      }
    }

    if (!token) {
      return { error: "No token provided" };
    }

    // 3️⃣ Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET!);
    return { decoded };
  } catch (err: any) {
    console.error("verifyToken error:", err.message);
    return { error: "Invalid or expired token" };
  }
}
