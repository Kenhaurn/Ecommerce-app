import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useToast } from './Toast';

function tileColor(name) {
    let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360;
    return `linear-gradient(135deg, hsl(${hash} 78% 60%), hsl(${(hash + 45) % 360} 80% 52%))`;
}

function stockInfo(stock) {
    if (stock < 1) return { text: 'Sold out', cls: 'out' };
    if (stock <= 3) return { text: `Only ${stock} left`, cls: 'low' };
    return { text: 'In stock', cls: 'in' };
}

function ProductCard({ id, name, price, stock, image, index = 0, onAdd }) {
    const toast = useToast();
    const [added, setAdded] = useState(false);
    const count = stock ?? 0;
    const info = stockInfo(count);

    // Handed to the detail page so it can show the product instantly
    const preview = { id, name, price, stock, image };

    function handleAdd() {
        const ok = onAdd();
        if (ok === false) {
            toast.info('You already have all the available stock of this item in your cart.');
            return;
        }
        setAdded(true);
        setTimeout(() => setAdded(false), 1200);
    }

    return (
        <motion.div
            className="product-card"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            whileHover={{ y: -8 }}
            transition={{
                opacity: { duration: 0.4, delay: index * 0.07 },
                y: { type: 'spring', stiffness: 300, damping: 22, delay: index * 0.07 },
            }}
        >
            <motion.div
                layoutId={`thumb-${id}`}
                className="product-thumb"
                style={{ background: tileColor(name), borderRadius: 0 }}
            >
                <Link to={`/product/${id}`} state={{ product: preview }} className="thumb-link">
                    {image ? (
                        <img src={image} alt={name} loading="lazy" />
                    ) : (
                        <span>{name.charAt(0).toUpperCase()}</span>
                    )}
                </Link>
            </motion.div>
            <div className="product-body">
                <h3>
                    <Link to={`/product/${id}`} state={{ product: preview }}>{name}</Link>
                </h3>
                <p className="price">₦{Number(price).toLocaleString()}</p>
                <div className="product-footer">
                    <span className={`stock-tag ${info.cls}`}>{info.text}</span>
                    {onAdd ? (
                        <motion.button
                            whileTap={{ scale: 0.88 }}
                            className={`btn-small ${added ? 'added' : ''}`}
                            onClick={handleAdd}
                            disabled={count < 1}
                        >
                            {count < 1 ? 'Out of stock' : added ? '✓ Added' : 'Add to cart'}
                        </motion.button>
                    ) : (
                        <Link to={`/product/${id}`} state={{ product: preview }} className="btn btn-small">View</Link>
                    )}
                </div>
            </div>
        </motion.div>
    );
}

export default ProductCard;