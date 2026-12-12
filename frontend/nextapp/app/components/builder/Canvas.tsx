import {
  Menu,
  Palette,
  Monitor,
  Smartphone,
  CloudCheck,
  Settings2,
  ArrowUp,
  ArrowDown,
} from "lucide-react";
import { themeStyle } from "../../themes";
import type { EditorProps } from "../../hooks/useBuilder";
import { useState } from "react";
import { useEntrance } from "../../hooks/useEntrance";
import { QuestionCard } from "../questions/QuestionCard";
export function Canvas({ builder, form }: EditorProps) {
  const [phone, setPhone] = useState(false);
  const { panel, setPanel, showDialog, persist, status, change, pick, editor } =
    builder;
  const { questions, question, index, editQuestion } = editor;
  const paperRef = useEntrance<HTMLDivElement>("card", question?.id);
  return (
    <main className="canvas">
      <div className="bar">
        <button
          className="mobileOnly"
          title="Questions"
          onClick={() => setPanel(panel === "left" ? "" : "left")}
        >
          <Menu />
        </button>
        <button onClick={() => showDialog("Design")}>
          <Palette />
          Design
        </button>
        <div className="device">
          <button
            title="Desktop"
            className={!phone ? "on" : ""}
            onClick={() => setPhone(false)}
          >
            <Monitor />
          </button>
          <button
            title="Mobile"
            className={phone ? "on" : ""}
            onClick={() => setPhone(true)}
          >
            <Smartphone />
          </button>
        </div>
        <button
          className="saved"
          onClick={() => status === "Retry save" && persist()}
        >
          <CloudCheck />
          {status}
        </button>
        <button
          className="mobileOnly"
          title="Settings"
          onClick={() => setPanel(panel === "right" ? "" : "right")}
        >
          <Settings2 />
        </button>
      </div>
      <div
        ref={paperRef}
        className={"paper " + (phone ? "phone" : "")}
        data-theme={form.theme} style={themeStyle(form.theme, form.design)}
      >
        {question ? (
          <QuestionCard
            key={question.id}
            question={question}
            index={index}
            edit={editQuestion}
          />
        ) : (
          <textarea
            className="ending"
            rows={2}
            aria-label="Ending"
            maxLength={500}
            value={form.ending}
            onChange={(e) => change({ ending: e.target.value })}
          />
        )}
      </div>
      <div className="bottom">
        <button
          disabled={!index}
          title="Previous question"
          onClick={() => pick(index - 1)}
        >
          <ArrowUp size={16} />
        </button>
        {question ? index + 1 + " of " + questions.length : "Ending"}
        <button
          title="Next question"
          disabled={!question}
          onClick={() => pick(index + 1)}
        >
          <ArrowDown size={16} />
        </button>
      </div>
    </main>
  );
}
