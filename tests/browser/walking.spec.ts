import {test,expect,type Page} from '@playwright/test';
import {getLesson} from '../../src/lessons.ts';
import {walkingLevels,walkingTargets} from '../../src/walking-levels.ts';
import {mkdir} from 'node:fs/promises';
const screenshots='work/walking-lab/screenshots';
async function finished(page:Page){
  await expect(page.locator('#status-pill')).toHaveText('FINISHED',{timeout:70000});
}
for(const lang of ['python','java'] as const)test('Walking Lab '+lang+' route, turn and adaptive controller',async({page})=>{
  test.setTimeout(300000);
  await page.goto('/?lab=walk-route');await page.locator('#language').selectOption(lang);
  await page.locator('#execution-speed').selectOption('2');
  for(const id of walkingLevels){
    const info=getLesson(id);
    await page.locator('#labs-level').selectOption(id);
    await expect(page.locator('#code')).toHaveValue(info.starters[lang]);
    if(id==='walk-route'){
      const code=page.locator('#code');
      const tools=page.locator('#walk-tools');
      await expect(page.locator('#walk-diagnostics')).toBeHidden();
      await page.locator('#run').click();await finished(page);
      await expect(page.locator('#feedback-title')).toHaveText('Relay walked 1 step.');
      await expect(page.locator('#result-label')).toBeHidden();
      await expect(page.locator('#walk-continue')).toBeHidden();
      await page.locator('#find-edit').click();
      expect(await code.evaluate((t:HTMLTextAreaElement)=>t.value.slice(t.selectionStart,t.selectionEnd))).toBe('1');
      await code.press('4');const warmup=await code.inputValue();
      await page.locator('#run').click();await finished(page);
      await expect(page.locator('#feedback-title')).toHaveText('You reached the yellow stripe!');
      await page.getByRole('button',{name:'Open turning example'}).click();
      const turning=await code.inputValue();
      await page.locator('#return-draft').click();await expect(code).toHaveValue(warmup);
      await code.fill(turning);await page.locator('#run').click();await finished(page);
      await expect(page.locator('#feedback-title')).toHaveText('Relay made the turn!');
      await page.locator('#find-edit').click();
      expect(await code.evaluate((t:HTMLTextAreaElement)=>t.value.slice(t.selectionStart,t.selectionEnd))).toBe('1');
      await code.press('3');await page.locator('#run').click();await finished(page);
      await expect(page.getByRole('button',{name:'Try Intermediate'})).toBeVisible();
      await expect(page.locator('#feedback')).toHaveClass(/success/);
      await code.fill(info.wrong[lang]);
      await tools.locator(':scope > summary').click();
    }
    if(id==='walk-turn'){
      expect(await page.locator('#code').evaluate((t:HTMLTextAreaElement)=>t.value.slice(t.selectionStart,t.selectionEnd))).toMatch(/(def turn_left|void turnLeft)/);
    }
    if(id==='walk-adapt')await page.locator('#target').selectOption(walkingTargets[id][1]);
    await expect(page.locator('#walk-review')).toBeHidden();
    await page.locator('#run').click();await finished(page);
    await expect(page.locator('#feedback-text')).toContainText(id==='walk-route'?'yellow stripe':'support area');
    const before=page.getByRole('button',{name:/^Before failure/}),at=page.getByRole('button',{name:/^At failure/});
    await expect(at).toHaveAttribute('aria-pressed','true');
    await before.focus();await before.press('Enter');
    await expect(before).toHaveAttribute('aria-pressed','true');await expect(at).toHaveAttribute('aria-pressed','false');
    if(id==='walk-route'){
      await expect(page.locator('#time-value')).toHaveText('11.44s');
      await expect(page.locator('#walk-sample')).toHaveText('Front left is 0.7 cm above deck height. 3 feet planted.');
      const beforePose=await page.locator('#scene canvas').screenshot();
      await at.click();
      expect((await page.locator('#scene canvas').screenshot()).equals(beforePose)).toBe(false);
    }else{
      await expect(page.locator('#scanner-value')).toHaveText('4');
      await at.click();
      await expect(page.locator('#scanner-value')).toHaveText('3');
    }
    await expect(at).toHaveAttribute('aria-pressed','true');await expect(before).toHaveAttribute('aria-pressed','false');
    await expect(page.locator('#walk-line')).toContainText(/Line \d+/);
    if(id==='walk-route'){
      await expect(page.locator('#time-value')).toHaveText('11.52s');
      await expect(page.locator('#walk-sample')).toContainText('Front left missed the deck');
      await page.locator('#walk-diagnostics details').evaluate((d:HTMLDetailsElement)=>d.open=true);
      await expect(page.locator('#walk-joints tr td:first-of-type')).toHaveText(['missed deck','planted','planted','planted']);
      await expect(page.locator('#walk-balance polygon')).toHaveAttribute('points','5,4 11,4 11,-4');
      await mkdir(screenshots,{recursive:true});
      await page.locator('#scene').screenshot({path:screenshots+'/two-step-'+lang+'.png'});
    }
    if(id==='walk-turn'){
      await page.locator('#walk-diagnostics details').evaluate((d:HTMLDetailsElement)=>d.open=true);
      await expect(page.locator('#walk-timeline path')).toHaveCount(4);
      await expect(page.locator('#walk-events')).toContainText('8.40 s lifted');
      await page.locator('#walk-event-leg').selectOption('1');await expect(page.locator('#walk-events')).toContainText('landed');
      await page.locator('#walk-event-leg').selectOption('0');
      await mkdir(screenshots,{recursive:true});
      await page.locator('#walk-diagnostics').screenshot({path:screenshots+'/contacts-'+lang+'.png'});
    }
    await page.locator('#code').fill(info.reference[lang]);
    if(id==='walk-adapt'){
      await page.locator('#walk-pair').click();
      await expect(page.locator('#walk-pair-status')).toContainText('passed · Left-loaded crate passed · same source',{timeout:100000});
    }else{await page.locator('#run').click();await finished(page);}
    await expect(page.locator('#feedback')).toHaveClass(/success/);
    await expect(page.locator('#walk-review')).toBeHidden();
    await expect(page.locator('#run-observation')).toContainText('Parked at (16.0, 12.0) cm');
    if(id==='walk-route'){
      const time=await page.locator('#time-value').innerText();
      await page.locator('#execution-speed').selectOption('1');await page.locator('#run').click();await finished(page);
      expect(await page.locator('#time-value').innerText()).toBe(time);
      await page.locator('#execution-speed').selectOption('2');
    }
  }
});
test('Walking Lab guest drafts, restore, keyboard, Stop and narrow recovery',async({page})=>{
  test.setTimeout(90000);await page.goto('/?lab=walk-route');const code=page.locator('#code');
  for(const id of walkingLevels)for(const lang of ['python','java'] as const){
    await page.locator('#labs-level').selectOption(id);await page.locator('#language').selectOption(lang);
    await code.fill(lang==='java'?'// '+id:'# '+id);
    await page.locator('#target').selectOption(walkingTargets[id][lang==='java'?0:1]);
  }
  await page.reload();
  await page.locator('#curriculum-open').click();await page.locator('[data-lab="walk-turn"]').click();
  await expect(page.locator('#labs-level')).toHaveValue('walk-turn');
  for(const id of walkingLevels)for(const lang of ['python','java'] as const){
    await page.locator('#labs-level').selectOption(id);await page.locator('#language').selectOption(lang);
    await expect(code).toHaveValue(lang==='java'?'// '+id:'# '+id);
    await expect(page.locator('#target')).toHaveValue(walkingTargets[id][lang==='java'?0:1]);
  }
  await page.locator('#labs-level').selectOption('walk-turn');await page.locator('#language').selectOption('python');
  await page.locator('#restore').click();await expect(code).toHaveValue(getLesson('walk-turn').starters.python);
  await page.locator('#walk-copy').click();await expect(code).toHaveValue(getLesson('walk-turn').starters.python);
  await page.locator('#return-draft').click();await expect(code).toHaveValue('# walk-adapt');
  await page.locator('#labs-level').selectOption('walk-route');await page.locator('#restore').click();
  await code.press('Control+Enter');await expect(page.locator('#status-pill')).toHaveText('RUNNING');
  await page.locator('#pause').click();await expect(page.locator('#pause')).toHaveText('Resume');
  await page.locator('#step').click();await expect(page.locator('#execution-status')).toContainText(/line/);
  await page.locator('#stop').click();await expect(page.locator('#status-pill')).toHaveText('STOPPED');
  await code.fill('from robot import walk_forward\nawait walk_forward(0)');await page.locator('#run').click();await expect(page.locator('#status-pill')).toHaveText('ERROR');
  await page.locator('#history-open').click();await expect(page.locator('#run-history')).toContainText('Beginner · Right load');
  await page.locator('#run-history [data-history]').first().click();
  await expect(code).toHaveValue('from robot import walk_forward\nawait walk_forward(0)');
  await expect(page.locator('#target')).toHaveValue('walk-route-right');
  await page.locator('#restore').click();await page.locator('#reset').click();
  await mkdir(screenshots,{recursive:true});
  for(const width of [1440,390]){
    await page.setViewportSize({width,height:width===390?844:1000});
    await page.locator('#view-reset').click();await page.locator('#scene canvas').focus();await page.keyboard.press('Home');
    await page.locator('h1').scrollIntoViewIfNeeded();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
    await page.screenshot({path:screenshots+'/workbench-'+width+'.png'});
  }
});
test('a returning beginner can try one step and recover their saved route after reloading',async({page})=>{
  await page.goto('/?lab=walk-route');
  const legacy='# My saved route\nfrom robot import walk_forward\napproach = 2\nawait walk_forward(approach)';
  const code=page.locator('#code');
  await code.fill(legacy);await page.reload();
  await expect(code).toHaveValue(legacy);
  await page.getByRole('button',{name:'Try one step'}).click();
  await expect(code).toHaveValue(getLesson('walk-route').starters.python);
  await page.locator('#execution-speed').selectOption('2');
  await page.locator('#find-edit').click();await code.press('4');
  const four=await code.inputValue();
  await page.locator('#run').click();await finished(page);
  await page.getByRole('button',{name:'Open turning example'}).click();
  await page.reload();
  await page.locator('#return-draft').click();await expect(code).toHaveValue(four);
  await page.locator('#return-draft').click();await expect(code).toHaveValue(legacy);
});
test('unsupported Python tracing still finishes a legal slow crawl',async({page})=>{
  test.setTimeout(70000);
  await page.route('**/worker.js',async route=>{const response=await route.fetch();const body=(await response.text()).replace('can_run_sync()\n`);','False\n`);');await route.fulfill({response,body});});
  await page.goto('/?lab=walk-route');await page.locator('#code').fill(getLesson('walk-route').reference.python);
  await page.locator('#run').click();await finished(page);
  await expect(page.locator('#feedback')).toHaveClass(/success/);await expect(page.locator('#time-value')).toHaveText('21.52s');
});
test('paired run keeps the selected case and the first failed line when the second case passes',async({page})=>{
  test.setTimeout(90000);await page.goto('/?lab=walk-adapt');
  await page.locator('#target').selectOption('walk-adapt-right');await page.locator('#execution-speed').selectOption('2');
  await page.locator('#walk-pair').click();await expect(page.locator('#walk-pair-status')).toContainText('missed · Left-loaded crate passed · same source',{timeout:70000});
  await expect(page.locator('#feedback')).toHaveClass(/try-again/);await expect(page.locator('#target')).toHaveValue('walk-adapt-right');
  await page.locator('#walk-unstable').click();await expect(page.locator('#walk-line')).toContainText('lift_foot');
  await page.locator('#reset').click();await expect(page.locator('#walk-line')).toHaveText('Starting stance');await expect(page.locator('#walk-review')).toBeHidden();
  await page.reload();await expect(page.locator('#target')).toHaveValue('walk-adapt-right');
});
