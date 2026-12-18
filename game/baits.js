/* =====================================================================
   饵料系统（v3.0）
   ---------------------------------------------------------------------
   · 库存：S.bait = { eq:'worm', bag:{ worm:12, corn:3, ... } }
   · 每次抛竿消耗 1 份已装备饵料；用完自动回落空钩，不会卡竿
   · 加成在 startBite() 里生效：咬钩等待 / 品质运气 / 隐藏鱼 / 巨物 / 售价 / 挣扎
   · UI：钓鱼面板的饵料条（快捷切换）+ 升级页「渔具铺」面板（购买 / 装备）
   ===================================================================== */
function ensureBait(){
  if(!S.bait || typeof S.bait !== 'object') S.bait = { eq:'none', bag:{} };
  if(!S.bait.bag || typeof S.bait.bag !== 'object') S.bait.bag = {};
  BAITS.forEach(b=>{
    if(b.id === 'none') return;
    S.bait.bag[b.id] = Math.max(0, Math.min(999999, S.bait.bag[b.id]|0));
  });
  if(!BAITS.some(b=> b.id === S.bait.eq)) S.bait.eq = 'none';
}
function baitCount(id){ ensureBait(); return S.bait.bag[id]|0; }
function baitEquipped(){ ensureBait(); return baitById(S.bait.eq); }

function equipBait(id){
  ensureBait();
  const b = baitById(id);
  if(b.id !== 'none' && baitCount(b.id) <= 0){
    toast(`${b.name} 已用完，请在「升级 → 渔具铺」补货`, '#ffb036');
    return false;
  }
  S.bait.eq = b.id;
  save(); renderBaitBar();
  if(typeof renderBaitShop === 'function') renderBaitShop();
  toast(`已换上 ${b.icon} ${b.name}${b.id === 'none' ? '' : ' · ' + b.desc}`, '#9ad8ff');
  return true;
}

/* 抛竿时调用：扣 1 份并返回本次生效的饵料定义（无库存则回退空钩） */
function consumeBait(){
  ensureBait();
  const b = baitById(S.bait.eq);
  if(b.id === 'none') return b;
  if((S.bait.bag[b.id]|0) <= 0){
    S.bait.eq = 'none';
    toast(`${b.name} 用完了，本竿改为空钩`, '#ffb036');
    renderBaitBar(); if(typeof renderBaitShop === 'function') renderBaitShop();
    return BAITS[0];
  }
  S.bait.bag[b.id]--;
  if(S.bait.bag[b.id] <= 0){
    toast(`${b.icon} ${b.name} 已用完最后一支！`, '#ffb036');
    S.bait.eq = 'none';
  }
  renderBaitBar(); if(typeof renderBaitShop === 'function') renderBaitShop();
  return b;
}

function buyBait(id, n){
  ensureBait();
  const b = baitById(id);
  if(b.id === 'none' || !(n > 0)) return;
  n = Math.min(99, n|0);
  const cost = b.price * n;
  if(S.coins < cost){ toast('金币不足', '#c94a4a'); return; }
  S.coins -= cost;
  S.bait.bag[id] = Math.min(999999, (S.bait.bag[id]|0) + n);
  if(S.bait.eq === 'none') S.bait.eq = id;
  toast(`购入 ${b.icon} ${b.name} ×${n} · -${kfmt(cost)} 💰`, '#9ad8ff');
  buzz(16);
  save(); updateTop(); renderBaitBar(); renderBaitShop();
}

function renderBaitBar(){
  const bar = $('#baitBar');
  if(!bar) return;
  ensureBait();
  bar.innerHTML = BAITS.map(b=>{
    const n = b.id === 'none' ? 0 : (S.bait.bag[b.id]|0);
    const on = S.bait.eq === b.id;
    const out = b.id !== 'none' && n === 0;
    const cnt = b.id === 'none' ? '∞' : n;
    return `<button class="bait-chip${on?' on':''}${out?' out':''}" data-bait="${b.id}" title="${b.name}：${b.desc}">
      <span class="bi">${b.icon}</span><span class="bn">${b.name}</span><span class="bc">${cnt}</span>
    </button>`;
  }).join('');
  $$('#baitBar [data-bait]').forEach(el=>{
    el.onclick = ()=>{
      const id = el.dataset.bait;
      if(id !== 'none' && baitCount(id) <= 0){
        activateTab('up');
        toast('饵料不足，已为你打开「升级 → 渔具铺」', '#ffb036');
        setTimeout(()=>{
          const p = $('#baitShopPanel');
          if(p && p.scrollIntoView) try{ p.scrollIntoView({ behavior:'smooth', block:'start' }); }catch(e){}
        }, 80);
        return;
      }
      equipBait(id);
    };
  });
}

function renderBaitShop(){
  const box = $('#baitShop');
  if(!box) return;
  ensureBait();
  box.innerHTML = BAITS.filter(b=> b.id !== 'none').map(b=>{
    const n = S.bait.bag[b.id]|0;
    const can1 = S.coins >= b.price, can10 = S.coins >= b.price * 10;
    const on = S.bait.eq === b.id;
    return `<div class="bait-row${on?' on':''}" data-equip="${b.id}">
      <div class="bi2">${b.icon}</div>
      <div class="bb">
        <b>${b.name}</b><span class="bcnt">持有 ${n}${on ? ' · 已装备' : ''}</span>
        <small>${b.desc}</small>
      </div>
      <div class="bact">
        <button class="btn-sm ${can1?'btn-gold':''}" data-buybait="${b.id}" data-n="1" ${can1?'':'disabled'}>买 1 · ${kfmt(b.price)}</button>
        <button class="btn-sm ${can10?'btn-purple':''}" data-buybait="${b.id}" data-n="10" ${can10?'':'disabled'}>×10 · ${kfmt(b.price*10)}</button>
      </div>
    </div>`;
  }).join('') +
  `<div class="hint" style="margin-top:6px">每次抛竿消耗 1 份当前装备的饵料；用完后自动回落到空钩，不会卡竿。点击饵料行即可装备，也可在钓鱼面板的饵料条快速切换。</div>`;
  $$('#baitShop [data-buybait]').forEach(btn=>{
    btn.onclick = (e)=>{ e.stopPropagation(); buyBait(btn.dataset.buybait, +btn.dataset.n); };
  });
  $$('#baitShop [data-equip]').forEach(row=>{
    row.onclick = (e)=>{
      if(e.target && e.target.closest && e.target.closest('button')) return;
      equipBait(row.dataset.equip);
    };
  });
}
