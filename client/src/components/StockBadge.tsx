interface Props {
  inStock: boolean;
  totalStock: number;
  restockEta: string | null;
  compact?: boolean;
}

export default function StockBadge({ inStock, totalStock, restockEta, compact }: Props) {
  if (!inStock) {
    return (
      <div className={`inline-flex items-center gap-1.5 ${compact ? 'px-1.5 py-0.5' : 'px-2.5 py-1'} rounded-full bg-red-50 border border-red-100`}>
        <div className="w-1.5 h-1.5 rounded-full bg-red-400" />
        <span className={`font-medium text-red-600 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
          Out of stock
          {restockEta && !compact && <span className="text-red-400 ml-1">Restocking {restockEta}</span>}
        </span>
      </div>
    );
  }

  if (totalStock <= 10) {
    return (
      <div className={`inline-flex items-center gap-1.5 ${compact ? 'px-1.5 py-0.5' : 'px-2.5 py-1'} rounded-full bg-amber-50 border border-amber-100`}>
        <div className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse-soft" />
        <span className={`font-medium text-amber-600 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
          Low stock ({totalStock} left)
        </span>
      </div>
    );
  }

  return (
    <div className={`inline-flex items-center gap-1.5 ${compact ? 'px-1.5 py-0.5' : 'px-2.5 py-1'} rounded-full bg-emerald-50 border border-emerald-100`}>
      <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      <span className={`font-medium text-emerald-600 ${compact ? 'text-[9px]' : 'text-[10px]'}`}>
        In stock
      </span>
    </div>
  );
}
