export default function EmptyState({ icon: Icon, message, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
      {Icon && <Icon size={24} className="text-text-tertiary" aria-hidden="true" />}
      <p className="text-sm text-text-secondary">{message}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-white transition-transform duration-instant active:scale-[0.97]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
