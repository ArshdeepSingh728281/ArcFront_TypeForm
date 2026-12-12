import { useEffect, useState } from "react";
import { Download, Search, Sparkles, RefreshCw, ArrowLeft } from "lucide-react";
import { type Form, type Question, type ResponseRow } from "../../model";
import { formsApi } from "../../api";
import { downloadCsv } from "./downloadCsv";
import { ResponseTable, ResponseDetails } from "./ResponseTable";
import { ResponseSummary } from "./ResponseSummary";
import { Analytics } from "./Analytics";
import {
  answerRate,
  countryName,
  dayStart,
  submitted,
  detectPurpose,
} from "./metrics";
import { Insights, useInsights } from "./Insights";

const tabs = ["Responses", "Analytics", "Questions"] as const;

export default function Results({ form }: { form: Form }) {
  const [rows, setRows] = useState<ResponseRow[]>();
  const [detail, setDetail] = useState<ResponseRow>();
  const [tab, setTab] = useState<(typeof tabs)[number]>("Responses");
  const [search, setSearch] = useState("");
  const [days, setDays] = useState(0);
  const insights = useInsights();
  const [error, setError] = useState("");
  const [refresh, reload] = useState(0);
  useEffect(() => {
    let active = true;
    formsApi
      .responses(form.id)
      .then((data) => {
        if (active) setRows(data);
      })
      .catch((error) => {
        if (active) setError(error.message);
      });
    return () => {
      active = false;
    };
  }, [form.id, refresh]);

  function reset() {
    insights.close();
    setError("");
    setRows(undefined);
    setDetail(undefined);
    reload((value) => value + 1);
  }
  if (error)
    return (
      <p role="alert">
        {error} <button onClick={reset}>Retry</button>
      </p>
    );
  if (!rows) return <p>Loading responses…</p>;
  if (detail)
    return (
      <>
        <button className="outline" onClick={() => setDetail(undefined)}>
          <ArrowLeft />
          Back to responses
        </button>
        <ResponseDetails detail={detail} />
      </>
    );

  const query = search.trim().toLowerCase();
  const start = dayStart(days - 1);
  const filtered = rows.filter((row) => {
    if (days && submitted(row) < start) return false;
    return (
      !query ||
      [
        "#" + row.id,
        countryName(row.country),
        row.browser,
        row.device,
        row.platform,
        ...Object.values(row.answers),
      ].some((value) => value.toLowerCase().includes(query))
    );
  });
  const byId = new Map<string, Question>();
  for (const row of filtered)
    for (const question of row.questions) {
      if (!byId.has(question.id)) byId.set(question.id, question);
    }
  const questions = Array.from(byId.values());
  const today = dayStart(0);
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return (
    <>
      <div className="resultToolbar">
        <div className="resultTabs">
          {tabs.map((name) => (
            <button
              key={name}
              aria-pressed={tab === name}
              onClick={() => setTab(name)}
            >
              {name}
            </button>
          ))}
        </div>
        <button title="Refresh responses" onClick={reset}>
          <RefreshCw />
        </button>
        <button
          className="outline"
          disabled={!filtered.length}
          onClick={() => downloadCsv(filtered, questions)}
        >
          <Download />
          CSV
        </button>
        <button
          className="insightButton"
          disabled={!filtered.length}
          aria-expanded={Boolean(insights.state)}
          onClick={() =>
            insights.state
              ? insights.close()
              : insights.generate(filtered, detectPurpose(form.title, filtered))
          }
        >
          <Sparkles />
          AI summary
        </button>
      </div>
      {!rows.length ? (
        <p>No responses yet. Share your published form to collect answers.</p>
      ) : (
        <>
          <div className="resultsFilters">
            <label>
              <Search />
              <input
                type="search"
                placeholder="Search answers, ID, device or country"
                aria-label="Search responses"
                value={search}
                onChange={(e) => {
                  insights.close();
                  setSearch(e.target.value);
                }}
              />
            </label>
            <select
              aria-label="Response period"
              value={days}
              onChange={(e) => {
                insights.close();
                setDays(Number(e.target.value));
              }}
            >
              <option value={0}>All time</option>
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
            </select>
          </div>
          {!filtered.length ? (
            <p>
              No matching submissions.{" "}
              <button
                className="link"
                onClick={() => {
                  setSearch("");
                  setDays(0);
                }}
              >
                Reset filters
              </button>
            </p>
          ) : (
            <>
              <div className="kpis">
                <div>
                  Responses<strong>{filtered.length}</strong>
                </div>
                <div>
                  Today
                  <strong>
                    {filtered.filter((row) => submitted(row) >= today).length}
                  </strong>
                </div>
                <div title="Answered questions divided by all questions shown on submitted forms">
                  Answer rate<strong>{answerRate(filtered)}%</strong>
                </div>
                <div>
                  Countries
                  <strong>
                    {new Set(filtered.map((row) => row.country).filter(Boolean))
                      .size || "—"}
                  </strong>
                </div>
              </div>
              {insights.state && (
                <Insights
                  state={insights.state}
                  rows={filtered}
                  close={insights.close}
                  purpose={insights.purpose}
                  generate={(mode) => insights.generate(filtered, mode)}
                />
              )}
              {tab === "Responses" && (
                <ResponseTable
                  rows={filtered}
                  questions={questions}
                  onSelect={setDetail}
                />
              )}
              {tab === "Analytics" && <Analytics rows={filtered} days={days} />}
              {tab === "Questions" && <ResponseSummary rows={filtered} />}
              <div className="resultNote">
                Times shown in {timeZone} · Newest first · CSV uses UTC
              </div>
            </>
          )}
        </>
      )}
    </>
  );
}
