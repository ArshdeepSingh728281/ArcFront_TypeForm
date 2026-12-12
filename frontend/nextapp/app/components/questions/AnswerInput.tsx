import { Star } from "lucide-react";
import { choices, type Question } from "../../model";
import { ChoiceInput } from "./ChoiceInput";

export type AnswerProps = {
  question: Question;
  value?: string;
  choose?: (label: string, advance?: boolean) => void;
  edit?: (patch: Partial<Question>) => void;
};
export function AnswerInput({
  question,
  value = "",
  choose,
  edit,
}: AnswerProps) {
  const options = choices(question);
  if (question.type === "Rating")
    return (
      <div className="stars">
        {options.map((v) => (
          <button
            key={v}
            aria-label={v + " stars"}
            onClick={() => choose?.(v, true)}
          >
            <Star size={35} fill={v <= value ? "currentColor" : "none"} />
            {v}
          </button>
        ))}
      </div>
    );
  if (question.type === "Dropdown")
    return (
      <select
        aria-label="Choose an option"
        disabled={!!edit}
        value={value}
        onChange={(e) => choose?.(e.target.value)}
      >
        <option value="">Select an option</option>
        {options.map((label, i) => (
          <option key={i}>{label}</option>
        ))}
      </select>
    );
  if (["Multiple choice", "Yes/No"].includes(question.type))
    return (
      <ChoiceInput
        question={question}
        choose={choose}
        value={value}
        edit={edit}
      />
    );
  if (question.type === "Long text")
    return (
      <textarea
        autoFocus={!edit}
        readOnly={!!edit}
        maxLength={5000}
        rows={2}
        placeholder="Type your answer here…"
        value={value}
        onChange={(e) => choose?.(e.target.value)}
      />
    );
  return (
    <input
      autoFocus={!edit}
      readOnly={!!edit}
      maxLength={5000}
      inputMode={
        question.type === "Number"
          ? "decimal"
          : question.type === "Email"
            ? "email"
            : "text"
      }
      placeholder={
        question.type === "Email"
          ? "name@example.com"
          : question.type === "Number"
            ? "Type a number…"
            : "Type your answer here…"
      }
      value={value}
      onChange={(e) => choose?.(e.target.value)}
    />
  );
}
