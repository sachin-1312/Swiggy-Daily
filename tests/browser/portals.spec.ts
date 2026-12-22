import {test,expect,type Page} from '@playwright/test';
import {randomInt} from 'node:crypto';
import {Client} from 'pg';
const code=process.env.DEMO_OTP_CODE!;
async function otp(page:Page,role:string,phone:string){
  await page.goto('/login/'+role);
  await page.getByLabel('Phone number').fill(phone);
  await page.getByRole('button',{name:'Continue with phone'}).click();
  await page.getByLabel('Verification code').fill(code);
  await page.getByRole('button',{name:'Verify and sign in'}).click();
  await expect(page).toHaveURL(role==='customer'?/\/home$/:/\/restaurant$/);
  const ready=role==='customer'?'Your Daily':phone==='0000000003'?'Pending approval':'Restaurant dashboard';
  await expect(page.getByRole('heading',{name:ready,exact:true})).toBeVisible();
}
async function width(page:Page){
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}
test('an administrator can approve a newly signed-in restaurant and unlock only its assigned kitchen',async({browser})=>{
  const restaurant=await browser.newPage(),admin=await browser.newPage();
  const phone='0007'+String(randomInt(100000,1000000));
  try{
    await restaurant.goto('/login/restaurant');
    await restaurant.getByLabel('Phone number').fill(phone);
    await restaurant.getByRole('button',{name:'Continue with phone'}).click();
    await restaurant.getByLabel('Verification code').fill(code);
    await restaurant.getByRole('button',{name:'Verify and sign in'}).click();
    await expect(restaurant.getByRole('heading',{name:'Pending approval'})).toBeVisible();
    const partnerId=(await restaurant.locator('.partner-account code').innerText()).trim();
    await restaurant.goto('/restaurant/menus');
    await expect(restaurant.getByRole('heading',{name:'Pending approval'})).toBeVisible();

    await admin.goto('/admin');
    await admin.getByLabel('Administrator ID').fill(process.env.ADMIN_BOOTSTRAP_ID!);
    await admin.getByLabel('Password',{exact:true}).fill(process.env.ADMIN_BOOTSTRAP_PASSWORD!);
    await admin.getByRole('button',{name:'Sign in',exact:true}).click();
    await expect(admin.getByRole('heading',{name:'Overview'})).toBeVisible();
    await admin.goto('/admin/restaurants');
    await admin.getByLabel('Restaurant ID or phone').fill(partnerId);
    await admin.getByRole('button',{name:'Find restaurant'}).click();
    const row=admin.getByRole('row').filter({hasText:partnerId});
    await expect(row).toContainText(phone);
    await expect(row).toContainText('No kitchen assigned');

    await row.getByLabel('Membership status').selectOption('approved');
    await row.getByRole('button',{name:'Save approval'}).click();
    await expect(row.getByRole('alert')).toHaveText('Choose a kitchen before approving this restaurant.');

    await row.getByLabel('Membership status').selectOption('approved');
    await row.locator('select[name="kitchen"]').selectOption('b');
    await row.getByRole('button',{name:'Save approval'}).click();
    await expect(row).toContainText('Restaurant approved. Kitchen access is now available.');
    await expect(restaurant.getByRole('heading',{name:'Kitchen items'})).toBeVisible({timeout:15000});
    await expect(restaurant.getByText('Chana masala bowl',{exact:true})).toBeVisible();
    await expect(restaurant.getByText('Homestyle dal thali',{exact:true})).toHaveCount(0);

    await row.getByLabel('Membership status').selectOption('denied');
    await row.getByRole('button',{name:'Save approval'}).click();
    await expect(row).toContainText('Restaurant access updated.');
    await restaurant.reload();
    await expect(restaurant.getByRole('heading',{name:'Access denied'})).toBeVisible();
    await expect(restaurant.getByText('Chana masala bowl',{exact:true})).toHaveCount(0);
  }finally{
    await Promise.all([restaurant.close(),admin.close()]);
  }
});
test('restaurant dashboard uses the current IST service day and separates lunch and dinner demand',async({page})=>{
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  const node='dashboard-'+randomInt(100000000,999999999);
  try{
    const {rows:[clock]}=await db.query("select (now() at time zone 'Asia/Kolkata')::date::text today,((now() at time zone 'Asia/Kolkata')::date-1)::text yesterday");
    await db.query("insert into nodes(id,zone_id,name,segment,active,capacity,pickup,latitude,longitude,permission) values($1,'north','Service day fixture','campus',true,50,'Fixture counter',12,77,true)",[node]);
    await db.query("insert into coverage values('a',$1,50)",[node]);
    await db.query(`with accounts as (
        insert into users(role,identity) select 'customer',$1||g from generate_series(1,3) g returning id,identity
      ), saved as (
        insert into drafts(owner,node_id,weeks,meals) select id,$1,1,'[]' from accounts returning id,owner
      ), subs as (
        insert into subscriptions(owner,draft_id,node_id,price,starts,ends)
        select owner,id,$1,10000,$2::date-1,$2::date+7 from saved returning id,owner
      )
      insert into meals(subscription_id,owner,node_id,kitchen_id,menu_id,dish,day,slot,cutoff,allowance)
      select s.id,s.owner,$1,'a','a-dal','Homestyle dal thali',m.day,m.slot,
        (m.day + m.cutoff) at time zone 'Asia/Kolkata',10000
      from subs s join accounts u on u.id=s.owner cross join lateral (
        values ($2::date,'lunch',time '09:30',right(u.identity,1)<>'3'),
               ($2::date,'dinner',time '17:30',true),
               ($2::date-1,'lunch',time '09:30',right(u.identity,1)='1')
      ) m(day,slot,cutoff,include) where m.include`,[node,clock.today]);

    await otp(page,'restaurant','0000000002');
    await page.goto('/restaurant?node='+node);
    await expect(page.getByLabel('Service date')).toHaveValue(clock.today);
    await expect(page.getByRole('heading',{name:/^Today/})).toBeVisible();
    const lunch=page.getByRole('article',{name:'Service day fixture lunch window'});
    const dinner=page.getByRole('article',{name:'Service day fixture dinner window'});
    await expect(lunch.getByLabel('2 scheduled minus 0 skipped equals 2 expected')).toBeVisible();
    await expect(dinner.getByLabel('3 scheduled minus 0 skipped equals 3 expected')).toBeVisible();
    await expect(dinner.getByText('5:30 PM',{exact:true})).toBeVisible();
    await expect(dinner.getByText('8:00 PM',{exact:true})).toBeVisible();
    await page.getByRole('navigation',{name:'Meal service'}).getByRole('link',{name:/Dinner/}).click();
    await expect(lunch).toHaveCount(0);
    await expect(dinner).toBeVisible();
    await page.setViewportSize({width:390,height:844});
    await width(page);

    await page.goto('/restaurant?node='+node+'&day='+clock.yesterday);
    await expect(page.getByLabel('Service date')).toHaveValue(clock.yesterday);
    await expect(lunch.getByLabel('1 scheduled minus 0 skipped equals 1 expected')).toBeVisible();
    await expect(dinner).toHaveCount(0);
    await page.getByRole('link',{name:'Back to today'}).click();
    await expect(page.getByLabel('Service date')).toHaveValue(clock.today);
    await expect(dinner).toBeVisible();
  }finally{
    await db.query('delete from meals where node_id=$1',[node]);
    await db.query('delete from subscriptions where node_id=$1',[node]);
    await db.query('delete from drafts where node_id=$1',[node]);
    await db.query("delete from users where role='customer' and identity like $1",[node+'%']);
    await db.query('delete from coverage where node_id=$1',[node]);
    await db.query('delete from nodes where id=$1',[node]);
    await db.end();
  }
});

test('public entry and mobile checkout with a restaurant count change',async({page,browser})=>{
  const demoPhone='0000'+String(randomInt(100000,1000000));
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  try{await db.query("insert into users(role,identity) values('customer',$1)",[demoPhone]);}finally{await db.end();}
  await page.setViewportSize({width:390,height:844});
  await page.goto('/');
  await page.getByRole('searchbox',{name:'Search meal plans'}).fill('Value');
  await page.getByRole('button',{name:'Search',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Value Pack',exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Daily Saver',exact:true})).toHaveCount(0);
  await width(page);
  await page.goto('/login');
  await expect(page.getByRole('heading',{name:'Customer sign in',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Sign in as restaurant'}).click();
  await expect(page.getByRole('heading',{name:'Restaurant sign in',exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Sign in as customer'}).click();
  await expect(page.getByRole('heading',{name:'Customer sign in',exact:true})).toBeVisible();
  await expect(page.getByText('Administrator', {exact:true})).toHaveCount(0);
  await otp(page,'customer',demoPhone);
  await expect(page.getByRole('heading',{name:'Your Daily'})).toBeVisible();
  await page.goto('/account#profile');
  await page.getByLabel('Name',{exact:true}).fill('Campus Test Customer');
  await page.getByLabel('Email',{exact:true}).fill('campus@example.com');
  await page.getByRole('button',{name:'Save profile'}).click();
  await expect(page.getByText('Profile saved.',{exact:true})).toBeVisible();
  await page.getByLabel('Address line').fill('Room 204, North Residence');
  await page.getByLabel('City',{exact:true}).fill('Bengaluru');
  await page.getByLabel('PIN code',{exact:true}).fill('560001');
  await page.getByLabel('Preferred pickup point').selectOption('hostel');
  await page.getByRole('button',{name:'Save address'}).click();
  await expect(page.getByText('Saved address updated.',{exact:true})).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Name',{exact:true})).toHaveValue('Campus Test Customer');
  await page.getByRole('button',{name:'Account',exact:true}).click();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await otp(page,'customer',demoPhone);
  await page.goto('/account#address');
  await expect(page.getByLabel('Email',{exact:true})).toHaveValue('campus@example.com');
  await expect(page.getByLabel('Address line')).toHaveValue('Room 204, North Residence');
  await expect(page.getByLabel('Preferred pickup point')).toHaveValue('hostel');
  await page.goto('/admin');
  await expect(page.getByRole('heading',{name:'Administrator sign in'})).toBeVisible();
  await page.goto('/location');
  await page.getByRole('article').filter({hasText:'Hostel A'}).getByRole('button',{name:'Browse plans'}).click();
  await page.getByRole('article').filter({hasText:'Value Pack'}).getByRole('link',{name:'View plan'}).click();
  await expect(page.getByText('per week (5 meals, weekdays)')).toBeVisible();
  await page.getByRole('button',{name:'Preview weekly calendar'}).click();
  const preview=page.getByRole('dialog',{name:'Weekly calendar'});
  await expect(preview).toBeVisible();
  await expect(preview.locator('.weekly-day')).toHaveCount(7);
  await preview.getByRole('button',{name:'Done'}).click();
  await page.getByRole('button',{name:'Customize',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Your meal planner'})).toBeVisible();
  await width(page);
  for(const viewport of [360,768,1024,1280,1440]){
    await page.setViewportSize({width:viewport,height:900});
    await width(page);
  }
  const disabledTool=await page.request.post('/api/food',{data:{tool:'place_food_order',node:'hostel'}});
  expect(disabledTool.status()).toBe(400);
  await page.locator('.plan-customize > summary').click();
  await expect(page.locator('.food-card-grid[aria-label="Daily dishes"] img').first()).toBeVisible();
  await page.getByRole('button',{name:'Independent delivery',exact:true}).click();
  await page.getByRole('button',{name:'Find restaurants'}).click();
  await expect(page.getByText('The Lunch Corner',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'View menu'}).first().click();
  await expect(page.getByText('Homestyle thali',{exact:true})).toBeVisible();
  await expect.poll(()=>page.locator('.food-card-grid[aria-label="Dishes"] img').evaluateAll(images=>images.filter(img=>img instanceof HTMLImageElement&&img.complete&&img.naturalWidth>0).length)).toBe(2);
  await page.getByRole('button',{name:'Select Homestyle thali',exact:true}).click();
  await expect(page.getByText('Meal choice saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Independent delivery',{exact:true}).first()).toBeVisible();
  await page.getByRole('link',{name:'Review checkout'}).click();
  await expect(page.getByRole('heading',{name:'Review checkout'})).toBeVisible();
  await expect(page.getByText(/Platform fee/)).toContainText('₹10');
  await expect(page.getByText(/Rider delivery fee/)).toContainText('₹20');
  await expect(page.getByText('Homestyle thali',{exact:true})).toBeVisible();
  await expect(page.locator('.totals p').filter({hasText:/^Total/})).toContainText('₹779.20');
  await page.getByRole('button',{name:'Confirm order'}).click();
  await expect(page.getByRole('heading',{name:'Order confirmed'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Scheduled meals'})).toBeVisible();
  await expect(page.locator('.checkout-confirmation .food-card img')).toHaveCount(5);
  await page.getByRole('link',{name:'Manage subscription'}).click();
  await expect(page.getByRole('heading',{name:'Value Pack',exact:true})).toBeVisible();
  await expect(page.locator('.subscription-dish-photo img').first()).toBeVisible();
  await expect(page.getByRole('heading',{name:'Homestyle thali · The Lunch Corner',exact:true})).toBeVisible();
  await expect(page.getByText('Available meal credits',{exact:true})).toBeVisible();
  const restaurant=await browser.newPage({viewport:{width:1280,height:850}});
  try{
    await otp(restaurant,'restaurant','0000000002');
    await restaurant.goto('/restaurant/orders');
    await expect(restaurant.getByRole('heading',{name:'Meal orders'})).toBeVisible();
    const windows=restaurant.locator('article[data-window="scheduled"]').filter({hasText:'Homestyle dal thali'}).filter({hasText:'Hostel A'});
    const total=async()=> (await windows.locator('[data-scheduled]').allTextContents()).reduce((n,v)=>n+Number(v),0);
    const before=await total();
    expect(before).toBeGreaterThan(0);
    await page.getByRole('button',{name:'Skip meal',exact:true}).first().click();
    await expect(page.getByRole('button',{name:'Restore meal'})).toBeVisible();
    await restaurant.reload();
    await expect.poll(total).toBe(before-1);
    await width(restaurant);
    await restaurant.getByRole('navigation',{name:'Workspace',exact:true}).getByRole('link',{name:'Prep sheets'}).click();
    await expect(restaurant.getByRole('heading',{name:'Confirmed portions'})).toBeVisible();
    await restaurant.setViewportSize({width:360,height:800});
    await width(restaurant);
  }finally{await restaurant.close();}
});
test('PIN discovery, community request, and single meal checkout',async({page})=>{
  const phone='0000'+String(randomInt(100000,1000000));
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  try{await db.query("insert into users(role,identity) values('customer',$1)",[phone]);}finally{await db.end();}
  await otp(page,'customer',phone);
  await page.goto('/');
  await page.getByLabel('PIN code',{exact:true}).fill('500032');
  await page.getByRole('button',{name:'Find kitchens'}).click();
  await expect(page.getByRole('heading',{name:'No pickup point for 500032'})).toBeVisible();
  await page.getByLabel('Building or community').fill('Sample Riverside PG');
  await page.getByRole('button',{name:'Request coverage'}).click();
  await expect(page.getByText('Your community request was saved.')).toBeVisible();
  await page.getByLabel('PIN code',{exact:true}).fill('560068');
  await page.getByRole('button',{name:'Find kitchens'}).click();
  await page.locator('section.panel').filter({hasText:'Hostel A'}).getByRole('button',{name:'Choose pickup point'}).click();
  await page.getByRole('link',{name:/Marigold Kitchen/}).click();
  await expect(page.getByRole('heading',{name:'Meal plans from this kitchen'})).toBeVisible();
  await page.getByRole('article').filter({hasText:'Homestyle dal thali'}).getByRole('button',{name:'Review single meal'}).click();
  await page.getByRole('button',{name:'Confirm meal'}).click();
  await expect(page.getByRole('heading',{name:'Meal confirmed'})).toBeVisible();
  await page.getByRole('link',{name:'View pickup details'}).click();
  await expect(page).toHaveURL(/\/orders\//);
  await expect(page.getByRole('heading',{name:'Meal progress'})).toBeVisible();
});
test('pending restaurant cannot read operations and admin uses password',async({page})=>{
  await otp(page,'restaurant','0000000003');
  await expect(page.getByRole('heading',{name:'Pending approval'})).toBeVisible();
  await page.goto('/restaurant/orders');
  await expect(page.getByRole('heading',{name:'Pending approval'})).toBeVisible();
  await page.setViewportSize({width:1440,height:900});
  await page.goto('/admin');
  await page.getByLabel('Administrator ID').fill(process.env.ADMIN_BOOTSTRAP_ID!);
  await page.getByLabel('Password',{exact:true}).fill('different-demo-value');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('alert').filter({hasText:'Invalid administrator ID or password.'})).toBeVisible();
  await page.getByLabel('Administrator ID').fill(process.env.ADMIN_BOOTSTRAP_ID!);
  await page.getByLabel('Password',{exact:true}).fill(process.env.ADMIN_BOOTSTRAP_PASSWORD!);
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Overview'})).toBeVisible();
  await page.getByRole('link',{name:'Analytics',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Delivery economics'})).toBeVisible();
  await width(page);
  await page.setViewportSize({width:390,height:844});
  await width(page);
  await page.getByRole('button',{name:'More',exact:true}).click();
  await expect(page.getByRole('dialog',{name:'Admin console'})).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button',{name:'More',exact:true})).toBeFocused();
  await page.setViewportSize({width:1280,height:900});
  for(const [nav,title] of [['Zones','Zones and pickup points'],['Restaurants','Restaurant partners'],['Plans','Plans and price versions'],['Subscriptions','Subscriptions'],['Deliveries','Consolidated deliveries'],['Support','Support cases'],['Audit','Audit trail'],['Integrations','Food MCP integration']]){
    await page.getByRole('navigation',{name:'Workspace'}).getByRole('link',{name:nav,exact:true}).click();
    await expect(page.getByRole('heading',{name:title,exact:true}).first()).toBeVisible();
    await width(page);
  }
});
test('local demo accepts a new number and arbitrary six-digit OTP, with challenge expiry',async({page})=>{
  const phone='0000'+String(randomInt(100000,1000000));
  const db=new Client({connectionString:process.env.DATABASE_URL});
  await db.connect();
  try{
    await page.goto('/login/customer');
    await page.getByLabel('Phone number').fill(phone);
    await page.getByRole('button',{name:'Continue with phone'}).click();
    await expect(page.getByRole('heading',{name:'Enter OTP'})).toBeVisible();
    await expect(page.getByText(phone,{exact:true})).toBeVisible();
    await expect(page.getByLabel('Verification code')).toBeFocused();
    await db.query("update otp set expires=clock_timestamp()-interval '1 second' where role='customer' and identity=$1",[phone]);
    const otherCode=code==='000000'?'111111':'000000';
    await page.getByLabel('Verification code').fill(otherCode);
    await page.getByRole('button',{name:'Verify and sign in'}).click();
    await expect(page.getByText(/Incorrect or expired code/)).toBeVisible();
    await page.goto('/home');
    await expect(page.getByRole('heading',{name:'Customer sign in'})).toBeVisible();
    const newPhone='0001'+String(randomInt(100000,1000000));
    await page.getByLabel('Phone number').fill(newPhone);
    await page.getByRole('button',{name:'Continue with phone'}).click();
    await page.getByLabel('Verification code').fill(otherCode);
    await page.getByRole('button',{name:'Verify and sign in'}).click();
    await expect(page.getByRole('heading',{name:'Your Daily'})).toBeVisible();
    const stored=await db.query("select role from users where identity=$1",[newPhone]);
    expect(stored.rows).toEqual([{role:'customer'}]);
  }finally{await db.end();}
});

