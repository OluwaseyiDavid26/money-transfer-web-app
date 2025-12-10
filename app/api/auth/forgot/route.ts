// import { NextResponse } from "next/server";
// import { pool } from "@/lib/db";
// import nodemailer from "nodemailer";

// const transporter = nodemailer.createTransport({
//   host: process.env.SMTP_HOST,
//   port: Number(process.env.SMTP_PORT),
//   secure: true,
//   auth: {
//     user: process.env.SMTP_USER,
//     pass: process.env.SMTP_PASS,
//   },
// });

// function generateOtp() {
//   const otp = Math.floor(100000 + Math.random() * 900000).toString();
//   const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 min expiry
//   return { otp, expires };
// }

// export async function POST(req: Request) {
//   try {
//     const { email } = await req.json();
//     if (!email)
//       return NextResponse.json(
//         { success: false, message: "Email is required" },
//         { status: 400 }
//       );

//     const userRes = await pool.query("SELECT * FROM users WHERE email = $1", [
//       email,
//     ]);
//     const user = userRes.rows[0];
//     if (!user)
//       return NextResponse.json(
//         { success: false, message: "No account with that email" },
//         { status: 404 }
//       );

//     const { otp, expires } = generateOtp();

//     await pool.query(
//       "UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE email = $3",
//       [otp, expires, email]
//     );

//     await transporter.sendMail({
//       from: `"Overpay Support" <${process.env.SMTP_USER}>`,
//       to: email,
//       subject: "Your Overpay Password Reset Code",
//       html: `
//         <h3>Password Reset Request</h3>
//         <p>Your password reset code is:</p>
//         <h2>${otp}</h2>
//         <p>This code will expire in 10 minutes.</p>
//       `,
//     });

//     return NextResponse.json({
//       success: true,
//       message: "Password reset code sent to your email.",
//     });
//   } catch (err: any) {
//     console.error("Forgot Password Error:", err);
//     return NextResponse.json(
//       { success: false, message: "Server error." },
//       { status: 500 }
//     );
//   }
// }

import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import nodemailer from "nodemailer";

function generateOtp() {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  return otp;
}

export async function POST(req: Request) {
  try {
    const { email } = await req.json();

    if (!email) {
      return NextResponse.json(
        { success: false, message: "Email is required" },
        { status: 400 }
      );
    }

    // Check if user exists
    const userRes = await pool.query(
      "SELECT email FROM users WHERE email = $1",
      [email]
    );

    if (userRes.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: "No account with that email" },
        { status: 404 }
      );
    }

    // Generate OTP
    const otp = generateOtp();

    // Save to database using PostgreSQL's INTERVAL for timezone-safe expiry
    // This adds 10 minutes to the current database time
    await pool.query(
      `UPDATE users 
       SET reset_token = $1, 
           reset_token_expires = CURRENT_TIMESTAMP + INTERVAL '10 minutes'
       WHERE email = $2`,
      [otp, email]
    );

    // Verify the token was saved correctly
    const verifyResult = await pool.query(
      `SELECT reset_token, reset_token_expires, CURRENT_TIMESTAMP as current_time
       FROM users WHERE email = $1`,
      [email]
    );

    console.log("OTP saved:", {
      email,
      otp: verifyResult.rows[0].reset_token,
      expiresAt: verifyResult.rows[0].reset_token_expires,
      currentTime: verifyResult.rows[0].current_time,
    });

    // Configure email transporter
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: process.env.SMTP_PORT === "465",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    // Send email
    await transporter.sendMail({
      from: `"Overpay Support" <${process.env.SMTP_USER}>`,
      to: email,
      subject: "Your Overpay Password Reset Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
          <h2 style="color: #333;">Password Reset Request</h2>
          <p>You requested to reset your password. Use the code below:</p>
          <div style="background: #f4f4f4; padding: 20px; text-align: center; margin: 20px 0; border-radius: 8px;">
            <h1 style="color: #2563eb; letter-spacing: 5px; margin: 0; font-size: 32px;">${otp}</h1>
          </div>
          <p style="color: #666;">This code will expire in 10 minutes.</p>
          <p style="color: #999; font-size: 12px; margin-top: 30px;">
            If you didn't request this, please ignore this email.
          </p>
        </div>
      `,
    });

    console.log("✅ Reset email sent to:", email);

    return NextResponse.json({
      success: true,
      message: "Password reset code sent to your email.",
    });
  } catch (err: any) {
    console.error("Forgot Password Error:", err);

    return NextResponse.json(
      {
        success: false,
        message: "Server error. Please try again later.",
      },
      { status: 500 }
    );
  }
}
