import { useEffect, useRef, useState } from "react";
import { type Form, type Answers, choices } from "../../model";
import { formsApi } from "../../api";
import { validate } from "./validate";

export function useRespondent(form: Form, preview: boolean) {
  const [index, setIndex] = useState(0),
    [answers, setAnswers] = useState<Answers>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [back, setBack] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const question = form.questions[index],
    last = index === form.questions.length - 1;
  function goToQuestion(i: number) {
    clearTimeout(timer.current);
    setError("");
    setBack(i < index);
    setIndex(i);
  }
  async function next() {
    clearTimeout(timer.current);
    if (busy || !question) return;
    const msg = validate(question, answers[question.id] || "");
    if (msg) return setError(msg);
    if (last && !preview) {
      setBusy(true);
      try {
        await formsApi.submit(form, answers);
      } catch (e) {
        setError((e as Error).message);
        return;
      } finally {
        setBusy(false);
      }
    }
    goToQuestion(index + 1);
  }
  function choose(value: string, advance = false) {
    if (busy) return;
    clearTimeout(timer.current);
    setError("");
    setAnswers({ ...answers, [question.id]: value });
    if (advance && !last)
      timer.current = setTimeout(() => goToQuestion(index + 1), 320);
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (!question || busy || e.ctrlKey || e.altKey || e.metaKey) return;
      const el = e.target as HTMLElement;
      if (el.tagName === "BUTTON" && e.key === "Enter") return;
      if (el.tagName === "SELECT" && e.key.startsWith("Arrow")) return;
      if ((e.key === "Enter" && !e.shiftKey) || e.key === "ArrowDown") {
        e.preventDefault();
        void next();
      } else if (e.key === "ArrowUp" && index) {
        e.preventDefault();
        goToQuestion(index - 1);
      } else if (
        ["Multiple choice", "Yes/No", "Rating"].includes(question.type)
      ) {
        const i =
          question.type === "Rating"
            ? Number(e.key) - 1
            : e.key.toUpperCase().charCodeAt(0) - 65;
        if (e.key.length === 1 && choices(question)[i])
          choose(choices(question)[i], true);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  });

  return {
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
  };
}
