import type { Category } from '../api/client';

interface Props {
  categories: Category[];
  active: string | null;
  onSelect: (cat: string | null) => void;
}

export default function CategoryBar({ categories, active, onSelect }: Props) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none animate-fade-in" style={{ animationDelay: '100ms' }}>
      <button
        onClick={() => onSelect(null)}
        className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
          active === null
            ? 'bg-gray-900 text-white shadow-sm'
            : 'bg-white text-gray-500 hover:text-gray-700 hover:bg-gray-50 border border-gray-200'
        }`}
      >
        All
      </button>
      {categories.map(cat => (
        <button
          key={cat.name}
          onClick={() => onSelect(active === cat.name ? null : cat.name)}
          className={`flex-shrink-0 flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
            active === cat.name
              ? 'bg-gray-900 text-white shadow-sm'
              : 'bg-white text-gray-500 hover:text-gray-700 hover:bg-gray-50 border border-gray-200'
          }`}
        >
          {cat.name}
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${
            active === cat.name
              ? 'bg-white/20 text-white/80'
              : 'bg-gray-100 text-gray-400'
          }`}>
            {cat.count}
          </span>
        </button>
      ))}
    </div>
  );
}
