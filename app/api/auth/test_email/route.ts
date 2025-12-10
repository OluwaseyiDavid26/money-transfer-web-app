import nodemailer from "nodemailer";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    // Create transporter
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT),
      secure: true, // true for port 465
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    // Send mail
    const info = await transporter.sendMail({
      from: `"Money Transfer App" <${process.env.SMTP_USER}>`,
      to: process.env.SMTP_USER, // send to yourself
      subject: "✅ SMTP Test Successful!",
      text: "Hello! Your Gmail SMTP configuration works perfectly 🚀",
    });

    console.log("Email sent:", info.messageId);

    return NextResponse.json({ success: true, messageId: info.messageId });
  } catch (err: any) {
    console.error("❌ Error sending email:", err.message);
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 }
    );
  }
}
