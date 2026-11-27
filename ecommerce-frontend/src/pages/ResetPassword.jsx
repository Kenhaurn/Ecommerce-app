import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../config';

function ResetPassword() {
    const location = useLocation();
    const navigate = useNavigate();
    const email = (location.state && location.state.email) || '';

    const [code, setCode] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [error, setError] = useState('');
    const [info, setInfo] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [cooldown, setCooldown] = useState(60);

    useEffect(() => {
        if (cooldown <= 0) return;
        const t = setTimeout(() => setCooldown(c => c - 1), 1000);
        return () => clearTimeout(t);
    }, [cooldown]);

    if (!email) {
        return (
            <div className="auth-wrap">
                <div className="auth-card">
                    <h2>Reset your password</h2>
                    <p className="auth-switch">
                        Start from <Link to="/forgot-password">Forgot password</Link>.
                    </p>
                </div>
            </div>
        );
    }

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setInfo('');

        if (!/^\d{6}$/.test(code)) {
            setError('Enter the 6-digit code from your email.');
            return;
        }
        if (password.length < 8 || password.length > 72) {
            setError('Password must be between 8 and 72 characters.');
            return;
        }
        if (password !== confirm) {
            setError('The two passwords do not match.');
            return;
        }

        setSubmitting(true);
        try {
            const res = await fetch(`${API_URL}/api/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, code, newPassword: password }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.message || 'Could not reset the password. Please try again.');
                return;
            }
            navigate('/login', { state: { notice: 'Password updated. Please log in.' } });
        } catch {
            setError('Could not reach the server.');
        } finally {
            setSubmitting(false);
        }
    }

    async function handleResend() {
        setError('');
        setInfo('');
        try {
            const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.message || 'Could not resend the code.');
                return;
            }
            setInfo('If that account exists, a new code has been sent.');
            setCooldown(60);
        } catch {
            setError('Could not reach the server.');
        }
    }

    return (
        <div className="auth-wrap">
            <div className="auth-card">
                <h2>Reset your password</h2>
                <p className="auth-switch" style={{ marginTop: 0, marginBottom: 16 }}>
                    If an account exists for <strong>{email}</strong>, we sent a 6-digit code. It expires in 10 minutes.
                </p>
                <form onSubmit={handleSubmit} className="auth-form">
                    <input
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        placeholder="123456"
                        maxLength={6}
                        value={code}
                        onChange={e => setCode(e.target.value.replace(/\D/g, ''))}
                        style={{ textAlign: 'center', letterSpacing: '8px', fontSize: '1.4rem' }}
                    />
                    <input
                        type="password"
                        placeholder="New password (8 to 72 characters)"
                        autoComplete="new-password"
                        required
                        minLength={8}
                        maxLength={72}
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                    />
                    <input
                        type="password"
                        placeholder="Confirm new password"
                        autoComplete="new-password"
                        required
                        maxLength={72}
                        value={confirm}
                        onChange={e => setConfirm(e.target.value)}
                    />
                    <button type="submit" disabled={submitting}>
                        {submitting ? 'Updating...' : 'Update password'}
                    </button>
                </form>
                {error && <p className="auth-error">{error}</p>}
                {info && <p className="auth-switch">{info}</p>}
                <p className="auth-switch">
                    Didn't get it?{' '}
                    {cooldown > 0 ? (
                        <span>Resend in {cooldown}s</span>
                    ) : (
                        <button
                            type="button"
                            onClick={handleResend}
                            style={{ background: 'none', border: 'none', color: 'inherit', textDecoration: 'underline', cursor: 'pointer', padding: 0, boxShadow: 'none', width: 'auto' }}
                        >
                            Send a new code
                        </button>
                    )}
                </p>
                <p className="auth-switch">Check your spam folder too.</p>
            </div>
        </div>
    );
}

export default ResetPassword;