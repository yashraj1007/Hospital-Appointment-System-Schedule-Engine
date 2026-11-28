import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

interface OtpRecord {
  otpHash: string;
  expiresAt: number;
  sentAt: number;
  attempts: number;
  verifiedUntil: number | null;
}

const OTP_TTL_MS = 5 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const VERIFIED_WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

const otpStore = new Map<string, OtpRecord>();

const normalizeEmail = (email: string) => email.trim().toLowerCase();
const hashOtp = (otp: string) => crypto.createHash('sha256').update(otp).digest('hex');

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super('Email service is not configured. Set BREVO_API_KEY, RESEND_API_KEY, or SMTP_* in environment variables.');
  }
}

export async function sendEmail(to: string, subject: string, text: string, html?: string): Promise<void> {
  const brevoKey = process.env.BREVO_API_KEY?.trim();
  if (brevoKey) {
    const senderEmail = process.env.SMTP_USER?.trim() || 'bauchkarpranoti@gmail.com';
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': brevoKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: 'MediCare', email: senderEmail },
        to: [{ email: to }],
        subject,
        textContent: text,
        ...(html ? { htmlContent: html } : {}),
      }),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Failed to send email via Brevo${errText ? `: ${errText}` : ''}`);
    }
    return;
  }

  const resendKey = process.env.RESEND_API_KEY?.trim();
  if (resendKey) {
    const from = process.env.EMAIL_FROM?.trim() || 'MediCare <onboarding@resend.dev>';
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from, to: [to], subject, text, ...(html ? { html } : {}) }),
    });
    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new Error(`Failed to send email via Resend${errText ? `: ${errText}` : ''}`);
    }
    return;
  }

  const smtpHost = process.env.SMTP_HOST?.trim();
  const smtpUser = process.env.SMTP_USER?.trim();
  const smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '');

  if (smtpHost && smtpUser && smtpPass) {
    const port = Number(process.env.SMTP_PORT || 587);
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port,
      secure: port === 465,
      auth: { user: smtpUser, pass: smtpPass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 8000,
    });

    try {
      await transporter.sendMail({
        from: process.env.EMAIL_FROM?.trim() || `MediCare <${smtpUser}>`,
        to,
        subject,
        text,
        ...(html ? { html } : {}),
      });
    } catch (err: any) {
      if (err?.code === 'ETIMEDOUT' || err?.code === 'ECONNREFUSED') {
        throw new Error('SMTP connection timed out (Render free tier blocks outbound SMTP ports 587/465). Please set BREVO_API_KEY or RESEND_API_KEY in Render Environment Variables.');
      }
      throw err;
    }
    return;
  }

  throw new EmailNotConfiguredError();
}

function buildOtpHtml(title: string, subtitle: string, otp: string): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
      <h2 style="margin: 0 0 12px; color: #0f172a;">${title}</h2>
      <p style="margin: 0 0 16px; color: #475569;">${subtitle}</p>
      <div style="font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #D94B56; padding: 12px 16px; background: #fff5f5; border-radius: 8px; text-align: center;">
        ${otp}
      </div>
      <p style="margin: 16px 0 0; font-size: 12px; color: #64748b;">This code expires in 5 minutes. If you did not request this, you can safely ignore this email.</p>
    </div>
  `;
}

async function issueOtpForKey(
  key: string,
  to: string,
  subject: string,
  title: string,
  subtitle: string
): Promise<{ ok: boolean; status: number; message: string; expiresInSeconds?: number }> {
  const now = Date.now();
  const existing = otpStore.get(key);

  if (existing && now - existing.sentAt < RESEND_COOLDOWN_MS) {
    const waitSeconds = Math.ceil((RESEND_COOLDOWN_MS - (now - existing.sentAt)) / 1000);
    return {
      ok: false,
      status: 429,
      message: `Please wait ${waitSeconds}s before requesting another OTP`,
    };
  }

  const otp = crypto.randomInt(100000, 1000000).toString();
  await sendEmail(
    to,
    subject,
    `${subtitle} ${otp}. It expires in 5 minutes.`,
    buildOtpHtml(title, subtitle, otp)
  );

  otpStore.set(key, {
    otpHash: hashOtp(otp),
    expiresAt: now + OTP_TTL_MS,
    sentAt: now,
    attempts: 0,
    verifiedUntil: null,
  });

  return {
    ok: true,
    status: 200,
    message: `OTP sent to ${to}`,
    expiresInSeconds: OTP_TTL_MS / 1000,
  };
}

function verifyOtpForKey(
  key: string,
  rawOtp: string,
  successMessage: string
): { ok: boolean; status: number; message: string } {
  const otp = rawOtp.trim();
  const record = otpStore.get(key);
  const now = Date.now();

  if (!record || record.expiresAt <= now) {
    return { ok: false, status: 400, message: 'OTP has expired or was not requested' };
  }
  if (record.attempts >= MAX_ATTEMPTS) {
    return { ok: false, status: 429, message: 'Too many invalid attempts. Please request a new OTP.' };
  }

  const expected = Buffer.from(record.otpHash, 'hex');
  const actual = Buffer.from(hashOtp(otp), 'hex');
  const matches = expected.length === actual.length && crypto.timingSafeEqual(expected, actual);

  if (!matches) {
    record.attempts += 1;
    return { ok: false, status: 400, message: 'Invalid OTP code' };
  }

  record.verifiedUntil = now + VERIFIED_WINDOW_MS;
  return { ok: true, status: 200, message: successMessage };
}

const registerKey = (email: string) => `register:${normalizeEmail(email)}`;
const recoveryKey = (email: string) => `recovery:${normalizeEmail(email)}`;
const login2faKey = (email: string) => `2fa:${normalizeEmail(email)}`;

export const issueEmailOtp = (rawEmail: string) => {
  const email = normalizeEmail(rawEmail);
  return issueOtpForKey(
    registerKey(email),
    email,
    'MediCare Email Verification Code',
    'MediCare Email Verification',
    'Use the following 6-digit OTP to verify your email address:'
  );
};

export const verifyEmailOtp = (rawEmail: string, rawOtp: string) =>
  verifyOtpForKey(registerKey(rawEmail), rawOtp, 'Email verified successfully');

export function isEmailVerified(rawEmail: string): boolean {
  const record = otpStore.get(registerKey(rawEmail));
  return Boolean(record?.verifiedUntil && record.verifiedUntil > Date.now());
}

export function consumeVerifiedEmail(rawEmail: string): void {
  otpStore.delete(registerKey(rawEmail));
}

export const issueRecoveryOtp = (rawEmail: string) => {
  const email = normalizeEmail(rawEmail);
  return issueOtpForKey(
    recoveryKey(email),
    email,
    'MediCare Account Recovery OTP',
    'MediCare Account Recovery',
    'Use the following 6-digit OTP to recover your username or reset your password:'
  );
};

export const verifyRecoveryOtp = (rawEmail: string, rawOtp: string) =>
  verifyOtpForKey(recoveryKey(rawEmail), rawOtp, 'OTP verified');

export function consumeRecoveryOtp(rawEmail: string): void {
  otpStore.delete(recoveryKey(rawEmail));
}

export const issueLoginOtp = (rawEmail: string) => {
  const email = normalizeEmail(rawEmail);
  return issueOtpForKey(
    login2faKey(email),
    email,
    'MediCare Two-Factor Login OTP',
    'MediCare Two-Factor Authentication',
    'Use the following 6-digit OTP to complete your sign-in:'
  );
};

export const verifyLoginOtp = (rawEmail: string, rawOtp: string) =>
  verifyOtpForKey(login2faKey(rawEmail), rawOtp, 'Two-factor OTP verified');

export function consumeLoginOtp(rawEmail: string): void {
  otpStore.delete(login2faKey(rawEmail));
}

export async function sendUsernameReminderEmail(to: string, username: string): Promise<void> {
  await sendEmail(
    to,
    'Your MediCare Username',
    `Your MediCare username is: ${username}`,
    `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
        <h2 style="margin: 0 0 12px; color: #0f172a;">MediCare Account Recovery</h2>
        <p style="margin: 0 0 16px; color: #475569;">Here is the username associated with your email address:</p>
        <div style="font-size: 20px; font-weight: bold; color: #0f172a; padding: 12px 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; text-align: center;">
          ${username}
        </div>
      </div>
    `
  );
}
