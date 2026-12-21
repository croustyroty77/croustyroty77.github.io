import { HTML, CATALOG } from './data.mjs';
const catalog = new Map(CATALOG.map(p=>[p.id,p]));
const choices={side:["Frites","Riz","Pâtes penne"],drink:["Fanta","Coca-Cola Zéro","Oasis","Tropico","Ice Tea","Orangina","Eau gazeuse"],dessert:["Tarte au Daim","Tiramisu","Tarte aux pommes","Tarte au citron"]};
const fields=p=>({1:['side','drink'],2:['side','side','drink','drink'],3:['drink'],4:['dessert']}[p.category]||[]);
const transitions={new:['accepted','rejected'],accepted:['ready','rejected'],ready:['done'],done:[],rejected:[]};
const enc=new TextEncoder();
const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),x=>x.toString(16).padStart(2,'0')).join('');
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}});
const deny=(s=400)=>json({error:'Demande refusée'},s);
const eq=(a,b)=>{if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let d=0;for(let i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0};
const admin=(r,e)=>typeof e.ADMIN_TOKEN==='string'&&e.ADMIN_TOKEN.length>=24&&eq(r.headers.get('authorization'),'Bearer '+e.ADMIN_TOKEN);
const parts=d=>Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Paris',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d).map(x=>[x.type,x.value]));
export function slots(now=new Date()){
 const n=parts(now), m=parts(new Date(Math.ceil((now.getTime()+15*60000)/60000)*60000)), min=m.year+'-'+m.month+'-'+m.day+'T'+m.hour+':'+m.minute;
 const out=[];for(let day=0;day<2;day++){const d=new Date(Date.UTC(+n.year,+n.month-1,+n.day+day)).toISOString().slice(0,10);for(const [a,b] of [[660,870],[1080,1380]])for(let t=a;t<=b;t+=5){const x=d+'T'+String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');if(x>=min)out.push(x)}}return out;
}
export function validate(data,now=new Date()){
 if(!data||typeof data!=='object')throw Error('invalid');
 const {name,phone,pickup,note,items}=data;
 if(typeof name!=='string'||!name.trim()||name.trim().length>60||typeof phone!=='string'||!/^\+?[0-9 () .-]{8,24}$/.test(phone)||typeof note!=='string'||note.length>200||!slots(now).includes(pickup)||!Array.isArray(items)||items.length<1||items.length>50)throw Error('invalid');
 let total=0, count=0;
 const clean=items.map(x=>{const p=catalog.get(x?.id);if(!p||!Number.isInteger(x.qty)||x.qty<1||x.qty>20||!Array.isArray(x.opts))throw Error('invalid');const f=fields(p);if(x.opts.length!==f.length||f.some((k,i)=>!choices[k].includes(x.opts[i])))throw Error('invalid');count+=x.qty;total+=p.price*x.qty;return{id:p.id,qty:x.qty,opts:x.opts}});
 if(count>50)throw Error('invalid');
 return {name:name.trim(),phone:phone.trim(),pickup,note:note.trim(),items:clean,total,created:now.toISOString()};
}
async function body(r){
 if(!r.headers.get('content-type')?.startsWith('application/json'))throw Error();
 const text=await r.text();if(enc.encode(text).length>32768)throw Error();return JSON.parse(text);
}
async function limit(r,e,type,max){
 const now=Math.floor(Date.now()/1000), slice=Math.floor(now/60), ip=r.headers.get('CF-Connecting-IP')||'unknown'; 
 const hash=await digest(e.ADMIN_TOKEN+'|'+ip+'|'+type+'|'+slice);
 const x=await e.DB.prepare('INSERT INTO rate_limits(bucket,expires,count) VALUES(?,?,1) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(hash,now+120).first();
 return x?.count<=max;
}
export default {
 async fetch(r,e,ctx){
  try{
   const url=new URL(r.url), p=url.pathname, method=r.method, open=e.OPEN_ORDERS==='true'&&typeof e.ADMIN_TOKEN==='string'&&e.ADMIN_TOKEN.length>=24;
   if(method==='GET'&&(p==='/'||p==='/index.html'))return new Response(HTML,{headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer','x-frame-options':'DENY','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https://croustyroty77.github.io; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'"}});
   if(method==='GET'&&p==='/api/health')return json({open});
   if(method==='POST'&&p==='/api/orders'){
    if(!open)return deny(503);
    if(!(await limit(r,e,'order',8)))return deny(429);
    let order;try{order=validate(await body(r))}catch{return deny()}
    const id='CR-'+crypto.randomUUID().slice(0,8).toUpperCase(), trackingToken=crypto.randomUUID()+crypto.randomUUID(), hash=await digest(trackingToken);
    order.id=id;order.status='new';await e.DB.prepare('INSERT INTO orders(id,token_hash,created,payload,status) VALUES(?,?,?,?,?)').bind(id,hash,Math.floor(Date.now()/1000),JSON.stringify(order),'new').run();
    return json({id,total:order.total,status:'new',trackingToken},201);
   }
   if(method==='GET'&&/^\/api\/status\/CR-[A-F0-9]{8}$/.test(p)){
    if(!e.ADMIN_TOKEN||!(await limit(r,e,'status',60)))return deny(429);
    const token=r.headers.get('X-Order-Token');if(!token||token.length>100)return deny(404);
    const x=await e.DB.prepare('SELECT status,token_hash FROM orders WHERE id=?').bind(p.split('/').pop()).first();
    if(!x||!eq(x.token_hash,await digest(token)))return deny(404);return json({status:x.status});
   }
   if(p==='/api/orders'&&method==='GET'){
    if(!admin(r,e))return deny(401);
    const rows=await e.DB.prepare('SELECT id,payload,status FROM orders WHERE created>? ORDER BY created DESC LIMIT 200').bind(Math.floor(Date.now()/1000)-30*86400).all();
    return json(rows.results.map(x=>({...JSON.parse(x.payload),id:x.id,status:x.status})).reverse());
   }
   if(/^\/api\/orders\/CR-[A-F0-9]{8}$/.test(p)&&method==='PATCH'){
    if(!admin(r,e))return deny(401);let status;try{status=(await body(r)).status}catch{return deny()}
    const id=p.split('/').pop(), current=await e.DB.prepare('SELECT status FROM orders WHERE id=?').bind(id).first();
    if(!current||!transitions[current.status]?.includes(status))return deny(409);
    const result=await e.DB.prepare('UPDATE orders SET status=? WHERE id=? AND status=?').bind(status,id,current.status).run();
    return result.meta.changes===1?json({ok:true}):deny(409);
   }
   return deny(404);
  }catch{return json({error:'Service temporairement indisponible'},503)}
 },
 async scheduled(event,e,ctx){
  const n=Math.floor(Date.now()/1000);ctx.waitUntil(e.DB.batch([
   e.DB.prepare("UPDATE orders SET payload=json_remove(payload,'$.phone','$.name','$.note') WHERE created<? AND (json_type(payload,'$.phone') IS NOT NULL)").bind(n-7*86400),
   e.DB.prepare('DELETE FROM orders WHERE created<?').bind(n-30*86400),
   e.DB.prepare('DELETE FROM rate_limits WHERE expires<?').bind(n)
  ]));
 }
};
