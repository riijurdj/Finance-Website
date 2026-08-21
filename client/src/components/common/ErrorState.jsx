export default function ErrorState({ message = 'Something went wrong.', onRetry }) {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 py-10 text-center">
      <p className="text-sm text-negative">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md border border-border-subtle px-4 py-2 text-sm font-medium text-text-primary transition-transform duration-instant active:scale-[0.97]"
        >
          Try again
        </button>
      )}
    </div>
  );
}
