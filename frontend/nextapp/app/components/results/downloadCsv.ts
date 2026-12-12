import type { ResponseRow, Question } from "../../model";
export function downloadCsv(rows: ResponseRow[], questions: Question[]) {
  const csv = [
    [
      "Response ID",
      "Submitted (UTC)",
      "Revision",
      "Country code",
      "Device",
      "Operating system",
      "Browser",
      ...questions.map((q) => q.title),
    ],
    ...rows.map((r) => [
      String(r.id),
      r.created,
      String(r.revision),
      r.country || "Unknown",
      r.device,
      r.platform,
      r.browser,
      ...questions.map((q) => r.answers[q.id] || ""),
    ]),
  ]
    .map((row) =>
      row
        .map(
          (v) =>
            '"' +
            (/^[\s=+@-]/.test(v) ? "'" : "") +
            v.replaceAll('"', '""') +
            '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "responses.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
