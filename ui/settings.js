/* ---------- 设置面板 ---------- */
const SETTING_DEFS = [
  { key:'vibrate', icon:'📳', name:'震动反馈', desc:'上鱼、委托完成等触感提示' },
  { key:'effects', icon:'✨', name:'屏幕特效', desc:'闪光、横幅、镜头震动' },
  { key:'autoSave', icon:'💾', name:'自动存档', desc:'每 6 秒自动保存到当前存档位' },
  { key:'dayTimer', icon:'⏱️', name:'显示倒计时', desc:'顶栏显示当天剩余时间与进度条' },
];
function renderSettings(){
  const body = $('#settingsBody');
  if(!body) return;
  body.innerHTML = SETTING_DEFS.map(s=>`
    <div class="set-row">
      <div class="set-info"><b>${s.icon} ${s.name}</b><small>${s.desc}</small></div>
      <button class="toggle${SETTINGS[s.key]?' on':''}" data-set="${s.key}"><i></i></button>
    </div>`).join('');
  body.querySelectorAll('[data-set]').forEach(b=>{
    b.onclick = ()=>{
      const k = b.dataset.set;
      SETTINGS[k] = !SETTINGS[k]; saveSettings(); renderSettings(); applySettings();
      toast(`${SETTING_DEFS.find(s=>s.key===k).name}：${SETTINGS[k]?'开':'关'}`, '#9ad8ff');
    };
  });
}
function applySettings(){
  $('#ui-left').style.display = SETTINGS.dayTimer ? '' : 'none';
  const bar = $('#ui-daybar'); if(bar) bar.style.display = SETTINGS.dayTimer ? '' : 'none';
}

/* 开始界面按钮 */
$('#startSettings').onclick = ()=>{ renderSettings(); $('#settingsOverlay').classList.remove('hidden'); };
$('#settingsClose').onclick = ()=> $('#settingsOverlay').classList.add('hidden');
$('#startHelp').onclick = ()=> $('#helpOverlay').classList.remove('hidden');
$('#helpClose').onclick = ()=> $('#helpOverlay').classList.add('hidden');
