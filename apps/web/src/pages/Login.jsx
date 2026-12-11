import React, { useEffect, useState } from 'react';
import AuthLayout from '../auth/AuthLayout.jsx';
import PasswordField from '../auth/PasswordField.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { useI18n } from '../i18n.jsx';
import { readReturnParam, sanitizeReturn, applyReturn, clearReturn, consumeReturn } from '../lib/returnUrl.js';
import OAuthButtons from '../auth/OAuthButtons.jsx';

const DEV_RETURN_TARGETS = new Set([
  'developer', 'system', 'dev-flags', 'dev-logs', 'dev-api',
  'dev-database', 'dev-monitoring', 'dev-security', '/developer', '/dev-login',
]);

export default function Login() {
  const { t } = useI18n();
  const { auth, account, login, verifyMfa } = useAuth();
  const [form, setForm] = useState({ identifier: '', password: '' });
  const [mfaRequired, setMfaRequired] = useState(() => (
    typeof window !== 'undefined'
      ? new window.URLSearchParams(window.location.search).get('mfa') === '1'
      : false
  ));
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  // Validated return target (?return= or ?redirect=). Hash targets land on
  // /#<page>; anything untrusted falls back to the default destination.
  const rawReturn = readReturnParam();
  const requestedReturn = sanitizeReturn(rawReturn);
  const isDeveloperReturn = Boolean(requestedReturn && DEV_RETURN_TARGETS.has(requestedReturn.target));
  const effectiveReturnParam = rawReturn || (isDeveloperReturn ? '/developer' : '');
  const goDestination = () => {
    const stored = !requestedReturn ? sanitizeReturn(consumeReturn()) : null;
    clearReturn();
    if (!applyReturn(requestedReturn || stored)) window.location.replace('/profile');
  };
  useEffect(() => { if (account || auth.loggedIn) goDestination(); }, [account, auth.loggedIn]);
  const submit = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try { const result = await login(form); if (result.mfaRequired) setMfaRequired(true); else goDestination(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const submitMfa = async event => {
    event.preventDefault(); setBusy(true); setError('');
    try { await verifyMfa(code); goDestination(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  };
  const eyebrow = isDeveloperReturn
    ? t('auth.devLoginEyebrow', 'Developer access')
    : t('auth.loginEyebrow', 'Account access');
  const title = isDeveloperReturn
    ? t('auth.devLoginTitle', 'Developer sign in')
    : t('auth.loginTitle', 'Welcome back');
  const description = isDeveloperReturn
    ? t('auth.devLoginDesc', 'Sign in with an authorized Discord or EB account to open the Developer Control Center.')
    : t('auth.loginDesc', 'Sign in to your EB account. Discord linking remains required for server administration.');
  return (
    <AuthLayout eyebrow={eyebrow} title={title} description={description} footer={<>{t('auth.loginFooterPre', 'New to EB?')} <a href="/register" className="text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200 font-medium">{t('auth.loginFooterLink', 'Create an account')}</a></>}>
      {mfaRequired ? (
        <form onSubmit={submitMfa} className="space-y-4">
          {error && <div className="cyber-warning text-sm text-amber-800 dark:text-amber-200" role="alert">{error}</div>}
          <div className="cyber-info text-sm">{t('auth.mfaInfo', 'Enter the 6-digit authenticator code or one unused recovery code. The challenge expires in five minutes.')}</div>
          <label className="block"><span className="cyber-label">{t('auth.mfaCode', 'Authentication code')}</span><input autoFocus required autoComplete="one-time-code" value={code} onChange={event => setCode(event.target.value)} className="cyber-input mt-1.5 font-mono tracking-widest" /></label>
          <button disabled={busy} className="cyber-button-solid w-full">{busy ? t('auth.verifying', 'Verifying…') : t('auth.verifySignin', 'Verify and sign in')}</button>
          <button type="button" onClick={() => { setMfaRequired(false); setCode(''); setError(''); }} className="cyber-button w-full">{t('auth.startOver', 'Start over')}</button>
        </form>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          {error && <div className="cyber-warning text-sm text-amber-800 dark:text-amber-200" role="alert">{error}</div>}
          <OAuthButtons auth={auth} returnParam={effectiveReturnParam} />
          <label className="block"><span className="cyber-label">{t('auth.identifier', 'Email or username')}</span><input autoComplete="username" required value={form.identifier} onChange={e => setForm({ ...form, identifier: e.target.value })} className="cyber-input mt-1.5" /></label>
          <PasswordField label={t('auth.password', 'Password')} autoComplete="current-password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
          <div className="flex justify-end"><a href="/forgot-password" className="text-xs text-cyan-700 dark:text-cyan-300 hover:text-cyan-800 dark:hover:text-cyan-200">{t('auth.forgot', 'Forgot password?')}</a></div>
          <button disabled={busy} className="cyber-button-solid w-full">{busy ? t('auth.signingIn', 'Signing in…') : t('auth.signIn', 'Sign in')}</button>
        </form>
      )}
    </AuthLayout>
  );
}
