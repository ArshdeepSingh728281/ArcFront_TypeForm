const { chromium } = require("playwright"),
  { spawn } = require("node:child_process"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  os = require("node:os"),
  path = require("node:path");
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "forms-"));
const server = spawn(
  process.env.PYTHON || "python",
  ["-m", "uvicorn", "main:app", "--port", "8798"],
  {
    cwd: "../../backend",
    env: {
      ...process.env,
      DB_PROVIDER: "sqlite",
      DB_PATH: path.join(temp, "test.db"),
    },
    stdio: "inherit",
  },
);
(async () => {
  let b;
  try {
    b = await chromium.launch({ channel: "chrome" });
    const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
    p.setDefaultTimeout(4000);
    p.on("response", async (r) => {
      if (r.status() >= 400) console.log(r.url(), r.status());
    });
    p.on("pageerror", console.error);
    const btn = (name) => p.getByRole("button", { name, exact: true });
    const home = "http://127.0.0.1:8798/";
    await p.request
      .get(home, { maxRetries: 2 })
      .catch(() => p.waitForTimeout(1500));
    await p.emulateMedia({ colorScheme: "dark" });
    let release;
    const waiting = new Promise((resolve) => {
      release = resolve;
    });
    await p.route(
      "**/api/forms",
      async (route) => {
        await waiting;
        await route.continue();
      },
      { times: 1 },
    );
    await p.goto(home);
    await p.locator(".loadingWorkspace .hero").waitFor();
    assert.equal(await p.locator(".loadingWorkspace .entry").count(), 3);
    release();
    await p.locator(".loadingShell").waitFor({ state: "detached" });
    assert.equal(await p.locator("html").getAttribute("data-mode"), "light");
    await btn("Switch to dark mode").click();
    await p.reload();
    await btn("Switch to light mode").waitFor();
    assert.equal(await p.locator("html").getAttribute("data-mode"), "dark");
    await p.locator(".Workspace").waitFor();
    assert.equal(
      await p
        .locator(".Workspace")
        .evaluate((el) => getComputedStyle(el).backgroundColor),
      "rgb(0, 0, 0)",
    );
    await p.locator("html.lenis").waitFor();
    await p.setViewportSize({ width: 1200, height: 460 });
    await p.mouse.move(50, 320);
    await p.mouse.wheel(0, 180);
    await p.waitForFunction(() => window.scrollY > 100);
    await p.mouse.wheel(0, -240);
    await p.waitForFunction(() => window.scrollY === 0);
    await p.setViewportSize({ width: 1440, height: 900 });
    assert.equal(p.url(), home);
    await p.route("**/api/ai/generate", (route) =>
      route.fulfill({
        status: 429,
        headers: { "Retry-After": "2" },
        json: { detail: "AI request limit reached." },
      }),
    );
    await p.locator(".assistant textarea").fill("Sample survey");
    await btn("Generate").click();
    await btn("Retry in 2s").waitFor();
    assert.equal(await p.locator(".generate").isDisabled(), true);
    await btn("Generate").waitFor();
    assert.equal(await btn("Generate").isEnabled(), true);
    assert.equal(await p.locator(".entry").count(), 2);
    const search = p.getByRole("searchbox");
    await search.fill("WORKSHOP");
    assert.equal(await p.locator(".entry").count(), 1);
    await search.fill("no such title");
    await btn("Clear search").click();
    assert.equal(await p.locator(".entry").count(), 2);
    const deleteButton = p.locator(".entry [title='Delete form']").last();
    const popup = p.getByRole("dialog", { name: "Delete form?" });
    await deleteButton.click();
    await popup.waitFor();
    assert.match(await popup.innerText(), /Workshop registration/);
    await p.keyboard.press("Escape");
    await popup.waitFor({ state: "hidden" });
    assert.equal(await p.locator(".entry").count(), 2);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.locator("html.lenis").waitFor({ state: "detached" });
    await deleteButton.click();
    await popup.waitFor();
    assert.equal(await popup.evaluate((el) => el.style.transform), "");
    await popup.getByRole("button", { name: "Delete form" }).click();
    await popup.waitFor({ state: "hidden" });
    assert.equal(await p.locator(".entry").count(), 1);
    await p.emulateMedia({ reducedMotion: "no-preference" });
    await p.getByRole("link", { name: /Product feedback/ }).click();
    await p.locator(".paper").waitFor();
    await p.waitForTimeout(400);
    await p.screenshot({ path: "desktop.png" });
    await p.locator(".item").nth(1).dragTo(p.locator(".item").nth(2));
    assert.match(await p.locator(".item").nth(2).innerText(), /rate/);
    await p.locator("[title=Workspace]").click();
    await p.locator(".Workspace").waitFor();
    assert.equal(p.url(), home);
    await p.getByTitle("Duplicate form").click();
    const copy = p.getByRole("link", { name: /Product feedback copy/ });
    await copy.waitFor();
    assert.equal(p.url(), home);
    assert.match(await copy.innerText(), /Draft\s+0 responses/);
    await p.reload();
    await copy.waitFor();
    assert.equal(await p.locator(".entry").count(), 2);
    await btn("New form").click();
    await p.getByPlaceholder("New form title").fill("Test");
    await btn("Create form").click();
    await p.locator(".Workspace").waitFor({ state: "hidden" });
    await btn("Switch to light mode").click();
    await btn("Switch to dark mode").click();
    await p.route("**/api/ai/design", (route) =>
      route.fulfill({
        json: {
          theme: "Rose",
          design: {
            font: "Literary",
            background: "#fff0f3",
            end: "#fff0f3",
            accent: "#ae235c",
            ink: "#48132b",
            angle: 135,
            gradient: true,
          },
        },
      }),
    );
    await btn("Design").click();
    await btn("Design with AI").click();
    await p.locator('.designSample[data-theme="Rose"]').waitFor();
    await p.getByLabel("Gradient end hex").waitFor();
    assert.equal(await btn("AI theme").getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator(".palettes [aria-pressed=true]").count(), 1);
    assert.equal(
      await p.getByLabel("Font", { exact: true }).inputValue(),
      "Literary",
    );
    assert.equal(await p.locator(".paper").getAttribute("data-theme"), "Blue");
    await p.getByRole("button", { name: /Aurora/ }).click();
    await p.getByLabel("Font", { exact: true }).selectOption("Editorial");
    await p.getByLabel("Gradient end hex").fill("#422288");
    await btn("Apply design").click();
    await p.getByLabel("Question title").fill("Your name?");
    await p.getByRole("switch").click();
    await btn("Add content").click();
    await btn("Email").click();
    await p.getByLabel("Question title").fill("Your email?");
    await p.route("**/api/ai/generate", (route) => {
      const { form } = route.request().postDataJSON();
      assert.equal(form.design.font, "Editorial");
      return route.fulfill({
        json: {
          ...form,
          design: { ...form.design, font: "Mono", end: "#312264" },
        },
      });
    });
    await btn("Edit with AI").click();
    await p
      .locator(".aiDialog textarea")
      .fill("Keep Aurora but use Mono and a darker gradient");
    await btn("Suggest edits").click();
    await btn("Apply changes").click();
    await p.getByText("Saved", { exact: true }).waitFor();
    await p.reload();
    await btn("Design").click();
    await p.locator('.aiPalette[aria-pressed="true"]').waitFor();
    await btn("Cancel").click();
    await btn("Publish").click();
    const link = await p.locator(".Share input").inputValue();
    await p.goto(link);
    assert.equal(await p.locator("html").getAttribute("data-mode"), null);
    const style = await p
      .locator(".flow")
      .evaluate((el) => [
        getComputedStyle(el).backgroundImage,
        getComputedStyle(el).fontFamily,
      ]);
    assert.match(style[0], /linear-gradient.*49, 34, 100/);
    assert.match(style[1], /Consolas/);
    await p.setViewportSize({ width: 390, height: 844 });
    await btn("OK").click();
    await p.locator("p[role=alert]").waitFor();
    await p.locator("input").fill("Test");
    await p.keyboard.press("Enter");
    await p.getByPlaceholder("name@example.com").fill("bad");
    await btn("Submit").click();
    await p.locator("p[role=alert]").waitFor();
    await p.locator("input").fill("test@example.com");
    await btn("Submit").click();
    await p.getByText("Thanks for your feedback!").waitFor();
    await p.goto(home + "?edit=" + link.split("=")[1]);
    await btn("Results").click();
    await p.getByText("test@example.com").waitFor();
    await p.locator(".responseId").click();
    await p.getByText(/Form revision/).waitFor();
    await btn("Back to responses").click();
    await btn("Analytics").click();
    await p.locator(".dailyChart").waitFor();
    await p
      .getByRole("dialog", { name: "Results" })
      .getByRole("button", { name: "Questions" })
      .click();
    await p.locator(".metricPanel").first().waitFor();
    let summaryInput;
    await p.route("**/api/ai/summary", (route) => {
      summaryInput = route.request().postDataJSON();
      return route.fulfill({
        json: {
          summary: {
            overview: "A single submission was received.",
            findings: ["Both questions were answered."],
            next_step: "Collect more responses.",
          },
        },
      });
    });
    await btn("AI summary").click();
    await p.getByText("A single submission was received.").waitFor();
    assert.equal(await p.locator(".summaryAudience > div").count(), 4);
    assert.equal(await p.locator(".summaryBody li").count(), 1);
    await p.getByText("Collect more responses.").waitFor();
    assert.deepEqual(Object.keys(summaryInput).sort(), [
      "purpose",
      "questions",
      "submissions",
    ]);
    assert.equal(summaryInput.submissions, 1);
    await p.getByLabel("Analysis type").selectOption("registration");
    await p.getByText("Registration breakdown").waitFor();
    assert.equal(summaryInput.purpose, "registration");
    assert.equal(await p.locator(".summaryAudience").count(), 0);
    assert.equal(
      JSON.stringify(summaryInput).includes("test@example.com"),
      false,
    );
    await p.getByLabel("Search responses").fill("Test");
    await p.locator(".insightPanel").waitFor({ state: "hidden" });
    await p.goto(home + "?f=feedback");
    await p.locator(".choice").first().waitFor();
    await p.waitForTimeout(600);
    await p.screenshot({ path: "mobile.png" });
    await p.keyboard.press("a");
    await p.locator(".stars").waitFor();
    console.log("Passed");
  } finally {
    await b?.close();
    server.kill();
  }
})();
