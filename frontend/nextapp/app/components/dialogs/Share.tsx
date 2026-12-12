import { Link2, ExternalLink, Send } from "lucide-react";
import type { EditorProps } from "../../hooks/useBuilder";

export function Share({ builder, form }: EditorProps) {
  const { status, notify, persist, publish } = builder;
  const published = form.published;
  const url = location.origin + "/?f=" + form.id;
  return (
    <>
      {published ? (
        <>
          <p>
            {published !== form.rev || status !== "Saved"
              ? "Your latest edits are still in draft."
              : "Anyone with this link can fill out your form."}
          </p>
          <input readOnly value={url} onFocus={(e) => e.target.select()} />
          <div className="row">
            <button
              className="dark"
              onClick={() =>
                navigator.clipboard
                  .writeText(url)
                  .then(() => notify("Link copied"))
                  .catch(() => notify("Select and copy the link above"))
              }
            >
              <Link2 />
              Copy link
            </button>
            <button onClick={() => window.open(url, "_blank")}>
              <ExternalLink />
              Open
            </button>
            <button className="red" onClick={() => persist("unpublish")}>
              Unpublish
            </button>
          </div>
        </>
      ) : (
        <p>Publish your form to create a public link.</p>
      )}
      {(published !== form.rev || status !== "Saved") && (
        <button className="dark" onClick={publish}>
          <Send />
          Publish form
        </button>
      )}
    </>
  );
}
