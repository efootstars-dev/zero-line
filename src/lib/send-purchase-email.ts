import { Resend } from "resend";

type PurchaseEmailParams = {
  to: string;
  productName?: string;
  customerName?: string | null;
};

export async function sendPurchaseConfirmationEmail({
  to,
  productName = "Digital Trading Book",
  customerName,
}: PurchaseEmailParams) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn("RESEND_API_KEY not set. Skipping purchase confirmation email.");
    return;
  }

  const from =
    process.env.RESEND_FROM_EMAIL || "Zero Line <onboarding@resend.dev>";
  const siteUrl = (
    process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"
  ).replace(/\/$/, "");
  const supportEmail =
    process.env.NEXT_PUBLIC_SUPPORT_EMAIL || "support@zero-line.com";

  const resend = new Resend(apiKey);
  const greeting = customerName ? `Hi ${customerName},` : "Hi there,";

  const { error } = await resend.emails.send({
    from,
    to,
    subject: `Order confirmed: ${productName}`,
    html: `
      <div style="background:#090d16;color:#e2e8f0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;padding:32px 16px;">
        <div style="max-width:520px;margin:0 auto;background:#0d1322;border:1px solid rgba(56,189,248,0.2);border-radius:12px;padding:28px;">
          <p style="margin:0 0 12px;font-size:11px;letter-spacing:0.18em;text-transform:uppercase;color:#38bdf8;font-family:monospace;">
            Payment Confirmed
          </p>
          <h1 style="margin:0 0 16px;font-size:20px;font-weight:600;color:#ffffff;">
            Thank you for your purchase
          </h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:#cbd5e1;">
            ${greeting} your payment for <strong style="color:#ffffff;">${productName}</strong> has been confirmed and your access is ready.
          </p>
          <div style="background:#080c16;border:1px solid #1e293b;border-radius:8px;padding:14px 16px;margin:20px 0;">
            <p style="margin:0 0 4px;font-size:11px;text-transform:uppercase;letter-spacing:0.1em;color:#94a3b8;font-family:monospace;">
              Login Email
            </p>
            <p style="margin:0;font-size:14px;font-weight:600;color:#38bdf8;font-family:monospace;">
              ${to}
            </p>
          </div>
          <p style="margin:0 0 22px;font-size:13px;line-height:1.5;color:#94a3b8;">
            Use the email address above to sign in and open your book in the library.
          </p>
          <a href="${siteUrl}/dashboard" style="display:inline-block;background:#38bdf8;color:#090d16;text-decoration:none;font-weight:600;font-size:13px;padding:11px 20px;border-radius:8px;">
            Go to Library
          </a>
          <p style="margin:24px 0 0;font-size:12px;color:#64748b;border-top:1px solid #1e293b;padding-top:16px;">
            Need help? Reply to this email or contact ${supportEmail}.
          </p>
        </div>
      </div>
    `,
  });

  if (error) {
    console.error("Failed to send purchase confirmation email:", error);
  }
}
