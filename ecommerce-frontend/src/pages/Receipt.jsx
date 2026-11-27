import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { API_URL } from '../config';

function money(n) {
    return `₦${Number(n).toLocaleString()}`;
}

function Receipt() {
    const { id } = useParams();
    const [receipt, setReceipt] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let ignore = false;
        const token = localStorage.getItem('token');

        if (!token) {
            setError('Please log in to view this receipt.');
            setLoading(false);
            return;
        }

        fetch(`${API_URL}/api/orders/${id}/receipt`, {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then(async res => {
                const data = await res.json().catch(() => ({}));
                if (!res.ok) throw new Error(data.message || 'Could not load the receipt.');
                return data;
            })
            .then(data => {
                if (ignore) return;
                setReceipt(data);
                setLoading(false);
            })
            .catch(err => {
                if (ignore) return;
                setError(err.message);
                setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [id]);

    if (loading) return <div className="skeleton-card" />;

    if (error || !receipt) {
        return (
            <div className="empty-state">
                🧾
                <p>{error || 'Receipt not found.'}</p>
                <Link to="/login" className="btn">Log in</Link>
            </div>
        );
    }

    const d = receipt.delivery || {};
    const when = new Date(receipt.paidAt).toLocaleString('en-GB', {
        dateStyle: 'long',
        timeStyle: 'short',
    });

    return (
        <div>
            <div className="receipt-actions no-print">
                <Link to="/orders" className="back-link">← Back to my orders</Link>
                <button type="button" onClick={() => window.print()}>
                    Print / Save as PDF
                </button>
            </div>

            <div className="receipt">
                <div className="receipt-head">
                    <div>
                        <div className="receipt-brand">My Store</div>
                        <div className="receipt-sub">Payment receipt</div>
                    </div>
                    <div className="receipt-paid">PAID</div>
                </div>

                <div className="receipt-meta">
                    <div>
                        <span>Receipt no.</span>
                        <strong>#{receipt.number}</strong>
                    </div>
                    <div>
                        <span>Date paid</span>
                        <strong>{when}</strong>
                    </div>
                    <div>
                        <span>Paid with</span>
                        <strong>Paystack</strong>
                    </div>
                </div>

                <div className="receipt-cols">
                    <div>
                        <h4>Billed to</h4>
                        <p>
                            {receipt.customer ? receipt.customer.email : ''}
                        </p>
                    </div>
                    <div>
                        <h4>Delivery to</h4>
                        <p>
                            {d.name}
                            <br />
                            {d.address}
                            <br />
                            {d.city}
                            <br />
                            {d.phone}
                        </p>
                    </div>
                </div>

                <table className="receipt-table">
                    <thead>
                        <tr>
                            <th>Item</th>
                            <th className="num-col">Qty</th>
                            <th className="num-col">Price</th>
                            <th className="num-col">Amount</th>
                        </tr>
                    </thead>
                    <tbody>
                        {receipt.items.map((item, i) => (
                            <tr key={i}>
                                <td>{item.name}</td>
                                <td className="num-col">{item.quantity}</td>
                                <td className="num-col">{money(item.price)}</td>
                                <td className="num-col">{money(item.price * item.quantity)}</td>
                            </tr>
                        ))}
                    </tbody>
                    <tfoot>
                        <tr>
                            <td colSpan="3">Total paid</td>
                            <td className="num-col">{money(receipt.total)}</td>
                        </tr>
                    </tfoot>
                </table>

                <p className="receipt-foot">
                    Thank you for shopping with My Store. Keep this receipt as proof of payment.
                </p>
            </div>
        </div>
    );
}

export default Receipt;