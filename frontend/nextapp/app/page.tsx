"use client";

import { useBuilder } from "./hooks/useBuilder";
import { useEntrance } from "./hooks/useEntrance";
import { Header } from "./components/builder/Header";
import { QuestionList } from "./components/builder/QuestionList";
import { Canvas } from "./components/builder/Canvas";
import { QuestionSettings } from "./components/builder/QuestionSettings";
import { Dialog } from "./components/dialogs/Dialog";
import { LoadingSkeleton } from "./components/LoadingSkeleton";
import { Workspace } from "./components/Workspace";
import { RespondentFlow } from "./components/respondent/RespondentFlow";

export default function Page() {
  const builder = useBuilder();
  const { form, publicForm, fatal, modal, message, notify, showDialog } =
    builder;
  const editorRef = useEntrance<HTMLDivElement>(
    "editor",
    modal === "Preview" ? "preview" : form?.id,
  );
  if (fatal)
    return (
      <main className="flow">
        <h2>{fatal}</h2>
      </main>
    );
  if (publicForm) return <RespondentFlow form={publicForm} />;
  if (modal === "Preview" && form)
    return <RespondentFlow form={form} close={() => showDialog("")} />;
  if (builder.loading) return <LoadingSkeleton />;
  return (
    <>
      {!form ? (
        <Workspace builder={builder} />
      ) : (
        <div className="app" ref={editorRef} inert={Boolean(modal)}>
          <Header builder={builder} form={form} />
          <section className="builder">
            <QuestionList builder={builder} form={form} />
            <Canvas builder={builder} form={form} />
            <QuestionSettings builder={builder} />
          </section>
        </div>
      )}
      {modal && <Dialog builder={builder} />}
      {message && (
        <div role="status" onClick={() => notify("")}>
          {message}
        </div>
      )}
    </>
  );
}
