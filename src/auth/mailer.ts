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
    const { subject, previewText, text, html } = renderOtpEmail({
      code: params.code,
      expiresInMinutes: params.expiresInMinutes ?? 10,
    });
    return this.sendMail({ to: params.to, subject, previewText, text, html });
  }
}

/** Absolute origin for images in emails (clients cannot resolve relative URLs). */
function publicOrigin(): string {
  return (process.env.WEBCRAWL_PUBLIC_URL || "https://webcrawl.app").replace(/\/+$/, "");
}

/**
 * Sign-in code email in the WebCrawl isometric style: light ground, hairline card,
 * ink text, one violet accent, and the sign-in figure as a hosted PNG
 * (inline SVG is stripped by Gmail and Outlook; regenerate with scripts/render-email-figure.ts).
 */
export function renderOtpEmail(params: { code: string; expiresInMinutes: number }) {
  const { code, expiresInMinutes: expires } = params;
  const origin = publicOrigin();
  const subject = `${code} is your WebCrawl sign-in code`;
  const previewText = `Enter ${code} to sign in. It expires in ${expires} minutes.`;
  const text = [
    `Your WebCrawl sign-in code: ${code}`,
    ``,
    `Enter it on the sign-in page. It expires in ${expires} minutes.`,
    ``,
    `Didn't try to sign in? You can ignore this email. No one can sign in without the code.`,
    ``,
    `WebCrawl by Brainfish · ${origin}`,
  ].join("\n");

  const ink = "#1b1631";
  const ink2 = "#4a4460";
  const ink3 = "#5e5873";
  const line = "#e2ddd5";
  const violet = "#6236e8";
  const violetSoft = "#f1ecff";
  const ground = "#fbfaf8";
  const sans = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const mono = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace";

  const html = `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <meta name="supported-color-schemes" content="light" />
    <title>${subject}</title>
  </head>
  <body style="margin:0;padding:0;background:${ground};-webkit-text-size-adjust:100%;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${previewText}</div>
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${ground};">
      <tr>
        <td align="center" style="padding:40px 16px;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:480px;">
            <tr>
              <td style="padding:0 4px 16px;font-family:${sans};font-size:15px;font-weight:700;letter-spacing:-0.01em;color:${ink};">
                <a href="${origin}" style="color:${ink};text-decoration:none;">Webcrawl</a>
              </td>
            </tr>
            <tr>
              <td style="background:#ffffff;border:1px solid ${line};border-radius:14px;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
                  <tr>
                    <td style="padding:28px 24px 4px;border-bottom:1px solid ${line};">
                      <img src="${origin}/email/otp-figure.png" width="432" alt="" style="display:block;width:100%;max-width:432px;height:auto;border:0;margin:0 auto;" />
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:28px 28px 8px;font-family:${sans};">
                      <h1 style="margin:0 0 8px;font-size:22px;line-height:1.25;font-weight:700;letter-spacing:-0.015em;color:${ink};">Your sign-in code</h1>
                      <p style="margin:0;font-size:14px;line-height:1.55;color:${ink2};">Enter this code on the sign-in page to open your dashboard.</p>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:16px 28px 8px;">
                      <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${violetSoft};border:1px solid ${violet};border-radius:10px;">
                        <tr>
                          <td align="center" style="padding:18px 12px;font-family:${mono};font-size:32px;line-height:1;font-weight:700;letter-spacing:0.28em;color:${ink};">${code}</td>
                        </tr>
                      </table>
                    </td>
                  </tr>
                  <tr>
                    <td style="padding:8px 28px 28px;font-family:${sans};font-size:13px;line-height:1.55;color:${ink3};">
                      It expires in ${expires} minutes. Didn't try to sign in? Ignore this email. No one can sign in without the code.
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 4px 0;font-family:${sans};font-size:12px;line-height:1.5;color:${ink3};">
                WebCrawl by Brainfish. Search, scrape and crawl the web as clean data.
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { subject, previewText, text, html };
}

export const mailer = new Mailer();
