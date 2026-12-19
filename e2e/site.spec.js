import { test, expect } from "@playwright/test";
import fs from "node:fs/promises";
import sharp from "sharp";
import { validAadhaar } from "../server/validation.js";
test("public navigation, mobile layout, application submission, and admin review", async ({
  page,
}) => {
  const errors = [];
  const subscriptionEmail = `subscriber-${Date.now()}@example.test`;
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Stories that matter/ }),
  ).toBeVisible();
  await expect(
    page.getByText("Good stories are worth the wait."),
  ).toBeVisible();
  await page.screenshot({ path: ".work/home-desktop.png", fullPage: true });
  await page.getByRole("link", { name: "Subscribe now", exact: true }).first().click();
  await page.getByLabel("Full name").fill("Browser Magazine Reader");
  await page.getByLabel("Email").fill(subscriptionEmail);
  await page.getByLabel("Phone number").fill("9876501234");
  await page.getByLabel("Delivery address").fill("12 Browser Test Street, Cuddalore");
  await page.getByRole("button", { name: "Send subscription request" }).click();
  await expect(page.getByText(/Thank you for subscribing/)).toBeVisible();
  await page.getByRole("link", { name: "About us", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "A pillar for people’s voices." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Join us", exact: true }).click();
  await page
    .getByRole("link", { name: /Advertise with us/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "A new space for your brand" }),
  ).toBeVisible();
  await page.goto("/join/careers");
  const values = {
    name: "Browser Test Reporter",
    email: `browser-${Date.now()}@example.test`,
    phone: "9876543210",
    alternateMobile: "9123456789",
    address: "123 Example Road",
    city: "Cuddalore",
    state: "Tamil Nadu",
    pincode: "607302",
  };
  for (const [key, value] of Object.entries(values))
    await page.locator(`[name="${key}"]`).fill(value);
  await page.locator('[name="bloodGroup"]').selectOption("A+");
  await page.locator('[name="desiredRole"]').selectOption("Reporter");
  await page.locator('[name="consent"]').check();
  await page.getByRole("button", { name: "Submit application" }).click();
  await expect(
    page.getByRole("heading", { name: "Thank you for your interest." }),
  ).toBeVisible();
  const credentials = JSON.parse(
    await fs.readFile(".work/preview.json", "utf8"),
  );
  await page.goto("/login");
  await page.getByLabel("Email address or user ID").fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(
    page.getByRole("heading", { name: "A clear view of your publication." }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Subscription requests", exact: true }).click();
  await expect(page.getByText(subscriptionEmail, { exact: true })).toBeVisible();
  await page.getByLabel("Subscription type for Browser Magazine Reader").selectOption("yearly");
  await expect(page.getByText("Subscription type updated.")).toBeVisible();
  await page.getByRole("link", { name: "Members & applications", exact: true }).click();
  await page
    .getByRole("row")
    .filter({ hasText: "Browser Test Reporter" })
    .getByRole("link", { name: "Review" })
    .click();
  await expect(page.getByText(values.email, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Approve & send invitation" }).click();
  await expect(
    page.getByText(
      "Application approved. A password setup email has been queued.",
    ),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Publication settings", exact: true })
    .click();
  await page.getByLabel("Contact email").fill("press@example.test");
  await page.getByLabel("Chief editor").fill("Preview Editor");
  await page.getByLabel("New role").fill("News Producer");
  await page.getByRole("button", { name: "Add role", exact: true }).click();
  await page.getByRole("button", { name: "Remove Reporter" }).click();
  await page.getByRole("button", { name: "Save publication details" }).click();
  await expect(page.getByText("Publication details saved.")).toBeVisible();
  await page.screenshot({ path: ".work/admin-settings.png", fullPage: true });
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page.goto("/contact");
  await expect(
    page.getByRole("link", { name: "press@example.test" }).first(),
  ).toBeVisible();
  await page.goto("/join/careers");
  await expect(page.locator('[name="desiredRole"] option')).toHaveText([
    "Select an option",
    "Photojournalist",
    "News Producer",
  ]);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Join us", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "There’s a place for you here." }),
  ).toBeVisible();
  await page.goto("/join/careers");
  await expect(page.getByLabel("Full name")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  await page.screenshot({ path: ".work/careers-mobile.png", fullPage: true });
  await page.goto("/");
  await page.screenshot({ path: ".work/home-mobile.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("admin document onboarding, homepage feature, public card, and news publishing", async ({
  page,
}) => {
  const credentials = JSON.parse(
    await fs.readFile(".work/preview.json", "utf8"),
  );
  await page.goto("/login");
  await page.getByLabel("Email address or user ID").fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(
    page.getByRole("heading", { name: "A clear view of your publication." }),
  ).toBeVisible();
  await page.goto("/admin/users/new");
  const values = {
    name: "Preview Photojournalist",
    email: `photo-${Date.now()}@example.test`,
    phone: "9876543210",
    address: "Test street",
    city: "Cuddalore",
    state: "Tamil Nadu",
    pincode: "607302",
    designation: "Photojournalist",
  };
  for (const [name, value] of Object.entries(values))
    await page.locator(`[name="${name}"]`).fill(value);
  await page.locator('[name="bloodGroup"]').selectOption("B+");
  await page.locator('[name="desiredRole"]').selectOption("Photojournalist");
  const number = Array.from({ length: 10 }, (_, i) => `23456789012${i}`).find(
    validAadhaar,
  );
  await page.locator('[name="aadhaarNumber"]').fill(number);
  const photo = await sharp({
    create: { width: 300, height: 400, channels: 3, background: "#dddddd" },
  })
    .png()
    .toBuffer();
  await page.locator('[name="photo"]').setInputFiles({
    name: "portrait.png",
    mimeType: "image/png",
    buffer: photo,
  });
  await page.locator('[name="aadhaar"]').setInputFiles({
    name: "fabricated-identity.png",
    mimeType: "image/png",
    buffer: photo,
  });
  await page.locator('[name="documentConsent"]').check();
  const creation = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/admin/users") && r.request().method() === "POST",
  );
  await page
    .getByRole("button", { name: /Create member & email credentials/ })
    .click();
  const member = (await (await creation).json()).user;
  await expect(
    page
      .getByRole("heading", { name: "Preview Photojournalist", exact: true })
      .first(),
  ).toBeVisible();
  await page.getByRole("switch").click();
  await expect(
    page.getByText("Member updated.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("switch")).toBeChecked();
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Meet our voices." }),
  ).toBeVisible();
  await expect(
    page.getByText("Preview Photojournalist", { exact: true }).last(),
  ).toBeVisible();
  await page.goto(`/verify/${member.verificationId}`);
  await expect(
    page.getByText("Active press member", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByAltText("Scan to verify this press member"),
  ).toBeVisible();
  await expect(page.getByText(number, { exact: true })).toHaveCount(0);
  await expect(
    page.getByAltText("Publication registration QR provided by the press"),
  ).toBeVisible();
  await page.screenshot({ path: ".work/public-card.png", fullPage: true });
  await page.goto("/admin/news");
  await page.getByRole("button", { name: "Add story" }).click();
  await page.locator('[name="title"]').fill("Browser publication test");
  await page
    .locator('[name="excerpt"]')
    .fill("A synthetic story for the browser acceptance test.");
  await page.locator('[name="category"]').selectOption("Community");
  await page.locator('[name="published"]').selectOption("true");
  const cover = await sharp({
    create: { width: 1600, height: 900, channels: 3, background: "#b70d21" },
  })
    .png()
    .toBuffer();
  await page
    .locator('[name="cover"]')
    .setInputFiles({ name: "cover.png", mimeType: "image/png", buffer: cover });
  await page
    .locator('[name="document"]')
    .setInputFiles("tests/fixtures/article.docx");
  const published = page.waitForResponse(
    (r) =>
      r.url().endsWith("/api/admin/news") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Save story" }).click();
  const article = await (await published).json();
  await expect(
    page.getByText(
      "Story saved. Published stories are now visible in the newsroom.",
    ),
  ).toBeVisible();
  await page.goto(`/news/${article.id}`);
  await expect(
    page.getByRole("heading", { name: "Browser publication test" }),
  ).toBeVisible();
  await expect(
    page.getByText("A community story", { exact: true }),
  ).toBeVisible();
  // Leave the ephemeral preview clean for repeatable public-page tests.
  const csrf = (await (await page.request.get("/api/auth/csrf")).json())
    .csrfToken;
  await page.request.delete(`/api/admin/news/${article.id}`, {
    headers: { Origin: credentials.origin, "X-CSRF-Token": csrf },
  });
  await page.request.patch(`/api/admin/users/${member.id}`, {
    headers: { Origin: credentials.origin, "X-CSRF-Token": csrf },
    data: { status: "inactive" },
  });
  await page.goto(`/verify/${member.verificationId}`);
  await expect(
    page.getByText(/This press identity is not active/),
  ).toBeVisible();
});

test("stable demo member can sign in and view the completed press card", async ({
  page,
}) => {
  const credentials = JSON.parse(
    await fs.readFile(".work/preview.json", "utf8"),
  );
  await page.goto("/login");
  await page
    .getByLabel("Email address or user ID")
    .fill(credentials.memberEmail);
  await page.locator('input[name="password"]').fill(credentials.memberPassword);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await expect(
    page.getByRole("heading", { name: /Hello, Seithi/ }),
  ).toBeVisible();
  await expect(
    page.getByText(credentials.memberId, { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByAltText("Scan to verify this press member"),
  ).toBeVisible();
  await expect(page.getByText("Aadhaar added", { exact: true })).toBeVisible();
});
