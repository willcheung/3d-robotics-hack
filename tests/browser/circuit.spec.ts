import {test,expect,type Page} from '@playwright/test';
import {mkdirSync} from 'node:fs';
const row=(page:Page)=>page.locator('#events tr');
const cell=(page:Page,n:number)=>row(page).locator('td:nth-child('+n+')');
const tape=(page:Page)=>cell(page,1).allTextContents();
async function run(page:Page){await page.locator('#run-replay').click();await expect(page.locator('#run-status')).toContainText('Replay finished',{timeout:55000});}
const shoot=async(page:Page,file:string)=>{mkdirSync('work/circuit-review',{recursive:true});await page.screenshot({path:'work/circuit-review/'+file+'.png',fullPage:true});};

test('guest aims the original station and carries exact buzzer events from the homepage',async({page})=>{
  await page.goto('/');await expect(page.getByRole('heading',{name:/Drive it.*Then code it/i})).toBeVisible();
  await expect(page.locator('#open-library')).toHaveAttribute('href','/?lab=robot&curriculum=1');
  await page.locator('#aim').click();await expect(page.locator('#aim-state')).toHaveText('30° / 60° · Stopped short');
  await page.locator('#turn-time').focus();await page.keyboard.press('ArrowRight');await page.keyboard.press('ArrowRight');
  await page.locator('#aim').click();await expect(page.locator('#aim-state')).toContainText('Crew lit');
  await page.keyboard.press('b');await page.keyboard.press('r');
  await expect(page.locator('#home-winner')).toHaveText('Red stole the point!');
  await shoot(page,'homepage');
  await page.locator('#open-circuit').click();await expect(row(page)).toHaveCount(4);expect(await tape(page)).toEqual(['Blue pressed','Blue released','Red pressed','Red released']);
  await run(page);expect(await cell(page,3).allTextContents()).toEqual(['Blue','Blue','Red','Red']);
  await row(page).nth(1).getByRole('button').click();await expect(page.locator('#sample-label')).toHaveText('Event 2 of 4 · Blue released');
  await expect(page.locator('#live-state')).toContainText('Winner Blue');await expect(page.locator('#board')).toHaveAttribute('data-lit','Blue');
  await page.locator('#next-sample').click();await expect(page.locator('#sample-label')).toHaveText('Event 3 of 4 · Red pressed');await expect(page.locator('#board')).toHaveAttribute('data-lit','Red');
  await page.evaluate(()=>scrollTo(0,0));await shoot(page,'circuit');await page.locator('#live-board').click();await expect(page.locator('#sample-nav')).toBeHidden();
  await page.getByRole('link',{name:'Start with one button'}).click();await expect(page).toHaveTitle(/One button/);
});
for(const lang of ['python','java'] as const){
  const py=lang==='python';
  test(lang+' follows D2, diagnoses the D3 mismatch and replays the repair',async({page})=>{
    test.setTimeout(150000);
    for(const ex of ['light','wire']){
      await page.goto('/?lab=circuit&exercise='+ex+'&lang='+lang);
      await expect(page.locator('.pad-row .blue')).toBeVisible();await page.keyboard.down('b');await expect(page.locator('#live-state')).toContainText('D2 HIGH');
      await page.keyboard.up('b');await run(page);expect(await cell(page,4).allTextContents()).toEqual(['ON','OFF']);
    }
    await page.locator('#wire').selectOption('3');await run(page);
    expect(await cell(page,2).allTextContents()).toEqual(['LOW / HIGH','LOW / LOW']);
    expect(await cell(page,3).allTextContents()).toEqual(['D2 LOW','D2 LOW']);
    expect(await cell(page,4).allTextContents()).toEqual(['OFF','OFF']);const original=await tape(page);
    await row(page).first().getByRole('button').click();await expect(page.locator('#live-state')).toContainText('D3 HIGH');await expect(page.locator('#live-state')).toContainText('Rule read D2 LOW');await expect(page.locator('#board')).toHaveAttribute('data-lit','None');
    const code=page.locator('#rule'),fixed=(await code.inputValue()).replace('read(2)','read(3)');await code.fill(fixed);await run(page);
    expect(await tape(page)).toEqual(original);expect(await cell(page,3).allTextContents()).toEqual(['D3 HIGH','D3 LOW']);expect(await cell(page,4).allTextContents()).toEqual(['ON','OFF']);
    await row(page).first().getByRole('button').click();await expect(page.locator('#board')).toHaveAttribute('data-lit','Blue');await page.locator('#next-sample').click();await expect(page.locator('#board')).toHaveAttribute('data-lit','None');
    await page.getByRole('link',{name:'Switch lab'}).click();await page.locator('#continue').click();await expect(code).toHaveValue(fixed);await expect(page.locator('#wire')).toHaveValue('3');await expect(page.locator('#rule-lang')).toHaveValue(lang);
    await page.locator('#rule-lang').selectOption(py?'java':'python');await expect(code).toHaveValue(/read\(2\)/);await page.locator('#rule-lang').selectOption(lang);await expect(code).toHaveValue(fixed);
  });
  test(lang+' keeps first winner through release, reverse, repeated press, tie and reset',async({page})=>{
    test.setTimeout(150000);
    await page.goto('/?lab=circuit&exercise=buzzer&lang='+lang+'&tape=1102030');const code=page.locator('#rule'),example=await code.inputValue();
    const source=(py?'if winner != NONE:\n    return winner\n':'if (winner != NONE) return winner;\n')+example;
    await run(page);expect(await cell(page,3).allTextContents()).toEqual(['Blue','Blue','Blue','Red','Red','Red','Red']);
    const original=await tape(page);await code.fill(source);await run(page);expect(await tape(page)).toEqual(original);
    expect(await cell(page,3).allTextContents()).toEqual(Array(7).fill('Blue'));
    await page.locator('#reverse').click();await expect(cell(page,3).last()).toHaveText('Red',{timeout:55000});
    await page.locator('#new-round').click();await page.locator('#tie').click();await page.keyboard.press('b');
    await expect(cell(page,3).last()).toHaveText('Blue',{timeout:55000});
    expect((await cell(page,3).allTextContents()).slice(-5)).toEqual(['None','None','None','Blue','Blue']);
    await code.fill(py?'return pressed if pressed in (BLUE, RED) else NONE':'return pressed == BLUE || pressed == RED ? pressed : NONE;');await run(page);
    expect((await cell(page,3).allTextContents()).slice(-2)).toEqual(['Blue','None']);
  });
  test(lang+' recovers from code errors and Stop without replacing its draft',async({page})=>{
    test.setTimeout(150000);
    await page.goto('/?lab=circuit&exercise=buzzer&lang='+lang);
    const code=page.locator('#rule'),example=await code.inputValue(),events=await tape(page);
    await code.fill('return )');await page.locator('#run-replay').click();await expect(page.locator('#run-status')).toContainText('Code error',{timeout:55000});
    await expect(page.locator('#diagnostics')).toBeVisible();expect(await tape(page)).toEqual(events);
    await page.getByRole('button',{name:'Find rule line 1'}).click();await expect(code).toBeFocused();
    expect(await code.evaluate((el:HTMLTextAreaElement)=>el.value.slice(el.selectionStart,el.selectionEnd))).toBe('return )');
    const stuck=py?'while True:\n    pass':'while (true) {}';
    await code.fill(stuck);await page.locator('#run-replay').click();await expect(page.locator('#run-status')).toContainText('Running your rule',{timeout:55000});await page.locator('#stop-run').click();await expect(code).toHaveValue(stuck);await expect(page.locator('#run-status')).toContainText('Stopped');
    await page.reload();await expect(code).toHaveValue(stuck);await page.locator('.rule-help > summary').click();await page.locator('#restore-rule').click();await expect(code).toHaveValue(example);await run(page);
    await page.locator('#undo-restore').click();await expect(code).toHaveValue(stuck);
    await page.locator('#reset-board').click();await expect(code).toHaveValue(stuck);await expect(row(page)).toContainText('Press Blue');
  });
}
test('narrow touch controls, two touch points, parts and replay remain reachable',async({browser,baseURL})=>{
  const ctx=await browser.newContext({baseURL,viewport:{width:390,height:844},hasTouch:true,isMobile:true});
  try{
    const page=await ctx.newPage();await page.goto('/');await page.getByRole('heading',{name:'Build a fair buzzer'}).scrollIntoViewIfNeeded();await expect(page.locator('#circuit-card')).toBeInViewport();await page.locator('.demo-line .blue').tap();await page.locator('.demo-line .red').tap();await shoot(page,'homepage-narrow');await page.locator('#open-circuit').tap();
    const diagram=await page.locator('.board-stage').boundingBox(),art=await page.locator('.board-stage svg').boundingBox();expect(art!.y+art!.height).toBeLessThanOrEqual(diagram!.y+diagram!.height+1);
    await page.getByRole('button',{name:'ATmega328P',exact:true}).tap();await expect(page.locator('#part-note')).toContainText('microcontroller');
    await page.getByRole('button',{name:'5V and GND'}).tap();await expect(page.locator('#part-note')).toContainText('10 kΩ');
    await page.locator('#reset-board').tap();await page.locator('.pad-row').scrollIntoViewIfNeeded();
    const pad=async(side:string)=>{const b=await page.locator('.pad-row .'+side).boundingBox();return {x:b!.x+b!.width/2,y:b!.y+b!.height/2};};
    const cdp=await ctx.newCDPSession(page);
    await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...await pad('blue'),id:1},{...await pad('red'),id:2}]});
    await expect(page.locator('#live-state')).toContainText('D2 HIGH   ·   D4 HIGH',{useInnerText:false});
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await run(page);expect(await cell(page,3).allTextContents()).toEqual(['None','None']);
    await row(page).first().getByRole('button').tap();await expect(page.locator('#sample-label')).toHaveText('Event 1 of 2 · Blue pressed + Red pressed');await expect(page.locator('#live-state')).toContainText('Both lamps OFF');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);await page.evaluate(()=>window.scrollTo(0,0));await shoot(page,'circuit-narrow');
  }finally{await ctx.close();}
});
test('shared device continues each profile’s own lab and preserves locked course entry',async({page})=>{
  let owner='review-a';await page.route('**/api/family',route=>route.fulfill({json:{profile:{id:owner,name:'Review pilot',role:'student'},completed:[],drafts:{},students:[],history:[]}}));
  await page.goto('/?lab=circuit&exercise=wire&lang=java');await page.locator('#rule').fill('// private circuit');
  await page.goto('/');await expect(page.locator('#continue')).toHaveText('Find the pin mismatch');
  await page.getByRole('button',{name:'My progress'}).click();await expect(page.locator('#family-dialog')).toBeVisible();
  await page.getByRole('button',{name:'Close family progress'}).click();await page.getByRole('link',{name:'RoboLab home'}).click();await expect(page.locator('#continue')).toHaveText('Find the pin mismatch');
  owner='review-b';await page.reload();await expect(page.locator('html')).toHaveAttribute('data-profile','review-b');await expect(page.locator('#last-opened')).toBeHidden();
  await page.goto('/?lab=robot&exercise=L02');await expect(page.locator('#preview-title')).toBeVisible();await expect(page.locator('#run')).toBeDisabled();
  await page.locator('#return-mission').click();await page.locator('#language').selectOption('java');await page.locator('#target').selectOption('reverse');await page.locator('#code').fill('// private rescue');
  await page.goto('/');await expect(page.locator('#continue')).toHaveText('Signal Station');await page.locator('#continue').click();await expect(page.locator('html')).toHaveAttribute('data-profile','review-b');await expect(page.locator('#target')).toHaveValue('reverse');await expect(page.locator('#code')).toHaveValue('// private rescue');
  owner='review-a';await page.goto('/');await page.locator('#continue').click();await expect(page.locator('#rule')).toHaveValue('// private circuit');await expect(page.locator('#rule-lang')).toHaveValue('java');
});

test('each LED has a series resistor and both legs form a continuous path to an Uno ground socket',async({page})=>{
  for(const exercise of ['light','buzzer']){
    await page.goto('/?lab=circuit&exercise='+exercise);
    const board=page.locator('#board svg');
    await expect(board.locator('.external-led')).toHaveCount(exercise==='light'?1:2);
    for(const side of exercise==='light'?['Blue']:['Blue','Red']){
      const output=side==='Blue'?8:9;
      const lamp=board.getByRole('button',{name:side+' LED on D'+output});
      await expect(lamp.getByText('330 Ω')).toBeVisible();
      const connected=await lamp.evaluate((group,pin)=>{
        const svg=group.closest('svg')!;
        const sockets=svg.querySelectorAll<SVGRectElement>('[data-part="pins"] rect[width="4"]');
        const rail=svg.querySelector<SVGPathElement>('.ground-wire')!;
        const path=(name:string)=>group.querySelector<SVGPathElement>('.'+name)!;
        const resistor=group.querySelector<SVGRectElement>('.resistor')!;
        // Compare actual painted geometry, including nested SVG transforms.
        function touches(line:SVGPathElement,end:boolean,part:SVGGeometryElement){
          const point=line.getPointAtLength(end?line.getTotalLength():0)
            .matrixTransform(line.getCTM()!).matrixTransform(part.getCTM()!.inverse());
          return part.isPointInFill(point)||part.isPointInStroke(point);
        }
        return [
          touches(path('output-wire'),false,sockets[pin===8?9:8]),
          touches(path('output-wire'),true,resistor),
          touches(path('anode-wire'),false,resistor),
          touches(path('anode-wire'),true,path('anode')),
          touches(path('cathode-wire'),false,path('cathode')),
          touches(path('cathode-wire'),true,rail),
          touches(rail,true,sockets[3]),
        ];
      },output);
      expect(connected).toEqual(Array(7).fill(true));
      await lamp.focus();await page.keyboard.press('Enter');
      await expect(page.locator('#part-note')).toContainText('cathode');
    }
  }
});
