import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../config';

function VerifyEmail({ onAuth }) {
    const location = useLocation();
    const navigate = useNavigate();
    const email = (location.state && location.state.email) || '';

    const [code, setCode] = useState('');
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
                    <h2>Verify your email</h2>
                    <p className="auth-switch">
                        Start from <Link to="/register">Create account</Link> or{' '}
                        <Link to="/login">Login</Link>.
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
        setSubmitting(true);
        try {
            const res = await fetch(`${API_URL}/api/auth/verify-email`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, code }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.message || 'Could not verify. Please try again.');
                return;
            }
            onAuth(data);
            navigate('/shop');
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
            const res = await fetch(`${API_URL}/api/auth/resend-code`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.message || 'Could not resend the code.');
                return;
            }
            setInfo('A new code has been sent.');
            setCooldown(60);
        } catch {
            setError('Could not reach the server.');
        }
    }

    return (
        <div className="auth-wrap">
            <div className="auth-card">
                <h2>Check your email</h2>
                <p className="auth-switch">
                    We sent a 6-digit code to <strong>{email}</strong>. It expires in 10 minutes.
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
                    <button type="submit" disabled={submitting || code.length !== 6}>
                        {submitting ? 'Verifying...' : 'Verify email'}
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

export default VerifyEmail;