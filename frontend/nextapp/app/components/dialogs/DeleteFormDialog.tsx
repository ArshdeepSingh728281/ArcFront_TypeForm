import { useLayoutEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useEntrance } from "../../hooks/useEntrance";
import type { Form } from "../../model";

type Props = {
  form: Form;
  remove: (form: Form) => Promise<void>;
  close: () => void;
};

export function DeleteFormDialog({ form, remove, close }: Props) {
  const popup = useEntrance<HTMLDialogElement>("popup");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const dialog = popup.current!;
    dialog.showModal();
    return () => dialog.close();
  }, [popup]);

  async function confirmDelete() {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await remove(form);
      close();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not delete the form. Please try again.",
      );
      setPending(false);
    }
  }

  return (
    <dialog
      ref={popup}
      className="dialog deleteForm"
      aria-labelledby="delete-title"
      aria-describedby="delete-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) close();
      }}
    >
      <div className="deleteIcon">
        <Trash2 size={21} />
      </div>
      <h2 id="delete-title">Delete form?</h2>
      <p id="delete-description">
        This will permanently delete{" "}
        <strong>{form.title || "Untitled form"}</strong> and all its responses.
        You can’t undo this action.
      </p>
      {error && <p role="alert">{error}</p>}
      <div className="row">
        <button className="outline" disabled={pending} onClick={close}>
          Cancel
        </button>
        <button className="danger" disabled={pending} onClick={confirmDelete}>
          {pending ? "Deleting…" : "Delete form"}
        </button>
      </div>
    </dialog>
  );
}
