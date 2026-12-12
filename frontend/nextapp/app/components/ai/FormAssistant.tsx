import { useEffect, useState } from "react";
import {
  ArrowUp,
  Sparkles,
  LoaderCircle,
  Check,
  CalendarDays,
  MessageSquare,
  ClipboardList,
} from "lucide-react";
import { formsApi, RateLimitError, type Definition } from "../../api";
import type { Form } from "../../model";
import type { Builder } from "../../hooks/useBuilder";
import { Proposal } from "./Proposal";

const examples = [
  {
    icon: MessageSquare,
    title: "Customer feedback",
    prompt:
      "Build a short customer feedback survey with a satisfaction rating and a question about what we could improve.",
  },
  {
    icon: CalendarDays,
    title: "Event registration",
    prompt:
      "Create an event registration form with name, email, session preference and dietary requirements.",
  },
  {
    icon: ClipboardList,
    title: "Job application",
    prompt:
      "Build a job application form asking about contact details, relevant experience, portfolio and availability.",
  },
];

export function FormAssistant({
  builder,
  current,
}: {
  builder: Builder;
  current?: Form;
}) {
  const [prompt, setPrompt] = useState("");
  const [proposal, setProposal] = useState<Definition>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setSeconds(remaining);
      if (!remaining) {
        setRetryAt(0);
        setError("");
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);

  function updatePrompt(value: string) {
    setPrompt(value);
    setProposal(undefined);
    setError("");
  }

  async function generate() {
    if (!prompt.trim() || busy || seconds) return;
    setBusy(true);
    setError("");
    setProposal(undefined);
    try {
      setProposal(await formsApi.generate(prompt.trim(), current));
    } catch (cause) {
      if (cause instanceof RateLimitError) {
        setRetryAt(Date.now() + cause.seconds * 1000);
        setSeconds(cause.seconds);
      }
      setError((cause as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function accept() {
    if (!proposal || busy) return;
    if (current) {
      builder.change({
        ...proposal,
        design:
          proposal.theme === current.theme ? current.design : proposal.design,
      });
      builder.pick(0);
      builder.showDialog("");
      builder.notify("AI changes applied to your draft");
      return;
    }
    setBusy(true);
    try {
      const created = await formsApi.create(proposal);
      location.assign("/?edit=" + encodeURIComponent(created.id));
    } catch (cause) {
      setError((cause as Error).message);
      setBusy(false);
    }
  }

  const label = current
    ? "What would you like to change?"
    : "What form do you want to build?";
  return (
    <section className={current ? "assistant" : "assistant hero"}>
      {current ? <h3>{label}</h3> : <h1>{label}</h1>}
      <div className="promptBox">
        <textarea
          aria-label={label}
          maxLength={2000}
          rows={2}
          disabled={busy}
          placeholder={
            current
              ? "Add a rating question and make email optional…"
              : "Describe your form, who it’s for, and what you’d like to ask…"
          }
          value={prompt}
          onChange={(event) => updatePrompt(event.target.value)}
          onKeyDown={(event) => {
            if (
              event.key === "Enter" &&
              !event.shiftKey &&
              !event.nativeEvent.isComposing
            ) {
              event.preventDefault();
              void generate();
            }
          }}
        />
        <div className="promptActions">
          <span>
            <Sparkles size={16} /> AI form builder
          </span>
          <button
            className="generate"
            disabled={!prompt.trim() || busy || seconds > 0}
            onClick={generate}
          >
            {seconds > 0 ? (
              `Retry in ${seconds}s`
            ) : busy && !proposal ? (
              <>
                <LoaderCircle className="spin" />
                Generating…
              </>
            ) : (
              <>
                {proposal
                  ? "Regenerate"
                  : current
                    ? "Suggest edits"
                    : "Generate"}
                <ArrowUp size={17} />
              </>
            )}
          </button>
        </div>
      </div>
      {current && (
        <div className="aiNote">
          NVIDIA receives your instructions and the form definition. Submitted
          answers are excluded.
        </div>
      )}
      {!current && !proposal && !busy && (
        <div className="examples">
          {examples.map(({ title, icon: Icon, prompt }) => (
            <button key={title} onClick={() => updatePrompt(prompt)}>
              <Icon size={15} />
              {title}
            </button>
          ))}
        </div>
      )}
      {error && <div role="alert">{error}</div>}
      {proposal && (
        <Proposal form={proposal} current={current}>
          <button disabled={busy} onClick={() => setProposal(undefined)}>
            Discard
          </button>
          <button className="dark" disabled={busy} onClick={accept}>
            <Check />
            {busy ? "Creating…" : current ? "Apply changes" : "Create draft"}
          </button>
        </Proposal>
      )}
    </section>
  );
}
