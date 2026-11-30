import {test,expect} from '@playwright/test';
import {parentEmail} from '../helpers/email-ui.ts';
import {getLesson} from '../../src/lessons.ts';
test.skip(!process.env.FAMILY_UI_MEMORY,'Uses the existing local disposable inbox and isolated language check services.');
for(const language of ['python','java'] as const)test('Walking Lab authoritative checks and cloud drafts in '+language,async({page,browser})=>{
  test.setTimeout(120000);
  const email='walk-'+language+'@example.test';
  await parentEmail(page,email,true);
  await page.getByRole('button',{name:'Close family progress'}).click();
  await page.locator('#language').selectOption(language);
  const state=async()=>(await page.request.get('/api/family')).json();
  for(const id of ['walk-route','walk-turn','walk-adapt'] as const){
    await page.locator('#labs-level').selectOption(id);
    if(id==='walk-route'){
      await page.locator('#code').fill(getLesson(id).starters[language]);
      await page.locator('#verify-cloud').click();
      await expect(page.locator('#progress-sync')).toContainText('Delivery unconfirmed',{timeout:25000});
      expect((await state()).completed.filter((t:string)=>t.startsWith(id))).toEqual([]);
    }
    await page.locator('#code').fill(getLesson(id).wrong[language]);
    await page.locator('#verify-cloud').click();await expect(page.locator('#progress-sync')).toContainText('Delivery unconfirmed',{timeout:25000});
    expect((await state()).completed.filter((t:string)=>t.startsWith(id))).toEqual([]);
    await page.locator('#target').selectOption(id+'-right');
    await page.locator('#code').fill(getLesson(id).transferReference[language]);
    await page.locator('#verify-cloud').click();await expect(page.locator('#progress-sync')).toContainText(id==='walk-adapt'?'Same controller delivered both loads':'Delivery checked and saved',{timeout:35000});
    const result=await state();expect(result.completed).toContain(id+'-right');
    if(id==='walk-adapt')expect(result.completed).toContain('walk-adapt-left');
    expect(result.arena.points).toBe(0);expect(result.arena.checked).toBe(0);expect(result.history[0].verified).toBe(true);
    expect(result.history[0].receipt.model).toBe('relay-crawl-v2');
  }
  await expect(page.locator('#save-help')).toContainText('Saved to your account');
  const ctx=await browser.newContext();try{
    const other=await ctx.newPage();await parentEmail(other,email);await other.getByRole('button',{name:'Close family progress'}).click();
    await other.locator('#language').selectOption(language);
    for(const id of ['walk-route','walk-turn','walk-adapt'] as const){
      await other.locator('#labs-level').selectOption(id);await expect(other.locator('#code')).toHaveValue(getLesson(id).transferReference[language]);await expect(other.locator('#target')).toHaveValue(id+'-right');
    }
  }finally{await ctx.close();}
});
test('Stop between checked loads preserves the first delivery without announcing the pair',async({page})=>{
  await parentEmail(page,'walk-stop@example.test',true);await page.getByRole('button',{name:'Close family progress'}).click();
  await page.locator('#labs-level').selectOption('walk-adapt');await page.locator('#code').fill(getLesson('walk-adapt').reference.python);
  await expect(page.locator('#save-help')).toContainText('Saved to your account');
  let count=0,held=false,release=()=>{};
  const untilReleased=new Promise<void>(resolve=>release=resolve);
  await page.route('**/api/family/verify',async route=>{count++;await route.continue();});
  await page.route('**/api/family',async route=>{
    if(count===1&&!held){const response=await route.fetch();held=true;await untilReleased;await route.fulfill({response});}
    else await route.continue();
  });
  try{
    await page.locator('#verify-cloud').click();await expect.poll(()=>held).toBe(true);
    await page.locator('#stop-check').click();release();
    await expect(page.locator('#stop-check')).toBeHidden();
    expect(count).toBe(1);await expect(page.locator('#progress-sync')).not.toContainText('delivered both');
    const family=await (await page.request.get('/api/family')).json();expect(family.completed).toEqual([]);expect(family.arena.points).toBe(0);
  }finally{release();}
});
