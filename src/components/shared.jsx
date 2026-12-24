import {
  Utensils,
  BedDouble,
  Car,
  Ticket,
  ShoppingBag,
  MoreHorizontal,
} from 'lucide-react';
import { CATEGORY_MAP } from '../data/constants';
import { getInitials } from '../utils/format';

const ICON_COMPONENTS = {
  food: Utensils,
  stay: BedDouble,
  transport: Car,
  activities: Ticket,
  shopping: ShoppingBag,
  other: MoreHorizontal,
};

export function Avatar({ member, size = 32, fontSize }) {
  const name = member?.name || '?';
  const color = member?.color || '#606B66';
  const computedFont = fontSize || Math.round(size * 0.36);

  return (
    <span
      className="avatar"
      title={name}
      aria-label={name}
      style={{
        width: size,
        height: size,
        backgroundColor: color,
        fontSize: computedFont,
      }}
    >
      {getInitials(name)}
    </span>
  );
}

export function CategoryIcon({ categoryId, size = 18 }) {
  const Icon = ICON_COMPONENTS[categoryId] || MoreHorizontal;
  return <Icon size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function CategoryBadgeBox({ categoryId, size = 40 }) {
  const meta = CATEGORY_MAP[categoryId] || CATEGORY_MAP.other;
  return (
    <span
      className="cat-icon-box"
      style={{
        width: size,
        height: size,
        backgroundColor: meta.soft,
        color: meta.color,
      }}
      aria-hidden="true"
    >
      <CategoryIcon categoryId={categoryId} size={Math.round(size * 0.46)} />
    </span>
  );
}
