import type { Question } from "../../model";
export function validate(question: Question, value: string) {
  const trimmed = value.trim();
  if (!trimmed) return question.required ? "Please fill this in." : "";
  if (
    question.type === "Email" &&
    (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed) || trimmed.length > 254)
  )
    return "Enter a valid email address.";
  if (
    question.type === "Number" &&
    (!/^[+-]?(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)$/.test(trimmed) ||
      trimmed.length > 100)
  )
    return "Enter a valid number.";
  return "";
}
