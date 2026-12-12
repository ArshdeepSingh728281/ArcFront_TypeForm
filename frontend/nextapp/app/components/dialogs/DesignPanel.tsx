import { useState } from "react";
import { formsApi, RateLimitError } from "../../api";
import { Check, Sparkles, LoaderCircle } from "lucide-react";
import type { EditorProps } from "../../hooks/useBuilder";
import {
  fonts,
  palettes,
  themeStyle,
  lowContrast,
  type Design,
} from "../../themes";

function ColorField({
  label,
  color,
  update,
}: {
  label: string;
  color: string;
  update: (value: string) => void;
}) {
  const [text, setText] = useState(color);
  return (
    <div className="colorField">
      <span>{label}</span>
      <div>
        <input
          aria-label={label + " color"}
          type="color"
          value={color}
          onChange={(e) => {
            setText(e.target.value);
            update(e.target.value);
          }}
        />
        <input
          aria-label={label + " hex"}
          value={text}
          maxLength={7}
          spellCheck={false}
          onChange={(e) => {
            const value = e.target.value;
            setText(value);
            if (/^#?[0-9a-f]{6}$/i.test(value))
              update("#" + value.replace("#", ""));
          }}
          onBlur={() => setText(color)}
        />
      </div>
    </div>
  );
}

export function DesignPanel({ builder, form }: EditorProps) {
  const [theme, setTheme] = useState(form.theme);
  const [design, setDesign] = useState(
    form.design ?? palettes[theme] ?? palettes.Blue,
  );
  const [aiChoice, setAiChoice] = useState(
    form.design?.aiGenerated
      ? { theme: form.theme, design: form.design }
      : undefined,
  );
  const [reset, setReset] = useState(0);
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  async function suggest() {
    if (busy) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await formsApi.design(form, prompt.trim());
      setAiChoice(result);
      setTheme(result.theme);
      setDesign(result.design);
      setReset((value) => value + 1);
      setNotice("AI theme with " + result.design.font + " ? Preview ready");
    } catch (error) {
      setNotice(
        error instanceof RateLimitError
          ? "Try again in " + error.seconds + " seconds."
          : "Could not suggest a design. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  function update(values: Partial<Design>) {
    setNotice("");
    setDesign({ ...design, ...values });
  }
  const colors = {
    background: "Background",
    end: "Gradient end",
    ink: "Question text",
    accent: "Answers & buttons",
  };
  return (
    <div className="designPanel">
      <div
        className="designSample"
        data-theme={theme}
        style={themeStyle(theme, design)}
      >
        <strong>{form.questions[0]?.title || "What inspires you?"}</strong>
        <span>Your answer here...</span>
        <b>
          OK <Check size={14} />
        </b>
      </div>
      <div className="designAssistant">
        <div>
          <input
            aria-label="Style request"
            maxLength={500}
            value={prompt}
            disabled={busy}
            onChange={(e) => {
              setPrompt(e.target.value);
              setNotice("");
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                void suggest();
            }}
            placeholder="Optional style, e.g. soft lavender"
          />
          <button type="button" onClick={suggest} disabled={busy}>
            {busy ? <LoaderCircle className="spin" /> : <Sparkles />}
            {busy ? "Designing..." : "Design with AI"}
          </button>
        </div>
        <small aria-live="polite">
          {notice ||
            "Leave blank for a gradient inspired by your title and questions."}
        </small>
      </div>
      <div className="designOptions" inert={busy}>
        <div className="palettes">
          {aiChoice && (
            <button
              className="aiPalette"
              data-theme="AI"
              aria-label="AI theme"
              aria-pressed={!!design.aiGenerated}
              style={themeStyle(
                aiChoice.theme,
                design.aiGenerated ? design : aiChoice.design,
              )}
              onClick={() => {
                setNotice("");
                setTheme(aiChoice.theme);
                setDesign(aiChoice.design);
                setReset(reset + 1);
              }}
            >
              <Sparkles size={16} /> AI
              {design.aiGenerated && <Check size={14} />}
            </button>
          )}
          {Object.keys(palettes).map((name) => (
            <button
              key={name}
              aria-pressed={!design.aiGenerated && name === theme}
              style={themeStyle(name)}
              data-theme={name}
              onClick={() => {
                setNotice("");
                setTheme(name);
                setDesign({ ...palettes[name], font: design.font });
                setReset(reset + 1);
              }}
            >
              <b>Aa</b>
              {name}
              {!design.aiGenerated && theme === name && <Check size={14} />}
            </button>
          ))}
        </div>
        <div className="designControls">
          <label>
            Font
            <select
              aria-label="Font"
              value={design.font}
              style={{ fontFamily: fonts[design.font] }}
              onChange={(e) =>
                update({ font: e.target.value as Design["font"] })
              }
            >
              {Object.entries(fonts).map(([name, font]) => (
                <option key={name} style={{ fontFamily: font }}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Background style
            <select
              value={design.gradient ? "Gradient" : "Solid"}
              onChange={(e) =>
                update({ gradient: e.target.value === "Gradient" })
              }
            >
              <option>Solid</option>
              <option>Gradient</option>
            </select>
          </label>
          {(Object.keys(colors) as (keyof typeof colors)[]).map(
            (key) =>
              (key !== "end" || design.gradient) && (
                <ColorField
                  key={key + reset}
                  label={colors[key]}
                  color={design[key]}
                  update={(value) => update({ [key]: value })}
                />
              ),
          )}
        </div>
        {design.gradient && (
          <label className="angle">
            Direction · {design.angle}°
            <input
              type="range"
              aria-label="Gradient direction"
              min="0"
              max="360"
              value={design.angle}
              onChange={(e) => update({ angle: Number(e.target.value) })}
            />
          </label>
        )}
        {lowContrast(design) && (
          <small role="status">
            Low contrast. Try a lighter or darker text or answer color.
          </small>
        )}
      </div>
      <div className="designActions">
        <button onClick={() => builder.showDialog("")}>Cancel</button>
        <button
          disabled={busy}
          onClick={() => {
            builder.change({ theme, design });
            builder.showDialog("");
          }}
        >
          Apply design
        </button>
      </div>
    </div>
  );
}
