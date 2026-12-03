// الإصدار ١٦٫٣: تجربة النقر والريموت والإعدادات السريعة ووضع السكون فعلياً، بلقطات بمقاس التلفاز
// الاستعمال: OLD=1 PW=<playwright-core> node tools/taps-check.js <مجلد اللقطات> [http://localhost:8080/]  (OLD=1 يحاكي متصفح التلفاز القديم)
const pw=require(process.env.PW||'playwright-core');const out=process.argv[2];
const S={latitude:23.588,longitude:58.3829,timezone:4,mosqueName:"مسجد الحي",dayRest:true};
const res=[];function ok(c,m){res.push((c?'✓ ':'✗ ')+m);}
async function page(b,t,W,H,extra){const p=await b.newPage({viewport:{width:W||960,height:H||540}});
 if(process.env.OLD)await p.route(/\.css(\?|$)/,async rt=>{const r=await rt.fetch();let x=await r.text();x=x.replace(/color-mix\(/g,'cmx(');await rt.fulfill({response:r,body:x,headers:{...r.headers(),'content-type':'text/css'}});});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));p.errs=errs;
 await p.addInitScript(s=>{if(!sessionStorage.getItem('init')){localStorage.setItem('mosqueClock.settings.v1',s);sessionStorage.setItem('init',1);}},JSON.stringify(Object.assign({},S,extra||{})));
 await p.goto((process.argv[3]||'http://localhost:8080/')+'index.html?sim=2026-12-03T'+t);await p.waitForTimeout(3500);return p;}
const st=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mosqueClock.settings.v1')));
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
 let p=await page(b,'10:15:00&rest=0');
 await p.screenshot({path:out+'/01-رئيسية.png'});
 // النقر على الساعة: الثواني صغيرة ← بحجم الدقائق ← مخفية ← صغيرة
 await p.click('#clockBox');await p.waitForTimeout(1200);let s=await st(p);ok(s.showSeconds&&s.secondsSize==='same','نقرة الساعة: الثواني بحجم الدقائق');
 await p.screenshot({path:out+'/02-ثوانٍ-بحجم-الدقائق.png'});
 await p.click('#clockBox');await p.waitForTimeout(1200);s=await st(p);ok(s.showSeconds===false,'نقرة ثانية: الثواني مخفية');
 await p.screenshot({path:out+'/03-بلا-ثوانٍ.png'});
 await p.click('#clockBox');await p.waitForTimeout(800);s=await st(p);ok(s.showSeconds&&s.secondsSize==='small','نقرة ثالثة: الثواني صغيرة');
 // التاريخ
 await p.click('#board .top .dates');await p.waitForTimeout(1200);s=await st(p);ok(s.dateShow==='hijri','نقرة التاريخ: الهجري فقط');
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById('greg')).display==='none'),'الميلادي مخفي فعلاً');
 await p.screenshot({path:out+'/04-التاريخ-هجري.png'});
 await p.click('#board .top .dates');await p.waitForTimeout(1200);s=await st(p);ok(s.dateShow==='greg','نقرة ثانية: الميلادي فقط');
 await p.screenshot({path:out+'/05-التاريخ-ميلادي.png'});
 await p.click('#board .top .dates');await p.waitForTimeout(800);
 // الصلاة القادمة
 await p.click('#hero');await p.waitForTimeout(1500);s=await st(p);let hc=await p.textContent('#heroCount');ok(s.heroMode==='adhan'&&/12:01/.test(hc),'نقرة الصلاة القادمة: موعد الأذان ('+hc+')');
 await p.screenshot({path:out+'/06-القادمة-الأذان.png'});
 await p.click('#hero');await p.waitForTimeout(1500);s=await st(p);hc=await p.textContent('#heroCount');ok(s.heroMode==='iqama'&&/12:21/.test(hc),'نقرة ثانية: موعد الإقامة ('+hc+')');
 await p.screenshot({path:out+'/07-القادمة-الإقامة.png'});
 await p.click('#hero');await p.waitForTimeout(1200);s=await st(p);ok(s.heroMode==='countdown','نقرة ثالثة: العدّ التنازلي');
 // الريموت: أسهم + موافق
 await p.keyboard.press('ArrowDown');await p.waitForTimeout(300);let f=await p.evaluate(()=>document.activeElement.dataset.tap);ok(f==='clock','أول سهم يحدد الساعة');
 await p.screenshot({path:out+'/08-تحديد-بالريموت.png'});
 await p.keyboard.press('ArrowDown');await p.waitForTimeout(300);f=await p.evaluate(()=>document.activeElement.dataset.tap);ok(f==='hero','سهم لأسفل: الصلاة القادمة');
 await p.keyboard.press('Enter');await p.waitForTimeout(1200);s=await st(p);ok(s.heroMode==='adhan','«موافق» على الصلاة القادمة يبدّلها');
 await p.keyboard.press('ArrowUp');await p.keyboard.press('ArrowUp');await p.waitForTimeout(300);f=await p.evaluate(()=>document.activeElement.dataset.tap);ok(f==='date','سهمان لأعلى: التاريخ ('+f+')');
 await p.keyboard.press('Enter');await p.waitForTimeout(800);s=await st(p);ok(s.dateShow==='hijri','«موافق» على التاريخ يبدّله');
 ok(await p.evaluate(()=>document.getElementById('starMenu').hidden),'«موافق» على عنصر محدد لا يفتح قائمة النجمة');
 await p.keyboard.press('Escape');await p.waitForTimeout(300);ok(await p.evaluate(()=>document.activeElement===document.body),'الرجوع يلغي التحديد');
 // ضغط مطوّل على موافق فوق الساعة → الإعدادات السريعة
 await p.keyboard.press('ArrowDown');await p.waitForTimeout(200);
 await p.keyboard.down('Enter');await p.waitForTimeout(900);await p.keyboard.up('Enter');await p.waitForTimeout(500);
 ok(await p.evaluate(()=>!!document.getElementById('quickPanel')&&!document.getElementById('quickPanel').hidden),'ضغط مطوّل على «موافق» يفتح الإعدادات السريعة');
 s=await st(p);ok(s.showSeconds&&s.secondsSize==='small','الضغط المطوّل لا يغيّر الثواني');
 await p.screenshot({path:out+'/09-الإعدادات-السريعة.png'});
 await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowDown');await p.keyboard.press('Enter');await p.waitForTimeout(800);
 s=await st(p);ok(s.nightRest===false,'في الإعدادات السريعة: «موافق» يوقف سكون الليل');
 await p.keyboard.press('Enter');await p.waitForTimeout(500);s=await st(p);ok(s.nightRest===true,'ويعيده');
 for(let i=0;i<2;i++)await p.keyboard.press('ArrowDown');await p.keyboard.press('ArrowLeft');await p.waitForTimeout(500);s=await st(p);ok(Math.abs(s.restClockScale-1.1)<1e-9,'سهم يسار على حجم ساعة السكون يكبّرها ('+s.restClockScale+')');
 await p.screenshot({path:out+'/10-الإعدادات-السريعة-الحجم.png'});
 await p.keyboard.press('Escape');await p.waitForTimeout(400);ok(await p.evaluate(()=>document.getElementById('quickPanel').hidden),'الرجوع يغلق الإعدادات السريعة');
 // نقر مطوّل بالفأرة/اللمس
 const bb=await p.locator('#clockBox').boundingBox();await p.mouse.move(bb.x+bb.width/2,bb.y+bb.height/2);await p.mouse.down();await p.waitForTimeout(900);await p.mouse.up();await p.waitForTimeout(400);
 ok(await p.evaluate(()=>!document.getElementById('quickPanel').hidden),'النقر المطوّل على الساعة يفتح الإعدادات السريعة');
 await p.keyboard.press('Escape');
 ok(!p.errs.length,'بلا أخطاء جافاسكربت '+p.errs.join(';'));await p.close();
 // السكون ليلاً + الإيقاظ
 p=await page(b,'23:30:00');await p.screenshot({path:out+'/11-سكون-الليل.png'});
 ok(await p.evaluate(()=>document.getElementById('overlay').classList.contains('ov-rest')),'سكون الليل يظهر 23:30');
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById('ovDate')).display!=='none'),'التاريخ ظاهر تحت ساعة السكون');
 await p.keyboard.press('Enter');await p.waitForTimeout(1600);
 ok(await p.evaluate(()=>!document.getElementById('overlay').classList.contains('ov-rest')||document.getElementById('overlay').hidden),'«موافق» يوقظ الشاشة');
 ok(await p.evaluate(()=>document.getElementById('starMenu').hidden),'الإيقاظ لا يفتح القائمة');
 await p.screenshot({path:out+'/12-بعد-الإيقاظ.png'});await p.close();
 p=await page(b,'23:30:00');await p.mouse.click(400,300);await p.waitForTimeout(1600);
 ok(await p.evaluate(()=>document.getElementById('overlay').hidden||!document.getElementById('overlay').classList.contains('ov-rest')),'النقرة توقظ الشاشة');await p.close();
 // سكون الضحى بحجم كبير وبلا تاريخ
 p=await page(b,'09:00:00',960,540,{restClockScale:1.8,restShowDate:false,restDim:.9});await p.screenshot({path:out+'/13-سكون-الضحى-كبير-بلا-تاريخ.png'});
 ok(await p.evaluate(()=>document.getElementById('overlay').classList.contains('ov-rest')),'سكون الضحى يظهر 9:00');
 ok(await p.evaluate(()=>getComputedStyle(document.getElementById('ovDate')).display==='none'),'التاريخ مخفي حين يُطفأ خياره');await p.close();
 p=await page(b,'09:00:00',960,540,{restClockScale:.5,restDim:.3});await p.screenshot({path:out+'/14-سكون-صغير-خافت.png'});await p.close();
 // لا سكون أثناء الأذان والإقامة، ونهاية السكون قبل الظهر
 p=await page(b,'11:35:00');ok(await p.evaluate(()=>document.getElementById('overlay').hidden||!document.getElementById('overlay').classList.contains('ov-rest')),'السكون ينتهي قبل أذان الظهر بـ30 دقيقة (11:35 لا سكون)');await p.close();
 p=await page(b,'12:01:20');ok(await p.evaluate(()=>document.getElementById('overlay').classList.contains('ov-adhan')),'الأذان يظهر لا السكون');await p.close();
 // عمودي
 p=await page(b,'23:30:00',540,960);await p.screenshot({path:out+'/15-سكون-عمودي.png'});await p.close();
 p=await page(b,'10:15:00&rest=0',540,960,{secondsSize:'same',heroMode:'iqama',dateShow:'greg'});await p.screenshot({path:out+'/16-عمودي-ثوانٍ-كبيرة-إقامة-ميلادي.png'});
 ok(await p.evaluate(()=>{const c=document.querySelector('#arcCenter .clock').getBoundingClientRect();return c.left>=0&&c.right<=innerWidth;}),'الساعة بالثواني الكبيرة داخل الشاشة العمودية');await p.close();
 console.log(res.join('\n'));console.log('ناجح',res.filter(x=>x[0]=='✓').length,'فاشل',res.filter(x=>x[0]=='✗').length);await b.close();})();
