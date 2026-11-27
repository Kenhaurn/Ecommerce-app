import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { API_URL } from '../config';

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [error, setError] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const navigate = useNavigate();

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setSubmitting(true);
        try {
            const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim() }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) {
                setError(data.message || 'Something went wrong. Please try again.');
                return;
            }
            navigate('/reset-password', { state: { email: email.trim().toLowerCase() } });
        } catch {
            setError('Could not reach the server.');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="auth-wrap">
            <div className="auth-card">
                <h2>Forgot your password?</h2>
                <p className="auth-switch" style={{ marginTop: 0, marginBottom: 16 }}>
                    Enter your email and we'll send you a 6-digit code to reset it.
                </p>
                <form onSubmit={handleSubmit} className="auth-form">
                    <input
                        type="email"
                        placeholder="Email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                    />
                    <button type="submit" disabled={submitting}>
                        {submitting ? 'Sending...' : 'Send reset code'}
                    </button>
                </form>
                {error && <p className="auth-error">{error}</p>}
                <p className="auth-switch">
                    Remembered it? <Link to="/login">Login</Link>
                </p>
            </div>
        </div>
    );
}

export default ForgotPassword;