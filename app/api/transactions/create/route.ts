import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import jwt from "jsonwebtoken";

export async function POST(req: Request) {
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

    const { type, amount, recipient_id } = await req.json();

    if (!type || !amount) {
      return NextResponse.json(
        { success: false, message: "Missing transaction data" },
        { status: 400 }
      );
    }

    await client.query("BEGIN");

    let message = "";
    let title = "";
    let status = "success";

    // ✅ Deposit
    if (type === "deposit") {
      await client.query(
        `UPDATE users SET balance = balance + $1 WHERE id = $2`,
        [amount, userId]
      );
      message = `Deposit of ₦${amount} successful.`;
      title = "Deposit Successful";
    }

    // ✅ Withdrawal
    else if (type === "withdrawal") {
      const { rows } = await client.query(
        `SELECT balance FROM users WHERE id = $1`,
        [userId]
      );
      const balance = rows[0].balance;

      if (balance < amount) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Insufficient balance" },
          { status: 400 }
        );
      }

      await client.query(
        `UPDATE users SET balance = balance - $1 WHERE id = $2`,
        [amount, userId]
      );
      message = `Withdrawal of ₦${amount} processed successfully.`;
      title = "Withdrawal Successful";
    }

    // ✅ Transfer
    else if (type === "transfer") {
      if (!recipient_id) {
        return NextResponse.json(
          { success: false, message: "Recipient ID required for transfer" },
          { status: 400 }
        );
      }

      const { rows } = await client.query(
        `SELECT balance FROM users WHERE id = $1`,
        [userId]
      );
      const balance = rows[0].balance;

      if (balance < amount) {
        await client.query("ROLLBACK");
        return NextResponse.json(
          { success: false, message: "Insufficient balance" },
          { status: 400 }
        );
      }

      await client.query(
        `UPDATE users SET balance = balance - $1 WHERE id = $2`,
        [amount, userId]
      );
      await client.query(
        `UPDATE users SET balance = balance + $1 WHERE id = $2`,
        [amount, recipient_id]
      );

      message = `Transfer of ₦${amount} sent to user ${recipient_id}.`;
      title = "Transfer Successful";

      // Add notification for recipient too
      await client.query(
        `INSERT INTO notifications (user_id, title, message, type)
         VALUES ($1, $2, $3, $4)`,
        [
          recipient_id,
          "Transfer Received",
          `You received ₦${amount} from user ${userId}.`,
          "transfer",
        ]
      );
    } else {
      return NextResponse.json(
        { success: false, message: "Invalid transaction type" },
        { status: 400 }
      );
    }

    // ✅ Record transaction
    const result = await client.query(
      `INSERT INTO transactions (user_id, type, amount, recipient_id, status)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, type, amount, recipient_id || null, status]
    );

    // ✅ Add user notification
    await client.query(
      `INSERT INTO notifications (user_id, title, message, type)
       VALUES ($1, $2, $3, $4)`,
      [userId, title, message, type]
    );

    // ✅ Fetch new balance
    const updatedBalance = await client.query(
      `SELECT balance FROM users WHERE id = $1`,
      [userId]
    );

    await client.query("COMMIT");

    return NextResponse.json({
      success: true,
      message,
      newBalance: updatedBalance.rows[0].balance,
      transaction: result.rows[0],
    });
  } catch (err: any) {
    await client.query("ROLLBACK");
    console.error("Transaction error:", err.message);
    return NextResponse.json(
      { success: false, message: err.message },
      { status: 500 }
    );
  } finally {
    client.release();
  }
}
