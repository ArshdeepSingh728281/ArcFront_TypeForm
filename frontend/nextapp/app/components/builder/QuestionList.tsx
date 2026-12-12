import { Plus, GripVertical, Flag } from "lucide-react";
import type { EditorProps } from "../../hooks/useBuilder";
import { useEffect, useRef } from "react";
import { Badge } from "./Badge";
export function QuestionList({ builder, form }: EditorProps) {
  const drag = useRef(0);
  const { panel, showDialog, pick, editor } = builder;
  const { questions, question, index, moveQuestion } = editor;
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    list.current
      ?.querySelector(".current")
      ?.scrollIntoView({ block: "nearest" });
  }, [index, panel, question?.id]);

  return (
    <aside className={"left " + (panel === "left" ? "shown" : "")}>
      <div className="sideTitle">
        Content
        <button
          className="smallAdd"
          title="Add question"
          onClick={() => showDialog("Add content")}
        >
          <Plus />
        </button>
      </div>
      <div className="scroll" ref={list}>
        {questions.map((item, i) => (
          <button
            key={item.id}
            draggable
            onDragStart={() => (drag.current = i)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => moveQuestion(drag.current, i)}
            className={"item " + (index === i ? "current" : "")}
            onClick={() => pick(i)}
          >
            <GripVertical className="grip" size={14} />
            <Badge type={item.type} n={i + 1} />
            <span>{item.title || "Your question here"}</span>
          </button>
        ))}
        <button className="add" onClick={() => showDialog("Add content")}>
          <Plus />
          Add content
        </button>
      </div>
      <div className="end">
        <strong>Endings</strong>
        <button
          className={"item " + (!question ? "current" : "")}
          onClick={() => pick(questions.length)}
        >
          <span className="badge">
            <Flag size={15} />A
          </span>
          <span>{form.ending}</span>
        </button>
      </div>
    </aside>
  );
}
