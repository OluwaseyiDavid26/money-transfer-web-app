// import { NextResponse } from "next/server";
// import { pool } from "@/lib/db";
// import bcrypt from "bcryptjs";

// export async function POST(req: Request) {
//   try {
//     const { email, otp, newPassword } = await req.json();

//     if (!email || !otp || !newPassword) {
//       return NextResponse.json(
//         {
//           success: false,
//           message: "Email, OTP, and new password are required",
//         },
//         { status: 400 }
//       );
//     }

//     // Verify OTP and expiry
//     const result = await pool.query(
//       "SELECT * FROM users WHERE email=$1 AND reset_token=$2 AND reset_token_expires > NOW()",
//       [email, otp]
//     );

//     if (result.rows.length === 0) {
//       return NextResponse.json(
//         { success: false, message: "Invalid or expired OTP." },
//         { status: 400 }
//       );
//     }

//     const hashedPassword = await bcrypt.hash(newPassword, 10);

//     await pool.query(
//       "UPDATE users SET password=$1, reset_token=NULL, reset_token_expires=NULL WHERE email=$2",
//       [hashedPassword, email]
//     );

//     return NextResponse.json({
//       success: true,
//       message: "Password reset successful. You can now log in.",
//     });
//   } catch (err: any) {
//     console.error("Reset Password Error:", err);
//     return NextResponse.json(
//       { success: false, message: "Server error during password reset." },
//       { status: 500 }
//     );
//   }
// }

import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import bcrypt from "bcryptjs";

export async function POST(req: Request) {
  try {
    const { email, otp, newPassword } = await req.json();

    if (!email || !otp || !newPassword) {
      return NextResponse.json(
        {
          success: false,
          message: "Email, OTP, and new password are required",
        },
        { status: 400 }
      );
    }

    // Validate password length
    if (newPassword.length < 6) {
      return NextResponse.json(
        {
          success: false,
          message: "Password must be at least 6 characters",
        },
        { status: 400 }
      );
    }

    // Query user with OTP - using CURRENT_TIMESTAMP instead of NOW() for consistency
    const result = await pool.query(
      `SELECT * FROM users 
       WHERE email = $1 
       AND reset_token = $2 
       AND reset_token_expires > CURRENT_TIMESTAMP`,
      [email, otp]
    );

    console.log("Reset attempt for:", email);
    console.log("OTP provided:", otp);
    console.log("User found:", result.rows.length > 0);

    if (result.rows.length === 0) {
      // Let's check if the user exists and what their token status is
      const debugResult = await pool.query(
        `SELECT 
          email,
          reset_token,
          reset_token_expires,
          CURRENT_TIMESTAMP as current_time,
          CASE 
            WHEN reset_token_expires > CURRENT_TIMESTAMP THEN 'valid'
            ELSE 'expired'
          END as token_status
         FROM users 
         WHERE email = $1`,
        [email]
      );

      if (debugResult.rows.length > 0) {
        const userData = debugResult.rows[0];
        console.log("Debug info:", {
          storedToken: userData.reset_token,
          providedToken: otp,
          expiresAt: userData.reset_token_expires,
          currentTime: userData.current_time,
          status: userData.token_status,
        });

        if (userData.reset_token !== otp) {
          return NextResponse.json(
            { success: false, message: "Invalid OTP code." },
            { status: 400 }
          );
        }

        if (userData.token_status === "expired") {
          return NextResponse.json(
            {
              success: false,
              message: "OTP has expired. Please request a new one.",
            },
            { status: 400 }
          );
        }
      }

      return NextResponse.json(
        { success: false, message: "Invalid or expired OTP." },
        { status: 400 }
      );
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // Update password and clear reset token
    await pool.query(
      `UPDATE users 
       SET password = $1, 
           reset_token = NULL, 
           reset_token_expires = NULL 
       WHERE email = $2`,
      [hashedPassword, email]
    );

    console.log("✅ Password reset successful for:", email);

    return NextResponse.json({
      success: true,
      message: "Password reset successful. You can now log in.",
    });
  } catch (err: any) {
    console.error("Reset Password Error:", err);

    return NextResponse.json(
      {
        success: false,
        message: "Server error during password reset.",
        error: process.env.NODE_ENV === "development" ? err.message : undefined,
      },
      { status: 500 }
    );
  }
}
