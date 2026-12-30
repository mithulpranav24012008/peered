import { expect, test, type Browser, type Page, type Route } from "@playwright/test";

/**
 * Screen bugs found in the review of 30 Dec 2026. The AI routes are answered here with fixed replies, so this
 * file uses no Gemini quota; sign-in, Settings, notes and the book pages are the real app.
 */
const reply = (r: Route, body: unknown, status = 200) => r.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });

async function teacher(browser: Browser, subjects: string[], language: "en" | "hi" | "ta" = "en"): Promise<Page> {
  // Each test comes from its own address, or together they pass the limit of 10 sign-ins a minute.
  const address = `10.${[1, 2, 3].map(() => Math.floor(Math.random() * 250)).join(".")}`;
  const page = await (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": address } })).newPage();
  await page.goto("/sign-in");
  // From the page itself, so the browser sends its cookies and the same-site headers.
  await page.evaluate(
    async ([subjects, language, name]) => {
      const send = (url: string, method: string, body: unknown) => fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); });
      await send("/api/auth/demo", "POST", { name, language });
      await send("/api/profile", "PUT", { classes: [...new Set((subjects as string[]).map((s) => Number(s.slice(0, 2))))], subjects, language });
    },
    [subjects, language, `Regression ${Math.random()}`] as const,
  );
  return page;
}

const source = { id: "leph2-ch02-001", book_code: "leph2", book_title: "Physics Part II", class: 12, subject: "Physics", medium: "en", chapter: 2, chapter_title: "Wave Optics", section: null, pages: "1", source_url: "https://ncert.nic.in/textbook/pdf/leph202.pdf", quality: "ok" };
const kit = (language: "en" | "ta", topic: string) => ({
  kind: "kit", intent: "summary", warnings: [], sources: [source],
  kits: { [language]: { language, topic, in_syllabus: true, grade_note: "", learning_outcomes: [], simple_explanation: { text: "Light is a wave.", source_ids: [source.id] } } },
  meta: { model: "test", ms: 1234, retrieval: "hybrid", regenerated: false, grounding: {} },
});

test("a Tamil kit is shown, not an error", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"], "ta");
  await page.route("**/api/query", (r) => reply(r, kit("ta", "அலை ஒளியியல்")));
  await page.goto("/");
  await page.locator("#query").fill("அலை");
  await page.locator("button[type=submit]").click();
  await expect(page.getByRole("heading", { name: "அலை ஒளியியல்" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("heading", { name: "அலை ஒளியியல்" })).toBeVisible();
});

test("a follow-up on a Class 12 kit is not limited to Class 10", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science", "12:Physics"]);
  const sent: { filters?: { classes?: number[] }; previous?: { chapters: unknown[] } }[] = [];
  await page.route("**/api/query", (r) => (sent.push(r.request().postDataJSON()), reply(r, kit("en", "Wave Optics"))));
  await page.goto("/");
  await page.locator("#query").fill("wave optics");
  await page.locator("button[type=submit]").click();
  await page.getByRole("button", { name: "Make it simpler" }).click();
  await expect.poll(() => sent.length).toBe(2);
  expect(sent[1].filters?.classes ?? []).not.toContain(10);
  expect(sent[1].previous?.chapters).toEqual([{ book_code: "leph2", chapter: 2 }]);
});

test("Book questions says so when it cannot load, and recovers", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"]);
  await page.goto("/questions");
  await page.route("**/api/questions?*", (r) => reply(r, { error: "server_error", message: "x" }, 500));
  await page.getByLabel("Search the book questions").fill("lens");
  await expect(page.getByText("The questions could not be loaded.")).toBeVisible();
  await page.unroute("**/api/questions?*");
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.getByText("The questions could not be loaded.")).toHaveCount(0);
  await expect(page.locator("[data-question-id]").first()).toBeVisible();
  // Signed out in another tab: back to sign-in, not a crash.
  await page.route("**/api/questions?*", (r) => reply(r, { error: "unauthorized", message: "Please sign in." }, 401));
  await page.context().clearCookies({ name: "ptc_session" });
  await page.getByLabel("Search the book questions").fill("mirror");
  await expect(page).toHaveURL(/sign-in/);
});

test("editing or deleting a note offline shows a message and can be tried again", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"]);
  await page.goto("/notes");
  await page.getByLabel("Note", { exact: true }).fill("Bring a torch");
  await page.getByRole("button", { name: "Save note" }).click();
  const card = page.locator("li", { hasText: "Bring a torch" });
  await page.route("**/api/notes/*", (r) => r.abort());
  await card.getByRole("button", { name: "Edit" }).click();
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByRole("alert")).toBeVisible();
  await expect(card.getByRole("button", { name: "Save" })).toBeEnabled();
  await page.unroute("**/api/notes/*");
  await card.getByRole("button", { name: "Save" }).click();
  await expect(card.getByRole("button", { name: "Edit" })).toBeVisible();
});

test("a two-digit number can be typed, and the test table fits its limits", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"]);
  await page.goto("/test");
  const row = page.locator("tr", { hasText: "Multiple choice" }).first();
  const count = row.locator("input[type=number]").first();
  await count.click();
  await count.press("ControlOrMeta+a");
  await count.pressSequentially("12");
  await expect(count).toHaveValue("12");
  await count.press("ControlOrMeta+a");
  await count.pressSequentially("99");
  await count.blur();
  await expect(count).toHaveValue("30");
  // Only multiple choice, 40 marks: the form can be sent.
  for (const n of ["Assertion–reason", "Short answer", "Long answer", "Case-based"]) await page.locator("tr", { hasText: n }).locator("input[type=checkbox]").first().uncheck();
  await page.getByRole("button", { name: "40 marks" }).click();
  await expect(page.locator("[data-total-marks]")).toHaveAttribute("data-total-marks", "40");
  let sent: { sections: { count: number; marks: number }[] } | null = null;
  await page.route("**/api/test", (r) => ((sent = r.request().postDataJSON()), reply(r, { kind: "not_found", message: "stop here" })));
  await page.locator("ul input[type=checkbox]").first().check();
  await page.getByRole("button", { name: "Make the test" }).click();
  await expect(page.getByText("stop here")).toBeVisible();
  expect(sent!.sections).toMatchObject([{ count: 20, marks: 2 }]);
});

test("chapter buttons use the printed numbers, and Settings and History follow the language", async ({ browser }) => {
  const page = await teacher(browser, ["12:Physics"], "ta");
  await page.goto("/syllabus/leph2/1");
  await expect(page.getByRole("navigation", { name: "அத்தியாயங்கள்" })).toContainText("அத்தியாயம் 10");
  for (const [url, words] of [["/settings", ["எந்த வகுப்புகளுக்குக் கற்பிக்கிறீர்கள்?", "மாற்றங்களைச் சேமி"]], ["/history", ["இன்னும் தொகுப்புகள் இல்லை.", "பணியிடத்தைத் திற"]]] as const) {
    await page.goto(url);
    for (const w of words) await expect(page.getByText(w)).toBeVisible();
    await expect(page.getByText(/Which classes|Save changes|No kits yet|Open the workspace/)).toHaveCount(0);
  }
});

test("light is the default even on a device set to dark, and a chosen dark mode is remembered", async ({ browser }) => {
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  const ground = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await page.goto("/sign-in");
  await expect.poll(ground).toBe("rgb(244, 246, 249)");
  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect.poll(ground).toBe("rgb(10, 11, 13)");
  await page.reload();
  await expect.poll(ground).toBe("rgb(10, 11, 13)");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#0a0b0d");
  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await page.reload();
  await expect.poll(ground).toBe("rgb(244, 246, 249)");
});

test("the phone menu does not block the page it opens", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"]);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/");
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("dialog").getByRole("link", { name: "Settings" }).click();
  await expect(page).toHaveURL(/settings/);
  await page.getByRole("button", { name: "Class 12", exact: true }).click(); // fails if an invisible dialog is on top
  await expect(page.getByRole("button", { name: "Class 12", exact: true })).toHaveAttribute("aria-pressed", "true");
});

test("a chapter's kit link picks that chapter, also after Ask was open", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"]);
  await page.goto("/");
  for (const chapter of ["9", "11"]) {
    await page.locator("nav a[href='/syllabus']:visible").first().click();
    await page.locator(`a[href='/syllabus/jesc1/${chapter}']:visible`).click();
    await page.locator("a:visible", { hasText: "Make a teaching kit for this chapter" }).click();
    await expect(page.locator("#chapter:visible")).toHaveValue(`jesc1:${chapter}`);
  }
});

test("no page is wider than a small phone, even with a very long word in a note", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science", "12:Physics"]);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.evaluate(() => fetch("/api/notes", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "typed", title: "x".repeat(110), body: "https://example.com/" + "y".repeat(300) }) }));
  for (const url of ["/", "/plan", "/test", "/questions", "/syllabus", "/syllabus/lhph2/1", "/history", "/notes", "/settings", "/about"]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth), url).toBeLessThanOrEqual(360);
  }
});

test("a used-up AI limit is explained in the teacher's language", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"], "ta");
  await page.route("**/api/query", (r) => reply(r, { error: "quota_exhausted", message: "Today's free AI quota is used up." }, 503));
  await page.goto("/");
  await page.locator("#query").fill("lens");
  await page.locator("main button[type=submit]").click();
  await expect(page.getByText("இன்றைய இலவச AI வரம்பு முடிந்துவிட்டது.")).toBeVisible();
});

test("a kit that is ready while the teacher is elsewhere is there on return", async ({ browser }) => {
  const page = await teacher(browser, ["12:Physics"]);
  await page.route("**/api/query", async (r) => {
    await new Promise((done) => setTimeout(done, 2500));
    await reply(r, kit("en", "Ready while away"));
  });
  await page.goto("/");
  await page.fill("#query", "light");
  await page.keyboard.press("Enter");
  for (const href of ["/history", "/syllabus", "/questions", "/plan", "/test"]) {
    await page.locator(`a[href='${href}']:visible`).first().click();
    await page.waitForURL((u) => u.pathname === href);
  }
  await page.waitForTimeout(2500);
  await page.locator("a[href='/']:visible").first().click();
  await expect(page.getByRole("heading", { name: "Ready while away" }).first()).toBeVisible();
});

test("unsaved work is still there after opening many other pages, and another teacher never sees it", async ({ browser }) => {
  const page = await teacher(browser, ["10:Science"]);
  const open = async (href: string) => {
    await page.locator(`a[href='${href}']:visible`).first().click();
    await page.waitForURL((u) => u.pathname === href);
  };
  await page.goto("/notes");
  await page.locator("main:visible textarea").first().fill("half a thought");
  await open("/test");
  await page.locator("main:visible input[type=checkbox]").first().check();
  for (const href of ["/history", "/syllabus", "/questions", "/plan", "/"]) await open(href);
  await open("/notes");
  await expect(page.locator("main:visible textarea").first()).toHaveValue("half a thought");
  await open("/test");
  await expect(page.locator("main:visible input[type=checkbox]:checked").first()).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).first().click();
  await page.waitForURL("**/sign-in");
  await page.getByLabel(/Your name/).fill("zz someone else");
  await page.getByRole("button", { name: "Continue as demo teacher" }).click();
  await page.waitForURL((u) => u.pathname !== "/sign-in");
  await page.evaluate(() => fetch("/api/profile", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ classes: [10], subjects: ["10:Science"], language: "en" }) }));
  await page.goto("/");
  await open("/notes");
  await expect(page.locator("main:visible textarea").first()).toHaveValue("");
});
