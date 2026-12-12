import {
  X,
  ChevronDown,
  Trash2,
  Image as Picture,
  Copy,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import type { Builder } from "../../hooks/useBuilder";
import { Badge } from "./Badge";
export function QuestionSettings({ builder }: { builder: Builder }) {
  const { panel, setPanel, showDialog, insert, editor } = builder;
  const {
    questions,
    question,
    index,
    editQuestion,
    moveQuestion,
    deleteQuestion,
  } = editor;
  return (
    <aside className={"right " + (panel === "right" ? "shown" : "")}>
      <div className="sideTitle">
        {question ? "Question" : "Ending"} settings
        <button className="mobileOnly" onClick={() => setPanel("")}>
          <X />
        </button>
      </div>
      {question ? (
        <>
          <section>
            <label>Question type</label>
            <button
              className="type"
              onClick={() => showDialog("Question type")}
            >
              <Badge type={question.type} />
              {question.type}
              <ChevronDown size={16} />
            </button>
            <button
              className="setting"
              role="switch"
              aria-checked={question.required}
              onClick={() => editQuestion({ required: !question.required })}
            >
              Required
              <span className={"toggle " + (question.required ? "yes" : "")} />
            </button>
            {question.type === "Dropdown" && (
              <>
                <label>Choices · one per line</label>
                <textarea
                  className="options"
                  rows={5}
                  value={question.options.join("\n")}
                  onChange={(e) =>
                    editQuestion({ options: e.target.value.split("\n") })
                  }
                />
              </>
            )}
          </section>
          <section>
            <label>Image or video</label>
            {question.art ? (
              <div className="thumb">
                <button
                  title="Remove illustration"
                  onClick={() => editQuestion({ art: false })}
                >
                  <Trash2 size={16} />
                </button>
              </div>
            ) : (
              <button
                className="outline full"
                onClick={() => editQuestion({ art: true })}
              >
                <Picture />
                Add illustration
              </button>
            )}
          </section>
          <section className="tools">
            <button
              onClick={() => insert({ ...question, id: crypto.randomUUID() })}
            >
              <Copy />
              Duplicate question
            </button>
            <button className="red" onClick={deleteQuestion}>
              <Trash2 />
              Delete question
            </button>
            <div className="row">
              <button
                disabled={!index}
                title="Move up"
                onClick={() => moveQuestion(index, index - 1)}
              >
                <ArrowUp />
              </button>
              <button
                disabled={index === questions.length - 1}
                title="Move down"
                onClick={() => moveQuestion(index, index + 1)}
              >
                <ArrowDown />
              </button>
            </div>
          </section>
        </>
      ) : (
        <section>Click the message to edit your thank-you screen.</section>
      )}
    </aside>
  );
}
