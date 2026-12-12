import { useState, useRef, useEffect, useCallback } from "react";
import type { Form, SaveAction } from "../model";
import { formsApi } from "../api";

export function useDraft(notify: (message: string) => void) {
  const [form, setForm] = useState<Form>();
  const [status, setStatus] = useState("Saved");
  const latest = useRef<Form | undefined>(undefined);
  const queue = useRef(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const loadDraft = useCallback((next?: Form) => {
    clearTimeout(timer.current);
    latest.current = next;
    setForm(next);
    setStatus("Saved");
  }, []);

  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (status !== "Saved") {
        e.preventDefault();
        e.returnValue = true;
      }
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [status]);

  // Each request must use the revision returned by the previous save.
  function persist(action: SaveAction = "save", after?: () => void) {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      const snapshot = latest.current;
      if (!snapshot) return;
      if (status === "Saved" && action === "save" && after) {
        after();
        return;
      }
      setStatus("Saving…");
      try {
        const version = await formsApi.save(snapshot, action);
        // Keep edits typed while the server was saving this snapshot.
        if (latest.current?.id !== snapshot.id) return;
        const unchanged = latest.current === snapshot;
        const updated = { ...latest.current, ...version };
        latest.current = updated;
        setForm(updated);
        if (unchanged) setStatus("Saved");
        if (action !== "save")
          notify(action === "publish" ? "Form published" : "Form unpublished");
        after?.();
      } catch (error) {
        setStatus("Retry save");
        notify((error as Error).message);
      }
    });
  }
  function change(patch: Partial<Form>) {
    if (!latest.current) return;
    const updated = { ...latest.current, ...patch };
    latest.current = updated;
    setForm(updated);
    setStatus("Saving…");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => persist(), 450);
  }
  return { form, status, loadDraft, change, persist };
}
