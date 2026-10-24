import nodemailer, { type Transporter } from "nodemailer";

export interface SendMailOptions {
  to: string;
  replyTo?: string;
  subject: string;
  previewText?: string;
  text: string;
  html: string;
}

export interface SendMailResult {
  sent: boolean;
  transport: "smtp" | "ethereal" | "console";
  previewUrl?: string;
}

/**
 * Brainfish-compatible SMTP Mailer ported from `server/emails/mailer.tsx`.
 * Uses identical environment variables:
 * - SMTP_HOST
 * - SMTP_PORT
 * - SMTP_USERNAME
 * - SMTP_PASSWORD
 * - SMTP_FROM_EMAIL
 * - SMTP_REPLY_EMAIL
 * - SMTP_TLS_CIPHERS
 * - SMTP_SECURE
 */
export class Mailer {
  private transporter: Transporter | undefined;
  private transportKind: "smtp" | "ethereal" | "console" = "console";
  private initPromise: Promise<void> | null = null;

  constructor() {
    if (process.env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport(this.getSmtpOptions());
      this.transportKind = "smtp";
    }
  }

  private getSmtpOptions() {
    const isProduction = process.env.NODE_ENV === "production";
    const smtpSecure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true" || process.env.SMTP_SECURE === "1"
        : isProduction;
    const smtpPort = process.env.SMTP_PORT
      ? Number(process.env.SMTP_PORT)
      : smtpSecure
        ? 465
        : 587;

    return {
      host: process.env.SMTP_HOST,
      port: smtpPort,
      secure: smtpSecure,
      auth: process.env.SMTP_USERNAME
        ? {
            user: process.env.SMTP_USERNAME,
            pass: process.env.SMTP_PASSWORD,
          }
        : undefined,
      tls: smtpSecure
        ? process.env.SMTP_TLS_CIPHERS
          ? {
              ciphers: process.env.SMTP_TLS_CIPHERS,
            }
          : undefined
        : {
            rejectUnauthorized: false,
          },
    };
  }

  private async ensureTransporter(): Promise<void> {
    if (this.transporter) {
      return;
    }
    if (process.env.SMTP_HOST) {
      this.transporter = nodemailer.createTransport(this.getSmtpOptions());
      this.transportKind = "smtp";
      return;
    }
    if (
      process.env.NODE_ENV === "test" ||
      process.env.WEBCRAWL_DISABLE_ETHEREAL === "true"
    ) {
      this.transportKind = "console";
      return;
    }
    if (!this.initPromise) {
      this.initPromise = (async () => {
        try {
          const testAccount = await nodemailer.createTestAccount();
          this.transporter = nodemailer.createTransport({
            host: "smtp.ethereal.email",
            port: 587,
            secure: false,
            auth: {
              user: testAccount.user,
              pass: testAccount.pass,
            },
          });
          this.transportKind = "ethereal";
        } catch {
          this.transportKind = "console";
        }
      })();
    }
    await this.initPromise;
  }

  async sendMail(data: SendMailOptions): Promise<SendMailResult> {
    await this.ensureTransporter();
    const fromEmail =
      process.env.SMTP_FROM_EMAIL || "noreply@brainfish.ai";
    const replyTo =
      data.replyTo || process.env.SMTP_REPLY_EMAIL || fromEmail;

    if (!this.transporter) {
      return {
        sent: true,
        transport: "console",
      };
    }

    try {
      const info = await this.transporter.sendMail({
        from: `WebCrawl by Brainfish <${fromEmail}>`,
        replyTo,
        to: data.to,
        subject: data.subject,
        html: data.html,
        text: data.text,
      });
      const previewUrl =
        this.transportKind === "ethereal"
          ? nodemailer.getTestMessageUrl(info) || undefined
          : undefined;
      return {
        sent: true,
        transport: this.transportKind,
        previewUrl,
      };
    } catch {
      return {
        sent: false,
        transport: this.transportKind,
      };
    }
  }

  async sendOtpEmail(params: {
    to: string;
    code: string;
    expiresInMinutes?: number;
  }): Promise<SendMailResult> {
    const expires = params.expiresInMinutes ?? 10;
    const subject = `${params.code} is your WebCrawl verification code`;
    const text = [
      `Your WebCrawl by Brainfish verification code is: ${params.code}`,
      ``,
      `This 6-digit code expires in ${expires} minutes.`,
      `Every account includes 1,000 free monthly credits (1 credit per page crawl, +2 credits for structured extraction).`,
      ``,
      `If you did not request this email, you can safely ignore it.`,
    ].join("\n");

    const html = `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:32px 16px;background-color:#F5F5F5;font-family:'Satoshi-Medium',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#171717;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E8EBED;border-radius:12px;overflow:hidden;box-shadow:0 4px 12px rgba(0,0,0,0.05);">
      <tr>
        <td style="padding:24px 28px;background:#171717;color:#FFFFFF;">
          <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:#A3E635;color:#171717;font-size:11px;font-weight:700;letter-spacing:0.04em;text-transform:uppercase;">WebCrawl · Brainfish</span>
          <h1 style="margin:12px 0 0;font-size:20px;font-weight:700;color:#FFFFFF;">Sign in to WebCrawl</h1>
        </td>
      </tr>
      <tr>
        <td style="padding:28px;">
          <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#2F3336;">
            Enter the 6-digit verification code below to sign in to your WebCrawl Playground and API dashboard:
          </p>
          <div style="margin:20px 0;padding:18px 24px;background:#F4F7FA;border:1px solid #DAE1E9;border-radius:8px;text-align:center;">
            <span style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;letter-spacing:0.25em;color:#171717;">${params.code}</span>
          </div>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.5;color:#737373;">
            This code expires in <strong>${expires} minutes</strong>.
          </p>
          <div style="padding:12px 14px;background:rgba(163,230,53,0.18);border-radius:8px;font-size:12px;color:#171717;">
            <strong>1,000 free monthly credits included:</strong> 1 credit per page crawl · +2 credits for structured data extraction.
          </div>
        </td>
      </tr>
    </table>
  </body>
</html>`;

    return this.sendMail({
      to: params.to,
      subject,
      previewText: `Your WebCrawl verification code is ${params.code}`,
      text,
      html,
    });
  }
}

export const mailer = new Mailer();
