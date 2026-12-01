import {expect,test,type Page} from '@playwright/test';
import {openSignIn} from '../learning-ui.ts';
import {getLesson} from '../../src/lessons.ts';

async function signIn(page:Page,code:string){
  await page.goto('/');
  await openSignIn(page,'student');
  await page.locator('#access-code').fill(code);await page.locator('#family-login button').click();
  await expect(page.locator('#family-logout')).toBeVisible();
  await page.getByRole('button',{name:'Close family progress'}).click();
}
test('homepage opens the four wheel routes, resumes each route and still opens the walking workbench',async({page})=>{
  await page.goto('/');
  await page.locator('#wheel-card .entry-link').click();
  await expect(page.locator('#labs-level')).toHaveValue('wheel-straight');
  for(const id of ['wheel-straight','wheel-corner','wheel-gate-left','wheel-gate-right']){
    await page.goto('/?lab='+id);await expect(page.locator('#labs-level')).toHaveValue(id);
    await page.locator('.lab-switch-link').click();
    await expect(page.locator('#continue')).toContainText('Wheel Lab');await page.locator('#continue').click();
    await expect(page.locator('#labs-level')).toHaveValue(id);
  }
  await page.goto('/');await page.locator('#walking-card .entry-link').click();
  await expect(page.locator('#labs-level')).toHaveValue('walk-route');
});
test('two students retain separate gate drafts across the homepage and sign-out',async({page,request})=>{
  const student=async()=>(await (await request.post('/__test/legacy',{data:{}})).json()).studentCode;
  const first=await student(),second=await student();
  const starter=getLesson('wheel-gate-left').starters.python;
  async function visit(code:string,from:string,to:string){
    await signIn(page,code);await page.goto('/?lab=wheel-gate-left');
    await expect(page.locator('html')).toHaveAttribute('data-profile',/.+/);
    await expect(page.locator('#labs-level')).toHaveValue('wheel-gate-left');
    await expect(page.locator('#code')).toHaveValue(starter.replace('60, 60',from));
    await page.locator('#code').fill(starter.replace('60, 60',to));
    await page.locator('.lab-switch-link').click();
    await expect(page.locator('#continue')).toContainText('Wheel Lab');
    await page.locator('#continue').click();
    await expect(page.locator('#code')).toHaveValue(starter.replace('60, 60',to));
    await expect(page.locator('#gate-left')).toHaveValue(to.split(',')[0]);
    await page.locator('#family-open').click();await page.locator('#family-logout').click();
    await expect(page.locator('html')).toHaveAttribute('data-profile','');
  }
  await visit(first,'60, 60','41, 71');
  await visit(second,'60, 60','33, 65');
  await visit(first,'41, 71','41, 71');
});
