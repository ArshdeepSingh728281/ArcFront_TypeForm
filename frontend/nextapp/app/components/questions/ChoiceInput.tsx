import { Check, X, Plus } from "lucide-react";
import { choices } from "../../model";
import type { AnswerProps } from "./AnswerInput";

export function ChoiceInput({ question, value, edit, choose }: AnswerProps) {
  const options = choices(question);
  const editable = edit && question.type === "Multiple choice";
  function updateOption(i: number, label?: string) {
    edit?.({
      options:
        label === undefined
          ? options.filter((_, j) => i !== j)
          : options.map((v, j) => (i === j ? label : v)),
    });
  }

  return (
    <>
      {options.map((label, i) => (
        <div key={i} className="choiceRow">
          <div
            className={"choice " + (label === value && value ? "selected" : "")}
            role={edit ? undefined : "button"}
            tabIndex={edit ? undefined : 0}
            onKeyDown={(e) => {
              if (!edit && ["Enter", " "].includes(e.key)) {
                e.preventDefault();
                e.stopPropagation();
                choose?.(label, true);
              }
            }}
            onClick={() => choose?.(label, true)}
          >
            <kbd>{i < 26 ? String.fromCharCode(65 + i) : i + 1}</kbd>
            {editable ? (
              <input
                aria-label={"Choice " + (i + 1)}
                value={label}
                onChange={(e) => updateOption(i, e.target.value)}
              />
            ) : (
              label
            )}
            {label === value && value && <Check />}
          </div>
          {editable && options.length > 2 && (
            <button title="Remove choice" onClick={() => updateOption(i)}>
              <X />
            </button>
          )}
        </div>
      ))}
      {editable && options.length < 50 && (
        <button
          className="link"
          onClick={() =>
            edit({ options: [...options, "Choice " + (options.length + 1)] })
          }
        >
          <Plus />
          Add choice
        </button>
      )}
    </>
  );
}
