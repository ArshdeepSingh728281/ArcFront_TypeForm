import { useState } from "react";
import type { Form, Question } from "../model";

export function useQuestions(
  form: Form | undefined,
  change: (patch: Partial<Form>) => void,
) {
  const [index, select] = useState(0);
  const questions = form?.questions ?? [];
  const question = questions[index];
  function editQuestion(patch: Partial<Question>) {
    change({
      questions: questions.map((item, position) =>
        position === index ? { ...item, ...patch } : item,
      ),
    });
  }
  function insertQuestion(item: Question) {
    const updated = [...questions];
    const position = Math.min(index + 1, questions.length);
    updated.splice(position, 0, item);
    change({ questions: updated });
    select(position);
  }
  function moveQuestion(from: number, to: number) {
    const updated = [...questions];
    const [item] = updated.splice(from, 1);
    updated.splice(to, 0, item);
    change({ questions: updated });
    select(to);
  }
  function deleteQuestion() {
    change({ questions: questions.filter((item) => item !== question) });
    select(Math.max(0, index - 1));
  }
  return {
    index,
    select,
    questions,
    question,
    editQuestion,
    insertQuestion,
    moveQuestion,
    deleteQuestion,
  };
}
