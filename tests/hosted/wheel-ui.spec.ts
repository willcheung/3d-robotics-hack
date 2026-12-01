import {test,expect} from '@playwright/test';
import {parentEmail} from '../helpers/email-ui.ts';
import {getLesson} from '../../src/lessons.ts';

test.skip(!process.env.FAMILY_UI_MEMORY,'Uses disposable local accounts and real isolated language workers.');
for(const language of ['python','java'] as const)test('wheel checks save deliveries and award zero arena points in '+language,async({page})=>{
  test.setTimeout(120000);
  await parentEmail(page,'wheel-'+language+'@example.test',true);
  await page.getByRole('button',{name:'Close family progress'}).click();
  await page.locator('#language').selectOption(language);
  for(const id of ['wheel-straight','wheel-corner','wheel-gate-left','wheel-gate-right'] as const){
    await page.locator('#labs-level').selectOption(id);
    const gate=id.startsWith('wheel-gate');
    const check=page.getByRole('button',{name:gate?'Check gate':'Check delivery'});
    await check.click();await expect(page.locator('#progress-sync')).toContainText(gate?'Gate unconfirmed':'Delivery unconfirmed',{timeout:35000});
    await page.locator('#code').fill(getLesson(id).reference[language]);
    await check.click();await expect(page.locator('#progress-sync')).toContainText(gate?'Gate crossing checked and saved':'Delivery checked and saved',{timeout:35000});
    const state=await (await page.request.get('/api/family')).json();
    expect(state.completed).toContain(id);expect(state.history[0].receipt.model).toBe(gate?'wheel-gate-v1':'wheel-delivery-v1');
    expect(state.arena.points).toBe(0);expect(state.arena.checked).toBe(0);
  }
});
