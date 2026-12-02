import {test,expect,type Page} from '@playwright/test';
import {openSignIn} from '../learning-ui.ts';
import {addStudents} from '../helpers/email-ui.ts';

test.skip(!process.env.FAMILY_UI_MEMORY,'Uses the disposable local family service and inbox.');

async function enterCode(page:Page,code:string){
  await openSignIn(page,'student');
  await page.getByLabel('Student code',{exact:true}).fill(code);
  await page.locator('#family-login button').click();
  await expect(page.locator('#family-logout')).toBeVisible();
  await page.getByRole('button',{name:'Close family progress'}).click();
}

test('parent signs up on the homepage and manages the same family in Circuit Lab and Robot Missions',async({page,request})=>{
  await request.post('/__test/newday');
  await page.goto('/');
  await page.getByRole('button',{name:'Sign in / Sign up'}).click();
  await page.getByRole('button',{name:'Create a family account'}).click();
  await page.getByLabel('Parent email').fill('site-parent@example.test');
  await page.getByRole('button',{name:'Continue with email'}).click();
  await expect(page.locator('#email-code')).toBeVisible();
  const mail=await (await request.get('/__test/mail')).json();
  await page.locator('#email-code').fill(mail.text.match(/\b\d{6}\b/)[0]);
  await page.locator('#parent-verify button').click();
  await page.getByRole('button',{name:'Create family',exact:true}).click();
  await expect(page.locator('#email-verification-notice')).toContainText('site-parent@example.test');
  await addStudents(page,['Site pilot']);
  const id=await page.locator('html').getAttribute('data-profile');
  await page.getByRole('button',{name:'Close family progress'}).click();
  await expect(page.getByRole('heading',{name:/Drive it.*Then code it/i})).toBeVisible();
  await page.locator('#open-circuit').click();
  await page.getByRole('button',{name:'Parent dashboard'}).click();
  await expect(page.locator('#family-content')).toContainText('Site pilot');
  await expect(page.locator('html')).toHaveAttribute('data-profile',id!);
  await page.getByRole('button',{name:'Continue mission'}).click();
  await expect(page.locator('#code')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-profile',id!);
  await page.locator('#family-open').click();
  await page.locator('#family-logout').click();
  await expect(page.locator('#profile-label')).toHaveText('Guest practice');
  await page.goto('/');await expect(page.getByRole('button',{name:'Sign in / Sign up'})).toBeEnabled();
});

test('students switch in place on a circuit deep link and sign-out clears their other tab',async({page,context,request})=>{
  const student=async()=>(await (await request.post('/__test/legacy',{data:{}})).json()).studentCode;
  const first=await student(),second=await student();
  await page.goto('/?lab=circuit&exercise=wire');
  await page.locator('#rule').fill('# guest wire rule');
  await openSignIn(page,'student');
  await page.locator('#access-code').fill('invalid-test-code');
  await page.locator('#family-login button').click();
  await expect(page.locator('#family-message')).not.toBeEmpty();
  await page.getByRole('button',{name:'Close family progress'}).click();
  await expect(page.locator('#rule')).toHaveValue('# guest wire rule');
  await enterCode(page,first);
  await expect(page.getByRole('heading',{name:'Find the pin mismatch'})).toBeVisible();
  await expect(page.locator('#rule')).not.toHaveValue('# guest wire rule');
  await page.locator('#rule-lang').selectOption('java');
  await page.locator('#rule').fill('// first student only');
  const other=await context.newPage();await other.goto('/');
  await expect(other.locator('#continue')).toHaveText('Find the pin mismatch');
  await other.locator('#continue').click();
  await expect(other.locator('#rule')).toHaveValue('// first student only');
  await other.locator('#family-open').click();await other.locator('#family-logout').click();
  await expect(page.locator('#profile-label')).toHaveText('Guest practice');
  await expect(page.locator('#rule')).toHaveValue('# guest wire rule');
  await enterCode(page,second);await expect(page.locator('#rule')).not.toHaveValue('// first student only');
  await page.locator('#rule').fill('# second student');
  await expect(other.locator('#family-open')).toHaveText('My progress');
  await expect(other.locator('#rule')).not.toHaveValue('// first student only');
  await page.goto('/?lab=circuit&exercise=wire#student-login='+first);
  await page.locator('#student-start').click();
  await expect(page.locator('#family-dialog')).toBeHidden();
  await expect(page.locator('#rule')).toHaveValue('// first student only');
  await expect(page.locator('#rule-lang')).toHaveValue('java');
});

for(const route of ['/','/?lab=circuit&exercise=buzzer']){
  test('account entry fits a phone and returns focus to its trigger on '+route,async({page})=>{
    await page.setViewportSize({width:320,height:800});await page.goto(route);
    const trigger=page.getByRole('button',{name:'Sign in / Sign up',exact:true});
    await trigger.focus();await trigger.press('ArrowDown');
    await expect(page.locator('#student-signin-open')).toBeFocused();
    for(const id of ['family-open','signin-options','parent-signin-open']){
      const box=await page.locator('#'+id).boundingBox();expect(box!.x).toBeGreaterThanOrEqual(0);expect(box!.x+box!.width).toBeLessThanOrEqual(320);
    }
    await page.locator('#parent-signin-open').click();
    await expect(page.locator('#parent-signin-email')).toBeFocused();
    await page.keyboard.press('Escape');await expect(trigger).toBeFocused();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
}

test('signing in clears guest Quick Play and opens the student’s own searchlight draft',async({page,request})=>{
  const {studentCode}=await (await request.post('/__test/legacy',{data:{}})).json();
  await page.goto('/');
  await page.locator('.buzzer-pads .red').click();
  await page.locator('#turn-time').focus();await page.keyboard.press('End');
  await enterCode(page,studentCode);
  await expect(page.locator('#home-winner')).toHaveText('No winner');
  await expect(page.locator('#turn-time')).toHaveValue('1');
  await page.locator('#turn-time').focus();await page.keyboard.press('ArrowRight');
  await page.locator('#open-searchlight').click();
  await expect(page.locator('#code')).toHaveValue('L01 python returning draft');
  await expect(page.locator('#target')).toHaveValue('reverse');
  await expect(page.locator('#feedback-text')).toContainText('75 ticks');
  await page.locator('#restore').click();
  await expect(page.locator('#save-help')).toContainText('Saved to your account');
  await page.goto('/#robot-card');await page.locator('#turn-time').focus();await page.keyboard.press('ArrowRight');
  await page.locator('#open-searchlight').click();
  await expect(page.locator('#code')).toHaveValue(/turn_ticks = 75 /);
  await expect(page.locator('#target')).toHaveValue('beacon');
  await page.locator('#code').fill('# My saved searchlight');
  await expect(page.locator('#save-help')).toContainText('Saved to your account');
  await page.goto('/#robot-card');await page.locator('#open-searchlight').click();
  await expect(page.locator('#code')).toHaveValue('# My saved searchlight');
});
