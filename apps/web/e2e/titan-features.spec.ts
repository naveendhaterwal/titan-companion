import { expect, test, type Page } from "@playwright/test";

const el = (page: Page, id: string) => page.locator(`[data-companion="${id}"]`);

async function connectDemoWallet(page: Page) {
  const btn = el(page, "titan-connect-wallet").or(page.getByRole("button", { name: "Connect Wallet" })).first();
  if (await btn.isVisible({ timeout: 2500 }).catch(() => false)) {
    for (let i = 0; i < 3; i++) {
      await btn.click();
      const phantom = page.getByRole("button", { name: /Phantom/i });
      if (await phantom.isVisible({ timeout: 1500 }).catch(() => false)) {
        await phantom.click();
        await page.keyboard.press("Escape").catch(() => {});
        await page.waitForTimeout(300);
        return;
      }
      await page.waitForTimeout(400);
    }
  }
}

test.describe("Titan Spot & Order Types", () => {
  test("switches between Instant, Limit, DCA, Conditional, Slice tabs", async ({ page }) => {
    await page.goto("/titan/spot");

    // 1. Instant Tab
    await expect(el(page, "titan-tab-instant")).toBeVisible();
    await expect(el(page, "titan-sell-card")).toBeVisible();
    await expect(el(page, "titan-buy-card")).toBeVisible();

    // Switch tokens flips SOL and USDC
    const sellSymBefore = await el(page, "titan-sell-token-select").textContent();
    await el(page, "titan-switch-tokens").click();
    const sellSymAfter = await el(page, "titan-sell-token-select").textContent();
    expect(sellSymBefore).not.toEqual(sellSymAfter);

    // 2. Limit Tab
    await el(page, "titan-tab-limit").click();
    await expect(el(page, "titan-limit-form")).toBeVisible();
    await expect(el(page, "titan-limit-price-input")).toBeVisible();

    // 3. DCA Tab (unconnected -> embedded wallet gate)
    await el(page, "titan-tab-dca").click();
    await expect(el(page, "titan-embedded-wallet-gate")).toBeVisible();

    // Connect wallet
    await connectDemoWallet(page);

    // Now gate shows "Create embedded wallet"
    await expect(el(page, "titan-embedded-create")).toBeVisible();
    await el(page, "titan-embedded-create").click();

    // Gate unlocks -> DCA form appears
    await expect(el(page, "titan-dca-amount")).toBeVisible();
    await el(page, "titan-dca-amount").fill("5");
    await el(page, "titan-dca-submit").click();
    await expect(page.getByText(/DCA order created/i)).toBeVisible();

    // 4. Conditional Tab
    await el(page, "titan-tab-conditional").click();
    await expect(el(page, "titan-conditional-amount")).toBeVisible();
    await el(page, "titan-conditional-amount").fill("2");
    await el(page, "titan-conditional-submit").click();
    await expect(page.getByText(/order created/i)).toBeVisible();

    // 5. Slice Tab
    await el(page, "titan-tab-slice").click();
    await expect(el(page, "titan-slice-amount")).toBeVisible();
    await el(page, "titan-slice-amount").fill("3");
    await el(page, "titan-slice-submit").click();
    await expect(page.getByText(/Slice Order confirmed/i)).toBeVisible();
  });

  test("TokenPicker modal searches, filters and selects tokens", async ({ page }) => {
    await page.goto("/titan/spot");
    await el(page, "titan-buy-token-select").click();
    await expect(el(page, "titan-token-search")).toBeVisible();

    // Search for JUP and click token option
    await el(page, "titan-token-search").fill("JUP");
    await expect(el(page, "titan-token-option-JUP")).toBeVisible();
    await el(page, "titan-token-option-JUP").click();

    // Modal closes and output token is updated
    await expect(el(page, "titan-token-search")).toHaveCount(0);
    await expect(el(page, "titan-buy-token-select")).toContainText("JUP");
  });

  test("Paste CA modal validates contract addresses and selects matching token", async ({ page }) => {
    await page.goto("/titan/spot");
    await el(page, "titan-paste-ca").click();
    await expect(page.getByRole("dialog", { name: "Paste CA" })).toBeVisible();

    // Invalid mint
    const caInput = el(page, "titan-paste-ca-input");
    await caInput.fill("InvalidAddress12345");
    await page.getByRole("button", { name: "Select token" }).click();
    await expect(page.getByText("Token not found")).toBeVisible();

    // Valid BONK mint
    await caInput.fill("DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263");
    await page.getByRole("button", { name: "Select token" }).click();

    // Modal closes and token is selected
    await expect(page.getByRole("dialog", { name: "Paste CA" })).toHaveCount(0);
    await expect(el(page, "titan-buy-token-select")).toContainText("BONK");
  });
});

test.describe("Titan Pro Terminal", () => {
  test("Pro terminal handles tour, timeframe changes, and market order simulation", async ({ page }) => {
    // Dismiss tour before navigating so it doesn't intercept clicks
    await page.addInitScript(() => {
      window.localStorage.setItem("titan-pro-tour-v1", "done");
    });

    await page.goto("/titan/pro", { waitUntil: "domcontentloaded" });

    // Connect demo wallet
    await connectDemoWallet(page);

    // Switch timeframes
    await page.getByRole("button", { name: "15m" }).click();
    await expect(page.getByRole("button", { name: "15m" })).toHaveAttribute("aria-pressed", "true");

    await page.getByRole("button", { name: "1h" }).click();
    await expect(page.getByRole("button", { name: "1h" })).toHaveAttribute("aria-pressed", "true");

    // Switch between Buy and Sell
    await el(page, "titan-pro-side-sell").click();
    await expect(el(page, "titan-pro-side-sell")).toHaveAttribute("aria-pressed", "true");

    await el(page, "titan-pro-side-buy").click();
    await expect(el(page, "titan-pro-side-buy")).toHaveAttribute("aria-pressed", "true");

    // Click 50% quick fill button
    await page.getByRole("button", { name: "50%" }).click();
    const amountVal = await el(page, "titan-sell-amount-input").inputValue();
    expect(parseFloat(amountVal)).toBeGreaterThan(0);

    // Submit order
    const orderBtn = el(page, "titan-swap-review");
    await orderBtn.click();
    await expect(page.getByText(/Simulated fill/i)).toBeVisible();
  });
});

test.describe("Titan Leaderboard, Forge & Profile", () => {
  test("Leaderboard switches metrics and paginates", async ({ page }) => {
    await page.goto("/titan/leaderboard");
    await expect(page.getByRole("heading", { level: 1, name: "Leaderboard" })).toBeVisible();
    await expect(el(page, "titan-leaderboard-pager")).toContainText("1-10");

    // Switch to Edge tab
    await el(page, "titan-leaderboard-tab-edge").click();
    await expect(el(page, "titan-leaderboard-tab-edge")).toHaveAttribute("aria-selected", "true");

    // Next page
    await page.getByRole("button", { name: "Next page" }).click();
    await expect(el(page, "titan-leaderboard-pager")).toContainText("11-20");
    await page.getByRole("button", { name: "Previous page" }).click();
    await expect(el(page, "titan-leaderboard-pager")).toContainText("1-10");
  });

  test("Forge cleans up simulated token accounts and claims rent", async ({ page }) => {
    await page.goto("/titan/forge");
    await expect(page.getByRole("heading", { name: "Connect your wallet" })).toBeVisible();

    await connectDemoWallet(page);
    await expect(page.getByRole("heading", { level: 1, name: "Forge" })).toBeVisible();

    // Select all visible accounts
    await el(page, "titan-forge-select-all").click();

    // Clean up
    const cleanBtn = el(page, "titan-forge-cleanup-button");
    await expect(cleanBtn).toBeEnabled();
    await cleanBtn.click();

    // Confirm dialog
    await el(page, "titan-forge-confirm").click();
    await expect(page.getByText("Cleanup complete")).toBeVisible();
  });

  test("Profile displays net worth and allows username editing", async ({ page }) => {
    await page.goto("/titan/profile");
    await expect(page.getByRole("heading", { name: "Connect your wallet" })).toBeVisible();

    await connectDemoWallet(page);
    await expect(page.getByRole("heading", { level: 1, name: "Your profile" })).toBeVisible();

    // Edit username
    await el(page, "titan-profile-set-username").click();
    await page.getByLabel("Username").fill("sol_trader_42");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByRole("heading", { name: "@sol_trader_42" })).toBeVisible();
  });
});
