/**
 * Sairam Castalloy — Stock, Bills & Production
 * Cloudflare Worker (single file, no build step)
 *
 * Sections: 1) Page  2) Helpers/validation  3) API routes
 * Data: Cloudflare KV binding DATA, key "state" (+ "backup:YYYY-MM-DD").
 *
 * Upgrades: per-record version-checked saves (no whole-state overwrite),
 * offline queue (client), per-employee PINs + login record, edit/undo/trash/
 * activity log, validation, payment ledger, purchase due alerts, party
 * outstanding, daily WhatsApp-ready summary, fixed employee/grade lists,
 * bill date + GST summary, section CSV/PDF, automatic dated backups,
 * admin-managed production parts list (dropdown for employees).
 * Access: Admin PIN = everything. Employee PIN = add inward/outward +
 * production, view stock. No bills/rates, no edit/delete (server-enforced).
 */

// ---------------------------------------------------------------------------
// 1. PAGE
// ---------------------------------------------------------------------------
const HTML = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<meta name="color-scheme" content="light only">
<title>Sairam Castalloy</title>
<link rel="manifest" href="/manifest.json">
<link rel="icon" href="/icon.svg">
<style>
:root{color-scheme:light only;
  --bg:#f6f6f4; --card:#fff; --ink:#1a1a1a; --muted:#737373; --line:#e7e5e0;
  --accent:#e4570b; --accent-soft:#fff1e8; --green:#15803d; --green-soft:#eaf7ee;
  --red:#dc2626; --red-soft:#fdecec; --amber:#b45309; --amber-soft:#fef6e0;
  --radius:16px; --shadow:0 1px 2px rgba(0,0,0,.04),0 4px 16px rgba(0,0,0,.04);
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{background:var(--bg)}body{margin:0;min-height:100vh;background:var(--bg);color:var(--ink);
  font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,system-ui,sans-serif;
  font-size:15px;line-height:1.45}
header{position:sticky;top:0;z-index:10;background:rgba(255,255,255,.92);
  backdrop-filter:blur(8px);border-bottom:1px solid var(--line)}
.bar{max-width:860px;margin:auto;padding:12px 16px;display:flex;align-items:center;gap:10px}
.logo{width:34px;height:34px;border-radius:10px;background:var(--ink);color:#fff;
  display:grid;place-items:center;font-weight:700;font-size:15px}
.bar h1{font-size:16px;margin:0;line-height:1.15}
.bar small{color:var(--muted);font-size:12px}
.bar .sp{flex:1}
main{max-width:860px;margin:auto;padding:16px 16px 96px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);
  box-shadow:var(--shadow);padding:16px;margin:0 0 14px}
.card h2{font-size:15px;margin:0 0 12px}
.card h3{font-size:13px;margin:18px 0 8px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(min-width:640px){.grid{grid-template-columns:repeat(4,1fr)}}
.stat{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);
  box-shadow:var(--shadow);padding:14px}
.stat .n{font-size:22px;font-weight:700;letter-spacing:-.02em}
.stat .l{color:var(--muted);font-size:12px;margin-top:2px}
label{display:block;font-size:12px;color:var(--muted);margin:10px 0 4px}
input,select,textarea{width:100%;padding:11px 12px;border:1px solid var(--line);
  border-radius:12px;background:#fff;color:var(--ink);font:inherit;font-size:15px}
input:focus,select:focus{outline:2px solid var(--accent-soft);border-color:var(--accent)}
input[readonly]{background:#f3f2ef;color:var(--muted)}
.row{display:flex;gap:10px}.row>*{flex:1}
button{font:inherit;font-weight:600;border:0;border-radius:12px;padding:11px 16px;
  background:var(--ink);color:#fff;cursor:pointer}
button:active{transform:scale(.98)}
button.primary{background:var(--accent)}
button.ghost{background:#fff;color:var(--ink);border:1px solid var(--line)}
button.small{padding:7px 12px;font-size:13px;border-radius:10px}
button.danger{background:var(--red-soft);color:var(--red)}
button.wide{width:100%;margin-top:14px}
.seg{display:flex;background:#efeeea;border-radius:12px;padding:4px;gap:4px}
.seg button{flex:1;background:transparent;color:var(--muted);padding:9px}
.seg button.on{background:#fff;color:var(--ink);box-shadow:var(--shadow)}
.chips{display:flex;gap:8px;overflow-x:auto;padding:2px 0 10px;scrollbar-width:none}
.chip{white-space:nowrap;padding:7px 13px;border-radius:999px;border:1px solid var(--line);
  background:#fff;color:var(--muted);font-weight:600;font-size:13px}
.chip.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.item{display:flex;gap:12px;align-items:center;padding:12px 0;border-bottom:1px solid var(--line)}
.item:last-child{border-bottom:0;padding-bottom:2px}
.item .grow{flex:1;min-width:0}
.item .t{font-weight:600}
.item .s{color:var(--muted);font-size:13px}
.badge{display:inline-block;padding:2px 9px;border-radius:999px;font-size:12px;font-weight:700}
.b-in{background:var(--green-soft);color:var(--green)}
.b-out{background:var(--accent-soft);color:var(--accent)}
.b-red{background:var(--red-soft);color:var(--red)}
.b-amber{background:var(--amber-soft);color:var(--amber)}
.b-grey{background:#efeeea;color:var(--muted)}
.amt{font-weight:700;white-space:nowrap}
.alert{display:flex;gap:10px;padding:12px;border-radius:12px;margin-bottom:10px;font-size:14px}
.alert.red{background:var(--red-soft)} .alert.amber{background:var(--amber-soft)}
.empty{color:var(--muted);text-align:center;padding:22px 0}
details{margin-top:6px} summary{color:var(--accent);font-weight:600;font-size:13px;cursor:pointer}
nav{position:fixed;left:0;right:0;bottom:0;z-index:10;background:rgba(255,255,255,.95);
  backdrop-filter:blur(8px);border-top:1px solid var(--line);
  padding-bottom:env(safe-area-inset-bottom)}
nav .in{max-width:860px;margin:auto;display:flex}
nav button{flex:1;background:none;color:var(--muted);border-radius:0;padding:9px 2px 7px;
  font-size:11px;font-weight:600}
nav button .ic{display:block;font-size:19px;line-height:1.2}
nav button.on{color:var(--accent)}
.login{max-width:380px;margin:8vh auto 0}
.login .logo{width:52px;height:52px;border-radius:16px;font-size:22px;margin-bottom:14px}
.pin{font-size:26px;letter-spacing:.35em;text-align:center;padding:14px}
#toast{position:fixed;left:50%;bottom:92px;transform:translateX(-50%) translateY(20px);
  background:var(--ink);color:#fff;padding:11px 18px;border-radius:999px;font-weight:600;
  opacity:0;pointer-events:none;transition:.25s;z-index:20;max-width:90vw;text-align:center}
#toast.show{opacity:1;transform:translateX(-50%)}
table{width:100%;border-collapse:collapse;font-size:14px}
th{text-align:left;color:var(--muted);font-size:12px;text-transform:uppercase;letter-spacing:.04em}
td,th{padding:8px 6px;border-bottom:1px solid var(--line)}
@media print{
  body{background:#fff} header,nav,.noprint,#toast{display:none!important}
  main{padding:0;max-width:none} .card{box-shadow:none;border:0;padding:0}
}
</style></head>
<body>
<header><div class="bar">
  <div class="logo">S</div>
  <div><h1>Sairam Castalloy</h1><small id="sub">Stock · Bills · Production</small></div>
  <div class="sp"></div><span id="lockBtn"></span>
</div></header>
<main id="app"><div class="card" id="boot" style="text-align:center;padding:36px 16px">
<h2>Loading…</h2><p style="color:var(--muted);margin:0">Sairam Castalloy app khul raha hai, ek second.</p></div></main>
<script>
window.__bootError=function(msg){var a=document.getElementById("app");if(!a)return;
a.innerHTML='<div class="card" style="text-align:center;padding:32px 16px"><h2>App load nahi hua</h2>'+
'<p style="color:var(--muted)">'+(msg||"Internet check karke dobara try karo.")+'</p>'+
'<button class="primary wide" onclick="location.reload()">Reload karo</button></div>'};
window.__bootTimer=setTimeout(function(){
if(document.getElementById("boot"))window.__bootError("Load hone mein time lag raha hai. Internet check karke reload karo.")},12000);
window.addEventListener("error",function(){
if(document.getElementById("boot"))window.__bootError("Kuch gadbad ho gayi. Reload karo, data safe hai.")});
</script>
<div id="toast"></div>
<script>
"use strict";
// ----- tiny helpers ---------------------------------------------------------
var storeGet=function(k){try{return localStorage.getItem(k)}catch(e){return null}};
var storeSet=function(k,v){try{localStorage.setItem(k,v)}catch(e){}};
var storeDel=function(k){try{localStorage.removeItem(k)}catch(e){}};
var S=null, role=null, actor="", tab="home", token=storeGet("token")||"";
var editing=null, payFor=null; // {kind,id,rev,record} / bill id
var F={q:"",type:"all",grade:"all",bill:"all",shift:"all",pdate:"",from:"",to:"",rtype:"all"};
var GRADES=["LM2","LM4","LM5","LM6","LM9","LM13","LM16","LM20","LM24","LM25","LM27",
  "ADC12","AC2B","AC4B","A356","A380","Other"];
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){
  return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var today=function(){var d=new Date();return d.getFullYear()+"-"+
  String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
var inr=function(n){return "₹"+Number(n||0).toLocaleString("en-IN")};
var kg=function(n){return Number(n||0).toLocaleString("en-IN")+" kg"};
var uid=function(){return "r"+Date.now().toString(36)+Math.random().toString(36).slice(2,9)};
var normGrade=function(g){return String(g||"").toUpperCase().replace(/[^A-Z0-9]/g,"")};
function toast(m){var t=$("toast");t.textContent=m;t.className="show";
  setTimeout(function(){t.className=""},3000)}
async function api(path,method,body){
  var r,ctl=null,timer=null;
  try{if(window.AbortController){ctl=new AbortController();
      timer=setTimeout(function(){ctl.abort()},10000)}
    r=await fetch(path,{method:method||"GET",
    headers:{"content-type":"application/json","x-token":token},
    signal:ctl?ctl.signal:undefined,
    body:body?JSON.stringify(body):undefined});}
  catch(e){var er=new Error("No internet connection");er.offline=true;throw er}
  finally{if(timer)clearTimeout(timer)}
  var j=await r.json().catch(function(){return{}});
  if(r.status===401&&path!=="/api/login"&&path!=="/api/setup"){
    clearSession();loginView("Session expired. Please login again.");
    throw new Error("Session expired. Please login again.");
  }
  if(!r.ok)throw new Error(j.error||"Something went wrong");
  return j;
}
function clearSession(){
  token="";role=null;actor="";S=null;tab="home";editing=null;payFor=null;
  F={q:"",type:"all",grade:"all",bill:"all",shift:"all",pdate:"",from:"",to:"",rtype:"all"};
  storeDel("token");
}
// ----- offline queue ----------------------------------------------------------
var queue=[];try{queue=JSON.parse(storeGet("opQueue")||"[]")}catch(e){queue=[]}
function saveQueue(){storeSet("opQueue",JSON.stringify(queue))}
async function mutate(op,msg){
  try{await api("/api/record","POST",op);await load();if(msg)toast(msg);return true}
  catch(e){
    if(e.offline){queue.push(op);saveQueue();
      toast("Offline — saved in queue ("+queue.length+"), will sync automatically");
      render();return false}
    toast(e.message);load();return false;
  }
}
var syncing=false;
async function syncQueue(){
  if(syncing||!queue.length||!token)return;syncing=true;
  var done=0;
  while(queue.length){
    try{await api("/api/record","POST",queue[0]);queue.shift();done++}
    catch(e){if(e.offline)break;
      queue.shift();toast("Queued entry rejected: "+e.message)}
    saveQueue();
  }
  syncing=false;
  if(done){toast(done+" offline entr"+(done===1?"y":"ies")+" synced");load()}
  else render();
}
window.addEventListener("online",function(){syncQueue()});

// ----- derived data ---------------------------------------------------------
function stockRows(){
  var m={};
  S.entries.forEach(function(e){
    var k=e.material.toLowerCase()+"|"+normGrade(e.grade);
    if(!m[k])m[k]={material:e.material,grade:normGrade(e.grade)||"Grade not set",qty:0};
    m[k].qty+=(e.type==="inward"?1:-1)*(+e.qty||0);
  });
  return Object.values(m).sort(function(a,b){return a.grade.localeCompare(b.grade)});
}
function stockOf(material,grade,excludeId){
  return S.entries.filter(function(e){return e.id!==excludeId&&
    e.material.toLowerCase()===String(material).trim().toLowerCase()&&
    normGrade(e.grade)===normGrade(grade)})
    .reduce(function(a,e){return a+(e.type==="inward"?1:-1)*(+e.qty||0)},0);
}
function lowLimit(){return (S.settings&&+S.settings.lowStock)||100}
function paidOf(b){return (b.payments&&b.payments.length)
  ?b.payments.reduce(function(a,p){return a+(+p.amount||0)},0):(+b.paid||0)}
function pending(b){return Math.max(0,(+b.amount||0)-paidOf(b))}
function gstOf(b){var r=+b.gstRate||0;return r?Math.round((+b.amount)*r/(100+r)):0}
function dueSoon(d){var x=new Date();x.setDate(x.getDate()+7);
  return d<=x.toISOString().slice(0,10)}
function alerts(){
  var out=[],t=today();
  stockRows().forEach(function(r){if(r.qty<lowLimit())
    out.push({cls:"amber",text:"Low stock — "+r.material+" ("+r.grade+"): "+kg(r.qty)+". Order material."})});
  if(role==="admin")S.bills.filter(function(b){return pending(b)>0&&dueSoon(b.due)})
    .sort(function(a,b){return String(a.due).localeCompare(String(b.due))})
    .forEach(function(b){
      var over=b.due<t,sale=b.type==="sale";
      out.push({cls:over?"red":"amber",text:(sale?"Sale payment ":"Purchase payment ")+
        (over?"OVERDUE":"due "+b.due)+" — "+b.party+": "+inr(pending(b))+
        " pending (Bill "+b.bill+")"})});
  return out;
}
function prodOn(date,shift){
  return S.production.filter(function(p){return p.date===date&&(!shift||p.shift===shift)})
    .reduce(function(a,p){return{ok:a.ok+(+p.ok||0),rej:a.rej+(+p.reject||0)}},{ok:0,rej:0});
}
function dailySummary(){
  var t=today(),d=prodOn(t,"day"),n=prodOn(t,"night");
  var inw=S.entries.filter(function(e){return e.date===t&&e.type==="inward"})
    .reduce(function(a,e){return a+(+e.qty||0)},0);
  var out=S.entries.filter(function(e){return e.date===t&&e.type==="outward"})
    .reduce(function(a,e){return a+(+e.qty||0)},0);
  var lines=["Sairam Castalloy — Daily Summary "+t,
    "Production: Day "+d.ok+" OK / "+d.rej+" rej · Night "+n.ok+" OK / "+n.rej+" rej",
    "Material: Inward "+kg(inw)+" · Outward "+kg(out)];
  if(role==="admin"){
    var recv=0,paidOut=0;
    S.bills.forEach(function(b){(b.payments||[]).forEach(function(p){
      if(p.date===t){if(b.type==="sale")recv+=+p.amount||0;else paidOut+=+p.amount||0}})});
    var over=S.bills.filter(function(b){return pending(b)>0&&b.due<t});
    lines.push("Payments today: Received "+inr(recv)+" · Paid "+inr(paidOut));
    lines.push("Overdue bills: "+over.length+" ("+
      inr(over.reduce(function(a,b){return a+pending(b)},0))+")");
  }
  var low=stockRows().filter(function(r){return r.qty<lowLimit()});
  lines.push("Low stock items: "+low.length+
    (low.length?" — "+low.map(function(r){return r.grade+" "+kg(r.qty)}).join(", "):""));
  return lines.join("\\n");
}
async function copySummary(){
  var text=dailySummary();
  try{await navigator.clipboard.writeText(text);
    toast("Summary copied — paste in WhatsApp")}
  catch(e){prompt("Copy this summary:",text)}
}

// ----- login ----------------------------------------------------------------
function loginView(msg){
  $("sub").textContent="Stock · Bills · Production";$("lockBtn").innerHTML="";
  $("app").innerHTML='<div class="login"><div class="logo">S</div>'+
  '<h2 style="margin:0 0 4px">Welcome back</h2>'+
  '<p style="color:var(--muted);margin:0 0 18px">Enter your PIN to continue. No ID needed.</p>'+
  '<div class="seg" id="roleSeg"><button data-r="admin" class="on">Admin</button>'+
  '<button data-r="employee">Employee</button></div>'+
  '<label>PIN</label><input id="pin" class="pin" type="password" inputmode="numeric" '+
  'autocomplete="off" placeholder="••••" onkeydown="if(event.key===\\'Enter\\')doLogin()">'+
  '<button class="primary wide" id="loginBtn" onclick="doLogin()">Login</button>'+
  '<button class="ghost wide" onclick="setup()">Set Admin PIN (first time only)</button>'+
  '<p id="msg" style="color:var(--red)">'+esc(msg||"")+'</p></div>';
  window._loginRole="admin";
  document.querySelectorAll("#roleSeg button").forEach(function(b){
    b.onclick=function(){window._loginRole=b.dataset.r;
      document.querySelectorAll("#roleSeg button").forEach(function(x){
        x.classList.toggle("on",x===b)})}});
  setTimeout(function(){$("pin").focus()},50);
}
async function setup(){
  try{await api("/api/setup","POST",{pin:$("pin").value});
    toast("Admin PIN set — now login");}
  catch(e){$("msg").textContent=e.message}
}
async function doLogin(){
  var pin=$("pin").value.trim();
  if(!pin){$("msg").textContent="Enter your PIN";return}
  var btn=$("loginBtn");btn.disabled=true;btn.textContent="Checking…";
  try{var j=await api("/api/login","POST",{role:window._loginRole,pin:pin});
    token=j.token;storeSet("token",token);tab="home";
    history.replaceState(null,"","/");await load();}
  catch(e){$("msg").textContent=e.message;$("pin").value="";$("pin").focus()}
  finally{var b=$("loginBtn");if(b){b.disabled=false;b.textContent="Login"}}
}
async function lock(){
  if(!confirm("Logout? You will need your PIN to login again."))return;
  try{await fetch("/api/logout",{method:"POST",
    headers:{"content-type":"application/json","x-token":token},body:"{}"})}catch(e){}
  clearSession();history.replaceState(null,"","/");
  loginView("Logged out successfully.");toast("Logged out");
}
function errorView(msg){
  $("app").innerHTML='<div class="card" style="text-align:center;padding:32px 16px">'+
  '<h2>App load nahi hua</h2><p style="color:var(--muted)">'+esc(msg)+'</p>'+
  '<button class="primary wide" onclick="load()">Dobara try karo</button>'+
  '<button class="ghost wide" onclick="clearSession();loginView()">Login page par jao</button></div>';
}
async function load(){
  if(!token){loginView();return}
  if(!S)$("app").innerHTML='<div class="card" id="boot" style="text-align:center;padding:36px 16px">'+
    '<h2>Loading…</h2><p style="color:var(--muted);margin:0">Data aa raha hai, ek second.</p></div>';
  try{var j=await api("/api/state");S=j.state||{};role=j.role;actor=j.actor||role;
    ["entries","bills","production","employees","parts","trash","activity","logins","backups"]
      .forEach(function(k){if(!Array.isArray(S[k]))S[k]=[]});
    S.settings=S.settings||{};render();syncQueue();}
  catch(e){
    if(!token)return; // 401 already sent us to the login screen
    if(S){toast(e.offline?"Offline — purana data dikha raha hu, sync baad mein hoga":e.message);render()}
    else errorView(e.offline?"Internet nahi mil raha. Connection check karke dobara try karo.":e.message);
  }
}

// ----- shell ----------------------------------------------------------------
var TABS=[["home","⌂","Home"],["stock","▦","Stock"],["entries","⇅","In / Out"],
  ["bills","₹","Bills"],["production","⚙","Production"],["report","⎙","Report"]];
function render(){
  if(!S)return;
  $("sub").textContent=(role==="admin"?"Admin":actor)+" · "+today()+
    (queue.length?" · "+queue.length+" offline pending":"");
  $("lockBtn").innerHTML='<button class="ghost small" onclick="lock()">Logout</button>';
  var tabs=TABS.filter(function(t){return role==="admin"||t[0]!=="bills"});
  var views={home:vHome,stock:vStock,entries:vEntries,bills:vBills,
    production:vProduction,report:vReport};
  var bodyHtml;
  try{bodyHtml=views[tab]()}
  catch(e){errorView("Page dikhane mein gadbad ho gayi. Dobara try karo.");return}
  $("app").innerHTML=bodyHtml+ '<nav><div class="in">'+tabs.map(function(t){
    return '<button class="'+(tab===t[0]?"on":"")+'" onclick="go(\\''+t[0]+'\\')">'+
      '<span class="ic">'+t[1]+'</span>'+t[2]+'</button>'}).join("")+'</div></nav>';
  wireSeg("eSeg","_etype");wireSeg("bSeg","_btype");wireSeg("pSeg","_shift");
  ["e-date","p-date","b-date","pay-date"].forEach(function(id){
    if($(id)&&!$(id).value)$(id).value=today()});
  if($("b-due")&&!$("b-due").value){
    var d=new Date();d.setDate(d.getDate()+30);$("b-due").value=d.toISOString().slice(0,10)}
}
function wireSeg(id,key){
  var box=$(id);if(!box)return;
  var btns=box.querySelectorAll("button");
  if(!btns.length)return;
  if(!window[key])window[key]=btns[0].dataset.t;
  btns.forEach(function(b){
    b.classList.toggle("on",b.dataset.t===window[key]);
    b.onclick=function(){window[key]=b.dataset.t;
      btns.forEach(function(x){x.classList.toggle("on",x===b)})};
  });
}
function go(t){tab=t;F.q="";editing=null;payFor=null;render();window.scrollTo(0,0)}
function searchBox(ph){return '<input id="searchBox" placeholder="'+ph+'" value="'+esc(F.q)+
  '" oninput="F.q=this.value;renderKeep(this)">'}
function renderKeep(el){var pos=el.selectionStart;render();
  var n=$("searchBox");if(n){n.focus();n.setSelectionRange(pos,pos)}}
function match(q){return !F.q||String(q).toLowerCase().indexOf(F.q.toLowerCase())>-1}
function editBtns(kind,rec){
  if(role!=="admin")return "";
  return '<button class="ghost small" onclick="startEdit(\\''+kind+'\\',\\''+rec.id+'\\')">Edit</button>'+
    '<button class="danger small" onclick="delRec(\\''+kind+'\\',\\''+rec.id+'\\','+(rec.rev||1)+')">✕</button>';
}
function startEdit(kind,id){
  var rec=S[kind].find(function(r){return r.id===id});if(!rec)return;
  editing={kind:kind,id:id,rev:rec.rev||1,record:rec};
  if(kind==="entries"){window._etype=rec.type;tab="entries"}
  if(kind==="bills"){window._btype=rec.type;tab="bills"}
  if(kind==="production"){window._shift=rec.shift;tab="production"}
  render();window.scrollTo(0,0);
}
function cancelEdit(){editing=null;render()}
async function delRec(kind,id,rev){
  if(!confirm("Delete this record? It will go to Trash (undo possible)."))return;
  await mutate({kind:kind,op:"delete",id:id,baseRev:rev},"Moved to Trash — undo in Report tab");
}
function ed(kind,field,def){
  return editing&&editing.kind===kind?esc(editing.record[field]==null?"":editing.record[field]):(def||"");
}
function editBar(kind){
  return editing&&editing.kind===kind
    ?'<div class="alert amber">Editing record. <button class="ghost small" onclick="cancelEdit()">Cancel edit</button></div>':"";
}

// ----- Home / dashboard -----------------------------------------------------
function vHome(){
  var rows=stockRows(),total=rows.reduce(function(a,r){return a+r.qty},0);
  var day=prodOn(today(),"day"),night=prodOn(today(),"night");
  var recv=role==="admin"?S.bills.filter(function(b){return b.type==="sale"})
    .reduce(function(a,b){return a+pending(b)},0):0;
  var al=alerts();
  var h='<div class="grid">'+
    stat(kg(total),"Total stock")+
    stat(rows.length,"Material grades")+
    stat(day.ok+" / "+night.ok,"Today OK · Day / Night")+
    (role==="admin"?stat(inr(recv),"Sale payment pending")
                   :stat(day.rej+night.rej,"Today rejects"))+
    '</div><div style="height:14px"></div>';
  if(queue.length)h+='<div class="card"><h2>⏳ Offline queue ('+queue.length+')</h2>'+
    queue.map(function(op){var r=op.record||{};
      return '<div class="item"><div class="grow"><div class="t">'+esc(op.kind)+' · '+esc(op.op)+'</div>'+
      '<div class="s">'+esc(r.material||r.party||r.part||"")+' '+esc(r.qty||r.amount||r.ok||"")+'</div></div></div>'}).join("")+
    '<button class="primary wide" onclick="syncQueue()">Sync now</button></div>';
  h+='<div class="card"><h2>Daily summary</h2><p style="white-space:pre-line;margin:0 0 12px">'+
    esc(dailySummary())+'</p>'+
    '<button class="ghost" onclick="copySummary()">📋 Copy for WhatsApp</button></div>';
  h+='<div class="card"><h2>Alerts</h2>'+(al.length?al.map(function(a){
    return '<div class="alert '+a.cls+'">'+esc(a.text)+'</div>'}).join("")
    :'<p class="empty">All good. No alerts.</p>')+'</div>';
  h+='<div class="card"><h2>Stock by grade</h2>'+(rows.length?rows.map(function(r){
    return '<div class="item"><div class="grow"><div class="t">'+esc(r.material)+'</div>'+
      '<div class="s">Grade '+esc(r.grade)+'</div></div>'+
      (r.qty<lowLimit()?'<span class="badge b-amber">Low</span>':"")+
      '<span class="amt">'+kg(r.qty)+'</span></div>'}).join("")
    :'<p class="empty">No stock yet. Add an inward entry.</p>')+'</div>';
  h+='<div class="row noprint"><button class="primary" onclick="go(\\'entries\\')">+ Inward / Outward</button>'+
     '<button onclick="go(\\'production\\')">+ Production</button></div>';
  return h;
}
function stat(n,l){return '<div class="stat"><div class="n">'+esc(n)+'</div><div class="l">'+l+'</div></div>'}

// ----- Stock ----------------------------------------------------------------
function vStock(){
  var rows=stockRows();
  var grades=["all"].concat(rows.map(function(r){return r.grade})
    .filter(function(g,i,a){return a.indexOf(g)===i}));
  var list=rows.filter(function(r){
    return (F.grade==="all"||r.grade===F.grade)&&match(r.material+" "+r.grade)});
  return '<div class="card"><h2>Grade-wise stock</h2>'+searchBox("Search material or grade…")+
    '<div class="chips" style="margin-top:10px">'+grades.map(function(g){
      return '<button class="chip '+(F.grade===g?"on":"")+'" onclick="F.grade=\\''+
        esc(g)+'\\';render()">'+(g==="all"?"All grades":esc(g))+'</button>'}).join("")+'</div>'+
    (list.length?'<table><tr><th>Material</th><th>Grade</th><th style="text-align:right">Stock</th></tr>'+
      list.map(function(r){return '<tr><td>'+esc(r.material)+'</td><td>'+esc(r.grade)+
        (r.qty<lowLimit()?' <span class="badge b-amber">Low</span>':"")+
        '</td><td style="text-align:right"><b>'+kg(r.qty)+'</b></td></tr>'}).join("")+'</table>'
      :'<p class="empty">Nothing found.</p>')+'</div>';
}

// ----- Inward / Outward -----------------------------------------------------
function gradeOptions(sel){
  var all=GRADES.slice();
  S.entries.forEach(function(e){var g=normGrade(e.grade);
    if(g&&all.indexOf(g)<0)all.unshift(g)});
  return all.map(function(g){return '<option value="'+g+'"'+
    (normGrade(sel)===g?" selected":"")+'>'+g+'</option>'}).join("");
}
function vEntries(){
  var list=S.entries.slice().reverse().filter(function(e){
    return (F.type==="all"||e.type===F.type)&&
      match(e.material+" "+e.grade+" "+e.party+" "+e.date)});
  var mats=[...new Set(S.entries.map(function(e){return e.material}).filter(Boolean))];
  return '<div class="card"><h2>'+(editing&&editing.kind==="entries"?"Edit entry":"Add entry")+'</h2>'+
    editBar("entries")+
    '<div class="seg" id="eSeg"><button data-t="inward">↓ Inward (received)</button>'+
    '<button data-t="outward">↑ Outward (sent)</button></div>'+
    '<label>Material</label><input id="e-mat" list="mats" placeholder="e.g. Aluminium Alloy" value="'+ed("entries","material")+'">'+
    '<datalist id="mats">'+mats.map(function(m){return '<option value="'+esc(m)+'">'}).join("")+'</datalist>'+
    '<div class="row"><div><label>Grade (fixed list)</label><select id="e-grade">'+
    gradeOptions(editing&&editing.kind==="entries"?editing.record.grade:"LM6")+'</select></div>'+
    '<div><label>Quantity (kg)</label><input id="e-qty" type="number" inputmode="decimal" placeholder="0" value="'+ed("entries","qty")+'"></div></div>'+
    '<div id="e-grade-other" style="display:none"><label>Other grade name</label>'+
    '<input id="e-grade-custom" placeholder="e.g. LM30"></div>'+
    '<div class="row"><div><label>Party / Supplier</label><input id="e-party" placeholder="Name" value="'+ed("entries","party")+'"></div>'+
    '<div><label>Date</label><input id="e-date" type="date" value="'+ed("entries","date")+'"></div></div>'+
    (role==="admin"?'<label>Rate per kg (₹, admin only)</label><input id="e-rate" type="number" inputmode="decimal" placeholder="0" value="'+ed("entries","rate")+'">':"")+
    '<button class="primary wide" onclick="addEntry()">'+
    (editing&&editing.kind==="entries"?"Update entry":"Save entry")+'</button></div>'+
    '<div class="card"><h2>History</h2>'+searchBox("Search material, grade, party…")+
    '<div class="chips" style="margin-top:10px">'+["all","inward","outward"].map(function(t){
      return '<button class="chip '+(F.type===t?"on":"")+'" onclick="F.type=\\''+t+'\\';render()">'+
        (t==="all"?"All":t)+'</button>'}).join("")+'</div>'+
    (list.length?list.map(function(e){
      return '<div class="item"><span class="badge '+(e.type==="inward"?"b-in":"b-out")+'">'+
        e.type+'</span><div class="grow"><div class="t">'+esc(e.material)+' · '+esc(normGrade(e.grade)||"-")+'</div>'+
        '<div class="s">'+esc(e.date)+' · '+esc(e.party||"-")+
        (role==="admin"&&e.rate?' · '+inr(e.rate)+'/kg':"")+
        (e.createdBy?' · by '+esc(e.createdBy):"")+'</div></div>'+
        '<span class="amt">'+(e.type==="inward"?"+":"−")+kg(e.qty)+'</span>'+
        editBtns("entries",e)+'</div>'}).join(""):'<p class="empty">No entries.</p>')+'</div>';
}
function addEntry(){
  var qty=+$("e-qty").value,mat=$("e-mat").value.trim();
  var grade=$("e-grade").value;
  if(grade==="Other"){grade=normGrade(prompt("Enter grade name (e.g. LM30):")||"");
    if(!grade)return toast("Grade is required")}
  if(!mat||!(qty>0))return toast("Material and quantity (more than 0) are required");
  var type=window._etype||"inward";
  if(type==="outward"){
    var avail=stockOf(mat,grade,editing&&editing.kind==="entries"?editing.id:null);
    if(qty>avail)return toast("Not enough stock: only "+kg(avail)+" available for "+grade);
  }
  var rec={id:editing&&editing.kind==="entries"?editing.id:uid(),type:type,
    material:mat,grade:normGrade(grade),qty:qty,party:$("e-party").value.trim(),
    rate:role==="admin"?+($("e-rate").value||0):null,date:$("e-date").value||today()};
  var op=editing&&editing.kind==="entries"
    ?{kind:"entries",op:"update",id:editing.id,baseRev:editing.rev,record:rec}
    :{kind:"entries",op:"create",record:rec};
  editing=null;mutate(op,"Entry saved");
}


// ----- Bills (admin) --------------------------------------------------------
function vBills(){
  var t=today();
  var recv=S.bills.filter(function(b){return b.type==="sale"})
    .reduce(function(a,b){return a+pending(b)},0);
  var pay=S.bills.filter(function(b){return b.type==="purchase"})
    .reduce(function(a,b){return a+pending(b)},0);
  var parties={};
  S.bills.forEach(function(b){var p=pending(b);if(!p)return;
    if(!parties[b.party])parties[b.party]={recv:0,pay:0};
    if(b.type==="sale")parties[b.party].recv+=p;else parties[b.party].pay+=p});
  var list=S.bills.slice().reverse().filter(function(b){
    return (F.bill==="all"||b.type===F.bill||(F.bill==="pending"&&pending(b)>0))&&
      match(b.party+" "+b.bill)});
  var h='<div class="grid" style="grid-template-columns:1fr 1fr">'+
    stat(inr(recv),"To receive (sale)")+stat(inr(pay),"To pay (purchase)")+'</div>'+
    '<div style="height:14px"></div>';
  h+='<div class="card"><h2>'+(editing&&editing.kind==="bills"?"Edit bill":"Add bill")+'</h2>'+
    editBar("bills")+
    '<div class="seg" id="bSeg"><button data-t="sale">Sale</button>'+
    '<button data-t="purchase">Purchase</button></div>'+
    '<div class="row"><div><label>Party</label><input id="b-party" placeholder="Name" value="'+ed("bills","party")+'"></div>'+
    '<div><label>Bill no.</label><input id="b-no" placeholder="001" value="'+ed("bills","bill")+'"></div></div>'+
    '<div class="row"><div><label>Bill date</label><input id="b-date" type="date" value="'+ed("bills","date")+'"></div>'+
    '<div><label>GST rate</label><select id="b-gst">'+[0,5,12,18,28].map(function(r){
      var sel=editing&&editing.kind==="bills"&&+(editing.record.gstRate||0)===r;
      return '<option value="'+r+'"'+(sel?" selected":"")+'>'+r+'%</option>'}).join("")+'</select></div></div>'+
    '<div class="row"><div><label>Total amount incl. GST (₹)</label><input id="b-amt" type="number" inputmode="decimal" value="'+ed("bills","amount")+'"></div>'+
    '<div><label>Already paid (₹)</label><input id="b-paid" type="number" inputmode="decimal" placeholder="0" value="'+
    (editing&&editing.kind==="bills"?paidOf(editing.record):"")+'"></div></div>'+
    '<label>Payment due date</label><input id="b-due" type="date" value="'+ed("bills","due")+'">'+
    '<div class="chips" style="margin-top:8px">'+[15,30,45,60].map(function(d){
      return '<button class="chip" onclick="dueIn('+d+')">'+d+' days</button>'}).join("")+'</div>'+
    '<button class="primary wide" onclick="addBill()">'+
    (editing&&editing.kind==="bills"?"Update bill":"Save bill")+'</button></div>';
  if(payFor){
    var pb=S.bills.find(function(b){return b.id===payFor});
    if(pb)h+='<div class="card"><h2>Record payment — '+esc(pb.party)+'</h2>'+
      '<p style="color:var(--muted);margin-top:-6px">Bill '+esc(pb.bill)+' · Pending '+inr(pending(pb))+'</p>'+
      '<div class="row"><div><label>Amount (₹)</label><input id="pay-amt" type="number" inputmode="decimal"></div>'+
      '<div><label>Mode</label><select id="pay-mode"><option value="bank">Bank</option>'+
      '<option value="upi">UPI</option><option value="cash">Cash</option>'+
      '<option value="cheque">Cheque</option></select></div></div>'+
      '<div class="row"><div><label>Date</label><input id="pay-date" type="date"></div>'+
      '<div><label>Note</label><input id="pay-note" placeholder="Optional"></div></div>'+
      '<div class="row" style="margin-top:14px"><button class="primary" onclick="savePayment()">Save payment</button>'+
      '<button class="ghost" onclick="payFor=null;render()">Cancel</button></div></div>';
  }
  if(Object.keys(parties).length)h+='<div class="card"><h2>Party-wise outstanding</h2>'+
    Object.keys(parties).sort().map(function(name){var p=parties[name];
      return '<div class="item"><div class="grow"><div class="t">'+esc(name)+'</div>'+
        '<div class="s">'+(p.recv?"To receive "+inr(p.recv):"")+
        (p.recv&&p.pay?" · ":"")+(p.pay?"To pay "+inr(p.pay):"")+'</div></div>'+
        '<span class="amt">'+inr(p.recv-p.pay)+'</span></div>'}).join("")+'</div>';
  h+='<div class="card"><h2>Bills</h2>'+searchBox("Search party or bill no.…")+
    '<div class="chips" style="margin-top:10px">'+
    [["all","All"],["sale","Sale"],["purchase","Purchase"],["pending","Pending only"]]
      .map(function(x){return '<button class="chip '+(F.bill===x[0]?"on":"")+
        '" onclick="F.bill=\\''+x[0]+'\\';render()">'+x[1]+'</button>'}).join("")+'</div>'+
    (list.length?list.map(function(b){var p=pending(b),over=p>0&&b.due<t;
      return '<div class="item"><div class="grow"><div class="t">'+esc(b.party)+
        ' <span class="badge b-grey">'+b.type+'</span> '+
        (p===0?'<span class="badge b-in">Paid</span>':
          over?'<span class="badge b-red">Overdue</span>':
               '<span class="badge b-amber">Due '+esc(b.due)+'</span>')+'</div>'+
        '<div class="s">Bill '+esc(b.bill)+' · '+esc(b.date||"")+' · Total '+inr(b.amount)+
        ' (GST '+inr(gstOf(b))+') · Paid '+inr(paidOf(b))+'</div>'+
        ((b.payments||[]).length?'<details><summary>Payment history ('+b.payments.length+')</summary>'+
          b.payments.map(function(pm){return '<div class="s">'+esc(pm.date)+' · '+inr(pm.amount)+
            ' · '+esc(pm.mode)+(pm.note?' · '+esc(pm.note):"")+
            (pm.by?' · by '+esc(pm.by):"")+'</div>'}).join("")+'</details>':"")+
        '</div>'+
        '<div style="text-align:right"><div class="amt">'+inr(p)+'</div>'+
        '<div class="s">pending</div></div>'+
        (p>0?'<button class="small" onclick="payFor=\\''+b.id+'\\';render();window.scrollTo(0,0)">Record payment</button>':"")+
        editBtns("bills",b)+'</div>'}).join("")
      :'<p class="empty">No bills.</p>')+'</div>';
  return h;
}
function dueIn(d){var x=new Date();x.setDate(x.getDate()+d);
  $("b-due").value=x.toISOString().slice(0,10)}
function addBill(){
  var party=$("b-party").value.trim(),no=$("b-no").value.trim();
  var amt=+$("b-amt").value,paid=+$("b-paid").value||0,type=window._btype||"sale";
  if(!party||!no||!(amt>0))return toast("Party, bill no. and amount are required");
  if(paid<0||paid>amt)return toast("Paid amount cannot be more than bill amount");
  var dup=S.bills.some(function(b){return b.type===type&&
    String(b.bill).trim().toLowerCase()===no.toLowerCase()&&
    !(editing&&editing.kind==="bills"&&b.id===editing.id)});
  if(dup)return toast("Duplicate bill number "+no+" already exists in "+type);
  var rec={id:editing&&editing.kind==="bills"?editing.id:uid(),type:type,party:party,
    bill:no,date:$("b-date").value||today(),gstRate:+$("b-gst").value,
    amount:amt,paid:paid,due:$("b-due").value||today()};
  var op=editing&&editing.kind==="bills"
    ?{kind:"bills",op:"update",id:editing.id,baseRev:editing.rev,record:rec}
    :{kind:"bills",op:"create",record:rec};
  editing=null;mutate(op,"Bill saved");
}
async function savePayment(){
  var b=S.bills.find(function(x){return x.id===payFor});if(!b)return;
  var amt=+$("pay-amt").value;
  if(!(amt>0))return toast("Enter a valid amount");
  if(amt>pending(b))return toast("Amount is more than pending "+inr(pending(b)));
  var op={kind:"bills",op:"payment",id:b.id,baseRev:b.rev||1,
    payment:{id:uid(),amount:amt,mode:$("pay-mode").value,
      date:$("pay-date").value||today(),note:$("pay-note").value.trim()}};
  payFor=null;await mutate(op,"Payment recorded");
}

// ----- Production -----------------------------------------------------------
function employeeField(){
  var active=S.employees.filter(function(e){return e.active!==false});
  if(role==="employee"&&actor&&actor!=="Employee (shared)"){
    return '<label>Employee</label><input id="p-name" value="'+esc(actor)+'" readonly>';
  }
  if(active.length){
    var sel=editing&&editing.kind==="production"?editing.record.name:"";
    return '<label>Employee</label><select id="p-name">'+
      active.map(function(e){return '<option value="'+esc(e.name)+'"'+
        (e.name===sel?" selected":"")+'>'+esc(e.name)+'</option>'}).join("")+'</select>';
  }
  return '<label>Employee</label><input id="p-name" placeholder="Name" value="'+ed("production","name")+'">';
}

function partNames(){
  return (S.parts||[]).map(function(p){return p.name}).filter(Boolean);
}
function partField(){
  var names=partNames();
  var sel=editing&&editing.kind==="production"?editing.record.part:"";
  if(sel&&names.indexOf(sel)<0)names=[sel].concat(names);
  var h='<label>Part / Item</label>';
  if(names.length){
    h+='<select id="p-part"><option value="">Select part…</option>'+
      names.map(function(n){return '<option value="'+esc(n)+'"'+
        (n===sel?" selected":"")+'>'+esc(n)+'</option>'}).join("")+'</select>';
  }else{
    h+='<select id="p-part"><option value="">'+
      (role==="admin"?"No parts yet — add one below":"No parts yet — ask admin to add parts")+
      '</option></select>';
  }
  if(role==="admin"){
    h+='<div class="row" style="margin-top:8px"><input id="p-part-new" '+
      'placeholder="New part name (e.g. Housing Cover)">'+
      '<button class="ghost" style="flex:0 0 auto" onclick="addPartInline()">+ Add part</button></div>';
  }
  return h;
}
function captureProdForm(){
  var g=function(id){return $(id)?$(id).value:""};
  return {name:g("p-name"),date:g("p-date"),part:g("p-part"),
    ok:g("p-ok"),rej:g("p-rej"),rem:g("p-rem"),shift:window._shift};
}
function restoreProdForm(f,part){
  var set=function(id,v){if($(id)&&v!=="")$(id).value=v};
  set("p-name",f.name);set("p-date",f.date);set("p-ok",f.ok);
  set("p-rej",f.rej);set("p-rem",f.rem);
  if(part&&$("p-part"))$("p-part").value=part;
  else set("p-part",f.part);
}
async function partApi(body,msg){
  await api("/api/parts","POST",body);await load();if(msg)toast(msg);
}
async function addPartInline(){
  var name=$("p-part-new").value.trim();
  if(!name)return toast("Enter new part name");
  var form=captureProdForm();
  try{await partApi({action:"add",name:name});
    restoreProdForm(form,name);
    toast("Part added: "+name+" — now selected");}
  catch(e){toast(e.message);restoreProdForm(form,"")}
}
async function addPartManage(){
  var name=$("part-new").value.trim();
  if(!name)return toast("Enter part name");
  try{await partApi({action:"add",name:name},"Part added: "+name)}
  catch(e){toast(e.message)}
}
async function renamePart(id,oldName){
  var name=prompt("Rename part:",oldName);
  if(name==null)return;name=name.trim();
  if(!name)return toast("Part name cannot be empty");
  try{await partApi({action:"rename",id:id,name:name},
    "Part renamed — old production records updated too")}
  catch(e){toast(e.message)}
}
async function deletePart(id,name){
  if(!confirm("Delete part '"+name+"' from the list?\\n"+
    "Old production records will stay as they are."))return;
  try{await partApi({action:"delete",id:id},"Part deleted: "+name)}
  catch(e){toast(e.message)}
}
function partsCard(){
  if(role!=="admin")return "";
  var counts={};
  S.production.forEach(function(p){counts[p.part]=(counts[p.part]||0)+(+p.ok||0)});
  return '<div class="card"><h2>Parts list (admin)</h2>'+
    '<p style="color:var(--muted);margin-top:-6px;font-size:13px">'+
    'Employees select the part from this list in production entry.</p>'+
    ((S.parts||[]).length?(S.parts||[]).map(function(pt){
      return '<div class="item"><div class="grow"><div class="t">'+esc(pt.name)+'</div>'+
        '<div class="s">'+(counts[pt.name]||0)+' OK produced (all time)</div></div>'+
        '<button class="ghost small" onclick="renamePart(\\''+pt.id+'\\',\\''+
          esc(pt.name).replace(/'/g,"\\\\'")+'\\')">Rename</button>'+
        '<button class="danger small" onclick="deletePart(\\''+pt.id+'\\',\\''+
          esc(pt.name).replace(/'/g,"\\\\'")+'\\')">Delete</button></div>'}).join("")
      :'<p class="empty">No parts yet. Add your first part below.</p>')+
    '<div class="row" style="margin-top:12px"><input id="part-new" '+
    'placeholder="New part name">'+
    '<button class="primary" style="flex:0 0 auto" onclick="addPartManage()">+ Add</button></div></div>';
}

function vProduction(){
  var d=prodOn(today(),"day"),n=prodOn(today(),"night");
  var list=S.production.slice().reverse().filter(function(p){
    return (F.shift==="all"||p.shift===F.shift)&&
      (!F.pdate||p.date===F.pdate)&&match(p.name+" "+p.part+" "+p.date)});
  var byEmp={};
  S.production.forEach(function(p){if(!byEmp[p.name])byEmp[p.name]={ok:0,rej:0};
    byEmp[p.name].ok+=+p.ok||0;byEmp[p.name].rej+=+p.reject||0});
  return '<div class="grid" style="grid-template-columns:1fr 1fr">'+
    stat(d.ok+" OK","☀ Day shift today · "+d.rej+" reject")+
    stat(n.ok+" OK","☾ Night shift today · "+n.rej+" reject")+'</div>'+
    '<div style="height:14px"></div>'+
    '<div class="card"><h2>'+(editing&&editing.kind==="production"?"Edit production":"Add production")+'</h2>'+
    editBar("production")+
    '<div class="seg" id="pSeg"><button data-t="day">☀ Day shift</button>'+
    '<button data-t="night">☾ Night shift</button></div>'+
    '<div class="row"><div>'+employeeField()+'</div>'+
    '<div><label>Date</label><input id="p-date" type="date" value="'+ed("production","date")+'"></div></div>'+
    partField()+
    '<div class="row"><div><label>OK quantity</label><input id="p-ok" type="number" inputmode="numeric" value="'+ed("production","ok")+'"></div>'+
    '<div><label>Reject quantity</label><input id="p-rej" type="number" inputmode="numeric" placeholder="0" value="'+ed("production","reject")+'"></div></div>'+
    '<label>Remarks</label><input id="p-rem" placeholder="Optional" value="'+ed("production","remarks")+'">'+
    '<button class="primary wide" onclick="addProd()">'+
    (editing&&editing.kind==="production"?"Update production":"Save production")+'</button></div>'+
    '<div class="card"><h2>Employee totals (all time)</h2>'+
    (Object.keys(byEmp).length?Object.keys(byEmp).sort().map(function(name){
      var e=byEmp[name],pct=e.ok+e.rej?Math.round(e.rej/(e.ok+e.rej)*100):0;
      return '<div class="item"><div class="grow"><div class="t">'+esc(name)+'</div>'+
        '<div class="s">Reject '+pct+'%</div></div><span class="amt">'+e.ok+' OK</span>'+
        '<span class="badge '+(pct>10?"b-red":"b-grey")+'">'+e.rej+' rej</span></div>'}).join("")
      :'<p class="empty">No production yet.</p>')+'</div>'+
    partsCard()+
    '<div class="card"><h2>History</h2>'+searchBox("Search employee or part…")+
    '<div class="row" style="margin-top:10px"><div class="chips">'+
    [["all","All shifts"],["day","☀ Day"],["night","☾ Night"]].map(function(x){
      return '<button class="chip '+(F.shift===x[0]?"on":"")+'" onclick="F.shift=\\''+
        x[0]+'\\';render()">'+x[1]+'</button>'}).join("")+'</div>'+
    '<input type="date" value="'+esc(F.pdate)+
    '" onchange="F.pdate=this.value;render()" style="max-width:170px"></div>'+
    (list.length?list.map(function(p){
      return '<div class="item"><span class="badge b-grey">'+(p.shift==="night"?"☾ Night":"☀ Day")+
        '</span><div class="grow"><div class="t">'+esc(p.name)+' · '+esc(p.part)+'</div>'+
        '<div class="s">'+esc(p.date)+(p.remarks?' · '+esc(p.remarks):"")+
        (p.createdBy?' · by '+esc(p.createdBy):"")+'</div></div>'+
        '<span class="amt">'+p.ok+' OK</span>'+
        '<span class="badge b-grey">'+p.reject+' rej</span>'+
        editBtns("production",p)+'</div>'}).join(""):'<p class="empty">No records.</p>')+'</div>';
}
function addProd(){
  var ok=+$("p-ok").value||0,rej=+$("p-rej").value||0;
  if(!$("p-name").value.trim())return toast("Employee is required");
  if(!$("p-part").value.trim())
    return toast(role==="admin"
      ?"Select a part, or add a new part above"
      :"Select a part from the list");
  if(ok<0||rej<0||(ok===0&&rej===0))
    return toast("Enter OK / reject quantity (at least one more than 0)");
  var rec={id:editing&&editing.kind==="production"?editing.id:uid(),
    name:$("p-name").value.trim(),shift:window._shift||"day",
    part:$("p-part").value.trim(),ok:ok,reject:rej,
    date:$("p-date").value||today(),remarks:$("p-rem").value.trim()};
  var op=editing&&editing.kind==="production"
    ?{kind:"production",op:"update",id:editing.id,baseRev:editing.rev,record:rec}
    :{kind:"production",op:"create",record:rec};
  editing=null;mutate(op,"Production saved");
}

// ----- Report / settings ----------------------------------------------------
function inRange(d){return(!F.from||d>=F.from)&&(!F.to||d<=F.to)}
function reportData(){
  return {
    entries:S.entries.filter(function(e){return inRange(e.date)}),
    bills:role==="admin"?S.bills.filter(function(b){return inRange(b.date||b.due)}):[],
    prod:S.production.filter(function(p){return inRange(p.date)})};
}
function vReport(){
  var rd=reportData(),entries=rd.entries,bills=rd.bills,prod=rd.prod;
  var show=function(k){return F.rtype==="all"||F.rtype===k};
  var h='<div class="card noprint"><h2>Report</h2>'+
    '<div class="chips">'+[["all","Everything"],["stock","Stock"],["entries","In / Out"],
      ["bills","Bills"],["production","Production"]]
      .filter(function(x){return role==="admin"||x[0]!=="bills"})
      .map(function(x){return '<button class="chip '+(F.rtype===x[0]?"on":"")+
        '" onclick="F.rtype=\\''+x[0]+'\\';render()">'+x[1]+'</button>'}).join("")+'</div>'+
    '<div class="row"><div><label>From</label><input type="date" value="'+esc(F.from)+
    '" onchange="F.from=this.value;render()"></div>'+
    '<div><label>To</label><input type="date" value="'+esc(F.to)+
    '" onchange="F.to=this.value;render()"></div></div>'+
    '<div class="row" style="margin-top:14px"><button class="primary" onclick="window.print()">⎙ PDF / Print</button>'+
    '<button class="ghost" onclick="downloadCSV()">↓ CSV (Excel)</button></div>'+
    '<p style="color:var(--muted);font-size:13px">PDF/CSV follow the selected section and date range. '+
    'For PDF: tap PDF / Print, then choose “Save as PDF”.</p></div>';
  h+='<div class="card"><h2>Sairam Castalloy — Report</h2>'+
    '<p style="color:var(--muted);margin-top:-6px">'+new Date().toLocaleString("en-IN")+
    (F.from||F.to?' · '+(F.from||"…")+' to '+(F.to||"…"):"")+'</p>';
  if(show("stock"))h+='<h3>Stock by grade</h3>'+table(["Material","Grade","Stock"],
    stockRows().map(function(r){return[r.material,r.grade,kg(r.qty)]}));
  if(show("entries")){
    var ti=entries.filter(function(e){return e.type==="inward"})
      .reduce(function(a,e){return a+(+e.qty||0)},0);
    var to=entries.filter(function(e){return e.type==="outward"})
      .reduce(function(a,e){return a+(+e.qty||0)},0);
    h+='<h3>Inward / Outward</h3>'+table(
      ["Date","Type","Material","Grade","Qty","Party"],
      entries.map(function(e){return[e.date,e.type,e.material,normGrade(e.grade),kg(e.qty),e.party]}))+
      '<p><b>Totals:</b> Inward '+kg(ti)+' · Outward '+kg(to)+'</p>';
  }
  if(role==="admin"&&show("bills")){
    var sale=bills.filter(function(b){return b.type==="sale"});
    var pur=bills.filter(function(b){return b.type==="purchase"});
    var sum=function(list,f){return list.reduce(function(a,b){return a+f(b)},0)};
    var gst={};
    bills.forEach(function(b){var k=b.type+" "+(b.gstRate||0)+"%";
      if(!gst[k])gst[k]={taxable:0,gst:0,total:0};
      gst[k].total+=+b.amount||0;gst[k].gst+=gstOf(b);
      gst[k].taxable+=(+b.amount||0)-gstOf(b)});
    h+='<h3>Sale / Purchase</h3>'+table(
      ["Bill date","Type","Party","Bill","Amount","GST","Paid","Pending","Due"],
      bills.map(function(b){return[b.date||"",b.type,b.party,b.bill,inr(b.amount),
        inr(gstOf(b)),inr(paidOf(b)),inr(pending(b)),b.due]}))+
      '<p><b>Sale:</b> '+inr(sum(sale,function(b){return +b.amount||0}))+
      ' · pending '+inr(sum(sale,pending))+'<br><b>Purchase:</b> '+
      inr(sum(pur,function(b){return +b.amount||0}))+
      ' · pending '+inr(sum(pur,pending))+'</p>'+
      '<h3>GST summary</h3>'+table(["Type / Rate","Taxable","GST","Total"],
        Object.keys(gst).sort().map(function(k){
          return[k,inr(gst[k].taxable),inr(gst[k].gst),inr(gst[k].total)]}));
  }
  if(show("production")){
    var ok=prod.reduce(function(a,p){return a+(+p.ok||0)},0);
    var rj=prod.reduce(function(a,p){return a+(+p.reject||0)},0);
    h+='<h3>Production</h3>'+table(
      ["Date","Shift","Employee","Part","OK","Reject"],
      prod.map(function(p){return[p.date,p.shift,p.name,p.part,p.ok,p.reject]}))+
      '<p><b>Totals:</b> '+ok+' OK · '+rj+' reject ('+
      (ok+rj?Math.round(rj/(ok+rj)*100):0)+'% reject)</p>';
  }
  h+='</div>';
  if(role==="admin")h+=adminCards();
  return h;
}
function adminCards(){
  var h='<div class="card noprint"><h2>Employees (own PIN each)</h2>'+
    (S.employees.length?S.employees.map(function(e){
      return '<div class="item"><div class="grow"><div class="t">'+esc(e.name)+
        (e.active===false?' <span class="badge b-red">Inactive</span>':"")+'</div>'+
        '<div class="s">Logs in with own PIN · name auto-filled in production</div></div>'+
        '<button class="ghost small" onclick="empPin(\\''+e.id+'\\')">Reset PIN</button>'+
        '<button class="ghost small" onclick="empToggle(\\''+e.id+'\\')">'+
        (e.active===false?"Activate":"Deactivate")+'</button></div>'}).join("")
      :'<p class="empty">No employees yet. Add below — each gets own PIN.</p>')+
    '<div class="row"><div><label>Employee name</label><input id="emp-name" placeholder="Full name"></div>'+
    '<div><label>PIN (4-8 digits)</label><input id="emp-pin" type="password" inputmode="numeric"></div></div>'+
    '<button class="primary wide" onclick="addEmployee()">Add employee</button></div>';
  h+='<div class="card noprint"><h2>Trash (undo delete)</h2>'+
    (S.trash.length?S.trash.slice().reverse().map(function(t){var r=t.record||{};
      return '<div class="item"><div class="grow"><div class="t">'+esc(t.kind)+' · '+
        esc(r.material||r.party||r.part||"")+'</div><div class="s">Deleted '+
        esc(String(t.deletedAt||"").slice(0,16).replace("T"," "))+' by '+esc(t.deletedBy||"")+
        '</div></div><button class="small" onclick="restoreTrash(\\''+t.id+'\\')">Undo / Restore</button>'+
        '<button class="danger small" onclick="purgeTrash(\\''+t.id+'\\')">Delete forever</button></div>'}).join("")
      :'<p class="empty">Trash is empty.</p>')+'</div>';
  h+='<div class="card noprint"><h2>Activity log</h2>'+
    (S.activity.length?S.activity.slice(0,30).map(function(a){
      return '<div class="item"><div class="grow"><div class="t">'+esc(a.action)+'</div>'+
        '<div class="s">'+esc(String(a.at||"").slice(0,16).replace("T"," "))+' · '+
        esc(a.actor||"")+(a.detail?' · '+esc(a.detail):"")+'</div></div></div>'}).join("")
      :'<p class="empty">No activity yet.</p>')+'</div>';
  h+='<div class="card noprint"><h2>Login record</h2>'+
    (S.logins.length?S.logins.slice(0,20).map(function(l){
      return '<div class="item"><div class="grow"><div class="t">'+esc(l.actor)+
        ' <span class="badge b-grey">'+esc(l.role)+'</span></div>'+
        '<div class="s">'+esc(String(l.at||"").slice(0,16).replace("T"," "))+'</div></div></div>'}).join("")
      :'<p class="empty">No logins recorded yet.</p>')+'</div>';
  h+='<div class="card noprint"><h2>Settings</h2>'+
    '<label>Low-stock alert below (kg)</label><div class="row">'+
    '<input id="set-low" type="number" value="'+lowLimit()+'">'+
    '<button class="ghost" onclick="setLow()">Save</button></div>'+
    '<label>Shared Employee PIN (old, optional)</label><div class="row">'+
    '<input id="set-emp" type="password" inputmode="numeric" placeholder="New shared PIN">'+
    '<button class="ghost" onclick="setEmpPin()">Set</button></div>'+
    '<label>Change Admin PIN</label><div class="row">'+
    '<input id="set-admin" type="password" inputmode="numeric" placeholder="New admin PIN">'+
    '<button class="ghost" onclick="changeAdminPin()">Change</button></div>'+
    '<h3>Backup</h3><p style="color:var(--muted);font-size:13px">'+
    'Automatic dated backup is saved on the first change of each day.</p>'+
    (S.backups.length?S.backups.slice().reverse().map(function(b){
      return '<div class="item"><div class="grow"><div class="t">Backup '+esc(b.date)+'</div>'+
        '<div class="s">'+esc(String(b.at||"").slice(0,16).replace("T"," "))+'</div></div>'+
        '<button class="ghost small" onclick="restoreDated(\\''+b.date+'\\')">Restore</button></div>'}).join("")
      :'<p class="empty">No automatic backup yet.</p>')+
    '<div class="row" style="margin-top:12px"><button class="ghost" onclick="backup()">↓ Download backup</button>'+
    '<button class="ghost" onclick="document.getElementById(\\'restoreFile\\').click()">↑ Restore backup file</button></div>'+
    '<input id="restoreFile" type="file" accept=".json" style="display:none" onchange="restore(this)"></div>';
  return h;
}
function table(head,rows){
  if(!rows.length)return '<p class="empty">No records.</p>';
  return '<div style="overflow-x:auto"><table><tr>'+head.map(function(x){
    return '<th>'+x+'</th>'}).join("")+'</tr>'+rows.map(function(r){
    return '<tr>'+r.map(function(c){return '<td>'+esc(c)+'</td>'}).join("")+'</tr>'}).join("")+
    '</table></div>';
}
function download(name,text,type){
  var a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([text],{type:type}));a.download=name;a.click();
  setTimeout(function(){URL.revokeObjectURL(a.href)},2000);
}
function csv(rows){return rows.map(function(r){return r.map(function(c){
  return '"'+String(c==null?"":c).replace(/"/g,'""')+'"'}).join(",")}).join("\\n")}
function downloadCSV(){
  var rd=reportData(),show=function(k){return F.rtype==="all"||F.rtype===k};
  var out=[["Sairam Castalloy report",today(),F.rtype,
    (F.from||"")+" to "+(F.to||"")],[]];
  if(show("stock")){out.push(["STOCK"],["Material","Grade","Kg"]);
    stockRows().forEach(function(r){out.push([r.material,r.grade,r.qty])});out.push([])}
  if(show("entries")){out.push(["INWARD / OUTWARD"],
    ["Date","Type","Material","Grade","Kg","Party","Rate","By"]);
    rd.entries.forEach(function(e){out.push([e.date,e.type,e.material,
      normGrade(e.grade),e.qty,e.party,role==="admin"?e.rate:"",e.createdBy||""])});
    out.push([])}
  if(role==="admin"&&show("bills")){
    out.push(["BILLS"],["Bill date","Type","Party","Bill","Amount","GST rate","GST",
      "Paid","Pending","Due"]);
    rd.bills.forEach(function(b){out.push([b.date||"",b.type,b.party,b.bill,b.amount,
      (b.gstRate||0)+"%",gstOf(b),paidOf(b),pending(b),b.due])});
    out.push([],["PAYMENTS"],["Bill","Party","Date","Amount","Mode","Note","By"]);
    rd.bills.forEach(function(b){(b.payments||[]).forEach(function(p){
      out.push([b.bill,b.party,p.date,p.amount,p.mode,p.note||"",p.by||""])})});
    out.push([]);
  }
  if(show("production")){out.push(["PRODUCTION"],
    ["Date","Shift","Employee","Part","OK","Reject","Remarks","By"]);
    rd.prod.forEach(function(p){out.push([p.date,p.shift,p.name,p.part,p.ok,
      p.reject,p.remarks,p.createdBy||""])})}
  download("sairam-"+F.rtype+"-report-"+today()+".csv",csv(out),"text/csv");
  toast("CSV downloaded");
}
async function empApi(body,msg){
  try{await api("/api/employees","POST",body);await load();toast(msg)}
  catch(e){toast(e.message)}
}
function addEmployee(){
  if(!$("emp-name").value.trim()||!$("emp-pin").value)
    return toast("Employee name and PIN are required");
  empApi({action:"add",name:$("emp-name").value.trim(),pin:$("emp-pin").value},
    "Employee added");
}
function empPin(id){
  var pin=prompt("New PIN for this employee (4-8 digits):");if(!pin)return;
  empApi({action:"pin",id:id,pin:pin},"Employee PIN reset");
}
function empToggle(id){empApi({action:"toggle",id:id},"Employee updated")}
async function restoreTrash(id){
  await mutate({kind:"trash",op:"restore",id:id},"Record restored");
}
async function purgeTrash(id){
  if(!confirm("Delete forever? This cannot be undone."))return;
  await mutate({kind:"trash",op:"purge",id:id},"Deleted forever");
}
async function setLow(){
  try{await api("/api/settings","POST",{lowStock:+$("set-low").value||100});
    await load();toast("Low-stock limit saved")}
  catch(e){toast(e.message)}
}
async function setEmpPin(){
  if(!$("set-emp").value)return toast("Enter a PIN");
  try{await api("/api/setpin","POST",{pin:$("set-emp").value});
    toast("Shared employee PIN set. Old employee logins ended.");$("set-emp").value=""}
  catch(e){toast(e.message)}
}
async function changeAdminPin(){
  if(!$("set-admin").value)return toast("Enter a new PIN");
  try{await api("/api/change-pin","POST",{pin:$("set-admin").value});
    clearSession();history.replaceState(null,"","/");
    loginView("Admin PIN changed. Login with your new PIN.")}
  catch(e){toast(e.message)}
}
async function restoreDated(date){
  if(!confirm("Restore backup of "+date+"? Current records will be replaced "+
    "(today's backup keeps current data safe)."))return;
  try{await api("/api/backup-restore","POST",{date:date});
    await load();toast("Backup "+date+" restored")}
  catch(e){toast(e.message)}
}
function backup(){download("sairam-backup-"+today()+".json",
  JSON.stringify({entries:S.entries,bills:S.bills,production:S.production,
    parts:S.parts,settings:S.settings},null,2),"application/json");toast("Backup downloaded")}
function restore(input){
  var f=input.files[0];if(!f)return;
  f.text().then(async function(t){var j=JSON.parse(t);
    if(!confirm("Restore backup file? Current records will be replaced."))return;
    try{await api("/api/restore-data","POST",{data:j});
      await load();toast("Backup restored")}
    catch(e){toast(e.message)}
  }).catch(function(){toast("Invalid backup file")});
}
window.addEventListener("pageshow",function(e){
  if(e.persisted){if(!token)loginView("Logged out successfully.");else load()}});
window.addEventListener("popstate",function(){
  if(!token)loginView();else render()});
load();
</script></body></html>`;

// ---------------------------------------------------------------------------
// 2. HELPERS + VALIDATION
// ---------------------------------------------------------------------------
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });

async function hash(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const GRADES = ["LM2","LM4","LM5","LM6","LM9","LM13","LM16","LM20","LM24","LM25",
  "LM27","ADC12","AC2B","AC4B","A356","A380"];
const normGrade = (g) => String(g || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const cleanName = (s) => String(s || "").trim().replace(/\s+/g, " ");
const titleName = (s) => cleanName(s).toLowerCase()
  .replace(/\b\w/g, (c) => c.toUpperCase());
const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ""));
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const nowISO = () => new Date().toISOString();
const uid = () => "r" + Date.now().toString(36) +
  Math.random().toString(36).slice(2, 9);

const EMPTY = { entries: [], bills: [], production: [], settings: {},
  employees: [], parts: [], trash: [], activity: [], logins: [], backups: [],
  version: 0 };

// Storage adapter, set per-request inside the Durable Object. All API
// requests run serialized in one Durable Object (blockConcurrencyWhile),
// so simultaneous saves from different phones can never overwrite each
// other — unlike KV, which is only eventually consistent across locations.
let DB = null;

/** Migrate old records in-memory: ids, rev, bill date/payments, grade format. */
function normalize(state) {
  const s = { ...EMPTY, ...state };
  for (const k of ["entries","bills","production","employees","trash",
                   "activity","logins","backups"])
    if (!Array.isArray(s[k])) s[k] = [];
  // Parts list: seed once from existing production part names (old data had
  // no list). An existing empty array means admin deleted all — don't reseed.
  if (!Array.isArray(state && state.parts)) {
    const seen = new Set();
    s.parts = [];
    for (const p of s.production) {
      const name = cleanName(p.part);
      if (name && !seen.has(name.toLowerCase())) {
        seen.add(name.toLowerCase());
        s.parts.push({ id: "part-" + s.parts.length + "-" +
          name.toLowerCase().replace(/[^a-z0-9]+/g, "-"), name });
      }
    }
  } else {
    const seen = new Set();
    s.parts = s.parts
      .map((p, i) => ({ id: cleanName(p && p.id) || "part-" + i,
                        name: cleanName(p && p.name) }))
      .filter((p) => p.name && !seen.has(p.name.toLowerCase()) &&
                     seen.add(p.name.toLowerCase()));
  }
  s.settings = s.settings || {};
  s.version = +s.version || 0;
  s.entries.forEach((e, i) => {
    e.id = e.id || "legacy-entries-" + i;
    e.rev = +e.rev || 1;
    e.grade = normGrade(e.grade);
    e.material = cleanName(e.material);
  });
  s.production.forEach((p, i) => {
    p.id = p.id || "legacy-production-" + i;
    p.rev = +p.rev || 1;
    const emp = s.employees.find(
      (e) => e.name.toLowerCase() === cleanName(p.name).toLowerCase());
    p.name = emp ? emp.name : titleName(p.name);
    p.part = cleanName(p.part);
    const pt = s.parts.find(
      (x) => x.name.toLowerCase() === p.part.toLowerCase());
    if (pt) p.part = pt.name;
  });
  s.bills.forEach((b, i) => {
    b.id = b.id || "legacy-bills-" + i;
    b.rev = +b.rev || 1;
    b.date = isDate(b.date) ? b.date : (isDate(b.due) ? b.due : todayIST());
    b.gstRate = [0,5,12,18,28].includes(+b.gstRate) ? +b.gstRate : 0;
    if (!Array.isArray(b.payments)) b.payments = [];
    if (!b.payments.length && +b.paid > 0)
      b.payments = [{ id: "opening-" + b.id, date: b.date, amount: +b.paid,
        mode: "opening", note: "Opening paid amount", by: "system" }];
    b.paid = b.payments.reduce((a, p) => a + (+p.amount || 0), 0);
  });
  return s;
}

async function getState(env) {
  try {
    return normalize(JSON.parse((await DB.get("state")) || "{}"));
  } catch {
    return normalize({});
  }
}
const putState = (env, state) => DB.put("state", JSON.stringify(state));

function logActivity(state, actor, action, detail) {
  state.activity.unshift({ id: uid(), at: nowISO(), actor, action,
    detail: detail || "" });
  state.activity = state.activity.slice(0, 500);
}

/** Automatic dated backup: first change of each day snapshots prior state. */
async function autoBackup(env, state) {
  const date = todayIST();
  if (state.backups.some((b) => b.date === date)) return;
  const snapshot = { ...state, admin: undefined, empPinHash: undefined,
    employees: state.employees.map(({ pinHash, ...e }) => e) };
  await DB.put("backup:" + date, JSON.stringify(snapshot));
  state.backups.push({ date, at: nowISO() });
  state.backups = state.backups.slice(-30);
}

/** Persist a mutation: dated backup first, version bump, then save. */
async function forceBackup(env, state) {
  const stamp = todayIST() + "-" +
    nowISO().slice(11, 19).replace(/:/g, "");
  const snapshot = { ...state, admin: undefined, empPinHash: undefined,
    employees: state.employees.map(({ pinHash, ...e }) => e) };
  await DB.put("backup:" + stamp, JSON.stringify(snapshot));
  state.backups.push({ date: stamp, at: nowISO() });
  state.backups = state.backups.slice(-30);
}

async function commit(env, state, actor, action, detail) {
  if (action) logActivity(state, actor, action, detail);
  state.version = (+state.version || 0) + 1;
  state.updatedAt = nowISO();
  await putState(env, state);
}

const SESSION_TTL = 86400 * 7;
const validPin = (pin) => /^[0-9]{4,8}$/.test(String(pin || ""));
function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}
async function getSession(env, req) {
  const token = req.headers.get("x-token");
  if (!token) return null;
  const raw = await DB.get("sess:" + token);
  if (!raw) return null;
  const sess = JSON.parse(raw);
  if (sess.exp && sess.exp < Date.now()) { await DB.delete("sess:" + token); return null; }
  if (!sess.exp || sess.exp - Date.now() < SESSION_TTL * 1000 - 86400000) {
    sess.exp = Date.now() + SESSION_TTL * 1000;
    await DB.put("sess:" + token, JSON.stringify(sess));
  }
  return sess;
}

function stockOf(state, material, grade, excludeId) {
  return state.entries
    .filter((e) => e.id !== excludeId &&
      e.material.toLowerCase() === cleanName(material).toLowerCase() &&
      normGrade(e.grade) === normGrade(grade))
    .reduce((a, e) => a + (e.type === "inward" ? 1 : -1) * (+e.qty || 0), 0);
}

/** Validate + clean one record. Returns {record} or {error}. */
function validate(state, kind, raw, session, excludeId) {
  const r = { ...(raw || {}) };
  if (kind === "entries") {
    r.type = r.type === "outward" ? "outward" : "inward";
    r.material = cleanName(r.material);
    r.grade = normGrade(r.grade);
    r.qty = +r.qty;
    r.party = cleanName(r.party);
    r.date = isDate(r.date) ? r.date : todayIST();
    r.rate = session.role === "admin" ? (+r.rate || 0) : null;
    if (!r.material) return { error: "Material is required" };
    if (!r.grade) return { error: "Grade is required (fixed list)" };
    if (!(r.qty > 0)) return { error: "Quantity must be more than 0" };
    if (r.rate !== null && r.rate < 0) return { error: "Rate cannot be negative" };
    if (r.type === "outward") {
      const avail = stockOf(state, r.material, r.grade, excludeId);
      if (r.qty > avail)
        return { error: "Not enough stock: only " + avail + " kg available for " + r.grade };
    }
  } else if (kind === "bills") {
    r.type = r.type === "purchase" ? "purchase" : "sale";
    r.party = cleanName(r.party);
    r.bill = cleanName(r.bill);
    r.amount = +r.amount;
    r.date = isDate(r.date) ? r.date : todayIST();
    r.due = isDate(r.due) ? r.due : r.date;
    r.gstRate = [0,5,12,18,28].includes(+r.gstRate) ? +r.gstRate : 0;
    if (!r.party || !r.bill) return { error: "Party and bill no. are required" };
    if (!(r.amount > 0)) return { error: "Bill amount must be more than 0" };
    const dup = state.bills.some((b) => b.id !== excludeId &&
      b.type === r.type &&
      String(b.bill).trim().toLowerCase() === r.bill.toLowerCase());
    if (dup) return { error: "Duplicate bill number " + r.bill + " already exists in " + r.type };
  } else if (kind === "production") {
    r.shift = r.shift === "night" ? "night" : "day";
    r.part = cleanName(r.part);
    r.ok = Math.floor(+r.ok || 0);
    r.reject = Math.floor(+r.reject || 0);
    r.date = isDate(r.date) ? r.date : todayIST();
    r.remarks = cleanName(r.remarks);
    // Fixed employee list: canonical name, no spelling splits
    if (session.employeeId) {
      r.name = session.actor;
    } else {
      const emp = state.employees.find((e) => e.active !== false &&
        e.name.toLowerCase() === cleanName(r.name).toLowerCase());
      if (state.employees.some((e) => e.active !== false) && !emp &&
          session.role !== "admin")
        return { error: "Select employee from the fixed list" };
      r.name = emp ? emp.name : titleName(r.name);
    }
    if (!r.name || !r.part) return { error: "Employee and part are required" };
    const knownPart = state.parts.find(
      (x) => x.name.toLowerCase() === r.part.toLowerCase());
    if (knownPart) {
      r.part = knownPart.name; // canonical spelling from the parts list
    } else if (session.role === "admin") {
      // Admin inline-add: a new part typed in production joins the list.
      state.parts.push({ id: uid(), name: r.part });
    } else {
      return { error: state.parts.length
        ? "Select a part from the list"
        : "No parts added yet. Ask admin to add parts." };
    }
    if (r.ok < 0 || r.reject < 0 || (r.ok === 0 && r.reject === 0))
      return { error: "Enter OK / reject quantity (at least one more than 0)" };
  } else {
    return { error: "Unknown record type" };
  }
  return { record: r };
}

const describe = (kind, r) =>
  kind === "entries" ? r.type + " " + r.material + " " + r.grade + " " + r.qty + "kg"
  : kind === "bills" ? r.type + " bill " + r.bill + " " + r.party + " ₹" + r.amount
  : r.name + " " + r.part + " " + r.ok + " OK";

// ---------------------------------------------------------------------------
// 3. API ROUTES
// ---------------------------------------------------------------------------
export class StockDO {
  constructor(ctx, env) { this.ctx = ctx; this.env = env; }
  async fetch(req) {
    // Serialize every API request: no simultaneous-write overwrites.
    return this.ctx.blockConcurrencyWhile(async () => {
      const storage = this.ctx.storage, kv = this.env.DATA;
      DB = {
        async get(k) {
          let v = await storage.get(k);
          if (v === undefined) {
            // One-time migration / fallback from the old KV store
            v = await kv.get(k);
            if (v && k === "state") await storage.put(k, v);
          }
          return v == null ? null : v;
        },
        async put(k, v) {
          await storage.put(k, v);
          if (k === "state") { try { await kv.put(k, v); } catch (e) {} }
        },
        async delete(k) {
          await storage.delete(k);
          if (k.startsWith("sess:")) { try { await kv.delete(k); } catch (e) {} }
        },
      };
      const path = new URL(req.url).pathname;
      if (path === "/api/__scheduled") {
        const state = await getState(this.env);
        await autoBackup(this.env, state);
        await putState(this.env, state);
        return json({ ok: true });
      }
      return handleApi(req, this.env);
    });
  }
}

export default {
  async scheduled(event, env) {
    const stub = env.STOCK.get(env.STOCK.idFromName("main"));
    await stub.fetch("https://do/api/__scheduled", { method: "POST" });
  },

  async fetch(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path === "/") {
      return new Response(HTML, {
        headers: { "content-type": "text/html;charset=utf-8", "cache-control": "no-store",
          "x-content-type-options": "nosniff", "x-frame-options": "DENY",
          "referrer-policy": "no-referrer" },
      });
    }
    if (path === "/manifest.json") {
      return json({
        name: "Sairam Castalloy", short_name: "Sairam", start_url: "/",
        display: "standalone", background_color: "#f6f6f4", theme_color: "#ffffff",
        icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
      });
    }
    if (path === "/icon.svg") {
      return new Response(
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">` +
        `<rect width="100" height="100" rx="22" fill="#1a1a1a"/>` +
        `<text x="50" y="68" font-size="56" font-family="sans-serif" font-weight="700" ` +
        `fill="#fff" text-anchor="middle">S</text></svg>`,
        { headers: { "content-type": "image/svg+xml" } }
      );
    }

    if (path.startsWith("/api/")) {
      const stub = env.STOCK.get(env.STOCK.idFromName("main"));
      return stub.fetch(req);
    }
    return json({ error: "Not found" }, 404);
  },
};

async function handleApi(req, env) {
    const url = new URL(req.url);
    const path = url.pathname;

    if (path === "/api/setup" && req.method === "POST") {
      const state = await getState(env);
      if (state.admin) return json({ error: "Admin PIN already set" }, 400);
      const { pin } = await req.json().catch(() => ({}));
      if (!validPin(pin)) return json({ error: "PIN must be 4-8 digits" }, 400);
      state.admin = { hash: await hash("admin:" + pin) };
      await putState(env, state);
      return json({ ok: true });
    }

    // PIN-only login. Employee PIN identifies the employee (own PIN each);
    // the old shared employee PIN still works as "Employee (shared)".
    if (path === "/api/login" && req.method === "POST") {
      const state = await getState(env);
      const { role, pin = "" } = await req.json().catch(() => ({}));
      if (role !== "admin" && role !== "employee")
        return json({ error: "Invalid role" }, 400);
      const ip = req.headers.get("cf-connecting-ip") || "unknown";
      const failKey = "loginfail:" + role + ":" + ip;
      const fails = JSON.parse((await DB.get(failKey)) || "null");
      if (fails && fails.until > Date.now())
        return json({ error: "Too many wrong PINs. Try again in 5 minutes." }, 429);
      let actor = null, employeeId = null;
      if (role === "admin") {
        if (state.admin && safeEqual(state.admin.hash, await hash("admin:" + pin)))
          actor = "Admin";
      } else {
        for (const e of state.employees) {
          if (e.active === false || !e.pinHash) continue;
          if (safeEqual(e.pinHash, await hash("emp:" + e.id + ":" + pin))) {
            actor = e.name; employeeId = e.id; break;
          }
        }
        if (!actor && state.empPinHash &&
            safeEqual(state.empPinHash, await hash("pin:" + pin)))
          actor = "Employee (shared)";
        if (!actor && !state.empPinHash &&
            !state.employees.some((e) => e.active !== false && e.pinHash))
          return json({ error: "Employee PIN not set. Ask admin." }, 403);
      }
      if (!actor) {
        const n = (fails && fails.until > Date.now() - 900000 ? fails.n : 0) + 1;
        await DB.put(failKey,
          JSON.stringify({ n, until: n >= 5 ? Date.now() + 300000 : 0 }));
        return json({ error: "Wrong " + role + " PIN" +
          (n >= 5 ? ". Locked for 5 minutes." : "") }, 401);
      }
      await DB.delete(failKey);
      const token = crypto.randomUUID();
      const epoch = (state.sessEpoch && state.sessEpoch[role]) || 0;
      await DB.put("sess:" + token,
        JSON.stringify({ role, actor, employeeId, epoch,
          exp: Date.now() + SESSION_TTL * 1000 }));
      state.logins.unshift({ at: nowISO(), actor, role });
      state.logins = state.logins.slice(0, 200);
      await putState(env, state);
      return json({ token, actor });
    }

    if (path === "/api/logout" && req.method === "POST") {
      const t = req.headers.get("x-token");
      if (t) await DB.delete("sess:" + t);
      return json({ ok: true });
    }

    const session = await getSession(env, req);
    if (!session) return json({ error: "Login required" }, 401);
    const isAdmin = session.role === "admin";
    const actor = session.actor || (isAdmin ? "Admin" : "Employee (shared)");
    {
      const st = await getState(env);
      const epoch = (st.sessEpoch && st.sessEpoch[session.role]) || 0;
      if ((session.epoch || 0) !== epoch)
        return json({ error: "Session ended. Login again." }, 401);
      // Deactivated employee sessions end immediately
      if (session.employeeId) {
        const emp = st.employees.find((e) => e.id === session.employeeId);
        if (!emp || emp.active === false)
          return json({ error: "Session ended. Login again." }, 401);
      }
    }

    if (path === "/api/state") {
      const state = await getState(env);
      delete state.admin;
      delete state.empPinHash;
      delete state.sessEpoch;
      state.employees = state.employees.map(({ pinHash, ...e }) => e);
      if (!isAdmin) {
        state.bills = [];
        state.trash = []; state.activity = []; state.logins = [];
        state.backups = [];
        state.entries = state.entries.map((e) => ({ ...e, rate: null }));
      }
      return json({ state, role: session.role, actor });
    }

    // Per-record, version-checked mutation — never whole-state overwrite.
    if (path === "/api/record" && req.method === "POST") {
      const body = await req.json().catch(() => ({}));
      const { kind, op } = body;
      const state = await getState(env);
      await autoBackup(env, state);

      if (kind === "trash") {
        if (!isAdmin) return json({ error: "Admin only" }, 403);
        const idx = state.trash.findIndex((t) => t.id === body.id);
        if (idx < 0) return json({ error: "Trash item not found" }, 404);
        const [item] = state.trash.splice(idx, 1);
        if (op === "restore") {
          const v = validate(state, item.kind, item.record,
            { role: "admin", actor }, item.record.id);
          if (v.error) return json({ error: "Cannot restore: " + v.error }, 400);
          const rec = { ...item.record, ...v.record,
            rev: (+item.record.rev || 1) + 1, updatedBy: actor,
            updatedAt: nowISO() };
          if (item.kind === "bills") {
            rec.payments = item.record.payments || [];
            rec.paid = rec.payments.reduce((a, p) => a + (+p.amount || 0), 0);
          }
          state[item.kind].push(rec);
          await commit(env, state, actor, "Restored from trash",
            describe(item.kind, rec));
        } else if (op === "purge") {
          await commit(env, state, actor, "Deleted forever",
            describe(item.kind, item.record));
        } else return json({ error: "Unknown operation" }, 400);
        return json({ ok: true, version: state.version });
      }

      if (!["entries", "bills", "production"].includes(kind))
        return json({ error: "Unknown record type" }, 400);
      const list = state[kind];

      if (op === "create") {
        if (!isAdmin && kind === "bills")
          return json({ error: "Admin only" }, 403);
        const raw = body.record || {};
        const id = cleanName(raw.id) || uid();
        if (list.some((r) => r.id === id))
          return json({ ok: true, deduped: true, version: state.version });
        const v = validate(state, kind, raw, session, null);
        if (v.error) return json({ error: v.error }, 400);
        const rec = { ...v.record, id, rev: 1,
          createdBy: actor, createdAt: nowISO() };
        if (kind === "bills") {
          const opening = Math.min(+raw.paid || 0, rec.amount);
          if ((+raw.paid || 0) > rec.amount)
            return json({ error: "Paid amount cannot be more than bill amount" }, 400);
          rec.payments = opening > 0 ? [{ id: uid(), date: rec.date,
            amount: opening, mode: "opening", note: "Paid at bill entry",
            by: actor }] : [];
          rec.paid = opening;
        }
        list.push(rec);
        await commit(env, state, actor, "Added " + kind, describe(kind, rec));
        return json({ ok: true, id, version: state.version });
      }

      const idx = list.findIndex((r) => r.id === body.id);
      if (idx < 0) return json({ error: "Record not found (maybe deleted)" }, 404);
      const existing = list[idx];
      if (body.baseRev != null && +body.baseRev !== (+existing.rev || 1))
        return json({ error: "This record was changed by someone else. " +
          "Refresh and try again." }, 409);

      if (op === "update") {
        if (!isAdmin) return json({ error: "Employees cannot edit records" }, 403);
        const v = validate(state, kind, body.record, session, existing.id);
        if (v.error) return json({ error: v.error }, 400);
        const rec = { ...existing, ...v.record, id: existing.id,
          rev: (+existing.rev || 1) + 1, updatedBy: actor, updatedAt: nowISO() };
        if (kind === "bills") {
          const paid = +body.record.paid || 0;
          if (paid < 0 || paid > rec.amount)
            return json({ error: "Paid amount cannot be more than bill amount" }, 400);
          const current = (existing.payments || [])
            .reduce((a, p) => a + (+p.amount || 0), 0);
          rec.payments = existing.payments || [];
          if (paid !== current) {
            // Adjust ledger with a correction entry, history stays visible
            rec.payments = [...rec.payments, { id: uid(), date: todayIST(),
              amount: paid - current, mode: "adjustment",
              note: "Paid amount corrected in edit", by: actor }];
          }
          rec.paid = paid;
        }
        list[idx] = rec;
        await commit(env, state, actor, "Edited " + kind, describe(kind, rec));
        return json({ ok: true, version: state.version });
      }

      if (op === "delete") {
        if (!isAdmin) return json({ error: "Employees cannot delete records" }, 403);
        list.splice(idx, 1);
        state.trash.unshift({ id: uid(), kind, record: existing,
          deletedAt: nowISO(), deletedBy: actor });
        state.trash = state.trash.slice(0, 200);
        await commit(env, state, actor, "Deleted " + kind,
          describe(kind, existing));
        return json({ ok: true, version: state.version });
      }

      if (op === "payment" && kind === "bills") {
        if (!isAdmin) return json({ error: "Admin only" }, 403);
        const p = body.payment || {};
        const amount = +p.amount;
        const paidSoFar = (existing.payments || [])
          .reduce((a, x) => a + (+x.amount || 0), 0);
        const pend = Math.max(0, existing.amount - paidSoFar);
        if (!(amount > 0)) return json({ error: "Enter a valid amount" }, 400);
        if (amount > pend)
          return json({ error: "Amount is more than pending ₹" + pend }, 400);
        if (p.id && (existing.payments || []).some((x) => x.id === p.id))
          return json({ ok: true, deduped: true, version: state.version });
        const mode = ["cash","upi","bank","cheque"].includes(p.mode)
          ? p.mode : "bank";
        existing.payments = [...(existing.payments || []),
          { id: cleanName(p.id) || uid(),
            date: isDate(p.date) ? p.date : todayIST(),
            amount, mode, note: cleanName(p.note), by: actor }];
        existing.paid = paidSoFar + amount;
        existing.rev = (+existing.rev || 1) + 1;
        existing.updatedBy = actor; existing.updatedAt = nowISO();
        await commit(env, state, actor, "Payment recorded",
          existing.type + " bill " + existing.bill + " " + existing.party +
          " ₹" + amount + " (" + mode + ")");
        return json({ ok: true, version: state.version });
      }

      return json({ error: "Unknown operation" }, 400);
    }


    // Production parts list — admin manages, employees select from it.
    if (path === "/api/parts" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const body = await req.json().catch(() => ({}));
      const state = await getState(env);
      await autoBackup(env, state);
      const name = cleanName(body.name);
      if (body.action === "add") {
        if (!name) return json({ error: "Part name is required" }, 400);
        if (state.parts.some((p) =>
            p.name.toLowerCase() === name.toLowerCase()))
          return json({ error: "Part \"" + name + "\" already exists" }, 400);
        const part = { id: uid(), name };
        state.parts.push(part);
        await commit(env, state, actor, "Part added", name);
        return json({ ok: true, id: part.id, name });
      }
      const part = state.parts.find((p) => p.id === body.id);
      if (!part) return json({ error: "Part not found" }, 404);
      if (body.action === "rename") {
        if (!name) return json({ error: "Part name is required" }, 400);
        if (state.parts.some((p) => p.id !== part.id &&
            p.name.toLowerCase() === name.toLowerCase()))
          return json({ error: "Part \"" + name + "\" already exists" }, 400);
        const old = part.name;
        part.name = name;
        // Keep history consistent: rename in production + trash records too
        for (const rec of state.production)
          if (cleanName(rec.part).toLowerCase() === old.toLowerCase()) {
            rec.part = name;
            rec.rev = (+rec.rev || 1) + 1;
            rec.updatedBy = actor; rec.updatedAt = nowISO();
          }
        for (const t of state.trash)
          if (t.kind === "production" && t.record &&
              cleanName(t.record.part).toLowerCase() === old.toLowerCase())
            t.record.part = name;
        await commit(env, state, actor, "Part renamed", old + " → " + name);
        return json({ ok: true, id: part.id, name });
      }
      if (body.action === "delete") {
        state.parts = state.parts.filter((p) => p.id !== part.id);
        // Old production records keep the part name; only the list changes.
        await commit(env, state, actor, "Part deleted", part.name);
        return json({ ok: true });
      }
      return json({ error: "Unknown action" }, 400);
    }

    if (path === "/api/employees" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const body = await req.json().catch(() => ({}));
      const state = await getState(env);
      await autoBackup(env, state);
      const pinTaken = async (pin, exceptId) => {
        if (state.admin &&
            safeEqual(state.admin.hash, await hash("admin:" + pin))) return true;
        if (state.empPinHash &&
            safeEqual(state.empPinHash, await hash("pin:" + pin))) return true;
        for (const e of state.employees) {
          if (e.id === exceptId || !e.pinHash) continue;
          if (safeEqual(e.pinHash, await hash("emp:" + e.id + ":" + pin)))
            return true;
        }
        return false;
      };
      if (body.action === "add") {
        const name = titleName(body.name);
        if (!name) return json({ error: "Employee name is required" }, 400);
        if (!validPin(body.pin))
          return json({ error: "PIN must be 4-8 digits" }, 400);
        if (state.employees.some((e) =>
            e.name.toLowerCase() === name.toLowerCase()))
          return json({ error: "Employee " + name + " already exists" }, 400);
        if (await pinTaken(body.pin, null))
          return json({ error: "This PIN is already in use. Choose another." }, 400);
        const emp = { id: uid(), name, active: true };
        emp.pinHash = await hash("emp:" + emp.id + ":" + body.pin);
        state.employees.push(emp);
        await commit(env, state, actor, "Employee added", name);
        return json({ ok: true, id: emp.id });
      }
      const emp = state.employees.find((e) => e.id === body.id);
      if (!emp) return json({ error: "Employee not found" }, 404);
      if (body.action === "pin") {
        if (!validPin(body.pin))
          return json({ error: "PIN must be 4-8 digits" }, 400);
        if (await pinTaken(body.pin, emp.id))
          return json({ error: "This PIN is already in use. Choose another." }, 400);
        emp.pinHash = await hash("emp:" + emp.id + ":" + body.pin);
        state.sessEpoch = state.sessEpoch || {};
        state.sessEpoch.employee = (state.sessEpoch.employee || 0) + 1;
        await commit(env, state, actor, "Employee PIN reset", emp.name);
        return json({ ok: true });
      }
      if (body.action === "toggle") {
        emp.active = emp.active === false ? true : false;
        await commit(env, state, actor,
          emp.active ? "Employee activated" : "Employee deactivated", emp.name);
        return json({ ok: true });
      }
      return json({ error: "Unknown action" }, 400);
    }

    if (path === "/api/settings" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const body = await req.json().catch(() => ({}));
      const state = await getState(env);
      await autoBackup(env, state);
      state.settings.lowStock = Math.max(0, +body.lowStock || 100);
      await commit(env, state, actor, "Settings changed",
        "Low-stock limit " + state.settings.lowStock + "kg");
      return json({ ok: true });
    }

    if (path === "/api/setpin" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const { pin } = await req.json().catch(() => ({}));
      if (!validPin(pin)) return json({ error: "PIN must be 4-8 digits" }, 400);
      const state = await getState(env);
      await autoBackup(env, state);
      state.empPinHash = await hash("pin:" + pin);
      state.sessEpoch = state.sessEpoch || {};
      state.sessEpoch.employee = (state.sessEpoch.employee || 0) + 1;
      await commit(env, state, actor, "Shared employee PIN changed", "");
      return json({ ok: true });
    }

    if (path === "/api/change-pin" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const { pin } = await req.json().catch(() => ({}));
      if (!validPin(pin)) return json({ error: "PIN must be 4-8 digits" }, 400);
      const state = await getState(env);
      await autoBackup(env, state);
      state.admin = { hash: await hash("admin:" + pin) };
      state.sessEpoch = state.sessEpoch || {};
      state.sessEpoch.admin = (state.sessEpoch.admin || 0) + 1;
      await commit(env, state, actor, "Admin PIN changed", "");
      return json({ ok: true });
    }

    if (path === "/api/backup-restore" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const { date } = await req.json().catch(() => ({}));
      if (!/^\d{4}-\d{2}-\d{2}(-\d{6})?$/.test(String(date || "")))
        return json({ error: "Invalid backup date" }, 400);
      const raw = await DB.get("backup:" + date);
      if (!raw) return json({ error: "Backup not found for " + date }, 404);
      const state = await getState(env);
      await forceBackup(env, state);
      const snap = normalize(JSON.parse(raw));
      // Records/settings from snapshot; credentials + employee PINs stay current
      state.entries = snap.entries; state.bills = snap.bills;
      state.production = snap.production; state.settings = snap.settings;
      state.parts = snap.parts; state.trash = snap.trash;
      await commit(env, state, actor, "Backup restored", date);
      return json({ ok: true });
    }

    if (path === "/api/restore-data" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const { data } = await req.json().catch(() => ({}));
      if (!data) return json({ error: "No backup data" }, 400);
      const state = await getState(env);
      await forceBackup(env, state);
      const snap = normalize(data);
      state.entries = snap.entries; state.bills = snap.bills;
      state.production = snap.production; state.settings = snap.settings;
      state.parts = snap.parts;
      await commit(env, state, actor, "Backup file restored", "");
      return json({ ok: true });
    }

    // Legacy whole-state save: now version-checked so it cannot overwrite
    // someone else's newer work.
    if (path === "/api/save" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const old = await getState(env);
      await autoBackup(env, old);
      const { state: incoming, baseVersion } =
        await req.json().catch(() => ({}));
      if (!incoming) return json({ error: "No state" }, 400);
      if (baseVersion == null || +baseVersion !== old.version)
        return json({ error: "Data changed by someone else. Refresh first." }, 409);
      const state = normalize(incoming);
      state.admin = old.admin; state.empPinHash = old.empPinHash;
      state.sessEpoch = old.sessEpoch; state.employees = old.employees;
      state.trash = old.trash; state.activity = old.activity;
      state.logins = old.logins; state.backups = old.backups;
      if (!Array.isArray(incoming.parts)) state.parts = old.parts;
      state.version = old.version;
      await commit(env, state, actor, "Data saved (legacy)", "");
      return json({ ok: true, version: state.version });
    }

    return json({ error: "Not found" }, 404);
}
