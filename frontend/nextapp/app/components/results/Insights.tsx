import { useRef, useState } from "react";
import { Sparkles, X, LoaderCircle, ArrowRight } from "lucide-react";
import { formsApi, RateLimitError, type Summary } from "../../api";
import type { ResponseRow } from "../../model";
import { analyticsReport, countryName, distribution } from "./metrics";

type State = { summary?: Summary; error?: string };

export function useInsights() {
  const [state, setState] = useState<State>();
  const version = useRef(0);
  function close() {
    version.current++;
    setState(undefined);
  }
  async function generate(rows: ResponseRow[]) {
    const request = ++version.current;
    setState({});
    try {
      const { summary } = await formsApi.summarize(analyticsReport(rows ,"general"));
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
  return { state, generate, close };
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
  retry,
}: {
  rows: ResponseRow[];
  state: State;
  close: () => void;
  retry: () => void;
}) {
  const { summary, error } = state;
  return (
    <div className="insightPanel">
      <div className="row">
        <Sparkles />
        <strong>AI summary</strong>
        <button aria-label="Close summary" onClick={close}>
          <X />
        </button>
      </div>
      <div aria-live="polite">
        {error ? (
          <p role="alert">
            {error} <button onClick={retry}>Retry</button>
          </p>
        ) : !summary ? (
          <p className="row">
            <LoaderCircle className="spin" />
            Summarizing…
          </p>
        ) : (
          <div className="summaryBody">
            <p>{summary.overview}</p>
            <h3>Key findings</h3>
            <ul>
              {summary.findings.map((finding, index) => (
                <li key={index}>{finding}</li>
              ))}
            </ul>
            <h3>Audience highlights</h3>
            <Audience rows={rows} />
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
