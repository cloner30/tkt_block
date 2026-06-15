import { formatPrice } from '../types';

interface MinPriceBadgeProps {
  price?: number;
  className?: string;
}

export default function MinPriceBadge({ price, className = '' }: MinPriceBadgeProps) {
  if (price == null) {
    return (
      <span
        className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-gray-100 text-gray-600 ${className}`}
      >
        Min price: Not set
      </span>
    );
  }

  return (
    <span
      className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 ${className}`}
    >
      Min. selling price: {formatPrice(price)} / seat
    </span>
  );
}
