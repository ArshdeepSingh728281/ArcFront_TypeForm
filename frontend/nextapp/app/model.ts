import {
  ListChecks,
  AlignLeft,
  TextCursorInput,
  ChevronDownSquare,
  Mail,
  Hash,
  ThumbsUp,
  Star,
} from "lucide-react";
export const questionTypes = {
  "Multiple choice": [ListChecks, "#b9d9ff"],
  "Short text": [TextCursorInput, "#bde9db"],
  "Long text": [AlignLeft, "#bde9db"],
  Dropdown: [ChevronDownSquare, "#b9d9ff"],
  Email: [Mail, "#ffd1ba"],
  Number: [Hash, "#d7c6fa"],
  "Yes/No": [ThumbsUp, "#b9d9ff"],
  Rating: [Star, "#ffe1a0"],
} as const;
export type QuestionType = keyof typeof questionTypes;
export type Question = {
  id: string;
  type: QuestionType;
  title: string;
  description: string;
  required: boolean;
  options: string[];
  art: boolean;
};
export type Form = {
  id: string;
  title: string;
  questions: Question[];
  theme: string;
  design?: import("./themes").Design | null;
  ending: string;
  count: number;
  rev: number;
  published: number | null;
};
export type Answers = Record<string, string>;
export const choices = (question: Question) =>
  question.type === "Yes/No"
    ? ["Yes", "No"]
    : question.type === "Rating"
      ? ["1", "2", "3", "4", "5"]
      : question.options;
export const createQuestion = (type: QuestionType): Question => ({
  type,
  id: crypto.randomUUID(),
  title: "",
  description: "",
  art: false,
  required: false,
  options: ["Choice 1", "Choice 2"],
});

export type SaveAction = "save" | "publish" | "unpublish";
export type DialogName =
  | ""
  | "Preview"
  | "Add content"
  | "Question type"
  | "Design"
  | "Edit with AI"
  | "Share"
  | "Results";
export type ResponseRow = {
  id: number;
  revision: number;
  country: string | null;
  device: string;
  platform: string;
  browser: string;
  questions: Question[];
  answers: Answers;
  created: string;
};
