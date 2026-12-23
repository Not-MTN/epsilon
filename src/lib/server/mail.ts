import {mailConfigured} from './config';

const FROM = process.env.MAIL_FROM?.trim() || 'اپسیلون <onboarding@resend.dev>';

export class MailNotConfigured extends Error {
  constructor() {
    super('mail_not_configured');
  }
}

/** Persian RTL verification / reset email via Resend REST. Dev fallback logs the code to the server console. */
export async function sendOtpEmail(to: string, code: string, purpose: 'verify' | 'reset'): Promise<void> {
  const title = purpose === 'verify' ? 'تأیید نشانی ایمیل' : 'بازنشانی رمز عبور';
  const intro = purpose === 'verify' ? 'برای تکمیل ساخت حساب اپسیلون، این کد را وارد کنید:' : 'برای بازنشانی رمز عبور حساب اپسیلون، این کد را وارد کنید:';
  const html = `<div dir="rtl" style="font-family:Tahoma,Arial,sans-serif;line-height:2;color:#1b1f2a">
    <h2 style="margin:0 0 8px">${title}</h2>
    <p style="margin:0">${intro}</p>
    <p style="font-size:28px;letter-spacing:6px;direction:ltr;text-align:center;font-weight:700;margin:16px 0">${code}</p>
    <p style="margin:0;color:#667">این کد ۱۰ دقیقه اعتبار دارد. اگر شما درخواست نکرده‌اید، این پیام را نادیده بگیرید.</p>
  </div>`;
  if (!mailConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.info(`[epsilon-dev-mail] ${purpose} code for ${to}: ${code}`);
      return;
    }
    throw new MailNotConfigured();
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json'},
    body: JSON.stringify({from: FROM, to: [to], subject: `${title} • اپسیلون`, html}),
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`resend_${res.status}`);
}
