import type { Form, SaveAction, ResponseRow, Answers } from "./model";
import { palettes, readableDesign, type Design } from "./themes";
import type { AnalyticsReport } from "./components/results/metrics";

function apiOrigin() {
  if (["localhost", "127.0.0.1"].includes(location.hostname)) {
    return ["3000", "4000"].includes(location.port)
      ? "http://localhost:8000"
      : "";
  }
  return "https://backend-ten-pi-45.vercel.app";
}

type Version = Pick<Form, "rev" | "published">;
type CreatedForm = Version & Pick<Form, "id" | "count">;
export type Definition = Pick<
  Form,
  "title" | "questions" | "theme" | "design" | "ending"
>;

export class RateLimitError extends Error {
  constructor(
    message: string,
    readonly seconds: number,
  ) {
    super(message);
  }
}

async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch(apiOrigin() + "/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  if (response.status === 429) {
    const wait = Number(response.headers.get("Retry-After"));
    throw new RateLimitError(
      data.detail || "AI is busy.",
      wait > 0 ? wait : 60,
    );
  }
  if (!response.ok)
    throw Error(
      typeof data.detail === "string"
        ? data.detail
        : "Check your form fields and their lengths.",
    );
  return data;
}

export type Summary = {
  overview: string;
  findings: string[];
  next_step: string;
};

type Suggestion = { theme: string; design: Design };

export const formsApi = {
  async design(form: Form, prompt: string) {
    const result = await request<Suggestion>("ai/design", "POST", {
      form: { title: form.title, questions: form.questions },
      prompt,
    });
    return {
      theme: result.theme,
      design: { ...readableDesign(result), aiGenerated: true },
    };
  },
  summarize: (report: AnalyticsReport) =>
    request<{ summary: Summary }>("ai/summary", "POST", report),
  generate: async (prompt: string, current?: Form) => {
    const form = current && {
      title: current.title,
      questions: current.questions,
      theme: current.theme,
      design: current.design ?? palettes[current.theme],
      ending: current.ending,
    };
    const proposal = await request<Definition>("ai/generate", "POST", {
      prompt,
      form,
    });
    const proposed = proposal.design;
    const unchanged =
      form &&
      proposed &&
      form.theme === proposal.theme &&
      (Object.keys(proposed) as (keyof Design)[]).every(
        (key) => key === "aiGenerated" || proposed[key] === form.design[key],
      );
    if (current && unchanged) {
      proposal.design = current.design;
    } else if (proposal.design) {
      proposal.design = {
        ...readableDesign({
          theme: proposal.theme,
          design: proposal.design,
        }),
        aiGenerated: true,
      };
    }
    return proposal;
  },
  list: () => request<Form[]>("forms"),
  create: (form: Definition) => request<CreatedForm>("forms", "POST", form),
  remove: (id: string) => request<boolean>("forms/" + id, "DELETE"),
  save: (form: Form, action: SaveAction) =>
    request<Version>(
      `forms/${form.id}?rev=${form.rev}&action=${action}`,
      "PUT",
      form,
    ),
  responses: (id: string) => request<ResponseRow[]>(`forms/${id}/responses`),
  published: (id: string) =>
    request<Definition & { rev: number }>("public/" + id),
  submit: (form: Form, answers: Answers) =>
    request<boolean>("public/" + form.id, "POST", { rev: form.rev, answers }),
};
