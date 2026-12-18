/* ---------------- 4. 派生数值 ---------------- */
function decorTotal(){ return S.decor.reduce((a,b)=> a+b, 0); }
function aquaFishCount(){
  return S.aqua.reduce((a,t)=> a + t.length, 0) + S.bossTank.length;
}
function codexCount(){ return Object.keys(S.codex).length; }
function codexTotal(){ return MAPS.length * 31; }
function prosper(){
  return decorTotal()*4 + aquaFishCount()*3 + codexCount()*1 + S.bossTank.length*25;
}
/* 游客数量：由繁荣度 + 装修直接决定（繁荣度越高，来馆的人越多） */
function visitors(){
  return Math.round(20 + prosper()*2 + decorTotal()*6);
}
/* 门票倍率：拆成「游客吸引力」+「装修人均消费」两部分。
   展开后 = 1 + 装修×0.028 + 展缸鱼×0.006 + 图鉴×0.002 + BOSS标本×0.05，
   与旧公式完全一致 —— 引入游客概念不改变任何金币收入，不破坏经济平衡。 */
function ticketMult(){
  const m = 1 + (visitors() - 20)/1000 + decorTotal()*0.014;
  return Math.min(5, +m.toFixed(3));
}
/* 单个展缸的鱼价总和 */
function tankValue(tank){
  return tank.reduce((a,f)=> a + (f.value||0), 0);
}
/* 每日门票：鱼价 × 0.045 + 每缸底价，再乘「游客带来的倍率」；
   游客越多 → 倍率越高 → 门票越多，但总收益与原版严格相同。 */
function dailyTicket(){
  let sum = 0, tanks = 0;
  for(const t of S.aqua){ if(t.length){ tanks++; sum += tankValue(t); } }
  if(S.bossTank.length){ tanks++; sum += S.bossTank.reduce((a,b)=> a + (b.value||0), 0); }
  if(!tanks) return 0;
  return Math.round((sum*0.045 + tanks*2) * ticketMult());
}
/* 人均票价（仅用于展示：门票 ÷ 游客） */
function perGuest(){
  const v = visitors();
  return v > 0 ? dailyTicket()/v : 0;
}
