import { categoryStyle, tint } from '@/lib/utils/colors';

const SIZES = {
  sm: 'h-8 w-8 text-base rounded-lg',
  md: 'h-10 w-10 text-lg rounded-xl',
  lg: 'h-12 w-12 text-2xl rounded-2xl',
};

/** Coloured tile with the category's emoji. */
export default function CategoryIcon({ category, size = 'md' }: { category: string; size?: keyof typeof SIZES }) {
  const { icon, color } = categoryStyle(category);
  return (
    <span
      className={`${SIZES[size]} shrink-0 inline-flex items-center justify-center`}
      style={{ backgroundColor: tint(color, 18) }}
      aria-hidden
    >
      {icon}
    </span>
  );
}
