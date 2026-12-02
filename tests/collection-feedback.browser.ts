import { chromium, expect, type Page } from "@playwright/test";
import assert from "node:assert/strict";
import { collectionFixture } from "./browser-fixture";

const baseURL = process.env.BACKSPIN_TEST_URL || "http://127.0.0.1:3011";
const browser = await chromium.launch();
const returns = [
  {
    path: "/?discogs=connected",
    heading: null,
    notice: "Discogs is connected.",
  },
  {
    path: "/?discogs=denied",
    heading: null,
    notice: "Discogs connection was cancelled.",
  },
  {
    path: "/spotify?spotify=connected",
    heading: "Explore",
    notice: "Spotify is connected.",
  },
  {
    path: "/collection?spotify=denied",
    heading: "Collection",
    notice: "Spotify connection was cancelled.",
  },
];

async function headerBounds(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const brand = page.getByRole("link", { name: "Backspin", exact: true });
  return Promise.all([
    page.locator("main > header").boundingBox(),
    brand.boundingBox(),
    brand.locator("img").boundingBox(),
    page.getByLabel("Settings", { exact: true }).boundingBox(),
  ]);
}

try {
  for (const width of [390, 1280]) {
    for (const { path, heading, notice } of returns) {
      const { page } = await collectionFixture(browser, baseURL);
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(() => {
        sessionStorage.setItem("backspin.collectionUsername", "public-fixture");
      });

      const requests: URL[] = [];
      let retrying = false;
      let releaseImport = () => {};
      const heldImport = new Promise<void>((resolve) => {
        releaseImport = resolve;
      });
      await page.route("**/api/discogs?*", async (route) => {
        requests.push(new URL(route.request().url()));
        if (!retrying) {
          await heldImport;
          return route.fulfill({
            status: 503,
            json: { error: "Discogs is temporarily unavailable." },
          });
        }
        return route.fulfill({
          json: {
            data: { pagination: { pages: 1, items: 0 }, releases: [] },
            expiresAt: Date.now() + 300000,
          },
        });
      });

      try {
        const response = await page.goto(baseURL + path);
        assert.match(
          await response!.text(),
          /<nav[^>]+aria-label="Main navigation"/,
        );
        await expect(
          page.getByRole("navigation", { name: "Main navigation" }),
        ).toBeVisible();
        await expect(page.getByText(notice, { exact: true })).toBeVisible();
        if (heading)
          await expect(
            page.getByRole("heading", { name: heading, exact: true, level: 2 }),
          ).toBeVisible();
        await expect(
          page.getByText(
            heading ? "Importing collection…" : "Getting your records ready…",
            { exact: true },
          ),
        ).toBeVisible();
        await expect.poll(() => requests.length).toBeGreaterThan(0);
        assert.equal(
          requests[0].searchParams.get("username"),
          "public-fixture",
        );

        releaseImport();
        await expect(
          page
            .getByRole("alert")
            .filter({ hasText: "Couldn’t open the collection." }),
        ).toBeVisible();
        await expect(
          page.getByText("This public collection is empty."),
        ).toHaveCount(0);
        await page.getByLabel("Settings", { exact: true }).click();
        retrying = true;
        await page.getByRole("button", { name: "Retry collection" }).click();
        await expect(
          page.getByText("This public collection is empty."),
        ).toBeVisible();
        assert.ok(
          requests.every(
            (request) =>
              request.searchParams.get("username") === "public-fixture",
          ),
        );
        assert.equal(requests.at(-1)?.searchParams.get("refresh"), "1");
      } finally {
        releaseImport();
        await page.close();
      }
    }
  }
  for (const width of [320, 390, 701, 800, 801, 1280]) {
    const { page } = await collectionFixture(browser, baseURL);
    try {
      await page.setViewportSize({ width, height: 900 });
      await page.route("**/api/discogs?*", (route) =>
        route.fulfill({
          json: {
            data: { pagination: { pages: 1, items: 0 }, releases: [] },
            expiresAt: Date.now() + 300000,
          },
        }),
      );
      await page.goto(baseURL);
      const navigation = page.getByRole("navigation", {
        name: "Main navigation",
      });
      await expect(navigation).toBeVisible();
      const connected = await headerBounds(page);
      assert.ok(connected.every(Boolean));

      await page.context().clearCookies();
      await page.reload();
      await expect(navigation).toHaveCount(0);
      assert.deepEqual(
        await headerBounds(page),
        connected,
        `Header shifted at ${width}px`,
      );

      let releaseFont = () => {};
      const heldFont = new Promise<void>((resolve) => {
        releaseFont = resolve;
      });
      await page.route("**/fonts/fredoka.ttf", async (route) => {
        await heldFont;
        await route.continue();
      });
      try {
        const requestedFont = page.waitForRequest("**/fonts/fredoka.ttf");
        await page.reload({ waitUntil: "domcontentloaded" });
        await requestedFont;
        const brand = page.getByRole("link", { name: "Backspin", exact: true });
        const mark = brand.locator("img");
        const beforeFont = await Promise.all([
          brand.boundingBox(),
          mark.boundingBox(),
        ]);
        assert.ok(beforeFont.every(Boolean));
        releaseFont();
        await page.evaluate(() => document.fonts.ready.then(() => undefined));
        assert.deepEqual(
          await Promise.all([brand.boundingBox(), mark.boundingBox()]),
          beforeFont,
          `Logo shifted when the font loaded at ${width}px`,
        );
      } finally {
        releaseFont();
      }
    } finally {
      await page.close();
    }
  }
  console.log(
    "Authorization returns, collection feedback, and stable header geometry passed at mobile and desktop widths.",
  );
} finally {
  await browser.close();
}
