/* ---------- 顶部说明气泡：金钱 / 知名度 / 繁荣度 ---------- */
const TIPS = {
  coins: `<b>💰 金币</b><br>
    来源：卖出钓到的鱼（主要收入）、水族馆每日门票、成就奖励、击破 BOSS 的掠夺金。<br>
    用途：<b>升级鱼竿</b>（提升攻击力与解锁技能）、<b>水族馆装修</b>（提升繁荣度与门票倍率）、<b>展缸扩容</b>（最多 12 格，装更多鱼换更多门票）。越往后价格越贵，钱不好挣，精打细算。`,
  fame: `<b>🌟 知名度</b><br>
    来源：卖鱼或把鱼放入展缸、解锁图鉴新鱼种、达成成就、击破 BOSS。<br>
    用途：解锁更深的海域（第 2~5 张地图）。知名度越高，能去的海域越深，鱼也越值钱。`,
  prosper: `<b>🐠 繁荣度</b><br>
    组成：装修总等级 ×4 ＋ 展缸里的鱼 ×3 ＋ 图鉴鱼种 ×1 ＋ BOSS 标本 ×25。<br>
    作用：直接决定 <b>每日游客数量</b>（游客 = 20 + 繁荣度×2 + 装修总等级×6）。游客越多，门票倍率越高（上限 ×5）。只涨不耗，是水族馆门面的体现。`,
  visitors: `<b>👥 游客数量</b><br>
    由 <b>繁荣度</b> 与 <b>装修总等级</b> 决定：游客 = 20 + 繁荣度×2 + 装修×6。<br>
    门票收入 =（展缸鱼价 × 0.045 + 每缸底价）× [1 + 游客数带来的吸引力 + 装修加成]。<br>
    游客越多，门票越多；但该公式已做等价校准，<b>金币收益与原版完全一致</b>，不会破坏经济平衡。`,
  skills: `<b>⏳ 技能冷却</b><br>
    所有鱼竿技能的冷却时间都是 <b>一局</b>（整场 BOSS 战）。主动技能每局只发固定次数，用尽后按钮变灰，必须离开海域、下次再进入才重新发放；被动技能整局常驻。换鱼竿会换成对应技能。`,
};
(function(){
  const box = $('#tipBox');
  const show = el=>{
    box.innerHTML = TIPS[el.dataset.tip] || '';
    box.classList.remove('hidden');
    const r = el.getBoundingClientRect();
    box.style.left = Math.min(window.innerWidth - 260, Math.max(6, r.left)) + 'px';
    box.style.top = (r.bottom + 6) + 'px';
  };
  const hide = ()=> box.classList.add('hidden');
  $$('.stat[data-tip]').forEach(el=>{
    el.addEventListener('mouseenter', ()=> show(el));
    el.addEventListener('mouseleave', hide);
    el.addEventListener('click', e=>{
      e.stopPropagation();
      if(box.classList.contains('hidden')) show(el); else hide();
    });
  });
  document.addEventListener('click', hide);
})();
