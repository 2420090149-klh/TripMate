export function Toast({ toast, onDismiss }) {
  if (!toast) return null;

  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div className="toast">
        <span>{toast.message}</span>
        {toast.onUndo && (
          <button
            type="button"
            className="toast-undo"
            onClick={() => {
              toast.onUndo();
              onDismiss();
            }}
          >
            Undo
          </button>
        )}
      </div>
    </div>
  );
}
