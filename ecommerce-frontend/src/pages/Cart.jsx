import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { API_URL } from '../config';

function Cart({ cart, onRemove, onChangeQty, total, user, onOrderPlaced }) {
    const [error, setError] = useState('');
    const [placing, setPlacing] = useState(false);
    const [delivery, setDelivery] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
    });

    function handleDeliveryChange(e) {
        setDelivery({ ...delivery, [e.target.name]: e.target.value });
    }

    async function placeOrder() {
        setError('');

        if (!delivery.name.trim() || !delivery.phone.trim() || !delivery.address.trim() || !delivery.city.trim()) {
            setError('Please fill in all delivery details.');
            return;
        }

        const items = cart.map(item => ({
            productId: item.id,
            quantity: item.quantity,
        }));

        const headers = {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${localStorage.getItem('token')}`,
        };

        setPlacing(true);
        try {
            const res = await fetch(`${API_URL}/api/orders`, {
                method: 'POST',
                headers,
                body: JSON.stringify({ items, delivery }),
            });
            const order = await res.json();
            if (!res.ok) {
                setError(order.message || 'Could not place the order.');
                setPlacing(false);
                return;
            }

            // Order is saved, so the cart has done its job
            onOrderPlaced();

            const payRes = await fetch(`${API_URL}/api/orders/${order.id}/pay`, {
                method: 'POST',
                headers,
            });
            const payData = await payRes.json();
            if (!payRes.ok) {
                setError(
                    `Your order was saved, but payment could not start: ${payData.message || 'unknown error'}. You can finish it from My Orders.`
                );
                setPlacing(false);
                return;
            }

            window.location.href = payData.authorizationUrl;
        } catch {
            setError('Could not reach the server.');
            setPlacing(false);
        }
    }

    return (
        <div>
            <h2>Your Cart</h2>

            {cart.length === 0 && (
                <motion.div
                    className="empty-state"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ type: 'spring', stiffness: 300, damping: 24 }}
                >
                    🛒
                    <p>Your cart is empty.</p>
                    <Link to="/shop" className="btn">Start shopping</Link>
                </motion.div>
            )}

            {cart.length > 0 && (
                <div className="cart-layout">
                    <ul className="cart-list">
                        <AnimatePresence initial={false}>
                            {cart.map(item => (
                                <motion.li
                                    key={item.id}
                                    layout
                                    initial={{ opacity: 0, x: -24 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    exit={{ opacity: 0, x: 60, scale: 0.95 }}
                                    transition={{ type: 'spring', stiffness: 380, damping: 32 }}
                                >
                                    <span className="cart-name">
                                        {item.name}
                                        <small style={{ display: 'block', opacity: 0.7 }}>
                                            ₦{Number(item.price).toLocaleString()} each
                                        </small>
                                    </span>

                                    <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                        <motion.button
                                            whileTap={{ scale: 0.85 }}
                                            className="btn-small"
                                            onClick={() => onChangeQty(item.id, -1)}
                                            aria-label={`Decrease ${item.name}`}
                                        >
                                            −
                                        </motion.button>
                                        <motion.strong
                                            key={item.quantity}
                                            initial={{ scale: 1.5, opacity: 0.4 }}
                                            animate={{ scale: 1, opacity: 1 }}
                                            transition={{ type: 'spring', stiffness: 500, damping: 22 }}
                                            style={{ display: 'inline-block', minWidth: '1.2em', textAlign: 'center' }}
                                        >
                                            {item.quantity}
                                        </motion.strong>
                                        <motion.button
                                            whileTap={{ scale: 0.85 }}
                                            className="btn-small"
                                            onClick={() => onChangeQty(item.id, 1)}
                                            disabled={item.quantity >= item.stock}
                                            aria-label={`Increase ${item.name}`}
                                        >
                                            +
                                        </motion.button>
                                    </span>

                                    <span className="cart-price">
                                        ₦{Number(item.price * item.quantity).toLocaleString()}
                                    </span>
                                    <motion.button
                                        whileTap={{ scale: 0.92 }}
                                        className="btn-danger btn-small"
                                        onClick={() => onRemove(item.id)}
                                    >
                                        Remove
                                    </motion.button>
                                </motion.li>
                            ))}
                        </AnimatePresence>
                    </ul>

                    <aside className="card summary">
                        <h3>Order summary</h3>
                        <div className="summary-row">
                            <span>Total</span>
                            <motion.strong
                                key={total}
                                initial={{ scale: 1.2, opacity: 0.5 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ type: 'spring', stiffness: 400, damping: 24 }}
                                style={{ display: 'inline-block' }}
                            >
                                ₦{Number(total).toLocaleString()}
                            </motion.strong>
                        </div>

                        {user ? (
                            <>
                                <h3>Delivery details</h3>
                                <input name="name" placeholder="Full name" value={delivery.name} onChange={handleDeliveryChange} />
                                <input name="phone" placeholder="Phone number" value={delivery.phone} onChange={handleDeliveryChange} />
                                <input name="address" placeholder="Street address" value={delivery.address} onChange={handleDeliveryChange} />
                                <input name="city" placeholder="City / State" value={delivery.city} onChange={handleDeliveryChange} />
                                <button onClick={placeOrder} disabled={placing}>
                                    {placing ? 'Please wait...' : 'Place order'}
                                </button>
                            </>
                        ) : (
                            <p>
                                <Link to="/login">Log in</Link> to place your order.
                            </p>
                        )}

                        {error && <p style={{ color: 'red' }}>{error}</p>}
                    </aside>
                </div>
            )}
        </div>
    );
}

export default Cart;