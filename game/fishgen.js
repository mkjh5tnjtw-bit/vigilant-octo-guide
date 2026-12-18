/* ---------------- 5. 鱼生成 ---------------- */
function makeFish(opts){
  const o = opts || {};
  const mi = S.map;
  const m = MAPS[mi];
  const hidden = !!o.hidden;
  const list = hidden ? m.hiddenNames : m.fishNames;
  const idx = Math.floor(Math.random() * list.length);
  const name = list[idx];

  const roll = Math.random() + (o.luck || 0) + (o.perfect ? 0.12 : 0);
  let qi = 0;
  if(roll > 1.42) qi = 4;
  else if(roll > 1.10) qi = 3;
  else if(roll > 0.76) qi = 2;
  else if(roll > 0.40) qi = 1;
  const q = QUALITIES[qi];

  const wRatio = 0.78 + Math.random() * 0.55;
  const weight = +(((hidden ? 2.4 + idx*1.1 : 0.5 + idx*0.2) * wRatio).toFixed(2));

  /* 售价：海域均价 × 体型系数 × 品质 × 重量 × 天气 */
  const idxF = 0.42 + (idx/24) * 1.16;
  let value = m.avg * idxF * (q.mult/1.73) * ((0.85 + 0.3*wRatio)/1.175) * wx().val;
  if(hidden) value *= 5.5;
  if(o.giant) value *= 2.4;
  if(o.perfect) value *= 1.12;
  /* 每日潮汐：大潮 / 涌潮提升鱼价 */
  value *= tideOfDay(S.day).value;
  value = Math.max(1, Math.round(value));

  const struggle = +(m.tough * (0.72 + idx/24) * (hidden ? 2.3 : 1)
                     * (0.85 + Math.random() * 0.35) * (o.struggleMult || 1)).toFixed(1);

  const codexKey = mi + '|' + (hidden ? 1 : 0) + '|' + name;
  const codexSeed = hashStr(codexKey + '|codex');

  const f = {
    name, hidden, qi, weight, value, struggle, mapIdx: mi,
    codexKey, codexSeed,
    seed: (codexSeed ^ ((Math.random()*0x7fffffff)|0)) >>> 0,
    giant: !!o.giant,
  };
  f.big = (struggle / rodAtk() > 0.95) || (hidden && weight > 3);
  return f;
}
