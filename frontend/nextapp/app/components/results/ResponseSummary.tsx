import type { ResponseRow } from "../../model";
import { Bars } from "./Analytics";
import { questionStats, percent } from "./metrics";
import { Badge } from "../builder/Badge";

export function ResponseSummary({ rows }: { rows: ResponseRow[] }) {
  return (
    <div className="metricsGrid">
      {questionStats(rows).map(
        ({
          question,
          answered,
          shown,
          skipped,
          breakdown,
          average,
          comments,
        }) => (
          <div className="metricPanel" key={question.id + question.type}>
            <h3>
              <Badge type={question.type} />
              {question.title}
            </h3>
            <small>
              {question.type} · {answered} answered ({percent(answered, shown)}
              %) · {skipped} skipped
            </small>
            {average !== null && (
              <h3>
                Average{" "}
                {average.toLocaleString(undefined, {
                  maximumFractionDigits: 2,
                })}
                {question.type === "Rating" ? " / 5" : ""}
              </h3>
            )}
            {breakdown.length > 0 ? (
              <Bars data={breakdown} />
            ) : (
              <Bars
                data={[
                  {
                    label: "Answered",
                    count: answered,
                    percent: percent(answered, shown),
                  },
                ]}
              />
            )}
            {!!comments.length && (
              <details>
                <summary>View comments ({comments.length})</summary>
                {comments.map((comment, index) => (
                  <p key={index}>{comment}</p>
                ))}
              </details>
            )}
          </div>
        ),
      )}
    </div>
  );
}
