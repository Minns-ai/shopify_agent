import { useState, useEffect } from 'react';
import type { ProductSummary } from '../api/client';
import { getProduct } from '../api/client';
import { useCart } from '../context/CartContext';
import StockBadge from './StockBadge';

interface Props {
  product: ProductSummary;
  onClose: () => void;
  onAskAssistant: (p: ProductSummary) => void;
}

// Same gradients as ProductCard
const gradients = [
  'from-rose-100 via-pink-50 to-fuchsia-100',
  'from-blue-100 via-indigo-50 to-violet-100',
  'from-amber-100 via-yellow-50 to-orange-100',
  'from-emerald-100 via-green-50 to-teal-100',
  'from-sky-100 via-cyan-50 to-blue-100',
  'from-purple-100 via-violet-50 to-indigo-100',
];

interface VariantDetail {
  id: string;
  title: string;
  sku: string;
  price: number;
  inventory: number;
  reserved: number;
  warehouse: string;
  restockEta?: string;
}

export default function ProductModal({ product, onClose, onAskAssistant }: Props) {
  const [variants, setVariants] = useState<VariantDetail[]>([]);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [addedToCart, setAddedToCart] = useState(false);
  const cart = useCart();

  useEffect(() => {
    getProduct(product.id)
      .then(full => {
        setVariants(full.variants || []);
        if (full.variants?.length > 0) {
          const inStock = full.variants.find((v: VariantDetail) => v.inventory > v.reserved);
          setSelectedVariant((inStock || full.variants[0]).id);
        }
      })
      .catch(() => {});
  }, [product.id]);

  const gradientIndex = parseInt(product.id.replace(/\D/g, ''), 10) || 0;
  const gradient = gradients[gradientIndex % gradients.length];

  const selectedV = variants.find(v => v.id === selectedVariant);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onClick={onClose}>
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/30 backdrop-blur-sm animate-fade-in" />

      {/* Modal */}
      <div
        className="relative bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-hidden flex flex-col md:flex-row animate-bounce-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Image section */}
        <div className={`md:w-1/2 aspect-square md:aspect-auto bg-gradient-to-br ${gradient} flex items-center justify-center relative flex-shrink-0`}>
          <svg className="w-24 h-24 text-white/30" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={0.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M21 11.25v8.25a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5v-8.25M12 4.875A2.625 2.625 0 109.375 7.5H12m0-2.625V7.5m0-2.625A2.625 2.625 0 1114.625 7.5H12m0 0V21m-8.625-9.75h18c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-18c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z" />
          </svg>

          {/* Close button */}
          <button
            onClick={onClose}
            className="absolute top-4 right-4 w-8 h-8 flex items-center justify-center rounded-full bg-white/80 backdrop-blur-sm text-gray-500 hover:text-gray-700 hover:bg-white transition-all"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {/* Stock badge */}
          <div className="absolute top-4 left-4">
            <StockBadge inStock={product.inStock} totalStock={product.totalStock} restockEta={product.restockEta} />
          </div>
        </div>

        {/* Details section */}
        <div className="md:w-1/2 p-6 overflow-y-auto">
          <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">{product.vendor}</p>
          <h2 className="text-xl font-bold text-gray-900 mt-1">{product.title}</h2>

          {/* Rating */}
          <div className="flex items-center gap-2 mt-2">
            <div className="flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <svg
                  key={i}
                  className={`w-4 h-4 ${i < Math.round(product.rating) ? 'text-amber-400' : 'text-gray-200'}`}
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
                </svg>
              ))}
            </div>
            <span className="text-[12px] text-gray-500">{product.rating} ({product.reviewCount} reviews)</span>
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-2 mt-4">
            <span className="text-2xl font-bold text-gray-900">${product.price.toFixed(2)}</span>
            {product.compareAtPrice && (
              <span className="text-base text-gray-400 line-through">${product.compareAtPrice.toFixed(2)}</span>
            )}
          </div>

          {/* Description */}
          <p className="text-sm text-gray-500 leading-relaxed mt-4">{product.description}</p>

          {/* Tags */}
          <div className="flex flex-wrap gap-1.5 mt-4">
            {product.tags.map(tag => (
              <span key={tag} className="px-2 py-0.5 bg-gray-100 text-gray-500 rounded-full text-[10px] font-medium">
                {tag}
              </span>
            ))}
          </div>

          {/* Variants */}
          {variants.length > 0 && (
            <div className="mt-5">
              <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider mb-2">Variants</p>
              <div className="flex flex-wrap gap-2">
                {variants.map(v => {
                  const available = v.inventory - v.reserved;
                  const isSelected = v.id === selectedVariant;
                  return (
                    <button
                      key={v.id}
                      onClick={() => setSelectedVariant(v.id)}
                      disabled={available <= 0}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
                        isSelected
                          ? 'border-shop-500 bg-shop-50 text-shop-700'
                          : available > 0
                            ? 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                            : 'border-gray-100 bg-gray-50 text-gray-300 cursor-not-allowed line-through'
                      }`}
                    >
                      {v.title}
                      {available > 0 && available <= 5 && (
                        <span className="ml-1 text-[9px] text-amber-500">({available} left)</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Selected variant stock info */}
          {selectedV && (
            <div className="mt-4 p-3 bg-gray-50 rounded-xl">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-gray-400">SKU: {selectedV.sku}</span>
                <span className="text-gray-400">Warehouse: {selectedV.warehouse}</span>
              </div>
              <div className="flex items-center justify-between mt-1 text-[12px]">
                <span className="text-gray-600 font-medium">
                  {selectedV.inventory - selectedV.reserved} available
                </span>
                {selectedV.restockEta && (
                  <span className="text-amber-500 text-[11px]">Restocking {selectedV.restockEta}</span>
                )}
              </div>
            </div>
          )}

          {/* Actions */}
          <div className="flex gap-2 mt-6">
            <button
              disabled={!product.inStock || !selectedVariant}
              onClick={() => {
                if (!selectedV || !selectedVariant) return;
                cart.addItem({
                  productId: product.id,
                  variantId: selectedVariant,
                  title: product.title,
                  variantTitle: selectedV.title,
                  price: selectedV.price,
                });
                setAddedToCart(true);
                setTimeout(() => setAddedToCart(false), 2000);
              }}
              className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                addedToCart
                  ? 'bg-shop-500 text-white'
                  : 'bg-gray-900 hover:bg-gray-800 disabled:bg-gray-200 text-white disabled:text-gray-400'
              }`}
            >
              {addedToCart ? 'Added!' : product.inStock ? 'Add to Cart' : 'Out of Stock'}
            </button>
            <button
              onClick={() => onAskAssistant(product)}
              className="px-4 py-3 bg-shop-50 hover:bg-shop-100 text-shop-600 rounded-xl text-sm font-medium transition-colors flex items-center gap-1.5"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
              </svg>
              Ask AI
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
