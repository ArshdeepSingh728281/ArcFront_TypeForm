import { useRef, useState } from "react";
import { Sparkles, X, LoaderCircle, ArrowRight } from "lucide-react";
import { formsApi, RateLimitError, type Summary } from "../../api";
import type { ResponseRow } from "../../model";
import {
  analyticsReport,
  countryName,
  distribution,
  type Purpose,
} from "./metrics";
import {
  businessComparison,
  respondentGroups,
  improvementSignals,
} from "./decisionSignals";

type State = { summary?: Summary; error?: string };

export function useInsights() {
  const [purpose, setPurpose] = useState<Purpose>("general");
  const [state, setState] = useState<State>();
  const version = useRef(0);
  function close() {
    version.current++;
    setState(undefined);
  }
  async function generate(rows: ResponseRow[], mode: Purpose) {
    setPurpose(mode);
    const request = ++version.current;
    setState({});
    try {
      const { summary } = await formsApi.summarize(analyticsReport(rows, mode));
      if (request === version.current) setState({ summary });
    } catch (cause) {
      if (request !== version.current) return;
      const error =
        cause instanceof RateLimitError
          ? "Please retry in " + cause.seconds + " seconds."
          : "Couldn’t generate a summary. Please try again.";
      setState({ error });
    }
  }
  return { state, generate, close, purpose };
}

function Audience({ rows }: { rows: ResponseRow[] }) {
  const groups = [
    ["Device", rows.map((row) => row.device)],
    ["Country", rows.map((row) => countryName(row.country))],
    ["OS", rows.map((row) => row.platform)],
    ["Browser", rows.map((row) => row.browser)],
  ] as const;
  return (
    <div className="summaryAudience">
      {groups.map(([title, values]) => {
        const known = distribution(values)
          .filter((item) => item.label !== "Unknown")
          .sort((a, b) => b.count - a.count);
        const leaders = known.filter((item) => item.count === known[0]?.count);
        const label =
          leaders.length > 2
            ? "Tie across " + leaders.length
            : leaders.map((item) => item.label).join(" / ");
        return (
          <div key={title}>
            <span>{title}</span>
            <b>{label || "Unknown"}</b>
            {leaders.length > 0 && (
              <small>
                {leaders[0].count} of {rows.length}
                {leaders.length > 1 ? " each" : ""}
              </small>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function Insights({
  rows,
  state,
  close,
  purpose,
  generate,
}: {
  rows: ResponseRow[];
  state: State;
  close: () => void;
  purpose: Purpose;
  generate: (mode: Purpose) => void;
}) {
  const { summary, error } = state;
  const metric =
    summary && purpose === "business" ? businessComparison(rows) : undefined;
  const feedback =
    summary && purpose === "feedback" ? improvementSignals(rows) : undefined;
  const top = feedback?.themes[0];
  return (
    <div className="insightPanel">
      <div className="row">
        <Sparkles />
        <strong>AI summary</strong>
        <select
          aria-label="Analysis type"
          value={purpose}
          disabled={!summary && !error}
          onChange={(e) => generate(e.target.value as Purpose)}
        >
          <option value="business">Business</option>
          <option value="feedback">Feedback</option>
          <option value="registration">Registration</option>
          <option value="general">General</option>
        </select>
        <button aria-label="Close summary" onClick={close}>
          <X />
        </button>
      </div>
      <div aria-live="polite">
        {error ? (
          <p role="alert">
            {error} <button onClick={() => generate(purpose)}>Retry</button>
          </p>
        ) : !summary ? (
          <p className="row">
            <LoaderCircle className="spin" />
            Summarizing…
          </p>
        ) : (
          <div className="summaryBody">
            <p>{summary.overview}</p>
            {metric && (
              <div className="signal">
                <strong>{metric.title}</strong>
                <p>
                  {metric.count} of {metric.total} answered “{metric.positive}”
                  ({metric.rate}%).
                </p>
                {metric.delta !== null && (
                  <small>
                    Latest {metric.size} answers compared with the previous{" "}
                    {metric.size} · {metric.delta > 0 ? "+" : ""}
                    {metric.delta} percentage points
                  </small>
                )}
              </div>
            )}
            <h3>
              {
                {
                  business: "Business signals",
                  feedback: "What stood out",
                  registration: "Registration breakdown",
                  general: "Key findings",
                }[purpose]
              }
            </h3>
            <ul>
              {summary.findings.map((finding, index) => (
                <li key={index}>{finding}</li>
              ))}
            </ul>
            {feedback && (
              <div className="signal">
                <strong>Suggestions and concerns</strong>
                {feedback.themes.map((t) => (
                  <p key={t.label}>
                    {t.label} · mentioned in {t.count} of {feedback.count}{" "}
                    comments
                  </p>
                ))}
                {feedback.excerpts.map((text) => (
                  <blockquote key={text}>“{text}”</blockquote>
                ))}
                {top &&
                  top.count >= 2 &&
                  top.count !== feedback.themes[1]?.count && (
                    <p>Worth investigating · {top.action}</p>
                  )}
              </div>
            )}
            {purpose !== "registration" && (
              <>
                {respondentGroups(rows).map(
                  ({ title, total, segments }, index) => (
                    <div className="signal" key={index}>
                      <strong>{title}</strong>
                      {segments.map((s) => (
                        <p key={s.label}>
                          {s.label} · {s.count} of {total}
                          {s.platforms.length > 0 && (
                            <small>
                              {" "}
                              (
                              {s.platforms
                                .map((p) => p.label + " " + p.count)
                                .join(", ")}
                              )
                            </small>
                          )}
                        </p>
                      ))}
                    </div>
                  ),
                )}
                <details open={purpose === "general"}>
                  <summary>Audience highlights</summary>
                  <Audience rows={rows} />
                </details>
              </>
            )}
            <div className="nextStep">
              <ArrowRight />
              <div>
                <strong>Next step</strong>
                <div>{summary.next_step}</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
