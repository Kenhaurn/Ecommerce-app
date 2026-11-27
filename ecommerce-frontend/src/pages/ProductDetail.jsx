import { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { API_URL } from '../config';
import { useToast } from '../components/Toast';

function tileColor(name) {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
    return `linear-gradient(135deg, hsl(${hash} 78% 60%), hsl(${(hash + 45) % 360} 80% 52%))`;
}

function ProductDetail({ onAdd }) {
    const toast = useToast();
    const { id } = useParams();
    const location = useLocation();

    // If we arrived from a product card, show its details immediately while the full record loads
    const preview =
        location.state && location.state.product && String(location.state.product.id) === String(id)
            ? location.state.product
            : null;

    const [product, setProduct] = useState(preview);
    const [loading, setLoading] = useState(!preview);
    const [added, setAdded] = useState(false);

    useEffect(() => {
        let ignore = false;

        fetch(`${API_URL}/api/products/${id}`)
            .then(res => {
                if (!res.ok) throw new Error('Not found');
                return res.json();
            })
            .then(data => {
                if (ignore) return;
                setProduct(data);
                setLoading(false);
            })
            .catch(() => {
                if (ignore) return;
                setProduct(null);
                setLoading(false);
            });

        return () => {
            ignore = true;
        };
    }, [id]);

    function handleAdd() {
        const ok = onAdd(product);
        if (ok === false) {
            toast.info('You already have all the available stock of this item in your cart.');
            return;
        }
        setAdded(true);
        setTimeout(() => setAdded(false), 1200);
    }

    if (loading) return <div className="skeleton-card" />;

    if (!product) {
        return (
            <div className="empty-state">
                😕
                <p>Product not found.</p>
                <Link to="/shop" className="btn">Back to products</Link>
            </div>
        );
    }

    const count = product.stock ?? 0;
    const tag =
        count < 1
            ? { text: 'Sold out', cls: 'out' }
            : count <= 3
                ? { text: `Only ${count} left`, cls: 'low' }
                : { text: 'In stock', cls: 'in' };

    return (
        <div>
            <Link to="/shop" className="back-link">← Back to products</Link>
            <div className="card detail-card">
                <motion.div
                    layoutId={`thumb-${product.id || id}`}
                    className="detail-thumb"
                    style={{ background: tileColor(product.name), borderRadius: 18 }}
                >
                    {product.image ? (
                        <img src={product.image} alt={product.name} />
                    ) : (
                        product.name.charAt(0).toUpperCase()
                    )}
                </motion.div>
                <motion.div
                    className="detail-info"
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 26, delay: 0.1 }}
                >
                    <h2>{product.name}</h2>
                    <p className="price">₦{Number(product.price).toLocaleString()}</p>
                    <span className={`stock-tag ${tag.cls}`}>{tag.text}</span>
                    <p className="desc">{product.description}</p>
                    <motion.button
                        whileTap={{ scale: 0.94 }}
                        onClick={handleAdd}
                        disabled={count < 1}
                    >
                        {count < 1 ? 'Out of stock' : added ? '✓ Added' : 'Add to cart'}
                    </motion.button>
                </motion.div>
            </div>
        </div>
    );
}

export default ProductDetail;