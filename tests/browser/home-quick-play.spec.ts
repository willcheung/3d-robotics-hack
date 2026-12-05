import {expect, test} from '@playwright/test';

test('searchlight timing reaches the same crew in the Python editor and preserves an existing draft', async ({page}) => {
  await page.goto('/#robot-card');
  await expect(page.locator('#robot-card .editor-handoff')).toBeInViewport();
  const slider = page.getByRole('slider');
  await slider.focus();
  await slider.press('End');
  await page.locator('#aim').click();
  await expect(page.locator('#aim-state')).toContainText('90° / 60° · Passed the crew');
  await slider.focus(); await slider.press('ArrowLeft'); await slider.press('ArrowLeft');
  await expect(slider).toHaveAttribute('aria-valuetext', '2 seconds');
  await page.locator('#aim').click();
  await expect(page.locator('#aim-state')).toHaveText('60° · Crew lit!');
  await page.locator('#open-searchlight').click();
  await expect(page.locator('#language')).toHaveValue('python');
  await expect(page.locator('#code')).toHaveValue(/turn_ticks = 100 /);
  await page.locator('#execution-speed').selectOption('2');
  await page.locator('#run').click();
  await expect(page.locator('#feedback-title')).toHaveText('Crew located. Pickup point lit!', {timeout: 45000});
  await page.locator('#code').fill('# My searchlight experiment');
  await page.goto('/#robot-card');
  await page.locator('#open-searchlight').click();
  await expect(page.locator('#code')).toHaveValue('# My searchlight experiment');
  await expect(page.locator('#feedback-text')).toContainText('50 ticks');
});

test('model switches record a round and New round opens an empty replay', async ({page}) => {
  await page.goto('/#circuit-card');
  await expect(page.locator('#circuit-card .editor-handoff')).toBeInViewport();
  const model = page.locator('#mini-board');
  await model.getByRole('button', {name:'Red board switch'}).click();
  await expect(page.locator('#home-winner')).toHaveText('Red leads');
  await model.getByRole('button', {name:'Blue board switch'}).click();
  await expect(page.locator('#home-winner')).toHaveText('Blue stole the point!');
  await expect(page.locator('#open-circuit')).toHaveAttribute('href', /tape=2010$/);
  await page.locator('#clear-round').click();
  await expect(model).toHaveAttribute('data-lit', 'None');
  await page.locator('#open-circuit').click();
  await expect(page.locator('#rule-lang')).toHaveValue('python');
  await expect(page.locator('#run-replay')).toBeDisabled();
  await expect(page.locator('#events tr button')).toHaveCount(0);
});

test('the models sit beside Quick Play on desktop and above it on a phone', async ({page}) => {
  await page.goto('/');
  for (const width of [1280, 320]) {
    await page.setViewportSize({width, height:800});
    for (const id of ['circuit-card','robot-card']) {
      const row = page.locator('#' + id);
      const view = await row.locator('.rover-view').boundingBox();
      const play = await row.getByRole('region').boundingBox();
      if (width === 1280) {
        expect(view!.y).toBeCloseTo(play!.y, 0);
        expect(view!.x + view!.width).toBeCloseTo(play!.x, 0);
      } else {
        expect(view!.x).toBeCloseTo(play!.x, 0);
        expect(view!.y + view!.height).toBeCloseTo(play!.y, 0);
      }
      expect(await row.getByRole('link', {name: /Open full/}).isVisible()).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('expanding the homepage keeps every activity card at least as wide', async ({page}) => {
  await page.goto('/');
  const cards = page.locator('.rover-workbench');
  await expect(cards).toHaveCount(3);
  let previousWidths: number[] = [];
  for (const width of [320, 690, 691, 760, 761, 1024, 1420, 1536, 1920, 2560]) {
    await page.setViewportSize({width, height: 900});
    const widths = await cards.evaluateAll(rows => rows.map(row => row.getBoundingClientRect().width));
    for (const [index, cardWidth] of widths.entries()) {
      expect(cardWidth, `card ${index + 1} at ${width}px`).toBeGreaterThanOrEqual(previousWidths[index] ?? 0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    previousWidths = widths;
  }
});

test('both Quick Plays work with WebGL unavailable', async ({page}) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
      return kind.includes('webgl') ? null : Reflect.apply(original, this, [kind, ...args]);
    } as typeof original;
  });
  await page.goto('/');
  await page.getByRole('button', {name:'Blue board switch'}).click();
  await expect(page.locator('#mini-board')).toHaveAttribute('data-lit','Blue');
  await page.locator('#aim').click();
  await expect(page.locator('#aim-state')).toContainText('30° / 60°');
  await expect(page.locator('#aim-beam')).toHaveAttribute('transform', 'rotate(30 200 145)');
});
