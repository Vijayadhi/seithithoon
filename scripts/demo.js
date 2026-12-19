import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import { validAadhaar } from "../server/validation.js";

const credentials = JSON.parse(await readFile(".work/preview.json", "utf8"));
const browser = await chromium.launch({ headless: false, slowMo: 180 });
const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  colorScheme: "light",
});
const page = await context.newPage();
const pause = (milliseconds = 1400) => page.waitForTimeout(milliseconds);
const step = async (label, action, milliseconds = 1400) => {
  console.log(`DEMO: ${label}`);
  await action();
  await pause(milliseconds);
};
const fill = async (name, value) => page.locator(`[name="${name}"]`).fill(value);
const timestamp = Date.now();
const applicantName = "Demo News Producer";
const applicantEmail = `demo-applicant-${timestamp}@example.test`;
const memberName = "Demo Photojournalist";
const memberEmail = `demo-member-${timestamp}@example.test`;
const aadhaarNumber = Array.from({ length: 10 }, (_, index) =>
  `23456789012${index}`,
).find(validAadhaar);
const portrait = await sharp({
  create: {
    width: 300,
    height: 400,
    channels: 3,
    background: "#d9d9db",
  },
})
  .png()
  .toBuffer();
const cover = await sharp({
  create: {
    width: 1600,
    height: 900,
    channels: 3,
    background: "#b70d21",
  },
})
  .png()
  .toBuffer();

await page.goto(credentials.origin);
console.log("DEMO: Browser ready. Recording begins in 10 seconds.");
for (let seconds = 10; seconds > 0; seconds -= 1) {
  console.log(`DEMO: ${seconds}`);
  await page.waitForTimeout(1000);
}

await step("Public home page", async () => {
  await page.locator(".hero").scrollIntoViewIfNeeded();
});
await step("Digital newsroom", async () => {
  await page.locator("#newsroom").scrollIntoViewIfNeeded();
});
await step("Join Seithi Thoon", async () => {
  await page.goto(`${credentials.origin}/join`);
});
await step("Career application", async () => {
  await page.getByRole("link", { name: /Apply to join our team/ }).click();
});

await fill("name", applicantName);
await fill("email", applicantEmail);
await fill("phone", "9876543210");
await fill("alternateMobile", "9123456789");
await page.locator('[name="bloodGroup"]').selectOption("O+");
const applicationRole = await page
  .locator('[name="desiredRole"] option:not([value=""])')
  .first()
  .getAttribute("value");
await page.locator('[name="desiredRole"]').selectOption(applicationRole);
await fill("address", "25 Demo Press Road");
await fill("city", "Cuddalore");
await fill("state", "Tamil Nadu");
await fill("pincode", "607302");
await page.locator('[name="consent"]').check();
await step("Application submitted", async () => {
  await page.getByRole("button", { name: /Submit application/ }).click();
  await page.getByRole("heading", { name: "Thank you for your interest." }).waitFor();
});

await step("Administrator sign-in", async () => {
  await page.goto(`${credentials.origin}/login`);
  await page.getByLabel("Email address or user ID").fill(credentials.email);
  await page.locator('input[name="password"]').fill(credentials.password);
  await page.getByRole("button", { name: "Sign in securely" }).click();
  await page.getByRole("heading", { name: "A clear view of your publication." }).waitFor();
});
await step("Review pending application", async () => {
  await page.getByRole("link", { name: new RegExp(applicantName) }).first().click();
});
await step("Approve and queue invitation email", async () => {
  await page.locator('input[name="designation"]').fill(applicationRole);
  await page.getByRole("button", { name: /Approve & send invitation/ }).click();
  await page.getByText(/Application approved/).waitFor();
});

await step("Admin-managed career roles", async () => {
  await page.goto(`${credentials.origin}/admin/settings`);
  await page.locator(".role-manager").scrollIntoViewIfNeeded();
});

await step("Create a complete member profile", async () => {
  await page.goto(`${credentials.origin}/admin/users/new`);
});
await fill("name", memberName);
await fill("email", memberEmail);
await fill("phone", "9876543210");
await fill("alternateMobile", "9123456789");
await page.locator('[name="bloodGroup"]').selectOption("B+");
const memberRole = await page
  .locator('[name="desiredRole"] option:not([value=""])')
  .first()
  .getAttribute("value");
await page.locator('[name="desiredRole"]').selectOption(memberRole);
await fill("address", "25 Demo Press Road");
await fill("city", "Cuddalore");
await fill("state", "Tamil Nadu");
await fill("pincode", "607302");
await fill("designation", memberRole);
await fill("aadhaarNumber", aadhaarNumber);
await page.locator('[name="photo"]').setInputFiles({
  name: "demo-portrait.png",
  mimeType: "image/png",
  buffer: portrait,
});
await page.locator('[name="aadhaar"]').setInputFiles({
  name: "synthetic-identity.png",
  mimeType: "image/png",
  buffer: portrait,
});
await page.locator('[name="documentConsent"]').check();
const memberResponsePromise = page.waitForResponse(
  (response) =>
    response.url().endsWith("/api/admin/users") &&
    response.request().method() === "POST",
);
await step("Member created and welcome email queued", async () => {
  await page.getByRole("button", { name: /Create member & email credentials/ }).click();
  await page.getByRole("heading", { name: memberName, exact: true }).first().waitFor();
});
const createdMember = (await (await memberResponsePromise).json()).user;
await step("Feature the member on the home page", async () => {
  await page.getByRole("switch").click();
  await page.getByText("Member updated.", { exact: true }).waitFor();
});
await step("Featured press team", async () => {
  await page.goto(credentials.origin);
  await page.locator(".featured-team").scrollIntoViewIfNeeded();
});
await step("Live press identity verification", async () => {
  await page.goto(`${credentials.origin}/verify/${createdMember.verificationId}`);
  await page.getByText("Active press member", { exact: true }).waitFor();
});

await step("Publish a newsroom story", async () => {
  await page.goto(`${credentials.origin}/admin/news`);
  await page.getByRole("button", { name: "Add story" }).click();
});
await fill("title", "Seithi Thoon community newsroom demo");
await page
  .locator('[name="excerpt"]')
  .fill("A demonstration of the complete digital publishing workflow.");
await page.locator('[name="category"]').selectOption("Community");
await page.locator('[name="published"]').selectOption("true");
await page.locator('[name="cover"]').setInputFiles({
  name: "demo-cover.png",
  mimeType: "image/png",
  buffer: cover,
});
await page.locator('[name="document"]').setInputFiles("tests/fixtures/article.docx");
const articleResponsePromise = page.waitForResponse(
  (response) =>
    response.url().endsWith("/api/admin/news") &&
    response.request().method() === "POST",
);
await step("Story published", async () => {
  await page.getByRole("button", { name: /Save story/ }).click();
  await page.getByText(/Story saved/).waitFor();
});
const article = await (await articleResponsePromise).json();
await step("Published article", async () => {
  await page.goto(`${credentials.origin}/news/${article.id}`);
  await page.getByRole("heading", { name: article.title }).waitFor();
});
await step("Email delivery queue", async () => {
  await page.goto(`${credentials.origin}/admin/mail`);
});
await step("Demo complete", async () => {
  await page.goto(credentials.origin);
});

console.log("DEMO: Complete. Browser will remain open until you close it or stop the demo command.");
await new Promise(() => {});

