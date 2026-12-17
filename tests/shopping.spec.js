import { test, expect } from "@playwright/test";
test("browse, search, save, review, manage bag and place an order", async ({
  page,
}, testInfo) => {
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Our bestsellers" }),
  ).toBeVisible();
  await expect(page.locator(".productgrid .product")).toHaveCount(4);
  await expect(page.locator(".heropic img")).toBeVisible();
  expect(
    await page
      .locator(".heropic img")
      .evaluate((i) => i.complete && i.naturalWidth > 0),
  ).toBeTruthy();
  await page.screenshot({ path: testInfo.outputPath("homepage.png") });
  await page.getByRole("button", { name: "Next slide" }).click();
  await expect(page.locator(".hero h1")).toContainText("thoughtful");
  await page.getByRole("button", { name: "Previous slide" }).click();
  if (testInfo.project.name === "mobile")
    await page.getByRole("button", { name: "Open menu" }).click();
  await page.locator("nav").getByRole("link", { name: "Shop All" }).click();
  await page.locator(".tabs").getByRole("link", { name: "Gift Sets" }).click();
  await expect(page.locator(".productgrid .product")).toHaveCount(1);
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await page.getByRole("textbox", { name: "Search products" }).fill("lavender");
  await page
    .getByRole("button", { name: "Lavender Camphor Diamonds", exact: true })
    .click();
  await page.getByRole("button", { name: "100 g", exact: true }).click();
  await page.getByRole("button", { name: "Increase quantity" }).click();
  await page.getByRole("button", { name: "Save to wishlist" }).click();
  await page.getByRole("button", { name: "Wishlist", exact: true }).click();
  await expect(page.locator("dialog")).toContainText(
    "Lavender Camphor Diamonds",
  );
  await page.getByRole("button", { name: "Close panel" }).click();
  await page.getByRole("button", { name: "Write a review" }).click();
  await page.getByLabel("Your name").fill("Shopper");
  await page.getByLabel("Review", { exact: true }).fill("A lovely scent.");
  await page.getByRole("button", { name: "Submit review" }).click();
  await expect(page.getByRole("status")).toContainText("moderation");
  await page
    .locator(".detailactions")
    .getByRole("button", { name: "Add to bag" })
    .click();
  await expect(page.locator("dialog .total")).toContainText("958");
  await page
    .locator("dialog")
    .getByRole("button", { name: "Decrease quantity" })
    .click();
  await expect(page.locator("dialog .total")).toContainText("479");
  await page.getByRole("button", { name: "Close panel" }).click();
  await page
    .locator(".product")
    .first()
    .getByRole("button", { name: "Add to bag" })
    .click();
  await expect(page.locator(".bagrow")).toHaveCount(2);
  await page
    .locator(".bagrow")
    .filter({ hasNotText: "Lavender" })
    .getByRole("button", { name: /Remove/ })
    .click();
  await expect(page.locator(".bagrow")).toHaveCount(1);
  await page.getByRole("button", { name: "Checkout", exact: true }).click();
  for (const [k, v] of Object.entries({
    name: "Test Guest",
    email: "guest@example.com",
    phone: "9999999999",
    address: "123 Example Road",
    city: "Pune",
    state: "Maharashtra",
    pin: "411001",
  }))
    await page.locator('.checkout input[name="' + k + '"]').fill(v);
  await page.getByRole("button", { name: "Place order" }).click();
  await expect(
    page.getByRole("heading", { name: "Order confirmed" }),
  ).toBeVisible();
  await expect(page.locator(".receipt")).toContainText("479");
  await page.reload();
  await expect(page.locator(".receipt")).toContainText("Confirmed");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});
test("buy now, newsletter and responsive layout", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".product")).toHaveCount(4);
  await page.getByLabel("Newsletter email").fill("letters@example.com");
  await page.getByRole("button", { name: "Subscribe", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("subscribing");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  await page
    .locator(".product")
    .first()
    .getByRole("button", { name: "Buy now" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Checkout", exact: true }),
  ).toBeVisible();
});
test("local account registration, sign-out and return sign-in", async ({
  page,
}, info) => {
  const email = info.project.name + "@example.com";
  await page.goto("/");
  await page.getByRole("button", { name: "My account" }).click();
  await page.getByRole("button", { name: "Create an account" }).click();
  const box = page.locator("dialog");
  await box.getByLabel("Email address").fill(email);
  await box.getByLabel("Password").fill("example-user-password");
  await box
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(box.getByText(email, { exact: true })).toBeVisible();
  await box.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "My account" }).click();
  await box.getByLabel("Email address").fill(email);
  await box.getByLabel("Password").fill("example-user-password");
  await box.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(box.getByText(email, { exact: true })).toBeVisible();
});
