import {expect,test,type Page} from '@playwright/test';

async function run(page:Page){
  await page.locator('#run').click();
  const pill=page.locator('#status-pill');
  await expect(pill).toHaveText(/^(FINISHED|ERROR)$/,{timeout:45000});
  expect(await pill.textContent(),await page.locator('#feedback-text').innerText()).toBe('FINISHED');
}
for(const language of ['python','java'] as const)test('two wheel deliveries using the visible edit prompts in '+language,async({page})=>{
  test.setTimeout(120000);
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?lab=wheel-straight');
  await page.locator('#language').selectOption(language);
  const code=page.locator('#code');
  await expect(page.locator('#scene canvas')).toBeVisible();
  await run(page);
  await expect(page.locator('#feedback-title')).toHaveText('The rover stopped on tile 1.');
  await expect(page.locator('#feedback-text')).toContainText('Two tiles to go');
  await page.getByRole('button',{name:'Edit distance'}).click();
  expect(await code.evaluate((c:HTMLTextAreaElement)=>c.value.slice(c.selectionStart,c.selectionEnd))).toBe('1');
  await page.keyboard.insertText('3');
  await run(page);await expect(page.locator('#feedback-title')).toHaveText('Supplies delivered!');
  await expect(page.getByRole('button',{name:'Steer through a gate'})).toBeVisible();
  await page.locator('#labs-level').selectOption('wheel-corner');
  await expect(page).toHaveURL(/lab=wheel-corner/);await run(page);
  await expect(page.locator('#feedback-title')).toHaveText('The rover braked at the bend.');
  await page.getByRole('button',{name:'Edit turn line'}).click();
  expect(await code.evaluate((c:HTMLTextAreaElement)=>c.value.slice(c.selectionStart,c.selectionEnd))).toBe(language==='java'?'// ':'# ');
  await page.keyboard.press('Backspace');
  await run(page);await expect(page.locator('#crew-status')).toHaveText('Supplies delivered to the crew');
  const draft=await code.inputValue();await page.reload();
  await expect(code).toHaveValue(draft);await expect(page.locator('#labs-level')).toHaveValue('wheel-corner');
  await page.locator('#reset').click();await expect(page.locator('#crew-status')).toContainText('at the dock');
  expect(errors).toEqual([]);
});
test('phone can run with the bridge in view, edit, stop, and recover',async({page})=>{
  test.setTimeout(90000);
  await page.setViewportSize({width:390,height:844});await page.goto('/?lab=wheel-straight');
  await expect(page.locator('.wheel-bench #run')).toBeVisible();
  await run(page);await page.getByRole('button',{name:'Edit distance'}).click();
  await page.keyboard.insertText('3');await page.getByRole('button',{name:'Run my edit'}).click();
  await expect(page.locator('#scene')).toBeInViewport();
  await expect(page.locator('#status-pill')).toHaveText('RUNNING',{timeout:20000});
  await page.locator('#stop').click();await expect(page.locator('#status-pill')).toHaveText('STOPPED');
  await run(page);await expect(page.locator('#feedback-title')).toHaveText('Supplies delivered!');
  await page.locator('#code').fill('from robot import drive\nawait drive(0)');
  await page.getByRole('button',{name:'Run my edit'}).click();
  await expect(page.locator('#feedback-text')).toContainText('1 to 8 whole tiles');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
test('the curriculum starts the rover and switching labs keeps older walking drafts',async({page})=>{
  await page.goto('/?lab=walk-route');
  const walkingCode='from robot import walk_forward\nawait walk_forward(2)';
  await page.locator('#code').fill(walkingCode);
  await page.getByRole('link',{name:'Start with the wheeled rover'}).click();
  await expect(page.locator('#labs-level')).toHaveValue('wheel-straight');
  await page.locator('#curriculum-open').click();
  const card=page.locator('.curriculum-labs').filter({has:page.locator('[data-lab="wheel-straight"]')});
  await expect.poll(()=>card.locator('img').evaluate((i:HTMLImageElement)=>i.naturalWidth)).toBeGreaterThan(0);
  await card.getByRole('button',{name:'One corner'}).click();
  await expect(page.locator('#code')).toHaveValue(/turn_left|turnLeft/);
  await page.locator('#labs-level').selectOption('walk-route');
  await expect(page.locator('#code')).toHaveValue(walkingCode);
  await expect(page.locator('#walk-tools')).toBeVisible();
});
