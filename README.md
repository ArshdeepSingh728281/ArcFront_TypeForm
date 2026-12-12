# Arcform

An assignment demo using Next.js, React, TypeScript, FastAPI, Pydantic and SQLite. The homepage lists all forms. Create a form or click a title to edit it. Click **My workspace** to return to the list, the title in the header to rename a form, or **Add content** to add questions. Drag the question rows or use the move buttons under Question settings.

## Run locally

Use Node 22, npm and Python 3.13. In PowerShell from the repository root run

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt
Set-Location frontend/nextapp
npm.cmd ci --legacy-peer-deps
npm.cmd run build
Set-Location ../..
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --port 8000
```

Open [the workspace](http://localhost:8000), [the sample editor](http://localhost:8000/?edit=feedback) or [the sample survey](http://localhost:8000/?f=feedback). The first startup creates two published forms and five fictional submissions. Deleting all forms leaves the workspace empty on subsequent starts.

For hot reload, leave FastAPI running and run `npm run dev` inside frontend/nextapp. Use localhost on port 3000. The development client calls localhost on port 8000. Rebuild and restart FastAPI to serve a new static export.

## AI form creation and editing

1. Put an NVIDIA API key in `backend/.env` as `NVIDIA_API_KEY=your_key` or set it in the Python service's secret manager. Restart FastAPI after changing it. Manual forms and search work without a key.
2. On the workspace, describe your form or pick an example. Try “Create a five-question event survey with an overall rating, a dropdown for the session and optional comments.” Click **Generate**. Review the proposal, then choose **Create draft** to save it and open the editor. Use **New form** for the manual flow. Search filters the form list by title.
3. Open a form and choose **Edit with AI**. Try “Keep the existing questions, make email optional, and add a yes/no question about attending again.” Review the questions, options, ending and any removals. Choose **Apply changes** to update the autosaved draft. **Discard** leaves the form unchanged. Publish separately when ready.

The frontend sends `POST /api/ai/generate` with a prompt and an optional form definition. The backend uses httpx to call NVIDIA's OpenAI-compatible chat completions endpoint with `nvidia/nemotron-3.5-super-vl-120b-a12b`. It requests a complete JSON answer without reasoning or streaming so it can validate the proposal before returning it. The generation endpoint never writes to the database. It gives new questions fresh IDs and preserves valid existing IDs.

NVIDIA processes the prompt and, for edits, the current form definition. Submitted responses are excluded. Avoid including private data in prompts or form text. Each generation uses your NVIDIA quota. Protect creator routes, including the AI endpoint, with authentication before public deployment.

AI-generated forms and Design with AI always suggest a two-color gradient. You can switch to Solid manually. In Design, choose **Design with AI** to match the title and questions or enter a style request. Preview and adjust the suggestion before choosing **Apply design**. The `POST /api/ai/design` route accepts a form definition and optional prompt and returns a theme and design without saving changes.

AI creation, design, regeneration and editing share a rolling 60-second allowance of five requests per client IP and twelve per server process, with three requests in flight at most. Change the defaults in `backend/services/ai_limits.py`. Blocked requests return HTTP 429 with a Retry-After delay in seconds. The interface counts down before allowing another attempt. Limits reset on restart and are independent across workers. Clients behind the same public IP share an allowance. When deploying behind a proxy, configure Uvicorn to trust forwarded client addresses only from that proxy.

## Results and analytics

Open **Results** and click a response ID for the original questions, answers, submission time and revision. Times use your browser’s time zone. CSV uses UTC. Search and date filters apply to the table, charts, summary and export. The daily chart shows 14 days by default or the selected 7 or 30 days.

**Answer rate** divides answered questions by the number of questions shown across submitted forms. It does not measure abandoned visits. **Questions** includes skipped counts, option percentages among those who answered, and averages for ratings and numbers.

**AI summary** detects business, feedback and registration forms using the title and questions. Use the selector to change the analysis. Business comparisons use two consecutive groups of 5 to 50 answers each. Work groups with at least three answers include operating system counts. Feedback topics use local keyword matching and count comments mentioning a topic, regardless of sentiment. Audience highlights are calculated locally. Changing filters clears the summary.

New submissions store broad device, OS and browser labels inferred from request headers. They can be inaccurate. The analytics table does not store IP addresses or raw user agents. Older responses have no device information. Country is unknown on localhost. For an origin accessible only through a trusted Cloudflare proxy that supplies CF-IPCountry, set `TRUST_CLOUDFLARE=1` in the server environment and restart. Using D1 alone does not provide geolocation.

SQLite creates the optional metadata table on startup. For a pre-existing D1 deployment, run `python -m backend.init_d1 --upgrade-context` once before starting the new backend. This adds a table, view and trigger without modifying prior submissions. A fresh installation already includes them.

## SQLAlchemy ORM

See [the database interview walkthrough](backend/database/INTERVIEW.md) for an explanation of the models and how D1 differs from local SQLite.

SQLAlchemy 2 maps five tables to Python classes. Local SQLite uses a session per request. To try local ORM mode in PowerShell, run `$env:DB_PROVIDER = "sqlite"` before starting Uvicorn. This overrides .env for this shell. Run `Remove-Item Env:DB_PROVIDER` and restart to use the configured provider again. The databases are independent.

## Cloudflare D1

For an already initialized D1 database, install the backend requirements and build the frontend. If `backend/.env` does not exist, copy `backend/.env.example` to `backend/.env` and fill in the credentials. Keep this file private. Python loads it automatically and gives existing process variables priority.

Run `python -m uvicorn main:app --app-dir backend --reload` from the project root. Restart after editing the environment file. Alternatively, `python -m backend.start_d1` prompts for missing credentials. The server runs at http://127.0.0.1:8000.

For hosted use, set these environment variables on the Python service only. Store the token using the host's secret manager.

| Variable | Value |
| --- | --- |
| DB_PROVIDER | d1 |
| CLOUDFLARE_ACCOUNT_ID | Cloudflare account ID |
| CLOUDFLARE_D1_DATABASE_ID | UUID of the D1 database |
| CLOUDFLARE_API_TOKEN | Account token with D1 edit permission |

With these variables set, the existing Docker entrypoint uses D1 without a persistent local volume. Without DB_PROVIDER, FastAPI uses local SQLite. The two stores are independent and changes do not sync. D1 mode fails if the service cannot connect at startup.

Only for a **new empty database**, configure the environment variables above and run `python -m backend.init_d1 --from-sqlite backend/forms.db` once while local editing is paused. Omit the flag to use sample data. This small-dataset importer sends one JSON snapshot and verifies every table. It refuses to overwrite existing forms. The app uses parameterized D1 REST queries and SQLite triggers in backend/database/writes.sql to commit each version or submission in a single statement.

## Workflow and architecture

- The App Router exports a static page. FastAPI serves that export and the JSON API under one origin. Query strings allow public links to load directly without generating a route for every form.
- Draft saves are debounced by 450 ms and serialized. Wait for Saved before leaving. A conflicting revision returns HTTP 409. Reload to fetch the latest draft, copying any unsaved text first.
- Preview skips submission. Use Enter or Down to proceed, Up to go back, Shift+Enter for a line break, letters for choices and 1–5 for ratings. A final confirmation submits the form.
- Results show the original question wording. Summaries group by question ID across versions, so add a new question when changing the meaning of one.
- Republish after editing to update the same link. Unpublishing disables reads and submissions at that link.

### Where to read the code

Frontend paths start in `frontend/nextapp/app`.

| Location | Responsibility |
| --- | --- |
| page.tsx | Choose the editor, preview or public form |
| model.ts and api.ts | Shared types, question defaults and typed HTTP calls |
| hooks/useBuilder.ts | Open a form, manage the workspace and switch dialogs |
| hooks/useQuestions.ts | Select, edit, insert, move and delete questions |
| hooks/useDraft.ts | Queue saves, track revisions and publish |
| components/builder and components/dialogs | Editor panels, workspace, theme selection and sharing |
| components/questions | Shared question text and answer controls |
| components/respondent | Navigation, client validation and submission |
| components/results | Response table, summary, details and CSV export |
| components/ai | Prompt input, examples and proposal review |
| styles | Stylesheets imported in order by globals.css |

Backend paths start in `backend`.

| Location | Responsibility |
| --- | --- |
| main.py | Register routers, middleware and the exported frontend |
| routes/forms.py and routes/public.py | Creator and respondent endpoints |
| schemas.py | Pydantic request models |
| services/validation.py | Publication rules and answer validation |
| routes/ai.py and services/ai.py | AI request limits, NVIDIA client and generated form validation |
| database/connection.py and database/d1.py | Select a provider and manage connections |
| database/repository.py | Queries and mapping rows into API responses |
| database/models.py | SQLAlchemy models, relationships and indexes |
| database/writes.sql and database/import.sql | D1-specific atomic writes and one-time import |
| database/seed.py | Sample forms and responses |

To trace one edit, start in `components/questions/QuestionCard.tsx`. The title change calls `editQuestion` in useQuestions, then `change` in useDraft. The timer calls `formsApi.save`. FastAPI routes the PUT request to `save_form`, which calls `repository.save_version`. The SQLite session commits the new version and draft pointer together. On D1, a trigger performs the same operation.

## SQLite schema

| Table | Key and relationships | Purpose |
| --- | --- | --- |
| forms | id, draft and published point to versions for this form | Stable public ID with a nullable published revision |
| versions | composite primary key (form_id, rev) | Immutable JSON document containing the title, ordered question array with stable IDs and options, theme and ending |
| submissions | id, composite foreign key (form_id, rev) | Submission time in UTC and exact version answered |
| answers | composite primary key (submission, question) | One value per answered question. The API checks question IDs against the version document |
| submission_context | submission is the primary key and foreign key to submissions | Optional country, device, platform and browser labels |

Version snapshots preserve ordering and historical labels. Unreferenced revisions are pruned on save. Deleting a form cascades to revisions, submissions and answers. SQLite defaults to backend/forms.db. Set DB_PATH to override it.

## API

See [interactive API docs](http://localhost:8000/docs) for request schemas.

| Method | Route | Behavior |
| --- | --- | --- |
| GET / POST | /api/forms | List drafts with counts or create a draft from a definition |
| PUT | /api/forms/{id}?rev=1&action=save | Save a definition. Actions include save, publish and unpublish |
| DELETE | /api/forms/{id} | Permanently remove the form and its data |
| GET | /api/forms/{id}/responses | Fetch newest submissions first |
| GET / POST | /api/public/{id} | Fetch a published definition or submit a revision and answers keyed by question ID |

## Verification

Run `python -m unittest discover -s backend` at the repository root for in-memory database and mocked AI tests. With the Python environment active, Chrome installed and the static export built, run these commands from frontend/nextapp.

```sh
npx eslint app
node smoke.cjs
```

The Playwright smoke test starts a temporary API on port 8798 with a separate database. It checks reordering, creation, publishing, validation, submission, results and mobile keyboard navigation. It writes desktop.png and mobile.png locally.

## Deployment

Build from the repository root with Docker. Use one instance and a persistent volume mounted at /data. The container uses PORT, defaulting to 8000.

```sh
docker build -t form-builder .
docker run --rm -p 8000:8000 -v form-data:/data form-builder
```

For a cloud demo, connect the repository to a Docker web service, provision the volume, enable HTTPS and use the resulting service URL for sharing. Localhost links only work on the same machine.

**Demo assumption** — All visitors share a single creator workspace. Anyone who reaches the creator API can view, change or delete forms and responses. Use fictional data only. Add creator authentication and ownership checks before collecting private data. The app includes three preset themes, one original illustration and editable thank-you text. Advanced logic, uploads, payments, integrations and teams are outside this demo.
