import type { Question, ResponseRow } from "../../model";
import { distribution, percent } from "./metrics";
import { rankFeedback } from "./rankFeedback";

// Compare like-for-like responses only, even if a question was repurposed later.
function answerTo(row: ResponseRow, question: Question) {
  const matches = row.questions.some(
    (item) =>
      item.id === question.id &&
      item.title === question.title &&
      item.type === question.type,
  );
  return matches ? row.answers[question.id] : undefined;
}

const buyingIntent =
  /buy|purchase|renew|pay for|subscribe|order again|return|recommend/i;
const work =
  /occupation|job title|profession|work status|employment|job role|currently work|what do you do|your role/i;
const profile =
  /age (group|range|bracket)|your age|how old|budget|industry|company size|customer type|student|experience level/i;

export function businessComparison(rows: ResponseRow[]) {
  const questions = rows[0].questions;
  const metric =
    questions.find((q) => q.type === "Yes/No" && buyingIntent.test(q.title)) ??
    questions.find((q) => q.type === "Rating");
  if (!metric) return;
  const answers = rows
    .map((row) => answerTo(row, metric))
    .filter((v): v is string => Boolean(v));
  if (!answers.length) return;
  const positive = metric.type === "Yes/No" ? "Yes" : "4–5 stars";
  const score = (values: string[]) =>
    values.filter((v) =>
      metric.type === "Yes/No" ? v === "Yes" : Number(v) >= 4,
    ).length;
  const count = score(answers);
  const size = Math.min(50, Math.floor(answers.length / 2));
  const delta =
    size >= 5
      ? Math.round(
          (100 *
            (score(answers.slice(0, size)) -
              score(answers.slice(size, size * 2)))) /
            size,
        )
      : null;
  return {
    title: metric.title,
    positive,
    count,
    total: answers.length,
    rate: percent(count, answers.length),
    size,
    delta,
  };
}

export function respondentGroups(rows: ResponseRow[]) {
  const fields = rows[0].questions.filter(
    (q) =>
      ["Dropdown", "Multiple choice", "Yes/No"].includes(q.type) &&
      (work.test(q.title) || profile.test(q.title)),
  );
  const result = [];
  for (const question of fields.slice(0, 3)) {
    const groups = new Map<string, ResponseRow[]>();
    for (const row of rows) {
      const answer = answerTo(row, question);
      if (!answer) continue;
      const members = groups.get(answer) ?? [];
      members.push(row);
      groups.set(answer, members);
    }
    const total = Array.from(groups.values()).reduce(
      (sum, group) => sum + group.length,
      0,
    );
    if (!total) continue;
    const segments = Array.from(groups)
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, 3)
      .map(([label, group]) => {
        // Only cross-tabulate explicit work responses, never guess a role from the OS.
        const platforms =
          work.test(question.title) && group.length >= 3
            ? distribution(group.map((row) => row.platform)).sort(
                (a, b) => b.count - a.count,
              )
            : [];
        return { label, count: group.length, platforms };
      });
    result.push({ title: question.title, total, segments });
  }
  return result;
}

const topics = [
  {
    label: "Speed",
    pattern: /\b(slow\w*|speed|faster|lag\w*|loading|performance)\b/i,
    action:
      "Time the slowest step on a typical device and retest after reducing its load time.",
  },
  {
    label: "Reliability",
    pattern: /\b(bugs?|errors?|crash\w*|broken|freez\w*|glitch\w*)\b/i,
    action:
      "Reproduce the reported failure, then track how often it occurs after the fix.",
  },
  {
    label: "Pricing",
    pattern: /\b(pric\w*|expensive|cheap\w*|afford\w*|cost\w*)\b/i,
    action:
      "Ask which feature would justify the price before testing a different plan.",
  },
  {
    label: "Support",
    pattern: /\b(support|customer service|response time|help desk)\b/i,
    action:
      "Review recent support cases and check whether faster replies improve satisfaction.",
  },
  {
    label: "Ease of use",
    pattern:
      /\b(confus\w*|navigation|difficult|usability|easier|complicated|hard to)\b/i,
    action:
      "Observe a user completing the task and measure where they hesitate or drop out.",
  },
  {
    label: "Templates",
    pattern: /\btemplates?\b/i,
    action:
      "Ask which templates are missing and test the most requested one with users.",
  },
  {
    label: "Offline access",
    pattern: /\boffline\b/i,
    action:
      "Find out which tasks need to work offline before choosing what to build.",
  },
];

export function improvementSignals(rows: ResponseRow[]) {
  const comments = rows.flatMap((row) =>
    row.questions
      .filter(
        (q) =>
          ["Long text", "Short text"].includes(q.type) &&
          /improv|chang|better|missing|pain point|problem|dislike|frustrat|suggest|struggl|complaint|fix|issue/i.test(
            q.title,
          ),
      )
      .map((q) => row.answers[q.id]?.trim())
      .filter((value): value is string => Boolean(value)),
  );
  if (!comments.length) return;
  const themes = topics
    .map((topic) => ({
      ...topic,
      count: comments.filter((comment) => topic.pattern.test(comment)).length,
    }))
    .filter((topic) => topic.count > 0)
    .sort((a, b) => b.count - a.count);
  const { excerpts } = rankFeedback(comments);
  return { count: comments.length, themes: themes.slice(0, 3), excerpts };
}
