import { useEffect, useRef, useState } from 'react';

const SITE_KEY = import.meta.env.VITE_TURNSTILE_SITE_KEY;
const SCRIPT_SRC = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise = null;

function loadScript() {
    if (window.turnstile) return Promise.resolve();
    if (!scriptPromise) {
        scriptPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = SCRIPT_SRC;
            script.async = true;
            script.onload = resolve;
            script.onerror = () => {
                scriptPromise = null;
                reject(new Error('Could not load the human check'));
            };
            document.head.appendChild(script);
        });
    }
    return scriptPromise;
}

// Shows the Cloudflare check and reports the result token through onToken.
// Change resetKey to get a fresh check (a token only works once).
function TurnstileWidget({ onToken, resetKey = 0 }) {
    const boxRef = useRef(null);
    const [status, setStatus] = useState('loading'); // loading | ready | failed
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        if (!SITE_KEY) return;
        let widgetId;
        let cancelled = false;

        setStatus('loading');
        onToken('');

        loadScript()
            .then(() => {
                if (cancelled || !boxRef.current) return;
                if (cancelled || !boxRef.current) return;
                widgetId = window.turnstile.render(boxRef.current, {
                    sitekey: SITE_KEY,
                    theme: 'dark',
                    callback: token => {
                        setStatus('ready');
                        onToken(token);
                    },
                    'expired-callback': () => onToken(''),
                    'error-callback': code => {
                        console.error('Turnstile error code:', code);
                        setStatus('failed');
                        onToken('');
                        return true;
                    },
                });
            })
            .catch(err => {
                console.error(err);
                setStatus('failed');
            });

        // If the check has not passed after 20 seconds, say so instead of leaving a blank gap
        const timer = setTimeout(() => {
            if (!cancelled) setStatus(s => (s === 'ready' ? s : 'failed'));
        }, 20000);

        return () => {
            cancelled = true;
            clearTimeout(timer);
            if (widgetId !== undefined && window.turnstile) {
                window.turnstile.remove(widgetId);
            }
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [resetKey, attempt]);

    return (
        <div style={{ margin: '12px 0', textAlign: 'center' }}>
            <div ref={boxRef} />
            {status === 'loading' && (
                <small style={{ opacity: 0.7 }}>Loading the human check...</small>
            )}
            {status === 'failed' && (
                <div>
                    <small style={{ color: '#ff6b6b', display: 'block', marginBottom: '8px' }}>
                        The human check could not load. Disable any ad blocker for this site, or try
                        another browser.
                    </small>
                    <button type="button" className="btn-small" onClick={() => setAttempt(a => a + 1)}>
                        Try again
                    </button>
                </div>
            )}
        </div>
    );
}

export default TurnstileWidget;