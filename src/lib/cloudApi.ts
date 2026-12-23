'use client';
/** Thin fetch wrapper for the same-origin cloud routes. Always sends the epsilon_session cookie. */
export type ApiResult<T = any> = {status: number; body: T; networkError?: boolean};

export async function api<T = any>(path: string, init: {method?: string; body?: unknown} = {}): Promise<ApiResult<T>> {
  try {
    const res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      credentials: 'same-origin',
      cache: 'no-store',
      headers: init.body === undefined ? undefined : {'Content-Type': 'application/json'},
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
    const body = (await res.json().catch(() => ({}))) as T;
    return {status: res.status, body};
  } catch {
    return {status: 0, body: {} as T, networkError: true};
  }
}

export const AUTH_MESSAGES: Record<string, string> = {
  invalid_email: 'نشانی ایمیل معتبر نیست.',
  weak_password: 'رمز عبور باید حداقل ۸ نویسه باشد.',
  email_taken: 'این ایمیل قبلاً ثبت شده است. وارد شوید.',
  invalid_credentials: 'ایمیل یا رمز عبور درست نیست.',
  email_not_verified: 'ایمیل شما هنوز تأیید نشده است.',
  otp_invalid: 'کد وارد‌شده درست نیست.',
  otp_expired: 'کد منقضی شده است. کد تازه بگیرید.',
  otp_locked: 'تعداد تلاش‌ها بیش از حد بود. کد تازه بگیرید.',
  rate_limited: 'درخواست‌ها زیاد است. کمی بعد دوباره تلاش کنید.',
  mail_not_configured: 'ارسال ایمیل هنوز پیکربندی نشده است.',
  local_only: 'ذخیره‌سازی محلی فعال است؛ حساب ابری هنوز پیکربندی نشده است.',
  service_unavailable: 'سرویس موقتاً در دسترس نیست.',
  name_required: 'نام نمی‌تواند خالی باشد.',
};

export function authMessage(body: any, status: number): string {
  if (status === 0) return 'اتصال به اینترنت برقرار نیست. اطلاعات در دستگاه ذخیره می‌شود.';
  return AUTH_MESSAGES[body?.error] ?? AUTH_MESSAGES.service_unavailable;
}
