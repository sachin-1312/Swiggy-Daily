import {test,expect,type Page} from '@playwright/test';
import {mkdir} from 'node:fs/promises';
import {Client} from 'pg';
import {dateInIndia,datePlus} from '../../lib/rules';

const capture=process.env.DAILY_JOURNEY_CAPTURE==='1';
test.skip(!capture,'Requires a fresh isolated database seeded with npm run db:journey.');

async function signIn(page:Page,role:'customer'|'restaurant',phone:string){
  await page.goto('/login/'+role);
  await page.getByLabel('Phone number').fill(phone);
  await page.getByRole('button',{name:'Continue with phone'}).click();
  await page.getByLabel('Verification code').fill(process.env.DEMO_OTP_CODE!);
  await page.getByRole('button',{name:'Verify and sign in'}).click();
  await expect(page).toHaveURL(role==='customer'?/\/home$/:/\/restaurant$/);
  await expect(page.getByRole('heading',{name:role==='customer'?'Your Daily':'Restaurant dashboard',exact:true})).toBeVisible();
}
async function fit(page:Page,width:number,height:number){
  await page.setViewportSize({width,height});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
}
async function shot(page:Page,file:string){
  await fit(page,1440,900);
  await fit(page,1440,810);
  await page.evaluate(async()=>{await document.fonts.ready;window.scrollTo({top:0,behavior:'instant'});});
  await page.screenshot({path:'screenshots/'+file+'.png',animations:'disabled'});
}

test('one persisted weekly meal journey across customer, kitchen and campus',async({browser})=>{
  test.setTimeout(190000);
  await mkdir('screenshots',{recursive:true});
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  const options={viewport:{width:1440,height:810},deviceScaleFactor:2};
  const customer=await browser.newPage(options), partner=await browser.newPage(options), admin=await browser.newPage(options), other=await browser.newPage(options);
  try{
    const {rows:[seed]}=await db.query("select m.id,m.subscription_id,m.day::text service_day from meals m join users u on u.id=m.owner where u.identity='0000090000' order by m.day limit 1");
    expect(seed).toBeTruthy();
    await signIn(customer,'customer','0000090000');
    await customer.goto('/plans/fork-demo-week?node=fork-demo-gate');
    await expect(customer.getByRole('heading',{name:'The Campus Lunch Plan'})).toBeVisible();
    await fit(customer,390,844);
    await shot(customer,'01-plan-selection');
    await customer.getByRole('button',{name:'Preview weekly calendar'}).click();
    await expect(customer.getByRole('dialog')).toBeVisible();
    await customer.keyboard.press('Escape');
    await expect(customer.getByRole('button',{name:'Preview weekly calendar'})).toBeFocused();
    await customer.goto('/subscription/'+seed.subscription_id);
    await customer.getByRole('button',{name:'Open weekly calendar'}).click();
    const calendar=customer.getByRole('dialog',{name:'Weekly calendar'});
    await expect(calendar).toBeVisible();
    await expect(calendar.locator('.weekly-day')).toHaveCount(7);
    await expect(calendar.getByText('Skipped',{exact:true})).toHaveCount(1);
    const nextMeal=calendar.locator('.weekly-dish').filter({hasText:'Scheduled'}).last();
    await nextMeal.click();
    await fit(customer,390,844);
    await expect(calendar.getByRole('button',{name:'Done'})).toBeVisible();
    await shot(customer,'02-weekly-calendar');
    await calendar.getByText('Skip meal',{exact:true}).click();
    await calendar.getByRole('button',{name:'Confirm skip'}).click();
    await expect(calendar.getByRole('button',{name:'Restore meal'})).toBeVisible();
    await calendar.getByRole('button',{name:'Restore meal'}).click();
    await expect(calendar.getByText('Skip meal',{exact:true})).toBeVisible();
    await calendar.getByRole('button',{name:'Pause plan'}).click();
    await calendar.getByLabel('Pause starts').fill(datePlus(dateInIndia(),1));
    await calendar.getByLabel('Ends before').fill(datePlus(dateInIndia(),2));
    await calendar.getByRole('button',{name:'Preview pause'}).click();
    await expect(calendar.getByText(/1 editable meals affected/)).toBeVisible();
    await calendar.getByRole('button',{name:'Confirm pause'}).click();
    await expect(calendar.getByText('Paused',{exact:true})).toBeVisible();
    await calendar.getByRole('button',{name:'Done'}).click();
    const resume=customer.locator('.control-card').filter({has:customer.getByRole('heading',{name:'Resume subscription',exact:true})});
    await resume.getByRole('button',{name:'Preview resume'}).click();
    await resume.getByRole('button',{name:'Confirm resume'}).click();
    await expect(resume.getByRole('status')).toHaveText('Saved.');


    await signIn(partner,'restaurant','0000089999');
    await partner.goto('/restaurant?day='+seed.service_day+'&node=fork-demo-gate&slot=lunch');
    await expect(partner.getByRole('heading',{name:'Restaurant dashboard'})).toBeVisible();
    if(await partner.getByText('Lock orders',{exact:true}).isVisible()){
      await partner.getByText('Lock orders',{exact:true}).click();
      await partner.getByRole('button',{name:'Confirm order lock'}).click();
    }
    await expect(partner.getByLabel('100 scheduled minus 8 skipped equals 92 locked')).toBeVisible();
    await expect(partner.getByText('9:30 AM',{exact:true})).toBeVisible();
    await partner.reload();
    await expect(partner.getByLabel('100 scheduled minus 8 skipped equals 92 locked')).toBeVisible();
    await fit(partner,1366,768);
    await fit(partner,390,844);
    await shot(partner,'03-restaurant-dashboard');
    await partner.getByRole('button',{name:'Start preparing'}).click();
    await expect(partner).toHaveURL(/\/restaurant\/dispatch\?run=/);
    const run=new URL(partner.url()).searchParams.get('run')!;
    expect(run).toBeTruthy();
    await customer.goto('/orders/'+seed.id);
    await expect(customer.getByText('In preparation',{exact:true})).toBeVisible();
    await expect(customer.locator('.ticket-code')).toHaveCount(0);
    await partner.getByLabel('Homestyle dal thali packed quantity').fill('47');
    await partner.getByLabel('Chana rice bowl packed quantity').fill('28');
    await partner.getByLabel('Paneer lunch box packed quantity').fill('16');
    await partner.getByRole('button',{name:'Confirm packed totals'}).click();
    await expect(partner.getByText('Packed counts must match the required quantity for every dish.')).toBeVisible();
    await partner.getByLabel('Homestyle dal thali packed quantity').fill('48');
    await partner.getByLabel('Chana rice bowl packed quantity').fill('28');
    await partner.getByLabel('Paneer lunch box packed quantity').fill('16');
    await partner.getByRole('button',{name:'Confirm packed totals'}).click();
    await expect(partner.getByRole('button',{name:'Dispatch meal run'})).toBeVisible();
    await expect(customer.locator('[aria-current=step]')).toContainText('Packed for dispatch',{timeout:12000});
    await fit(partner,390,844);
    await shot(partner,'04-packed-meal-bags');

    await signIn(other,'restaurant','0000000002');
    await other.goto('/restaurant/dispatch?run='+run);
    await expect(other.getByText('This run is unavailable in your workspace.')).toBeVisible();
    await partner.getByRole('button',{name:'Dispatch meal run'}).click();
    await expect(customer.locator('[aria-current=step]')).toContainText('En route to pickup point',{timeout:12000});
    await expect(customer.locator('.ticket-code')).toHaveCount(0);
    await admin.goto('/admin');
    await admin.getByLabel('Administrator ID').fill(process.env.ADMIN_BOOTSTRAP_ID!);
    await admin.getByLabel('Password',{exact:true}).fill(process.env.ADMIN_BOOTSTRAP_PASSWORD!);
    await admin.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(admin.getByRole('heading',{name:'Overview'})).toBeVisible();
    await admin.goto('/admin/deliveries?run='+run);
    await admin.getByRole('button',{name:'Record arrival at campus'}).click();
    const ticket=customer.locator('.ticket-code code');
    await expect(ticket).toBeVisible({timeout:12000});
    const code=(await ticket.textContent())!.trim();
    await fit(customer,390,844);
    await shot(customer,'05-campus-pickup');
    await partner.goto('/restaurant/pickup?run='+run);
    const totals=partner.locator('.collection-totals dd');
    await expect(totals).toHaveText(['0','92','8']);
    await admin.getByLabel('Customer pickup code').fill(code);
    await admin.getByRole('button',{name:'Confirm collection'}).click();
    await expect(admin.getByText('Pickup recorded.')).toBeVisible();
    await expect(totals).toHaveText(['1','91','8'],{timeout:4000});
    await admin.getByLabel('Customer pickup code').fill(code);
    await admin.getByRole('button',{name:'Confirm collection'}).click();
    await expect(admin.getByText('Invalid, expired or already collected pickup code.')).toBeVisible();
    await expect(customer.getByRole('heading',{name:'Review your meal'})).toBeVisible({timeout:12000});
    await expect(ticket).toHaveCount(0);
    await expect(partner.getByRole('progressbar')).toHaveAttribute('value','1');
    await admin.getByText('Complete remaining pickups').click();
    await admin.getByRole('button',{name:'Collect all except one meal'}).click();
    await expect(partner.getByRole('progressbar')).toHaveAttribute('value','91',{timeout:12000});
    const interim=await db.query("select 1 from notifications where event_key=$1",['complete:'+run]);
    expect(interim.rowCount).toBe(0);
    await admin.getByRole('button',{name:'Collect remaining meals'}).click();
    await expect(partner.getByRole('progressbar')).toHaveAttribute('value','92',{timeout:12000});
    await partner.goto('/restaurant/notifications');
    await expect(partner.getByRole('link',{name:/All 92 meals collected/})).toHaveCount(1);

    await customer.getByLabel('Topic').selectOption('Pickup');
    await customer.getByLabel('Your question').fill('Can I collect from the same counter next week?');
    await customer.getByRole('button',{name:'Send question'}).click();
    await expect(customer.getByText('Can I collect from the same counter next week?')).toBeVisible();
    await customer.getByLabel('Rating').selectOption('5');
    await customer.getByLabel('Comment').fill('The lunch was fresh and the pickup was quick.');
    await customer.getByRole('button',{name:'Submit review'}).click();
    await expect(customer.getByText('The lunch was fresh and the pickup was quick.')).toBeVisible();
    await partner.goto('/restaurant/queries');
    await partner.getByText('Write a reply',{exact:true}).click();
    await partner.getByLabel('Reply',{exact:true}).fill('Yes, the North Gate kiosk is your plan pickup point.');
    await partner.getByRole('button',{name:'Send reply'}).click();
    await expect(customer.getByText('Yes, the North Gate kiosk is your plan pickup point.')).toBeVisible({timeout:12000});
    await partner.getByRole('button',{name:'Resolve query'}).click();
    await expect(partner.getByRole('button',{name:'Reopen query'})).toBeVisible();
    await partner.goto('/restaurant/reviews');
    await partner.getByLabel('Restaurant reply').fill('Thanks for picking up at Lakeside!');
    await partner.getByRole('button',{name:'Reply to review'}).click();
    await expect(customer.getByText('Thanks for picking up at Lakeside!')).toBeVisible({timeout:12000});
    await customer.goto('/notifications');
    await expect(customer.getByRole('link',{name:'The kitchen replied to your question.'})).toBeVisible();
    await customer.getByRole('button',{name:'Mark all as read'}).click();
    await expect(customer.getByRole('button',{name:'Mark all as read'})).toHaveCount(0);
    const {rows:[locked]}=await db.query('select snapshot,cardinality(meal_ids) count from locks where kitchen_id=$1 and day=$2',['fork-demo-kitchen',seed.service_day]);
    expect(locked).toEqual({snapshot:{'Homestyle dal thali':48,'Chana rice bowl':28,'Paneer lunch box':16},count:92});
  }finally{
    await Promise.all([customer.close(),partner.close(),admin.close(),other.close()]);
    await db.end();
  }
});
