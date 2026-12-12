import { Monitor, Smartphone, Tablet, HelpCircle } from "lucide-react";
import type { Question, ResponseRow } from "../../model";
import { countryName, submitted } from "./metrics";

function Device({ row }: { row: ResponseRow }) {
  const Icon =
    row.device === "Phone"
      ? Smartphone
      : row.device === "Tablet"
        ? Tablet
        : row.device === "Desktop"
          ? Monitor
          : HelpCircle;
  return (
    <div className="deviceLabel">
      <Icon />
      <div>
        {row.device}
        {(row.platform !== "Unknown" || row.browser !== "Unknown") && (
          <small>
            {[row.platform, row.browser]
              .filter((label) => label !== "Unknown")
              .join(" · ")}
          </small>
        )}
      </div>
    </div>
  );
}

export function ResponseDetails({ detail }: { detail: ResponseRow }) {
  return (
    <div className="metricPanel detailPanel">
      <h3>Response #{detail.id}</h3>
      <p>
        Submitted{" "}
        {submitted(detail).toLocaleString(undefined, {
          dateStyle: "full",
          timeStyle: "long",
        })}{" "}
        · Form revision {detail.revision}
      </p>
      <div className="row">
        <Device row={detail} /> · {countryName(detail.country)}
      </div>
      {detail.questions.map((question, index) => (
        <div className="detailAnswer" key={question.id}>
          <b>
            {index + 1}. {question.title}
          </b>
          <p>{detail.answers[question.id] || "Skipped"}</p>
        </div>
      ))}
    </div>
  );
}

export function ResponseTable({
  rows,
  questions,
  onSelect,
}: {
  rows: ResponseRow[];
  questions: Question[];
  onSelect: (row: ResponseRow) => void;
}) {
  return (
    <div className="table" tabIndex={0}>
      <table>
        <thead>
          <tr>
            <th>Response</th>
            <th>Submitted</th>
            <th>Device</th>
            <th>Country</th>
            {questions.map((question) => (
              <th key={question.id} title={question.title}>
                {question.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const date = submitted(row);
            return (
              <tr key={row.id} onClick={() => onSelect(row)}>
                <td>
                  <button
                    className="responseId"
                    aria-label={"View response #" + row.id}
                  >
                    #{row.id}
                  </button>
                </td>
                <td>
                  <time dateTime={date.toISOString()}>
                    {date.toLocaleDateString(undefined, {
                      dateStyle: "medium",
                    })}
                    <small>{date.toLocaleTimeString()}</small>
                  </time>
                </td>
                <td>
                  <Device row={row} />
                </td>
                <td>{countryName(row.country)}</td>
                {questions.map((question) => (
                  <td key={question.id} title={row.answers[question.id]}>
                    {row.answers[question.id] || "—"}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
