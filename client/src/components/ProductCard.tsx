import type { ProductSummary } from '../api/client';
import StockBadge from './StockBadge';

// Color gradients for product image placeholders
const gradients = [
  'from-rose-100 via-pink-50 to-fuchsia-100',
  'from-blue-100 via-indigo-50 to-violet-100',
  'from-amber-100 via-yellow-50 to-orange-100',
  'from-emerald-100 via-green-50 to-teal-100',
  'from-sky-100 via-cyan-50 to-blue-100',
  'from-purple-100 via-violet-50 to-indigo-100',
  'from-orange-100 via-amber-50 to-yellow-100',
  'from-teal-100 via-emerald-50 to-green-100',
  'from-pink-100 via-rose-50 to-red-100',
  'from-indigo-100 via-blue-50 to-sky-100',
  'from-lime-100 via-green-50 to-emerald-100',
  'from-fuchsia-100 via-pink-50 to-rose-100',
];

// Category icons
const categoryIcons: Record<string, string> = {
  Tops: 'M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5',
  Bottoms: 'M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6z',
  Accessories: 'M21 11.25v8.25a1.5 1.5 0 01-1.5 1.5H5.25a1.5 1.5 0 01-1.5-1.5v-8.25M12 4.875A2.625 2.625 0 109.375 7.5H12m0-2.625V7.5m0-2.625A2.625 2.625 0 1114.625 7.5H12m0 0V21m-8.625-9.75h18c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125h-18c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125z',
  Footwear: 'M15.362 5.214A8.252 8.252 0 0112 21 8.25 8.25 0 016.038 7.048 8.287 8.287 0 009 9.6a8.983 8.983 0 013.361-6.867 8.21 8.21 0 003 2.48z',
  Activewear: 'M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z',
};

interface Props {
  product: ProductSummary;
  index: number;
  onClick: () => void;
  onAskAssistant: () => void;
}

export default function ProductCard({ product, index, onClick, onAskAssistant }: Props) {
  const gradient = gradients[index % gradients.length];
  const icon = categoryIcons[product.category] || categoryIcons.Accessories;

  return (
    <div
      className="group bg-white rounded-2xl overflow-hidden hover-lift cursor-pointer border border-gray-100 animate-fade-in-up"
      style={{ animationDelay: `${index * 60}ms` }}
      onClick={onClick}
    >
      {/* Image placeholder */}
      <div className={`relative aspect-[4/5] bg-gradient-to-br ${gradient} flex items-center justify-center overflow-hidden`}>
        <svg className="w-16 h-16 text-white/40" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={0.75}>
          <path strokeLinecap="round" strokeLinejoin="round" d={icon} />
        </svg>

        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/5 transition-colors duration-300" />

        {/* Stock badge */}
        <div className="absolute top-3 left-3">
          <StockBadge inStock={product.inStock} totalStock={product.totalStock} restockEta={product.restockEta} />
        </div>

        {/* Sale badge */}
        {product.compareAtPrice && (
          <div className="absolute top-3 right-3 px-2 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded-full">
            SALE
          </div>
        )}

        {/* Ask AI button — appears on hover */}
        <button
          onClick={e => { e.stopPropagation(); onAskAssistant(); }}
          className="absolute bottom-3 right-3 flex items-center gap-1.5 px-3 py-1.5 bg-white/95 backdrop-blur-sm rounded-lg text-[11px] font-medium text-gray-700 shadow-lg opacity-0 translate-y-2 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-300 hover:bg-shop-50 hover:text-shop-700"
        >
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09z" />
          </svg>
          Ask AI
        </button>
      </div>

      {/* Details */}
      <div className="p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] text-gray-400 font-medium uppercase tracking-wider">{product.vendor}</p>
            <h3 className="text-sm font-semibold text-gray-900 mt-0.5 truncate">{product.title}</h3>
          </div>
        </div>

        <p className="text-[12px] text-gray-400 mt-1.5 line-clamp-2 leading-relaxed">{product.description}</p>

        <div className="flex items-center justify-between mt-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-base font-bold text-gray-900">${product.price.toFixed(2)}</span>
            {product.compareAtPrice && (
              <span className="text-xs text-gray-400 line-through">${product.compareAtPrice.toFixed(2)}</span>
            )}
          </div>

          {/* Rating */}
          <div className="flex items-center gap-1">
            <svg className="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
            </svg>
            <span className="text-[11px] text-gray-500 font-medium">{product.rating}</span>
            <span className="text-[10px] text-gray-300">({product.reviewCount})</span>
          </div>
        </div>
      </div>
    </div>
  );
}
