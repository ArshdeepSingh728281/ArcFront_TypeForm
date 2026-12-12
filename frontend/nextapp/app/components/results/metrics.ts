import type { Question, ResponseRow } from "../../model";
import { choices } from "../../model";

const regions = new Intl.DisplayNames(["en"], { type: "region" });
export function countryName(code: string | null) {
  return code && /^[A-Z]{2}$/.test(code)
    ? regions.of(code) || "Unknown"
    : "Unknown";
}

// SQLite CURRENT_TIMESTAMP is UTC but does not include the Z suffix.
export function submitted(row: ResponseRow) {
  return new Date(row.created.replace(" ", "T") + "Z");
}

export function dayStart(daysAgo: number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() - daysAgo);
  return date;
}

export function percent(count: number, total: number) {
  return total ? Math.round((100 * count) / total) : 0;
}

export function distribution(values: string[], options: string[] = []) {
  const counts = new Map(options.map((option) => [option, 0]));
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Array.from(counts, ([label, count]) => ({
    label,
    count,
    percent: percent(count, values.length),
  }));
}

export function questionStats(rows: ResponseRow[]) {
  // A later revision may change a question's type or remove it entirely.
  const groups = new Map<
    string,
    { question: Question; shown: number; answers: string[] }
  >();
  for (const row of rows) {
    for (const question of row.questions) {
      const key = question.id + ":" + question.type;
      const group = groups.get(key) ?? {
        question,
        shown: 0,
        answers: [] as string[],
      };
      group.shown++;
      const value = row.answers[question.id];
      if (value) group.answers.push(value);
      groups.set(key, group);
    }
  }
  return Array.from(groups.values(), ({ question, shown, answers }) => {
    const categorical = [
      "Multiple choice",
      "Yes/No",
      "Dropdown",
      "Rating",
    ].includes(question.type);
    const numeric = ["Rating", "Number"].includes(question.type);
    const numbers = numeric ? answers.map(Number).filter(Number.isFinite) : [];
    return {
      question,
      shown,
      answered: answers.length,
      skipped: shown - answers.length,
      breakdown: categorical ? distribution(answers, choices(question)) : [],
      average: numbers.length
        ? numbers.reduce((sum, n) => sum + n, 0) / numbers.length
        : null,
      comments: question.type === "Long text" ? answers : [],
    };
  });
}

export function answerRate(rows: ResponseRow[]) {
  const total = rows.reduce((sum, row) => sum + row.questions.length, 0);
  const count = rows.reduce(
    (sum, row) => sum + Object.keys(row.answers).length,
    0,
  );
  return percent(count, total);
}

// Construct an allowlisted report. Never serialize response rows or comment text.
export type Purpose = "business" | "feedback" | "registration" | "general";

export function detectPurpose(title: string, rows: ResponseRow[]): Purpose {
  function classify(value: string): Purpose {
    if (
      /feedback|satisfaction|review|recommend us|how would you rate|could we improve|nps|csat/i.test(
        value,
      )
    )
      return "feedback";
    if (
      /registration|sign[ -]?up|register|rsvp|ticket booking|choose a session|guests are joining/i.test(
        value,
      )
    )
      return "registration";
    if (
      /business|market research|pricing|purchase|willing to pay|budget|subscribe|renew|buy|sales|product fit|customer discovery|churn/i.test(
        value,
      )
    )
      return "business";
    return "general";
  }
  const byTitle = classify(title);
  return byTitle !== "general"
    ? byTitle
    : classify(rows[0]?.questions.map((q) => q.title).join(" ") ?? "");
}

export function analyticsReport(rows: ResponseRow[], purpose: Purpose) {
  return {
    purpose,
    submissions: rows.length,
    questions: questionStats(rows).map(
      ({ question, answered, skipped, breakdown, average }) => ({
        title: question.title,
        type: question.type,
        answered,
        skipped,
        average: average === null ? undefined : Number(average.toFixed(2)),
        counts: breakdown.length
          ? Object.fromEntries(
              breakdown.map(({ label, count }) => [label, count]),
            )
          : undefined,
      }),
    ),
  };
}

export type AnalyticsReport = ReturnType<typeof analyticsReport>;
