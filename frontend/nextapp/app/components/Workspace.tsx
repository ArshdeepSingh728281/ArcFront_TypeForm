import { ModeToggle } from "./ModeToggle";
import {
  Plus,
  PenLine,
  Copy,
  Trash2,
  FileText,
  Search,
  ChevronRight,
} from "lucide-react";
import { FormAssistant } from "./ai/FormAssistant";
import type { Builder } from "../hooks/useBuilder";
import { useState } from "react";
import type { Form } from "../model";
import { useEntrance } from "../hooks/useEntrance";
import { DeleteFormDialog } from "./dialogs/DeleteFormDialog";
export function Workspace({ builder }: { builder: Builder }) {
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [target, setTarget] = useState<Form>();
  const workspaceRef = useEntrance<HTMLElement>("workspace");
  const { forms, create, duplicate, remove } = builder;
  const visibleForms = forms.filter((form) =>
    (form.title || "Untitled form")
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <div className="Workspace">
      <div className="workspaceHeader">
        <span className="logo" />
        Arcform
        <ChevronRight size={16} />
        <span className="workspaceName">My workspace</span>
        <ModeToggle />
        <span className="avatar">A</span>
      </div>
      <main ref={workspaceRef}>
        <FormAssistant builder={builder} />
        <div className="libraryBar">
          <h2>
            All forms <span>{visibleForms.length}</span>
          </h2>
          <label className="searchForms">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search forms"
              aria-label="Search forms"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
          <button
            className="dark"
            aria-expanded={creating}
            onClick={() => setCreating(!creating)}
          >
            <Plus />
            New form
          </button>
        </div>
        {creating && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              create(name);
            }}
          >
            <input
              autoFocus
              aria-label="New form title"
              placeholder="New form title"
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <button className="dark">
              <Plus />
              Create form
            </button>
          </form>
        )}
        {!forms.length && <p>Create your first form above to get started.</p>}
        {!!forms.length && !visibleForms.length && (
          <p>
            No matching forms.{" "}
            <button className="link" onClick={() => setSearch("")}>
              Clear search
            </button>
          </p>
        )}
        {visibleForms.map((item) => (
          <div className="entry" key={item.id}>
            <a href={"/?edit=" + encodeURIComponent(item.id)}>
              <span className="formIcon">
                <FileText />
              </span>
              <span className="formTitle">{item.title || "Untitled form"}</span>
              <span className={item.published ? "live" : "draft"}>
                {item.published ? "Published" : "Draft"}
              </span>
              <small>
                {item.count} {item.count === 1 ? "response" : "responses"}
              </small>
              <span className="editLink">
                <PenLine /> Edit
              </span>
            </a>
            <button
              title="Duplicate form"
              onClick={() => {
                setSearch("");
                duplicate(item);
              }}
            >
              <Copy />
            </button>
            <button title="Delete form" onClick={() => setTarget(item)}>
              <Trash2 />
            </button>
          </div>
        ))}
      </main>
      {target && (
        <DeleteFormDialog
          form={target}
          remove={remove}
          close={() => setTarget(undefined)}
        />
      )}
    </div>
  );
}
