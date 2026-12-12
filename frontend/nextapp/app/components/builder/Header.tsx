import { ModeToggle } from "../ModeToggle";
import { ChevronRight, Play, Check, Sparkles } from "lucide-react";
import type { EditorProps } from "../../hooks/useBuilder";

export function Header({ builder, form }: EditorProps) {
  const { workspace, change, setPanel, showDialog, status, publish } = builder;
  const published = form.published;
  const questions = form.questions;
  return (
    <header>
      <div className="row crumb">
        <button title="Workspace" onClick={workspace}>
          <span className="logo" />
          <span className="wide">My workspace</span>
        </button>
        <ChevronRight size={15} />
        <input
          aria-label="Form title"
          maxLength={120}
          value={form.title}
          placeholder="Untitled form"
          onChange={(e) => change({ title: e.target.value })}
        />
      </div>
      <nav>
        <button className="active" onClick={() => setPanel("")}>
          Content
        </button>
        <button onClick={() => showDialog("Share")}>Share</button>
        <button onClick={() => showDialog("Results")}>Results</button>
        <button className="aiEdit" onClick={() => showDialog("Edit with AI")}>
          <Sparkles size={15} /> Edit with AI
        </button>
      </nav>
      <div className="row actions">
        <button
          title="Preview"
          disabled={!questions.length}
          className="outline"
          onClick={() => showDialog("Preview")}
        >
          <Play size={15} />
          <span className="wide">Preview</span>
        </button>
        <button className="dark" onClick={publish}>
          {published === form.rev && status === "Saved"
            ? "Published"
            : "Publish"}
          {published === form.rev && status === "Saved" && <Check size={15} />}
        </button>
        <ModeToggle />
        <span className="avatar">A</span>
      </div>
    </header>
  );
}
