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
  await page.locator('#open-rover-editor').click();
  await expect(page.locator('#labs-level')).toHaveValue('wheel-gate-right');
  for(const [id,title] of [['wheel-straight','Straight bridge'],['wheel-corner','One corner'],['wheel-gate-left','Left gate'],['wheel-gate-right','Mirrored gate']]){
    await page.goto('/?lab='+id);await expect(page.locator('#labs-level')).toHaveValue(id);
    await page.locator('.lab-switch-link').click();
    await expect(page.locator('#continue')).toHaveText(title);await page.locator('#continue').click();
    await expect(page.locator('#labs-level')).toHaveValue(id);
  }
  await page.goto('/');await page.locator('#open-library').click();await page.locator('[data-lab="walk-route"]').click();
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
    await expect(page.locator('#continue')).toHaveText('Left gate');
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

test('opening the full editor imports homepage speeds only into the signed-in starter',async({page,request})=>{
  const student=await (await request.post('/__test/legacy',{data:{}})).json();
  await signIn(page,student.studentCode);
  await page.locator('#home-left').fill('71');await page.locator('#home-right').fill('43');
  await page.locator('#open-rover-editor').click();
  await expect(page.locator('html')).toHaveAttribute('data-profile',/.+/);
  await expect(page.locator('#code')).toHaveValue(/steer\(71, 43\)/);
  await expect(page.locator('#gate-left')).toHaveValue('71');
  await page.locator('#code').fill('# preserve my saved program');await expect(page.locator('#save-help')).toContainText('Saved to your account');
  await page.goto('/?lab=wheel-gate-right&lang=python&left=55&right=65');
  await expect(page.locator('html')).toHaveAttribute('data-profile',/.+/);
  await expect(page.locator('#code')).toHaveValue('# preserve my saved program');
  await expect(page.locator('#gate-left')).toHaveValue('55');
  await expect(page.locator('#gate-right')).toHaveValue('65');
});
