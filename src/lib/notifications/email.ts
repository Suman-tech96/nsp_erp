import nodemailer from "nodemailer";

export interface SendEmailInput {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

export async function sendEmail(
  input: SendEmailInput
): Promise<{ sent: boolean; mode: "smtp" | "dev_console" }> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    console.info(
      `[Mail:DevConsole] To: ${input.to} | Subject: ${input.subject} | Body: ${input.text}`
    );
    return { sent: true, mode: "dev_console" };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === "true" || port === 465;
  const from = process.env.SMTP_FROM || user;

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
    connectionTimeout: 5000,
    greetingTimeout: 5000,
    socketTimeout: 5000,
  });

  await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });

  return { sent: true, mode: "smtp" };
}

/** Non-blocking email dispatch for welcome/notification emails so API responses stay fast. */
export function sendEmailAsync(input: SendEmailInput): void {
  sendEmail(input).catch((err) => {
    console.error("[Mail:AsyncError]", err);
  });
}
