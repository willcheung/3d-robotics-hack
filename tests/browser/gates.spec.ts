import {test,expect,type Page} from '@playwright/test';
async function run(page:Page){
  await page.locator('#run').click();
  await expect(page.locator('#status-pill')).toHaveText(/FINISHED|ERROR/,{timeout:45000});
  expect(await page.locator('#status-pill').innerText(),await page.locator('#feedback-text').innerText()).toBe('FINISHED');
}
async function pair(page:Page,left:number,right:number){
  await page.locator('#gate-left').fill(String(left));await page.locator('#gate-right').fill(String(right));
}
for(const language of ['python','java'] as const)test('drive through both gates independently in '+language,async({page})=>{
  test.setTimeout(165000);
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/?lab=wheel-straight');await page.locator('#language').selectOption(language);
  const code=page.locator('#code');
  await run(page);await expect(page.locator('#feedback-text')).not.toContainText('to 3');
  await page.getByRole('button',{name:'Show me how'}).click();await expect(page.locator('#feedback-text')).toContainText('inside drive to 3');
  await page.keyboard.insertText('3');await run(page);await page.getByRole('button',{name:'Steer through a gate'}).click();
  await run(page);await expect(page.locator('#feedback-text')).toContainText('rolled equally');
  await pair(page,45,70);await page.getByRole('button',{name:'Try wheels',exact:true}).click();
  await expect(page.locator('.gate-note')).toContainText('Gate cleared',{timeout:15000});
  const trialFrame=await page.locator('#scene canvas').screenshot();
  await expect(page.locator('#walk-continue')).toHaveText('Adjust wheel speeds');
  await expect(code).toHaveValue(/steer\(60, 60\)/);
  await page.getByRole('button',{name:'Use speeds in code'}).click();await expect(code).toHaveValue(/steer\(45, 70\)/);
  await run(page);await expect(page.locator('#feedback-title')).toHaveText('Gate cleared!');
  expect((await page.locator('#scene canvas').screenshot()).equals(trialFrame),'The program should reproduce the wheel test’s rover pose and trail').toBe(true);
  await page.getByRole('button',{name:'Try the mirrored gate'}).click();
  await expect(code).toHaveValue(/steer\(45, 70\)/);await page.getByRole('radio',{name:'Left'}).check();
  await run(page);await expect(page.locator('#feedback-text')).toContainText('curved away');
  await pair(page,70,45);await page.getByRole('button',{name:'Use speeds in code'}).click();await run(page);
  await expect(page.locator('#feedback-text')).toContainText('prediction matched');
  await expect(page.locator('#crew-status')).toHaveText('Rover cleared the gate');
  await page.reload();await expect(code).toHaveValue(/steer\(70, 45\)/);
  expect(errors).toEqual([]);
});
test('phone can steer live, stop, preserve a custom program, and recover from contact',async({page})=>{
  test.setTimeout(90000);await page.setViewportSize({width:390,height:844});
  await page.goto('/?lab=wheel-gate-left');
  const trial=page.getByRole('button',{name:'Try wheels',exact:true}),use=page.getByRole('button',{name:'Use speeds in code'}),code=page.locator('#code');
  await trial.click();await page.locator('#gate-left').fill('55');
  await expect(page.locator('.gate-note')).toContainText('changed speeds',{timeout:15000});
  await trial.click();await page.getByRole('button',{name:'Stop wheel test'}).click();await expect(page.locator('.gate-note')).toContainText('stopped');
  await pair(page,0,60);await use.click();await run(page);await expect(page.locator('#feedback-title')).toContainText('clipped a cone');
  await page.getByRole('button',{name:'Adjust wheel speeds'}).click();await expect(page.locator('#gate-left')).toBeFocused();
  const custom='from robot import steer\nspeed = 30\nawait steer(speed, speed + 30)';await code.fill(custom);
  await use.click();await expect(code).toHaveValue(custom);await expect(page.locator('.gate-note')).toContainText('enter await steer(0, 60)');
  await trial.click();await page.locator('#run').click();await expect(trial).toBeDisabled();
  await expect(page.locator('#status-pill')).toHaveText('RUNNING',{timeout:20000});
  await page.locator('#stop').click();await expect(page.locator('#status-pill')).toHaveText('STOPPED');
  await page.locator('#reset').click();await expect(page.locator('#crew-status')).toHaveText('Rover at START');
  await run(page);await expect(page.locator('#feedback-title')).toHaveText('Gate cleared!');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});
