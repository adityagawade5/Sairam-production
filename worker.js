/**
 * Sairam Castalloy — Stock, Bills & Production
 * Cloudflare Worker (single file, no build step)
 *
 * Sections:
 *   1. Page (HTML + CSS + client JS)  — modern, minimal, mobile-first
 *   2. Helpers                        — hashing, JSON, state, sessions
 *   3. API routes                     — setup / login / state / save / PINs
 *
 * Data lives in Cloudflare KV (binding: DATA), key "state":
 *   { entries[], bills[], production[], settings{}, admin{}, empPinHash }
 * Existing data keeps working — field names are unchanged.
 *
 * Access rules (enforced on the server, not just hidden in UI):
 *   - Admin (PIN only): everything.
 *   - Employee (own PIN): add inward/outward + production, view stock.
 *     No bills, no rates, cannot edit/delete existing records.
 */

// ---------------------------------------------------------------------------
// 1. PAGE
// ---------------------------------------------------------------------------
const HTML = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#ffffff">
<title>Sairam Castalloy</title>
<link rel="manifest" href="/manifest.json">
<link rel="icon" href="/icon.svg">
<style>
:root{
  --bg:#f6f6f4; --card:#fff; --ink:#1a1a1a; --muted:#737373; --line:#e7e5e0;
  --accent:#e4570b; --accent-soft:#fff1e8; --green:#15803d; --green-soft:#eaf7ee;
  --red:#dc2626; --red-soft:#fdecec; --amber:#b45309; --amber-soft:#fef6e0;
  --radius:16px; --shadow:0 1px 2px rgba(0,0,0,.04),0 4px 16px rgba(0,0,0,.04);
}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
body{margin:0;background:var(--bg);color:var(--ink);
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
.item .t{font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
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
<main id="app"></main>
<div id="toast"></div>
<script>
"use strict";
// ----- tiny helpers ---------------------------------------------------------
var S=null, role=null, tab="home", token=localStorage.getItem("token")||"";
var F={q:"",type:"all",grade:"all",bill:"all",shift:"all",pdate:"",from:"",to:"",rtype:"all"};
var $=function(id){return document.getElementById(id)};
var esc=function(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){
  return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})};
var today=function(){return new Date().toISOString().slice(0,10)};
var inr=function(n){return "₹"+Number(n||0).toLocaleString("en-IN")};
var kg=function(n){return Number(n||0).toLocaleString("en-IN")+" kg"};
function toast(m){var t=$("toast");t.textContent=m;t.className="show";
  setTimeout(function(){t.className=""},2600)}
async function api(path,method,body){
  var r;
  try{r=await fetch(path,{method:method||"GET",
    headers:{"content-type":"application/json","x-token":token},
    body:body?JSON.stringify(body):undefined});}
  catch(e){throw new Error("No internet connection. Check network and try again.")}
  var j=await r.json().catch(function(){return{}});
  if(r.status===401&&path!=="/api/login"&&path!=="/api/setup"){
    clearSession();loginView("Session expired. Please login again.");
    throw new Error("Session expired. Please login again.");
  }
  if(!r.ok)throw new Error(j.error||"Something went wrong");
  return j;
}
function clearSession(){
  token="";role=null;S=null;tab="home";
  F={q:"",type:"all",grade:"all",bill:"all",shift:"all",pdate:"",from:"",to:"",rtype:"all"};
  localStorage.removeItem("token");
}
async function save(msg){try{await api("/api/save","POST",{state:S});render();if(msg)toast(msg)}
  catch(e){toast(e.message);load()}}

// ----- derived data ---------------------------------------------------------
function stockRows(){
  var m={};
  S.entries.forEach(function(e){
    var k=e.material+"|"+(e.grade||"Grade not set");
    if(!m[k])m[k]={material:e.material,grade:e.grade||"Grade not set",qty:0};
    m[k].qty+=(e.type==="inward"?1:-1)*(+e.qty||0);
  });
  return Object.values(m).sort(function(a,b){return a.grade.localeCompare(b.grade)});
}
function lowLimit(){return (S.settings&&+S.settings.lowStock)||100}
function pending(b){return Math.max(0,(+b.amount||0)-(+b.paid||0))}
function alerts(){
  var out=[],t=today();
  stockRows().forEach(function(r){if(r.qty<lowLimit())
    out.push({cls:"amber",text:"Low stock — "+r.material+" ("+r.grade+"): "+kg(r.qty)+". Order material."})});
  if(role==="admin")S.bills.filter(function(b){return b.type==="sale"&&pending(b)>0})
    .sort(function(a,b){return String(a.due).localeCompare(String(b.due))})
    .forEach(function(b){
      var over=b.due<t;
      out.push({cls:over?"red":"amber",text:(over?"Payment OVERDUE":"Payment due "+b.due)+
        " — "+b.party+": "+inr(pending(b))+" pending (Bill "+b.bill+")"})});
  return out;
}
function prodOn(date,shift){
  return S.production.filter(function(p){return p.date===date&&(!shift||p.shift===shift)})
    .reduce(function(a,p){return{ok:a.ok+(+p.ok||0),rej:a.rej+(+p.reject||0)}},{ok:0,rej:0});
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
    token=j.token;localStorage.setItem("token",token);tab="home";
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
async function load(){
  if(!token){loginView();return}
  try{var j=await api("/api/state");S=j.state;role=j.role;
    S.entries=S.entries||[];S.bills=S.bills||[];S.production=S.production||[];
    S.settings=S.settings||{};render();}
  catch(e){if(token)loginView("Could not load. Check internet and refresh.")}
}

// ----- shell ----------------------------------------------------------------
var TABS=[["home","⌂","Home"],["stock","▦","Stock"],["entries","⇅","In / Out"],
  ["bills","₹","Bills"],["production","⚙","Production"],["report","⎙","Report"]];
function render(){
  $("sub").textContent=(role==="admin"?"Admin":"Employee")+" · "+today();
  $("lockBtn").innerHTML='<button class="ghost small" onclick="lock()">Logout</button>';
  var tabs=TABS.filter(function(t){return role==="admin"||t[0]!=="bills"});
  var views={home:vHome,stock:vStock,entries:vEntries,bills:vBills,
    production:vProduction,report:vReport};
  $("app").innerHTML=views[tab]()+ '<nav><div class="in">'+tabs.map(function(t){
    return '<button class="'+(tab===t[0]?"on":"")+'" onclick="go(\\''+t[0]+'\\')">'+
      '<span class="ic">'+t[1]+'</span>'+t[2]+'</button>'}).join("")+'</div></nav>';
  wireSeg("eSeg","_etype");wireSeg("bSeg","_btype");wireSeg("pSeg","_shift");
  ["e-date","p-date"].forEach(function(id){if($(id)&&!$(id).value)$(id).value=today()});
  if($("b-due")&&!$("b-due").value){
    var d=new Date();d.setDate(d.getDate()+30);$("b-due").value=d.toISOString().slice(0,10)}
  if($("p-filter-date")&&!F.pdate)$("p-filter-date").value="";
}
function wireSeg(id,key){
  var box=$(id);if(!box)return;
  var btns=box.querySelectorAll("button");
  if(!window[key])window[key]=btns[0].dataset.t;
  btns.forEach(function(b){
    b.classList.toggle("on",b.dataset.t===window[key]);
    b.onclick=function(){window[key]=b.dataset.t;
      btns.forEach(function(x){x.classList.toggle("on",x===b)})};
  });
}
function go(t){tab=t;F.q="";render();window.scrollTo(0,0)}
function searchBox(ph){return '<input id="searchBox" placeholder="'+ph+'" value="'+esc(F.q)+
  '" oninput="F.q=this.value;renderKeep(this)">'}
function renderKeep(el){var v=el.value,pos=el.selectionStart;render();
  var n=$("searchBox");if(n){n.focus();n.setSelectionRange(pos,pos)}}
function match(q){return !F.q||q.toLowerCase().indexOf(F.q.toLowerCase())>-1}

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
function vEntries(){
  var list=S.entries.map(function(e,i){return{e:e,i:i}}).reverse().filter(function(x){
    return (F.type==="all"||x.e.type===F.type)&&
      match(x.e.material+" "+x.e.grade+" "+x.e.party+" "+x.e.date)});
  var grades=[...new Set(S.entries.map(function(e){return e.grade}).filter(Boolean))];
  var mats=[...new Set(S.entries.map(function(e){return e.material}).filter(Boolean))];
  return '<div class="card"><h2>Add entry</h2>'+
    '<div class="seg" id="eSeg"><button data-t="inward" class="on">↓ Inward (received)</button>'+
    '<button data-t="outward">↑ Outward (sent)</button></div>'+
    '<label>Material</label><input id="e-mat" list="mats" placeholder="e.g. Aluminium Alloy">'+
    '<datalist id="mats">'+mats.map(function(m){return '<option value="'+esc(m)+'">'}).join("")+'</datalist>'+
    '<div class="row"><div><label>Grade</label><input id="e-grade" list="grades" placeholder="LM6 / LM24 / ADC12">'+
    '<datalist id="grades">'+grades.map(function(g){return '<option value="'+esc(g)+'">'}).join("")+'</datalist></div>'+
    '<div><label>Quantity (kg)</label><input id="e-qty" type="number" inputmode="decimal" placeholder="0"></div></div>'+
    '<div class="row"><div><label>Party / Supplier</label><input id="e-party" placeholder="Name"></div>'+
    '<div><label>Date</label><input id="e-date" type="date"></div></div>'+
    (role==="admin"?'<label>Rate per kg (₹, admin only)</label><input id="e-rate" type="number" inputmode="decimal" placeholder="0">':"")+
    '<button class="primary wide" onclick="addEntry()">Save entry</button></div>'+
    '<div class="card"><h2>History</h2>'+searchBox("Search material, grade, party…")+
    '<div class="chips" style="margin-top:10px">'+["all","inward","outward"].map(function(t){
      return '<button class="chip '+(F.type===t?"on":"")+'" onclick="F.type=\\''+t+'\\';render()">'+
        (t==="all"?"All":t)+'</button>'}).join("")+'</div>'+
    (list.length?list.map(function(x){var e=x.e;
      return '<div class="item"><span class="badge '+(e.type==="inward"?"b-in":"b-out")+'">'+
        e.type+'</span><div class="grow"><div class="t">'+esc(e.material)+' · '+esc(e.grade||"-")+'</div>'+
        '<div class="s">'+esc(e.date)+' · '+esc(e.party||"-")+
        (role==="admin"&&e.rate?' · '+inr(e.rate)+'/kg':"")+'</div></div>'+
        '<span class="amt">'+(e.type==="inward"?"+":"−")+kg(e.qty)+'</span>'+
        (role==="admin"?'<button class="danger small" onclick="del(\\'entries\\','+x.i+')">✕</button>':"")+
        '</div>'}).join(""):'<p class="empty">No entries.</p>')+'</div>';
}
function addEntry(){
  var qty=+$("e-qty").value;
  if(!$("e-mat").value.trim()||!(qty>0))return toast("Material and quantity are required");
  S.entries.push({type:window._etype||"inward",material:$("e-mat").value.trim(),
    grade:$("e-grade").value.trim(),qty:qty,party:$("e-party").value.trim(),
    rate:role==="admin"?+($("e-rate").value||0):null,date:$("e-date").value||today()});
  save("Entry saved");
}

// ----- Bills (admin) --------------------------------------------------------
function vBills(){
  var t=today();
  var recv=S.bills.filter(function(b){return b.type==="sale"})
    .reduce(function(a,b){return a+pending(b)},0);
  var pay=S.bills.filter(function(b){return b.type==="purchase"})
    .reduce(function(a,b){return a+pending(b)},0);
  var list=S.bills.map(function(b,i){return{b:b,i:i}}).reverse().filter(function(x){
    return (F.bill==="all"||x.b.type===F.bill||
      (F.bill==="pending"&&pending(x.b)>0))&&match(x.b.party+" "+x.b.bill)});
  return '<div class="grid" style="grid-template-columns:1fr 1fr">'+
    stat(inr(recv),"To receive (sale)")+stat(inr(pay),"To pay (purchase)")+'</div>'+
    '<div style="height:14px"></div>'+
    '<div class="card"><h2>Add bill</h2>'+
    '<div class="seg" id="bSeg"><button data-t="sale" class="on">Sale</button>'+
    '<button data-t="purchase">Purchase</button></div>'+
    '<div class="row"><div><label>Party</label><input id="b-party" placeholder="Name"></div>'+
    '<div><label>Bill no.</label><input id="b-no" placeholder="001"></div></div>'+
    '<div class="row"><div><label>Amount (₹)</label><input id="b-amt" type="number" inputmode="decimal"></div>'+
    '<div><label>Paid (₹)</label><input id="b-paid" type="number" inputmode="decimal" placeholder="0"></div></div>'+
    '<label>Payment due date</label><input id="b-due" type="date">'+
    '<div class="chips" style="margin-top:8px">'+[15,30,45,60].map(function(d){
      return '<button class="chip" onclick="dueIn('+d+')">'+d+' days</button>'}).join("")+'</div>'+
    '<button class="primary wide" onclick="addBill()">Save bill</button></div>'+
    '<div class="card"><h2>Bills</h2>'+searchBox("Search party or bill no.…")+
    '<div class="chips" style="margin-top:10px">'+
    [["all","All"],["sale","Sale"],["purchase","Purchase"],["pending","Pending only"]]
      .map(function(x){return '<button class="chip '+(F.bill===x[0]?"on":"")+
        '" onclick="F.bill=\\''+x[0]+'\\';render()">'+x[1]+'</button>'}).join("")+'</div>'+
    (list.length?list.map(function(x){var b=x.b,p=pending(b),over=p>0&&b.due<t;
      return '<div class="item"><div class="grow"><div class="t">'+esc(b.party)+
        ' <span class="badge b-grey">'+b.type+'</span> '+
        (p===0?'<span class="badge b-in">Paid</span>':
          over?'<span class="badge b-red">Overdue</span>':
               '<span class="badge b-amber">Due '+esc(b.due)+'</span>')+'</div>'+
        '<div class="s">Bill '+esc(b.bill)+' · Total '+inr(b.amount)+' · Paid '+inr(b.paid)+'</div></div>'+
        '<div style="text-align:right"><div class="amt">'+inr(p)+'</div>'+
        '<div class="s">pending</div></div>'+
        (p>0?'<button class="small" onclick="payBill('+x.i+')">Record payment</button>':"")+
        '<button class="danger small" onclick="del(\\'bills\\','+x.i+')">✕</button></div>'}).join("")
      :'<p class="empty">No bills.</p>')+'</div>';
}
function dueIn(d){var x=new Date();x.setDate(x.getDate()+d);
  $("b-due").value=x.toISOString().slice(0,10)}
function addBill(){
  if(!$("b-party").value.trim()||!(+$("b-amt").value>0))
    return toast("Party and amount are required");
  S.bills.push({type:window._btype||"sale",party:$("b-party").value.trim(),
    bill:$("b-no").value.trim(),amount:+$("b-amt").value,
    paid:+$("b-paid").value||0,due:$("b-due").value||today()});
  save("Bill saved");
}
function payBill(i){
  var v=prompt("Payment received for "+S.bills[i].party+" (₹). Pending: "+inr(pending(S.bills[i])));
  if(v===null)return; v=+v;
  if(!(v>0))return toast("Enter a valid amount");
  S.bills[i].paid=(+S.bills[i].paid||0)+v; save("Payment recorded");
}

// ----- Production -----------------------------------------------------------
function vProduction(){
  var d=prodOn(today(),"day"),n=prodOn(today(),"night");
  var list=S.production.map(function(p,i){return{p:p,i:i}}).reverse().filter(function(x){
    return (F.shift==="all"||x.p.shift===F.shift)&&
      (!F.pdate||x.p.date===F.pdate)&&match(x.p.name+" "+x.p.part+" "+x.p.date)});
  var byEmp={};
  S.production.forEach(function(p){if(!byEmp[p.name])byEmp[p.name]={ok:0,rej:0};
    byEmp[p.name].ok+=+p.ok||0;byEmp[p.name].rej+=+p.reject||0});
  return '<div class="grid" style="grid-template-columns:1fr 1fr">'+
    stat(d.ok+" OK","☀ Day shift today · "+d.rej+" reject")+
    stat(n.ok+" OK","☾ Night shift today · "+n.rej+" reject")+'</div>'+
    '<div style="height:14px"></div>'+
    '<div class="card"><h2>Add production</h2>'+
    '<div class="seg" id="pSeg"><button data-t="day" class="on">☀ Day shift</button>'+
    '<button data-t="night">☾ Night shift</button></div>'+
    '<div class="row"><div><label>Employee</label><input id="p-name" placeholder="Name"></div>'+
    '<div><label>Date</label><input id="p-date" type="date"></div></div>'+
    '<label>Part / Item</label><input id="p-part" placeholder="Part name">'+
    '<div class="row"><div><label>OK quantity</label><input id="p-ok" type="number" inputmode="numeric"></div>'+
    '<div><label>Reject quantity</label><input id="p-rej" type="number" inputmode="numeric" placeholder="0"></div></div>'+
    '<label>Remarks</label><input id="p-rem" placeholder="Optional">'+
    '<button class="primary wide" onclick="addProd()">Save production</button></div>'+
    '<div class="card"><h2>Employee totals (all time)</h2>'+
    (Object.keys(byEmp).length?Object.keys(byEmp).sort().map(function(name){
      var e=byEmp[name],pct=e.ok+e.rej?Math.round(e.rej/(e.ok+e.rej)*100):0;
      return '<div class="item"><div class="grow"><div class="t">'+esc(name)+'</div>'+
        '<div class="s">Reject '+pct+'%</div></div><span class="amt">'+e.ok+' OK</span>'+
        '<span class="badge '+(pct>10?"b-red":"b-grey")+'">'+e.rej+' rej</span></div>'}).join("")
      :'<p class="empty">No production yet.</p>')+'</div>'+
    '<div class="card"><h2>History</h2>'+searchBox("Search employee or part…")+
    '<div class="row" style="margin-top:10px"><div class="chips">'+
    [["all","All shifts"],["day","☀ Day"],["night","☾ Night"]].map(function(x){
      return '<button class="chip '+(F.shift===x[0]?"on":"")+'" onclick="F.shift=\\''+
        x[0]+'\\';render()">'+x[1]+'</button>'}).join("")+'</div>'+
    '<input id="p-filter-date" type="date" value="'+esc(F.pdate)+
    '" onchange="F.pdate=this.value;render()" style="max-width:170px"></div>'+
    (list.length?list.map(function(x){var p=x.p;
      return '<div class="item"><span class="badge b-grey">'+(p.shift==="night"?"☾ Night":"☀ Day")+
        '</span><div class="grow"><div class="t">'+esc(p.name)+' · '+esc(p.part)+'</div>'+
        '<div class="s">'+esc(p.date)+(p.remarks?' · '+esc(p.remarks):"")+'</div></div>'+
        '<span class="amt">'+p.ok+' OK</span>'+
        '<span class="badge b-grey">'+p.reject+' rej</span>'+
        (role==="admin"?'<button class="danger small" onclick="del(\\'production\\','+x.i+')">✕</button>':"")+
        '</div>'}).join(""):'<p class="empty">No records.</p>')+'</div>';
}
function addProd(){
  if(!$("p-name").value.trim()||!$("p-part").value.trim())
    return toast("Employee and part are required");
  S.production.push({name:$("p-name").value.trim(),shift:window._shift||"day",
    part:$("p-part").value.trim(),ok:+$("p-ok").value||0,
    reject:+$("p-rej").value||0,date:$("p-date").value||today(),
    remarks:$("p-rem").value.trim()});
  save("Production saved");
}
function del(kind,i){
  if(!confirm("Delete this record?"))return;
  S[kind].splice(i,1);save("Deleted");
}

// ----- Report / settings ----------------------------------------------------
function inRange(d){return(!F.from||d>=F.from)&&(!F.to||d<=F.to)}
function vReport(){
  var entries=S.entries.filter(function(e){return inRange(e.date)});
  var bills=role==="admin"?S.bills.filter(function(b){return inRange(b.due)}):[];
  var prod=S.production.filter(function(p){return inRange(p.date)});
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
    '<p style="color:var(--muted);font-size:13px">For PDF: tap PDF / Print, then choose “Save as PDF”.</p></div>';
  h+='<div class="card"><h2>Sairam Castalloy — Report</h2>'+
    '<p style="color:var(--muted);margin-top:-6px">'+new Date().toLocaleString("en-IN")+
    (F.from||F.to?' · '+(F.from||"…")+' to '+(F.to||"…"):"")+'</p>';
  if(show("stock"))h+='<h3>Stock by grade</h3>'+table(["Material","Grade","Stock"],
    stockRows().map(function(r){return[r.material,r.grade,kg(r.qty)]}));
  if(show("entries"))h+='<h3>Inward / Outward</h3>'+table(
    ["Date","Type","Material","Grade","Qty","Party"],
    entries.map(function(e){return[e.date,e.type,e.material,e.grade,kg(e.qty),e.party]}));
  if(role==="admin"&&show("bills"))h+='<h3>Sale / Purchase</h3>'+table(
    ["Type","Party","Bill","Amount","Paid","Pending","Due"],
    bills.map(function(b){return[b.type,b.party,b.bill,inr(b.amount),inr(b.paid),
      inr(pending(b)),b.due]}));
  if(show("production"))h+='<h3>Production</h3>'+table(
    ["Date","Shift","Employee","Part","OK","Reject"],
    prod.map(function(p){return[p.date,p.shift,p.name,p.part,p.ok,p.reject]}));
  h+='</div>';
  if(role==="admin")h+='<div class="card noprint"><h2>Settings</h2>'+
    '<label>Low-stock alert below (kg)</label><div class="row">'+
    '<input id="set-low" type="number" value="'+lowLimit()+'">'+
    '<button class="ghost" onclick="setLow()">Save</button></div>'+
    '<label>Employee PIN</label><div class="row"><input id="set-emp" type="password" inputmode="numeric" placeholder="New employee PIN">'+
    '<button class="ghost" onclick="setEmpPin()">Set</button></div>'+
    '<label>Change Admin PIN</label><div class="row"><input id="set-admin" type="password" inputmode="numeric" placeholder="New admin PIN">'+
    '<button class="ghost" onclick="changeAdminPin()">Change</button></div>'+
    '<h3>Backup</h3><div class="row"><button class="ghost" onclick="backup()">↓ Download backup</button>'+
    '<button class="ghost" onclick="document.getElementById(\\'restoreFile\\').click()">↑ Restore backup</button></div>'+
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
  var out=[["Sairam Castalloy report",today()],[""],["STOCK"],["Material","Grade","Kg"]];
  stockRows().forEach(function(r){out.push([r.material,r.grade,r.qty])});
  out.push([],["INWARD / OUTWARD"],["Date","Type","Material","Grade","Kg","Party","Rate"]);
  S.entries.filter(function(e){return inRange(e.date)}).forEach(function(e){
    out.push([e.date,e.type,e.material,e.grade,e.qty,e.party,role==="admin"?e.rate:""])});
  if(role==="admin"){out.push([],["BILLS"],["Type","Party","Bill","Amount","Paid","Pending","Due"]);
    S.bills.forEach(function(b){out.push([b.type,b.party,b.bill,b.amount,b.paid,pending(b),b.due])})}
  out.push([],["PRODUCTION"],["Date","Shift","Employee","Part","OK","Reject","Remarks"]);
  S.production.filter(function(p){return inRange(p.date)}).forEach(function(p){
    out.push([p.date,p.shift,p.name,p.part,p.ok,p.reject,p.remarks])});
  download("sairam-report-"+today()+".csv",csv(out),"text/csv");toast("CSV downloaded");
}
function setLow(){S.settings.lowStock=+$("set-low").value||100;save("Low-stock limit saved")}
async function setEmpPin(){
  if(!$("set-emp").value)return toast("Enter a PIN");
  await api("/api/setpin","POST",{pin:$("set-emp").value});
  toast("Employee PIN set. Old employee logins ended.");$("set-emp").value="";
}
async function changeAdminPin(){
  if(!$("set-admin").value)return toast("Enter a new PIN");
  await api("/api/change-pin","POST",{pin:$("set-admin").value});
  clearSession();history.replaceState(null,"","/");
  loginView("Admin PIN changed. Login with your new PIN.");
}
function backup(){download("sairam-backup-"+today()+".json",
  JSON.stringify({entries:S.entries,bills:S.bills,production:S.production,
    settings:S.settings},null,2),"application/json");toast("Backup downloaded")}
function restore(input){
  var f=input.files[0];if(!f)return;
  f.text().then(function(t){var j=JSON.parse(t);
    if(!confirm("Restore backup? Current records will be replaced."))return;
    S.entries=j.entries||[];S.bills=j.bills||[];S.production=j.production||[];
    S.settings=j.settings||{};save("Backup restored");
  }).catch(function(){toast("Invalid backup file")});
}
window.addEventListener("pageshow",function(e){
  if(e.persisted){if(!token)loginView("Logged out successfully.");else load()}});
window.addEventListener("popstate",function(){
  if(!token)loginView();else render()});
load();
</script></body></html>`;

// ---------------------------------------------------------------------------
// 2. HELPERS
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

const EMPTY = { entries: [], bills: [], production: [], settings: {} };

async function getState(env) {
  try {
    return { ...EMPTY, ...JSON.parse((await env.DATA.get("state")) || "{}") };
  } catch {
    return { ...EMPTY };
  }
}
const putState = (env, state) => env.DATA.put("state", JSON.stringify(state));

const SESSION_TTL = 86400 * 7; // 7 days, sliding (renewed on use)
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
  const raw = await env.DATA.get("sess:" + token);
  if (!raw) return null;
  const sess = JSON.parse(raw);
  // Sliding renewal: extend once a day so active users stay logged in,
  // inactive sessions still expire after 7 days.
  if (!sess.exp || sess.exp - Date.now() < SESSION_TTL * 1000 - 86400000) {
    sess.exp = Date.now() + SESSION_TTL * 1000;
    await env.DATA.put("sess:" + token, JSON.stringify(sess),
      { expirationTtl: SESSION_TTL });
  }
  return sess;
}

/** Employee saves may only APPEND entries/production — never edit or delete. */
function isAppendOnly(oldList, newList) {
  if (!Array.isArray(newList) || newList.length < oldList.length) return false;
  return oldList.every(
    (item, i) => JSON.stringify({ ...item, rate: null }) ===
                 JSON.stringify({ ...newList[i], rate: null })
  );
}

// ---------------------------------------------------------------------------
// 3. API ROUTES
// ---------------------------------------------------------------------------
export default {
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

    // First-time admin PIN setup (only while no admin exists)
    if (path === "/api/setup" && req.method === "POST") {
      const state = await getState(env);
      if (state.admin) return json({ error: "Admin PIN already set" }, 400);
      const { pin } = await req.json().catch(() => ({}));
      if (!validPin(pin)) return json({ error: "PIN must be 4-8 digits" }, 400);
      state.admin = { hash: await hash("admin:" + pin) };
      await putState(env, state);
      return json({ ok: true });
    }

    // PIN-only login: admin PIN or employee PIN, no ID
    if (path === "/api/login" && req.method === "POST") {
      const state = await getState(env);
      const { role, pin = "" } = await req.json().catch(() => ({}));
      if (role !== "admin" && role !== "employee")
        return json({ error: "Invalid role" }, 400);
      // Brute-force guard: 5 wrong PINs from one IP -> 5 minute lock
      const ip = req.headers.get("cf-connecting-ip") || "unknown";
      const failKey = "loginfail:" + role + ":" + ip;
      const fails = JSON.parse((await env.DATA.get(failKey)) || "null");
      if (fails && fails.until > Date.now())
        return json({ error: "Too many wrong PINs. Try again in 5 minutes." }, 429);
      let ok = false;
      if (role === "admin") {
        ok = !!state.admin && safeEqual(state.admin.hash, await hash("admin:" + pin));
      } else {
        if (!state.empPinHash)
          return json({ error: "Employee PIN not set. Ask admin." }, 403);
        ok = safeEqual(state.empPinHash, await hash("pin:" + pin));
      }
      if (!ok) {
        const n = (fails && fails.until > Date.now() - 900000 ? fails.n : 0) + 1;
        await env.DATA.put(failKey,
          JSON.stringify({ n, until: n >= 5 ? Date.now() + 300000 : 0 }),
          { expirationTtl: 900 });
        return json({ error: "Wrong " + role + " PIN" +
          (n >= 5 ? ". Locked for 5 minutes." : "") }, 401);
      }
      await env.DATA.delete(failKey);
      const token = crypto.randomUUID();
      const epoch = (state.sessEpoch && state.sessEpoch[role]) || 0;
      await env.DATA.put("sess:" + token,
        JSON.stringify({ role, epoch, exp: Date.now() + SESSION_TTL * 1000 }),
        { expirationTtl: SESSION_TTL });
      return json({ token });
    }

    // Logout is idempotent: always succeeds, even if session already expired
    if (path === "/api/logout" && req.method === "POST") {
      const t = req.headers.get("x-token");
      if (t) await env.DATA.delete("sess:" + t);
      return json({ ok: true });
    }

    // Everything below needs a session
    const session = await getSession(env, req);
    if (!session) return json({ error: "Login required" }, 401);
    const isAdmin = session.role === "admin";
    // PIN change bumps the epoch, instantly ending all older sessions
    {
      const st = await getState(env);
      const epoch = (st.sessEpoch && st.sessEpoch[session.role]) || 0;
      if ((session.epoch || 0) !== epoch)
        return json({ error: "Session ended. Login again." }, 401);
    }

    if (path === "/api/state") {
      const state = await getState(env);
      delete state.admin;
      delete state.empPinHash;
      delete state.sessEpoch;
      if (!isAdmin) {
        state.bills = [];
        state.entries = state.entries.map((e) => ({ ...e, rate: null }));
      }
      return json({ state, role: session.role });
    }

    if (path === "/api/setpin" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const { pin } = await req.json().catch(() => ({}));
      if (!validPin(pin)) return json({ error: "PIN must be 4-8 digits" }, 400);
      const state = await getState(env);
      state.empPinHash = await hash("pin:" + pin);
      state.sessEpoch = state.sessEpoch || {};
      state.sessEpoch.employee = (state.sessEpoch.employee || 0) + 1;
      await putState(env, state);
      return json({ ok: true });
    }

    if (path === "/api/change-pin" && req.method === "POST") {
      if (!isAdmin) return json({ error: "Admin only" }, 403);
      const { pin } = await req.json().catch(() => ({}));
      if (!validPin(pin)) return json({ error: "PIN must be 4-8 digits" }, 400);
      const state = await getState(env);
      state.admin = { hash: await hash("admin:" + pin) };
      state.sessEpoch = state.sessEpoch || {};
      state.sessEpoch.admin = (state.sessEpoch.admin || 0) + 1;
      await putState(env, state);
      return json({ ok: true });
    }

    if (path === "/api/save" && req.method === "POST") {
      const old = await getState(env);
      const { state } = await req.json().catch(() => ({}));
      if (!state) return json({ error: "No state" }, 400);

      // Credentials/settings are never taken from the client as-is
      state.admin = old.admin;
      state.empPinHash = old.empPinHash;
      state.sessEpoch = old.sessEpoch;
      state.entries = Array.isArray(state.entries) ? state.entries : [];
      state.production = Array.isArray(state.production) ? state.production : [];
      state.bills = Array.isArray(state.bills) ? state.bills : [];
      state.settings = state.settings || {};

      if (!isAdmin) {
        // Employees: bills/rates/settings untouched, records append-only
        if (!isAppendOnly(old.entries, state.entries) ||
            !isAppendOnly(old.production, state.production)) {
          return json({ error: "Employees can only add new records" }, 403);
        }
        state.bills = old.bills;
        state.settings = old.settings || {};
        const rates = old.entries.map((e) => e.rate);
        state.entries = state.entries.map((e, i) => ({ ...e, rate: rates[i] ?? null }));
      }
      await putState(env, state);
      return json({ ok: true });
    }

    return json({ error: "Not found" }, 404);
  },
};
