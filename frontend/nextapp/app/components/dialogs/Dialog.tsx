import { X, Check } from "lucide-react";
import type { Builder } from "../../hooks/useBuilder";
import { useEntrance } from "../../hooks/useEntrance";
import { Share } from "./Share";
import { FormAssistant } from "../ai/FormAssistant";
import { Badge } from "../builder/Badge";
import Results from "../results/Results";
import { questionTypes, createQuestion, type QuestionType } from "../../model";
const themes = ["Blue", "Forest", "Plum"];
const kinds = Object.keys(questionTypes) as QuestionType[];
export function Dialog({ builder }: { builder: Builder }) {
  const { form, modal, showDialog, insert, change, editor } = builder;
  const { question, editQuestion } = editor;
  const popupRef = useEntrance<HTMLElement>("popup", modal);
  return (
    <div
      className="shade"
      onMouseDown={(e) => {
        if (form && e.target === e.currentTarget) showDialog("");
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-label={modal}
        ref={popupRef}
        className={"dialog " + (modal === "Edit with AI" ? "aiDialog" : modal)}
      >
        <div className="row heading">
          <h2>
            {modal}
            {modal === "Results" && (
              <span className="resultTitle">{form?.title}</span>
            )}
          </h2>
          {form && (
            <button title="Close" onClick={() => showDialog("")}>
              <X />
            </button>
          )}
        </div>
        {["Question type", "Add content"].includes(modal) && (
          <div className="grid">
            {kinds.map((kind) => (
              <button
                key={kind}
                onClick={() => {
                  if (modal === "Add content") insert(createQuestion(kind));
                  else
                    editQuestion({
                      type: kind,
                      options: question.options.length
                        ? question.options
                        : createQuestion(kind).options,
                    });
                  showDialog("");
                }}
              >
                <Badge type={kind} />
                {kind}
              </button>
            ))}
          </div>
        )}
        {modal === "Design" &&
          themes.map((theme) => (
            <button
              key={theme}
              className="theme"
              data-theme={theme}
              onClick={() => change({ theme })}
            >
              {theme}
              {form?.theme === theme && <Check />}
            </button>
          ))}
        {modal === "Share" && form && <Share builder={builder} form={form} />}
        {modal === "Edit with AI" && form && (
          <FormAssistant builder={builder} current={form} />
        )}
        {modal === "Results" && form && <Results form={form} />}
      </section>
    </div>
  );
}
