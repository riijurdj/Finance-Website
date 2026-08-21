const SHAPES = {
  card: 'rounded-lg h-28',
  row: 'rounded-md h-10',
  text: 'rounded-md h-4',
  circle: 'rounded-full h-10 w-10',
};

// Matches the exact shape of the content it replaces (§6, §8.4) — zero layout
// shift when real data arrives. Shimmer is the one animation allowed to loop.
export default function Skeleton({ shape = 'text', className = '' }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`animate-shimmer bg-border-subtle ${SHAPES[shape]} ${className}`}
    />
  );
}
