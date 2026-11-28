import { expect, test } from '@playwright/test';

test('solves the mystery using evidence from the scripted shifts', async ({ page }) => {
  test.setTimeout(60_000);
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.goto('./');
  const stage = page.locator('#stage');
  const location = page.locator('#location');
  const panel = page.getByRole('dialog');
  const byName = (label: string) => page.getByRole('button', { name: label, exact: true });
  const reportManual = async () => {
    await byName('Help').click();
    await byName('Dice').click();
    await byName('Blank Face').click();
  };
  const walkToReceiving = async () => {
    await byName('Leave office').click();
    await expect(location).toHaveText('Skybridge');
    await byName('Continue to stairs').click();
    await expect(location).toHaveText('Lower Landing');
    await byName('Enter Receiving').click();
    await expect(location).toHaveText('Receiving');
  };

  await expect(location).toHaveText('Temp Office');
  await expect(stage).not.toHaveClass(/fallback/);
  expect(await page.locator('#world').evaluate((canvas: HTMLCanvasElement) =>
    !!canvas.getContext('webgl2')?.getParameter(WebGL2RenderingContext.VERSION),
  )).toBe(true);
  await byName('Use terminal').click();
  await page.getByLabel('Unsent draft').fill('Still here.');
  await reportManual();
  await expect(panel).not.toContainText('Employee Injury');
  await byName('Close').click();

  await walkToReceiving();
  await byName('Inspect Returns keypad').click();
  await expect(panel).toContainText('INSERT DEMONSTRATION RECEIPT');
  await expect(byName('Bell')).toHaveCount(0);
  await byName('Close').click();
  await byName('Open exit door').click();
  await expect(location).toHaveText('Temp Office');
  await byName('Use terminal').click();
  await expect(page.getByLabel('Unsent draft')).toHaveValue('Still here.');
  await byName('Start orientation shift').click();
  await byName('Resolve encounter').click();
  await byName('Watch the shutdown').click();
  await expect(panel.getByRole('listitem')).toHaveCount(3);
  await byName('Close').click();
  await page.reload();
  await page.getByRole('button', { name: /^Journal/ }).click();
  const shutdown = await panel.getByRole('listitem').locator('span:last-child').allTextContents();
  expect(shutdown).toEqual(['Bell', 'Heart', 'Candle']);
  await byName('Close').click();

  await walkToReceiving();
  await byName('Inspect Returns keypad').click();
  await byName('Star').click();
  await byName('Eye').click();
  await byName('Key').click();
  await expect(panel.getByRole('status')).toHaveText('Sequence rejected. Try again.');
  for (const symbol of shutdown) await byName(symbol).click();
  await expect(location).toHaveText('Returns');

  await byName('Inspect filing cabinet').click();
  await byName('Employee Injury').click();
  await expect(panel).toContainText('You need a filing reference');
  await byName('Close').click();
  await byName('Inspect Penny’s box').click();
  await panel.getByRole('button', { name: 'Return to office' }).click();
  await byName('Use terminal').click();
  await byName('Follow-up Inspection').click();
  await byName('Roll inspection die').click();
  await expect(panel).toContainText('Check the manual');
  await byName('Back to terminal').click();
  await reportManual();
  await expect(panel).toContainText('file the original warranty under Employee Injury');
  await byName('Close').click();
  await byName('Returns shortcut').click();
  await byName('Inspect filing cabinet').click();
  await byName('Employee Injury').click();
  await expect(panel).toContainText('Guarantor T-014');
  await expect(panel).toContainText('CASE COMPLETE');
  await page.reload();
  await page.getByRole('button', { name: /^Journal/ }).click();
  await expect(panel).toContainText('Original customer blank. Guarantor T-014.');
  expect(errors).toEqual([]);
});

test('supports keyboard navigation and immediate transitions with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const terminal = page.getByRole('button', { name: 'Use terminal' });
  await page.keyboard.press('Tab');
  await expect(page.locator('#journal-button')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(terminal).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Employee Terminal');
  await page.keyboard.press('Escape');
  await expect(terminal).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Leave office' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#location')).toHaveText('Skybridge');
  await expect(page.locator('#location')).toBeFocused();
});
