import { ICONS, type IconName } from '@/lib/icons';

/** One icon from src/lib/icons.ts. Decorative: hidden from screen readers. */
export function Icon({
  name,
  size = 16,
  className,
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      aria-hidden="true"
      className={className}
      // The markup is a fixed string from icons.ts, never user input.
      dangerouslySetInnerHTML={{ __html: ICONS[name] }}
      fill="none"
      height={size}
      viewBox="0 0 18 18"
      width={size}
    />
  );
}
