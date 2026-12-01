import {test,expect} from '@playwright/test';
import {parentEmail} from '../helpers/email-ui.ts';
import {getLesson} from '../../src/lessons.ts';

test.skip(!process.env.FAMILY_UI_MEMORY,'Uses disposable local accounts and real isolated language workers.');
for(const language of ['python','java'] as const)test('wheel checks save deliveries and award zero arena points in '+language,async({page})=>{
  test.setTimeout(120000);
  await parentEmail(page,'wheel-'+language+'@example.test',true);
  await page.getByRole('button',{name:'Close family progress'}).click();
  await page.locator('#language').selectOption(language);
  for(const id of ['wheel-straight','wheel-corner'] as const){
    await page.locator('#labs-level').selectOption(id);
    const check=page.getByRole('button',{name:'Check delivery'});
    await check.click();await expect(page.locator('#progress-sync')).toContainText('Delivery unconfirmed',{timeout:35000});
    await page.locator('#code').fill(getLesson(id).reference[language]);
    await check.click();await expect(page.locator('#progress-sync')).toContainText('Delivery checked and saved',{timeout:35000});
    const state=await (await page.request.get('/api/family')).json();
    expect(state.completed).toContain(id);expect(state.history[0].receipt.model).toBe('wheel-delivery-v1');
    expect(state.arena.points).toBe(0);expect(state.arena.checked).toBe(0);
  }
});
