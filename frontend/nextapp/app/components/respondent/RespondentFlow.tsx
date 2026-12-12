import { Check, ChevronUp, ChevronDown, X } from "lucide-react";
import { themeStyle } from "../../themes";
import type { Form } from "../../model";
import { QuestionCard } from "../questions/QuestionCard";
import { useRespondent } from "./useRespondent";
import { useEntrance } from "../../hooks/useEntrance";

export function RespondentFlow({
  form,
  close,
}: {
  form: Form;
  close?: () => void;
}) {
  const {
    index,
    question,
    answers,
    back,
    error,
    busy,
    last,
    choose,
    next,
    goToQuestion,
  } = useRespondent(form, Boolean(close));
  const flowRef = useEntrance<HTMLElement>(
    !question ? "ending" : back ? "back" : "forward",
    index,
  );
  return (
    <main
      ref={flowRef}
      className="flow"
      data-theme={form.theme}
      style={themeStyle(form.theme, form.design)}
    >
      <div className="progress">
        <div
          style={{
            width:
              ((index + (question && answers[question.id] ? 1 : 0)) /
                form.questions.length) *
                100 +
              "%",
          }}
        />
      </div>
      {close && (
        <button className="close" onClick={close}>
          Close preview <X />
        </button>
      )}
      {question ? (
        <div key={question.id} className="slide">
          <QuestionCard
            question={question}
            index={index}
            value={answers[question.id]}
            choose={choose}
          />
          {error && <p role="alert">{error}</p>}
          <div className="proceed">
            <button className="primary" onClick={next} disabled={busy}>
              {busy ? "Sending…" : last ? "Submit" : "OK"} <Check />
            </button>
            <small>
              press <b>Enter ↵</b>
              {question.type === "Long text" &&
                " · Shift + Enter for a new line"}
            </small>
          </div>
        </div>
      ) : (
        <center className="slide">
          <Check size={48} />
          <h1>{form.ending}</h1>
          {close && <button onClick={close}>Return to editor</button>}
        </center>
      )}
      {question && (
        <footer>
          {index + 1} / {form.questions.length}
          <button
            disabled={!index || busy}
            aria-label="Previous"
            onClick={() => goToQuestion(index - 1)}
          >
            <ChevronUp />
          </button>
          <button disabled={busy} aria-label="Next" onClick={next}>
            <ChevronDown />
          </button>
        </footer>
      )}
    </main>
  );
}
