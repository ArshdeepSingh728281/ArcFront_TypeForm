import type { ReactNode } from "react";
import type { Definition } from "../../api";
import { themeStyle } from "../../themes";
import { Badge } from "../builder/Badge";

type Props = { form: Definition; current?: Definition; children: ReactNode };

export function Proposal({ form, current, children }: Props) {
  const removed =
    current?.questions.filter(
      (question) => !form.questions.some((next) => next.id === question.id),
    ) ?? [];
  return (
    <div className="proposal">
      <strong
        className="proposalDesign"
        data-theme={form.theme}
        style={themeStyle(form.theme, form.design)}
      >
        <span>Aa</span>
        {form.title}
      </strong>
      <small>
        {form.questions.length} questions · {form.design?.aiGenerated ? "AI" : form.theme} theme
        {form.design && " ? " + form.design.font}
      </small>
      <ol>
        {form.questions.map((question, index) => (
          <li key={question.id}>
            <Badge type={question.type} n={index + 1} />
            <div>
              {question.title}
              <small>
                {question.type}
                {question.required ? " · Required" : ""}
                {question.art ? " · Illustration" : ""}
              </small>
              {question.description && <small>{question.description}</small>}
              {["Multiple choice", "Dropdown"].includes(question.type) && (
                <small>{question.options.join(" · ")}</small>
              )}
            </div>
          </li>
        ))}
      </ol>
      <small>Ending — {form.ending}</small>
      {!!removed.length && (
        <div className="red">
          Questions to remove:{" "}
          {removed.map((question) => question.title || "Untitled").join(", ")}
        </div>
      )}
      <div className="row">{children}</div>
    </div>
  );
}
