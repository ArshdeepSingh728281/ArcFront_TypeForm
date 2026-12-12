import { useState, useEffect } from "react";
import {
  createQuestion,
  type Form,
  type DialogName,
  type Question,
} from "../model";
import { formsApi } from "../api";
import { useDraft } from "./useDraft";
import { useQuestions } from "./useQuestions";

export function useBuilder() {
  const [forms, setForms] = useState<Form[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, notify] = useState("");
  const [modal, showDialog] = useState<DialogName>("");
  const [panel, setPanel] = useState("");
  const [fatal, setError] = useState("");
  const [publicForm, setPublicForm] = useState<Form>();
  const draft = useDraft(notify);
  const { form, loadDraft, persist } = draft;
  const editor = useQuestions(form, draft.change);
  const { select } = editor;

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const key = params.get("f");
    if (key !== null) {
      formsApi
        .published(key)
        .then((data) =>
          setPublicForm({ ...data, id: key, published: data.rev, count: 0 }),
        )
        .catch((error) => setError(error.message));
      return;
    }
    formsApi
      .list()
      .then((data) => {
        setForms(data);
        const editId = params.get("edit");
        const selected = data.find((item) => item.id === editId);
        if (selected) loadDraft(selected);
        else if (editId) {
          window.history.replaceState(null, "", "/");
          notify("Form unavailable. Choose another form.");
        }
        setLoading(false);
      })
      .catch((error) => setError(error.message));
  }, [loadDraft]);

  // Refresh counts and titles when Back restores a cached workspace.
  useEffect(() => {
    function onRestore(event: PageTransitionEvent) {
      if (event.persisted) location.reload();
    }
    window.addEventListener("pageshow", onRestore);
    return () => window.removeEventListener("pageshow", onRestore);
  }, []);

  useEffect(() => {
    if (message) {
      const t = setTimeout(() => notify(""), 3600);
      return () => clearTimeout(t);
    }
  }, [message]);

  function workspace() {
    persist("save", () => location.assign("/"));
  }

  async function create(name: string) {
    const definition = {
      title: name.trim() || "Untitled form",
      questions: [createQuestion("Short text")],
      theme: "Blue",
      ending: "Thanks for your feedback!",
    };
    try {
      const metadata = await formsApi.create(definition);
      location.assign("/?edit=" + encodeURIComponent(metadata.id));
    } catch (error) {
      notify((error as Error).message);
    }
  }

  async function duplicate(source: Form) {
    const { questions, theme, design, ending } = source;
    const title = source.title.slice(0, 110) + " copy";
    const definition = { title, questions, theme, design, ending };
    try {
      const metadata = await formsApi.create(definition);
      setForms((current) => [...current, { ...definition, ...metadata }]);
      notify("Form duplicated");
    } catch (error) {
      notify((error as Error).message);
    }
  }

  async function remove(target: Form) {
    await formsApi.remove(target.id);
    setForms((current) => current.filter((item) => item.id !== target.id));
    notify("Form deleted");
  }
  function pick(index: number) {
    select(index);
    setPanel("");
  }
  function insert(item: Question) {
    editor.insertQuestion(item);
    showDialog("");
    setPanel("");
  }
  function publish() {
    persist("publish", () => showDialog("Share"));
  }

  return {
    form,
    status: draft.status,
    change: draft.change,
    persist,
    editor,
    forms,
    loading,
    workspace,
    create,
    duplicate,
    remove,
    pick,
    insert,
    publish,
    message,
    notify,
    modal,
    showDialog,
    panel,
    setPanel,
    fatal,
    publicForm,
  };
}

export type Builder = ReturnType<typeof useBuilder>;
export type EditorProps = { builder: Builder; form: Form };
