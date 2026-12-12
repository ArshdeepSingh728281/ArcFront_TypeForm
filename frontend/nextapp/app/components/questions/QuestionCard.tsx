import { ArrowRight } from "lucide-react";
import { AnswerInput, type AnswerProps } from "./AnswerInput";
export function QuestionCard({
  question,
  index,
  value,
  choose,
  edit,
}: AnswerProps & { index: number }) {
  return (
    <article className={question.art ? "illustrated" : ""}>
      <div className="copy">
        <span className="num">
          {index + 1}
          <ArrowRight size={17} />
        </span>
        {edit ? (
          <div className="prompt">
            <textarea
              aria-label="Question title"
              rows={1}
              maxLength={500}
              placeholder="Your question here"
              value={question.title}
              onChange={(e) => edit({ title: e.target.value })}
            />
            {question.required && <sup>*</sup>}
          </div>
        ) : (
          <h1>
            {question.title || "Your question here"}
            {question.required && " *"}
          </h1>
        )}
        {edit ? (
          <textarea
            rows={1}
            maxLength={2000}
            aria-label="Description"
            className="help"
            value={question.description}
            placeholder="Description (optional)"
            onChange={(e) => edit({ description: e.target.value })}
          />
        ) : (
          question.description && <p className="help">{question.description}</p>
        )}
        <div className="answer">
          <AnswerInput
            question={question}
            value={value}
            choose={choose}
            edit={edit}
          />
        </div>
      </div>
      {question.art && <div className="art" aria-hidden />}
    </article>
  );
}
