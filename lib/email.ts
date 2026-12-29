import nodemailer from "nodemailer";
import { EMAIL_COLORS } from "@/lib/brand";

function createTransport() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 587),
    secure: false,
    auth: {
      user: process.env.SMTP_USERNAME,
      pass: process.env.SMTP_PASSWORD,
    },
  });
}

export async function sendEmail({
  to,
  subject,
  html,
  text,
}: {
  to: string;
  subject: string;
  html: string;
  text: string;
}) {
  const transporter = createTransport();
  await transporter.sendMail({
    from: `"Outlay" <${process.env.SMTP_USERNAME}>`,
    to,
    subject,
    html,
    text,
    headers: {
      "X-Priority": "1",
      "X-Mailer": "Outlay App",
    },
  });
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Sent when an admin disables an account. Replies reach the sender mailbox. */
export function accountDisabledEmail(reason: string): { html: string; text: string } {
  const safeReason = escapeHtml(reason);
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px">
      <h2 style="margin:0 0 8px;font-size:20px;color:${EMAIL_COLORS.ink}">Outlay</h2>
      <p style="margin:0 0 16px;color:${EMAIL_COLORS.ink};font-size:15px">Your Outlay account has been disabled, and you have been signed out on all devices.</p>
      <div style="background:${EMAIL_COLORS.dangerSoft};border-radius:12px;padding:16px;margin-bottom:16px">
        <p style="margin:0 0 4px;color:${EMAIL_COLORS.danger};font-size:13px;font-weight:600">Reason</p>
        <p style="margin:0;color:${EMAIL_COLORS.danger};font-size:14px;white-space:pre-wrap">${safeReason}</p>
      </div>
      <p style="margin:0 0 8px;color:${EMAIL_COLORS.ink};font-size:14px">Your data has not been deleted.</p>
      <p style="margin:0;color:${EMAIL_COLORS.muted};font-size:13px">If you think this is a mistake, reply to this email.</p>
    </div>
  `;
  const text = `Outlay\n\nYour Outlay account has been disabled, and you have been signed out on all devices.\n\nReason: ${reason}\n\nYour data has not been deleted.\n\nIf you think this is a mistake, reply to this email.`;
  return { html, text };
}

export function otpEmail(otp: string, purpose: string): { html: string; text: string } {
  const html = `
    <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:32px 24px">
      <h2 style="margin:0 0 8px;font-size:20px;color:${EMAIL_COLORS.ink}">Outlay</h2>
      <p style="margin:0 0 24px;color:${EMAIL_COLORS.ink};font-size:15px">${purpose}</p>
      <div style="background:${EMAIL_COLORS.accentSoft};border-radius:12px;padding:24px;text-align:center;margin-bottom:24px">
        <span style="font-size:36px;font-weight:700;letter-spacing:10px;color:${EMAIL_COLORS.accent}">${otp}</span>
      </div>
      <p style="margin:0 0 8px;color:${EMAIL_COLORS.muted};font-size:13px">This code expires in 15 minutes.</p>
      <p style="margin:0;color:${EMAIL_COLORS.muted};font-size:13px">If you did not request this, you can safely ignore this email. No action is needed.</p>
    </div>
  `;
  const text = `Outlay\n\n${purpose}\n\nYour verification code: ${otp}\n\nThis code expires in 15 minutes.\n\nIf you did not request this, ignore this email.`;
  return { html, text };
}
