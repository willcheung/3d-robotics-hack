import {test,expect,type Page} from '@playwright/test';

async function setSpeeds(page:Page,left:number,right:number){
  await page.locator('#home-left').fill(String(left));await page.locator('#home-right').fill(String(right));
}
for(const language of ['python','java'] as const)test('boost the rover, edit a line and open the same '+language+' program',async({page})=>{
  test.setTimeout(95000);
  await page.goto('/');
  await page.locator('#boost-left').click();
  await expect(page.locator('#rover-result')).toContainText('curved right');
  await page.locator('#boost-right').click();
  await expect(page.locator('#rover-result')).toContainText('Gate cleared!',{timeout:10000});
  await page.getByLabel('Left wheel speed in percent').focus();await expect(page.locator('#home-gate')).toHaveText('Right gate');
  await expect(page.locator('#home-left')).toHaveValue('40');await expect(page.locator('#home-right')).toHaveValue('75');
  await page.locator('#home-language').selectOption(language);
  await page.locator('#home-run').click();
  await expect(page.locator('#rover-result')).toContainText('curved away',{timeout:45000});
  await setSpeeds(page,70,45);await page.locator('#home-run').click();
  await expect(page.locator('#rover-result')).toContainText('Gate cleared by your code',{timeout:45000});
  await page.locator('#open-rover-editor').click();await expect(page.locator('#language')).toHaveValue(language);
  await expect(page.locator('#labs-level')).toHaveValue('wheel-gate-right');
  await expect(page.locator('#code')).toHaveValue(/steer\(70, 45\)/);
  await expect(page.locator('#gate-left')).toHaveValue('70');
  await page.locator('#code').fill(language==='java'?'// my rover draft':'# my rover draft');
  await page.goto('/?lab=wheel-gate-right&lang='+language+'&left=42&right=61');
  await expect(page.locator('#code')).toHaveValue(/my rover draft/);
  await expect(page.locator('#gate-left')).toHaveValue('42');await expect(page.locator('#gate-right')).toHaveValue('61');
});

test('the heading introduces a single side-by-side rover challenge',async({page})=>{
  await page.goto('/');
  const intro=page.getByRole('heading',{level:1,name:'Drive it. Then code it.'});
  const subtitle=page.locator('.rover-intro p');
  const drive=page.getByRole('region',{name:'Drive the rover'}),code=page.getByRole('region',{name:'Can you turn the other way?'});
  await expect(drive).toBeVisible();await expect(code).toBeVisible();
  const [titleBox,subtitleBox,driveBox,codeBox]=await Promise.all([intro,subtitle,drive,code].map(locator=>locator.boundingBox()));
  expect(titleBox!.x+titleBox!.width).toBeLessThanOrEqual(subtitleBox!.x+1);
  expect(titleBox!.y+titleBox!.height).toBeLessThan(driveBox!.y);
  expect(Math.abs(driveBox!.y-codeBox!.y)).toBeLessThan(1);
  expect(Math.abs(driveBox!.x+driveBox!.width-codeBox!.x)).toBeLessThan(1);
  await expect(page.locator('#last-opened')).toBeHidden();
});

test('phone controls, keyboard navigation, invalid speeds, Stop and recovery',async({page})=>{
  test.setTimeout(85000);await page.setViewportSize({width:320,height:640});await page.goto('/');
  await expect(page.locator('#boost-right')).toBeInViewport({ratio:1});await page.locator('#boost-right').focus();
  await page.keyboard.press('Tab');await expect(page.locator('#home-language')).toBeFocused();
  await page.keyboard.press('Tab');await expect(page.locator('#home-gate')).toHaveText('Right gate');
  await expect(page.locator('#home-left')).toBeFocused();
  await page.locator('#home-language').selectOption('java');
  const line=await page.locator('#steer-end').boundingBox(),editor=await page.locator('#home-program').boundingBox();
  expect(line!.x+line!.width).toBeLessThanOrEqual(editor!.x+editor!.width);
  await page.locator('#home-language').selectOption('python');
  await setSpeeds(page,101,40);await page.locator('#home-run').click();
  expect(await page.locator('#home-left').evaluate((e:HTMLInputElement)=>e.validity.rangeOverflow)).toBe(true);
  await setSpeeds(page,75,40);await page.locator('#home-run').click();await expect(page.locator('#yard-stop')).toBeFocused();await page.keyboard.press('Enter');
  await expect(page.locator('#rover-result')).toContainText('Stopped');
  await expect(page.locator('#back-to-speeds')).toBeFocused();await page.keyboard.press('Enter');await expect(page.locator('#home-left')).toBeFocused();
  await expect(page.locator('#home-left')).toHaveValue('75');
  await page.locator('#home-run').click();await expect(page.locator('#rover-result')).toContainText('Gate cleared by your code',{timeout:45000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.goto('/?lab=wheel-gate-right&lang=python&left=110&right=10');
  await expect(page.locator('#code')).toHaveValue(/steer\(40, 75\)/);
});

test('top-view fallback still drives the rover when WebGL is unavailable',async({page})=>{
  await page.addInitScript(()=>{
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(this:HTMLCanvasElement,kind:string,...args:unknown[]){
      return kind.includes('webgl')?null:Reflect.apply(original,this,[kind,...args]);
    } as typeof original;
  });
  await page.goto('/');await expect(page.locator('#home-yard canvas')).toHaveAttribute('aria-label',/Top view/);
  const before=await page.locator('#home-yard').screenshot();
  await page.locator('#boost-right').click();await expect(page.locator('#rover-result')).toContainText('Gate cleared!',{timeout:10000});
  expect((await page.locator('#home-yard').screenshot()).equals(before)).toBe(false);
});
