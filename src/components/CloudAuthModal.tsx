'use client';
import {useEffect, useRef, useState, useSyncExternalStore, type ClipboardEvent, type KeyboardEvent} from 'react';
import {api, authMessage} from '@/lib/cloudApi';
import {getSyncStore, markSignedOut, onSignedInFlow, refreshSession, subscribeSync, syncNow, type CloudUser} from '@/lib/syncEngine';
import {buildStudyBackup, validateBackupText} from '@/lib/backup';
import {db} from '@/lib/db';
import {toPersianDigits} from '@/lib/core';
import type {AuthUser} from '@/lib/auth';

type Tab = 'login' | 'register' | 'verify' | 'forgot' | 'reset' | 'account';
const RESEND_SECONDS = 60;

function toAuthUser(u: CloudUser): AuthUser {
  return {username: u.name, email: u.email, passwordHash: '', verified: u.emailVerified, createdAt: 0};
}

/** Five LTR digit boxes: paste, auto-advance, backspace back. */
function OtpBoxes({value, onChange, disabled}: {value: string; onChange: (v: string) => void; disabled?: boolean}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);
  const digits = Array.from({length: 5}, (_, i) => value[i] ?? '');
  const setAt = (i: number, d: string) => {
    const next = digits.slice();
    next[i] = d;
    onChange(next.join('').replace(/[^\d]/g, '').slice(0, 5));
  };
  const onKey = (i: number, e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[i] && i > 0) refs.current[i - 1]?.focus();
    if (e.key === 'ArrowLeft' && i < 4) refs.current[i + 1]?.focus();
    if (e.key === 'ArrowRight' && i > 0) refs.current[i - 1]?.focus();
  };
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text').replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/\D/g, '').slice(0, 5);
    if (!text) return;
    e.preventDefault();
    onChange(text);
    refs.current[Math.min(text.length, 4)]?.focus();
  };
  return (
    <div className="otp-row" dir="ltr" role="group" aria-label="کد ۵ رقمی">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={el => {
            refs.current[i] = el;
          }}
          className="otp-box"
          inputMode="numeric"
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          value={d}
          disabled={disabled}
          aria-label={`رقم ${toPersianDigits(i + 1)}`}
          onChange={e => {
            const raw = e.target.value.replace(/\D/g, '').slice(-1);
            setAt(i, raw);
            if (raw && i < 4) refs.current[i + 1]?.focus();
          }}
          onKeyDown={e => onKey(i, e)}
          onPaste={onPaste}
        />
      ))}
    </div>
  );
}

export default function CloudAuthModal({onClose, onSignedIn}: {onClose: () => void; onSignedIn: (u: AuthUser | null) => void}) {
  const store = useSyncExternalStore(subscribeSync, getSyncStore, getSyncStore);
  const [tab, setTab] = useState<Tab>(store.user ? 'account' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{kind: 'ok' | 'err'; text: string} | null>(null);
  const [countdown, setCountdown] = useState(0);
  const user = store.user;

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const go = (next: Tab, msg: typeof message = null) => {
    setTab(next);
    setMessage(msg);
    setCode('');
  };

  const finishSignIn = async (u: CloudUser) => {
    onSignedInFlow(u);
    onSignedIn(toAuthUser(u));
    onClose();
  };

  const submitLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await api('/api/auth/login', {body: {email, password}});
    setBusy(false);
    if (res.status === 200) return finishSignIn(res.body.user);
    if (res.status === 403) {
      setCountdown(RESEND_SECONDS);
      return go('verify', {kind: 'err', text: 'ایمیل شما هنوز تأیید نشده است. کد تازه‌ای فرستادیم.'});
    }
    setMessage({kind: 'err', text: authMessage(res.body, res.status)});
  };

  const submitRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setMessage(null);
    const res = await api('/api/auth/register', {body: {name, email, password}});
    setBusy(false);
    if (res.status === 201) {
      setCountdown(RESEND_SECONDS);
      return go('verify', {kind: 'ok', text: 'کد ۵ رقمی به ایمیل شما فرستاده شد.'});
    }
    setMessage({kind: 'err', text: authMessage(res.body, res.status)});
  };

  const submitVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 5) return setMessage({kind: 'err', text: 'کد ۵ رقمی را کامل وارد کنید.'});
    setBusy(true);
    const res = await api('/api/auth/verify-email', {body: {email, code}});
    setBusy(false);
    if (res.status === 200) return finishSignIn(res.body.user);
    setMessage({kind: 'err', text: authMessage(res.body, res.status)});
  };

  const resend = async (purpose: 'verify' | 'reset') => {
    setBusy(true);
    const res = await api('/api/auth/resend-otp', {body: {email, purpose}});
    setBusy(false);
    setCountdown(RESEND_SECONDS);
    setMessage(res.status === 200 ? {kind: 'ok', text: 'کد تازه ارسال شد.'} : {kind: 'err', text: authMessage(res.body, res.status)});
  };

  const submitForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await api('/api/auth/forgot-password', {body: {email}});
    setBusy(false);
    if (res.status === 200) {
      setCountdown(RESEND_SECONDS);
      return go('reset', {kind: 'ok', text: 'اگر این ایمیل ثبت شده باشد، کد ۵ رقمی ارسال می‌شود.'});
    }
    setMessage({kind: 'err', text: authMessage(res.body, res.status)});
  };

  const submitReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (code.length !== 5) return setMessage({kind: 'err', text: 'کد ۵ رقمی را کامل وارد کنید.'});
    setBusy(true);
    const res = await api('/api/auth/reset-password', {body: {email, code, password}});
    setBusy(false);
    if (res.status === 200) {
      setPassword('');
      return go('login', {kind: 'ok', text: 'رمز عبور تغییر کرد. با رمز جدید وارد شوید.'});
    }
    setMessage({kind: 'err', text: authMessage(res.body, res.status)});
  };

  const saveProfile = async (patch: Record<string, unknown>) => {
    setBusy(true);
    const res = await api('/api/auth/me', {method: 'PATCH', body: patch});
    setBusy(false);
    if (res.status === 200) {
      await refreshSession();
      setMessage({kind: 'ok', text: 'تغییرات ذخیره شد.'});
    } else setMessage({kind: 'err', text: authMessage(res.body, res.status)});
  };

  const syncAll = async () => {
    setBusy(true);
    const ok = await syncNow();
    setBusy(false);
    setMessage(ok ? {kind: 'ok', text: 'همگام‌سازی انجام شد.'} : {kind: 'err', text: 'همگام‌سازی انجام نشد. اتصال را بررسی کنید.'});
  };

  const exportJson = async () => {
    const data = {
      profiles: await db.profiles.toArray(),
      reviews: await db.reviews.toArray(),
      telemetrySessions: await db.telemetrySessions.toArray(),
    };
    const blob = new Blob([JSON.stringify(buildStudyBackup(data as Record<string, unknown>), null, 2)], {type: 'application/json'});
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'epsilon-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importJson = async (file: File) => {
    try {
      const parsed = validateBackupText(await file.text()) as unknown as {data: Record<string, any[]>};
      const existingReviews = new Set((await db.reviews.toArray()).map(r => `${r.cardId}:${r.reviewedAt}`));
      const reviews = (parsed.data.reviews ?? []).filter(r => r.reviewedAt && !existingReviews.has(`${r.cardId}:${r.reviewedAt}`)).map(({id: _i, ...r}) => r);
      const existingSessions = new Set((await db.telemetrySessions.toArray()).map(s => `${s.chapterId}:${s.timestamp}`));
      const sessions = (parsed.data.telemetrySessions ?? []).filter(s => !existingSessions.has(`${s.chapterId}:${s.timestamp}`)).map(({id: _i, ...s}) => s);
      if (reviews.length) await db.reviews.bulkAdd(reviews as any);
      if (sessions.length) await db.telemetrySessions.bulkAdd(sessions as any);
      setMessage({kind: 'ok', text: `وارد شد: ${toPersianDigits(reviews.length)} مرور و ${toPersianDigits(sessions.length)} جلسه.`});
      if (user) void syncNow();
    } catch (err) {
      setMessage({kind: 'err', text: err instanceof Error ? err.message : 'فایل وارد نشد.'});
    }
  };

  const signOut = async () => {
    setBusy(true);
    await api('/api/auth/logout', {method: 'POST'});
    setBusy(false);
    markSignedOut();
    onSignedIn(null);
    onClose();
  };

  const msg = message && <p className={`auth-message ${message.kind === 'err' ? 'is-error' : 'is-ok'}`} role={message.kind === 'err' ? 'alert' : 'status'}>{message.text}</p>;
  const resendBtn = (purpose: 'verify' | 'reset') => (
    <button type="button" className="text-link" disabled={busy || countdown > 0} onClick={() => resend(purpose)}>
      {countdown > 0 ? `ارسال مجدد کد (${toPersianDigits(countdown)} ثانیه)` : 'ارسال مجدد کد'}
    </button>
  );

  return (
    <div className="auth-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="auth-modal cloud-auth" role="dialog" aria-modal="true" aria-label="ورود و حساب اپسیلون">
        <button type="button" className="auth-close" onClick={onClose} aria-label="بستن">×</button>
        {user ? (
          <div className="auth-tabs" role="tablist">
            <button type="button" role="tab" aria-selected={tab === 'account'} className={tab === 'account' ? 'active' : ''} onClick={() => go('account')}>حساب من</button>
          </div>
        ) : (
          <div className="auth-tabs" role="tablist">
            {(['login', 'register'] as const).map(t => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'active' : ''} onClick={() => go(t)}>
                {t === 'login' ? 'ورود' : 'ساخت حساب'}
              </button>
            ))}
          </div>
        )}

        {tab === 'login' && (
          <form className="auth-form" onSubmit={submitLogin}>
            <label>ایمیل<input dir="ltr" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>رمز عبور<input dir="ltr" type="password" autoComplete="current-password" required value={password} onChange={e => setPassword(e.target.value)} /></label>
            {msg}
            <button className="primary auth-submit" disabled={busy}>ورود</button>
            <button type="button" className="text-link" onClick={() => go('forgot')}>فراموشی رمز عبور</button>
          </form>
        )}

        {tab === 'register' && (
          <form className="auth-form" onSubmit={submitRegister}>
            <label>نام نمایشی<input maxLength={60} value={name} onChange={e => setName(e.target.value)} /></label>
            <label>ایمیل<input dir="ltr" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label>رمز عبور (حداقل ۸ نویسه)<input dir="ltr" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></label>
            {msg}
            <button className="primary auth-submit" disabled={busy}>ساخت حساب و دریافت کد</button>
          </form>
        )}

        {tab === 'verify' && (
          <form className="auth-form" onSubmit={submitVerify}>
            <p>کد ۵ رقمی ارسال‌شده به <bdi dir="ltr">{email}</bdi> را وارد کنید. اعتبار کد ۱۰ دقیقه است.</p>
            <OtpBoxes value={code} onChange={setCode} disabled={busy} />
            {msg}
            <button className="primary auth-submit" disabled={busy || code.length !== 5}>تأیید ایمیل</button>
            {resendBtn('verify')}
          </form>
        )}

        {tab === 'forgot' && (
          <form className="auth-form" onSubmit={submitForgot}>
            <label>ایمیل حساب<input dir="ltr" type="email" autoComplete="email" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            {msg}
            <button className="primary auth-submit" disabled={busy}>ارسال کد بازنشانی</button>
            <button type="button" className="text-link" onClick={() => go('login')}>بازگشت به ورود</button>
          </form>
        )}

        {tab === 'reset' && (
          <form className="auth-form" onSubmit={submitReset}>
            <p>کد ۵ رقمی را وارد و رمز جدید را تعیین کنید.</p>
            <OtpBoxes value={code} onChange={setCode} disabled={busy} />
            <label>رمز عبور جدید<input dir="ltr" type="password" autoComplete="new-password" minLength={8} required value={password} onChange={e => setPassword(e.target.value)} /></label>
            {msg}
            <button className="primary auth-submit" disabled={busy || code.length !== 5}>تغییر رمز عبور</button>
            {resendBtn('reset')}
          </form>
        )}

        {tab === 'account' && user && (
          <div className="auth-form cloud-drawer">
            <p className="cloud-id"><span>حساب</span> <bdi dir="ltr">{user.email}</bdi></p>
            <label>نام نمایشی<input maxLength={60} defaultValue={user.name} onBlur={e => e.target.value.trim() && e.target.value !== user.name && saveProfile({name: e.target.value})} /></label>
            <label>پایه تحصیلی
              <select defaultValue={user.grade} onChange={e => saveProfile({grade: Number(e.target.value)})}>
                {[10, 11, 12].map(g => <option key={g} value={g}>پایه {toPersianDigits(g)}</option>)}
              </select>
            </label>
            <label>رشته
              <select defaultValue={user.track} onChange={e => saveProfile({track: e.target.value})}>
                <option value="math">ریاضی و فیزیک</option>
                <option value="experimental">علوم تجربی</option>
                <option value="humanities">علوم انسانی</option>
                <option value="art">هنر</option>
                <option value="technical">فنی و حرفه‌ای</option>
              </select>
            </label>
            <div className="cloud-actions">
              <button type="button" className="soft-button" disabled={busy} onClick={syncAll}>همگام‌سازی ابری الان</button>
              <button type="button" className="soft-button" onClick={exportJson}>خروجی JSON</button>
              <label className="soft-button cloud-import">ورود JSON<input type="file" accept="application/json,.json" hidden onChange={e => e.target.files?.[0] && importJson(e.target.files[0])} /></label>
            </div>
            <p className="cloud-note">کلیدهای عبور (passkey) در این نسخه فعال نشده‌اند؛ ورود با ایمیل و رمز عبور انجام می‌شود.</p>
            {msg}
            <button type="button" className="text-link" disabled={busy} onClick={signOut}>خروج از حساب</button>
          </div>
        )}
      </div>
    </div>
  );
}
