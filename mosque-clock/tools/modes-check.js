// فحص كل أوضاع الشاشة (12 وضعاً × 3 مقاسات × متصفح قديم بلا color-mix وحديث): لا خلفية شفافة، ولا لوحة ظاهرة تحت شاشة كاملة، ولا تداخل نصوص
// الاستعمال: PW=<مسار playwright-core> node tools/modes-check.js <مجلد اللقطات> [http://localhost:8080/]
const pw=require(process.env.PW||'playwright-core');
const out=process.argv[2];
const S={latitude:23.588,longitude:58.3829,timezone:4,mosqueName:"مسجد الحي",dayRest:true};
const modes=[["1-رئيسية-نهار","10:15:00",1],["2-رئيسية-غروب","17:20:00",1],["3-رئيسية-ليل","20:30:00",1],
["4-أذان","12:01:20",1],["5-إقامة","12:10:00",1],["6-هادئة-قبل-الإقامة","12:20:30",1],["7-أثناء-الصلاة","12:24:00",1],
["8-أذكار-بعد-الصلاة","19:10:00",1],["9-آية-وتفسير","19:15:00",1],["10-أذكار-الصباح","06:10:00",1],["11-راحة-ليلية","23:30:00",0],["12-سكون-الضحى","09:00:00",0]];
const sizes=[["تلفاز",960,540],["1080",1920,1080],["عمودي",540,960]];
(async()=>{const b=await pw.chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox']});
let bad=0;
const only=process.env.ONLY?new RegExp(process.env.ONLY):null; // ONLY="^(1|2)-" لإعادة فحص أوضاع بعينها
for(const old of [1,0])for(const [sn,W,H] of sizes)for(const [mn,t,r] of modes){if(only&&!only.test(mn))continue;
 const p=await b.newPage({viewport:{width:W,height:H}});
 if(old)await p.route(/\.css(\?|$)/,async rt=>{const res=await rt.fetch();let x=await res.text();x=x.replace(/color-mix\(/g,'colormixunsupported(');await rt.fulfill({response:res,body:x,headers:{...res.headers(),'content-type':'text/css'}});});
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.addInitScript(s=>localStorage.setItem('mosqueClock.settings.v1',s),JSON.stringify(S));
 await p.goto((process.argv[3]||'http://localhost:8080/')+'index.html?sim=2026-12-03T'+t+(r?'&rest=0':''));await p.waitForTimeout(3500);
 const res=await p.evaluate(()=>{const $=i=>document.getElementById(i),vis=e=>e&&!e.hidden&&getComputedStyle(e).display!=='none';
  const ov=$('overlay'),rd=$('reader'),q=document.querySelector('.quiet');
  const cover=[vis(ov)&&ov,vis(rd)&&rd,q&&vis(q)&&q].filter(Boolean);
  const issues=[];let mode='board';
  for(const c of cover){mode=c.id||c.className.split(' ')[0];const bg=getComputedStyle(c);const transparent=bg.backgroundImage==='none'&&/rgba\(0, 0, 0, 0\)|transparent/.test(bg.backgroundColor);if(transparent)issues.push(mode+': خلفية شفافة');}
  if(cover.length&&getComputedStyle($('board')).visibility!=='hidden'&&!document.querySelector('.quiet:not([hidden])'))issues.push('اللوحة ظاهرة تحت '+mode);
  // تداخل نصوص داخل الطبقة الظاهرة
  const root=cover[cover.length-1]||$('board');const els=[...root.querySelectorAll('*')].filter(e=>{if(!e.offsetParent&&getComputedStyle(e).position!=='fixed')return false;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||+cs.opacity===0)return false;return [...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim());});
  const rr=e=>{const out=[];for(const n of e.childNodes)if(n.nodeType===3&&n.textContent.trim()){const g=document.createRange();g.selectNodeContents(n);for(const q of g.getClientRects())out.push(q);}if(!out.length)return null;const u={left:1e9,top:1e9,right:-1e9,bottom:-1e9};out.forEach(q=>{u.left=Math.min(u.left,q.left);u.top=Math.min(u.top,q.top);u.right=Math.max(u.right,q.right);u.bottom=Math.max(u.bottom,q.bottom);});u.width=u.right-u.left;u.height=u.bottom-u.top;return u;};
  const R=els.filter(e=>!e.closest('.marquee, .ticker .msg.scroll')).map(e=>[e,e.getBoundingClientRect()]).filter(([e,r])=>r.width>2&&r.height>2); // المرور الأفقي مقصوص داخل صندوقه عمداً
  let ov2=0;const ex=[];for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++){const [a,ra]=R[i],[c,rc]=R[j];if(a.contains(c)||c.contains(a))continue;const w=Math.min(ra.right,rc.right)-Math.max(ra.left,rc.left),h=Math.min(ra.bottom,rc.bottom)-Math.max(ra.top,rc.top);if(w>4&&h>4&&w*h>0.15*Math.min(ra.width*ra.height,rc.width*rc.height)){ov2++;if(ex.length<3)ex.push(a.textContent.trim().slice(0,15)+' × '+c.textContent.trim().slice(0,15));}}
  const tol=root.classList.contains('quiet')?Math.min(innerWidth,innerHeight)*0.02+2:2;const off=R.filter(([e,r])=>r.right>innerWidth+tol||r.left<-tol||r.bottom>innerHeight+tol||r.top<-tol).map(([e])=>e.textContent.trim().slice(0,15)).slice(0,3);
  if(ov2)issues.push('تداخل نصوص: '+ex.join(' | '));if(off.length)issues.push('خارج الشاشة: '+off.join(' | '));
  return {mode,issues};});
 if(errs.length)res.issues.push('خطأ: '+errs[0]);
 const name=(old?'قديم':'حديث')+'-'+sn+'-'+mn;
 await p.screenshot({path:out+'/'+name+'.png'});
 if(res.issues.length){bad++;console.log('✗',name,res.mode,res.issues.join(' ; '));} else console.log('✓',name,res.mode);
 await p.close();}
console.log('حالات بمشاكل:',bad);await b.close();})();
