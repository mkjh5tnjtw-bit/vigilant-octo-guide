/* ---------------- 3. 工具 ---------------- */
const $  = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const clamp = (v,a,b)=> Math.max(a, Math.min(b, v));
const lerp  = (a,b,t)=> a + (b-a)*t;
function fmt(n){ return Math.round(Number(n)||0).toLocaleString('en-US'); }
function kfmt(n){
  n = Math.round(Number(n)||0);
  if(n >= 1e8) return (n/1e8).toFixed(2).replace(/\.?0+$/,'') + '亿';
  if(n >= 1e4) return (n/1e4).toFixed(n>=1e6?0:1).replace(/\.0$/,'') + '万';
  return fmt(n);
}
function hashStr(s){
  let h = 2166136261 >>> 0;
  for(let i=0;i<s.length;i++){ h ^= s.charCodeAt(i); h = Math.imul(h,16777619) >>> 0; }
  return h >>> 0;
}
function rngFrom(seed){
  let s = (seed >>> 0) || 1;
  return function(){ s = (Math.imul(s,1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
function toast(msg, color){
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  if(color) el.style.borderColor = color;
  $('#toasts').appendChild(el);
  setTimeout(()=> el.remove(), 2300);
}
function rodAtk(){ return RODS[S.rod-1].atk; }
function rodSkill(){ return S.rod >= 2 ? SKILLS[S.rod-2] : null; }
function hasSkill(id){ return rodSkill() && rodSkill().id === id; }
function wx(){ return WEATHERS[S.wx]; }
function isTabFish(){ return currentTab === 'fish'; }
function busyUI(){
  return catchOpen || BJ.on
    || !$('#seaModal').classList.contains('hidden')
    || !$('#tankOverlay').classList.contains('hidden');
}

/* ---------- 震动反馈：手机马达 + 屏幕抖动 ---------- */
function buzz(pattern){
  if(!SETTINGS.vibrate) return;
  try{ if(navigator.vibrate) navigator.vibrate(pattern); }catch(e){}
}
function shakeUI(sel, dur){
  const el = $(sel);
  if(!el) return;
  el.classList.remove('vibe'); void el.offsetWidth;
  el.classList.add('vibe');
  setTimeout(()=> el.classList.remove('vibe'), dur || 320);
}

/* 特效 */
let _flashT = 0;
function edgeFlash(color, a){
  if(!SETTINGS.effects) return;
  const el = $('#edgeFlash');
  el.style.boxShadow = `inset 0 0 130px 46px ${color}`;
  el.classList.add('on');
  _flashT = a || 260;
  clearTimeout(edgeFlash._t);
  edgeFlash._t = setTimeout(()=> el.classList.remove('on'), _flashT);
}
function banner(text, kind){
  if(!SETTINGS.effects) return;
  const el = $('#bigBanner');
  el.textContent = text;
  el.className = 'on' + (kind ? ' ' + kind : '');
  clearTimeout(banner._t);
  banner._t = setTimeout(()=>{ el.className = kind || ''; }, 1400);
}
/* 首次进入某片海域：悬念提示（开局第 1 天的初始海域也会触发一次） */
function hintMap(mi){
  if(!S.seenMaps) S.seenMaps = [0,0,0,0,0];
  mi = Math.max(0, Math.min(MAPS.length-1, mi|0));
  if(S.seenMaps[mi]) return false;
  S.seenMaps[mi] = 1;
  save();
  banner('总感觉这片海域藏着点什么东西…', 'cool');
  toast('总感觉这片海域藏着点什么东西…', '#c8b8f0');
  return true;
}
