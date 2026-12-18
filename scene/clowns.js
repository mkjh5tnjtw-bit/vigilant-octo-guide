/* ---------- 小丑背景 ---------- */
function clownSVG(v){
  const hair = ['#ff3b6b','#8a4aff','#27d8a0'][v];
  const hat  = ['#ffd23f','#ff4fd8','#3ad0ff'][v];
  const eyes = v === 1
    ? `<path d="M30,44 l10,10 M40,44 l-10,10 M60,44 l10,10 M70,44 l-10,10" stroke="#ff2740" stroke-width="3.4" stroke-linecap="round"/>`
    : (v === 2
      ? `<path d="M34,49 l5,-7 l5,7 l-5,7 z M56,49 l5,-7 l5,7 l-5,7 z" fill="#2b1a5e"/><circle cx="39" cy="49" r="2.2" fill="#fff"/><circle cx="61" cy="49" r="2.2" fill="#fff"/>`
      : `<ellipse cx="36" cy="48" rx="5.5" ry="7" fill="#fff"/><ellipse cx="64" cy="48" rx="5.5" ry="7" fill="#fff"/>
         <circle cx="37" cy="49" r="2.8" fill="#1a1030"/><circle cx="65" cy="49" r="2.8" fill="#1a1030"/>
         <path d="M27,40 q9,-9 18,0 M55,40 q9,-9 18,0" stroke="#3b7dd8" stroke-width="3" fill="none" stroke-linecap="round"/>`);
  const mouth = v === 1
    ? `<path d="M28,68 q22,20 44,0 q-22,7 -44,0" fill="#2a0710" stroke="#ff2740" stroke-width="2"/>
       <path d="M34,68 l3,5 l3,-5 M45,70 l3,6 l3,-6 M56,68 l3,5 l3,-5" fill="#fff"/>`
    : `<path d="M27,66 q23,26 46,0" fill="none" stroke="#e2234b" stroke-width="5" stroke-linecap="round"/>
       <circle cx="27" cy="66" r="3" fill="#e2234b"/><circle cx="73" cy="66" r="3" fill="#e2234b"/>`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">
    <g>
      <circle cx="18" cy="42" r="12" fill="${hair}"/><circle cx="14" cy="58" r="11" fill="${hair}"/>
      <circle cx="82" cy="42" r="12" fill="${hair}"/><circle cx="86" cy="58" r="11" fill="${hair}"/>
      <circle cx="50" cy="18" r="13" fill="${hair}"/>
      <path d="M26,32 L50,2 L74,32 Z" fill="${hat}"/>
      <path d="M38,22 L50,7 L62,22 Z" fill="#ffffff" opacity=".65"/>
      <circle cx="50" cy="8" r="5" fill="#ff3b6b"/>
      <rect x="25" y="30" width="50" height="7" rx="3" fill="${hat}"/>
      <circle cx="50" cy="56" r="32" fill="#f7f0e6"/>
      <path d="M18,56 a32,32 0 0,0 64,0 z" fill="#fff" opacity=".35"/>
      ${eyes}
      <circle cx="50" cy="59" r="8" fill="#ff2b4a"/>
      <circle cx="47" cy="56" r="2.6" fill="#fff" opacity=".85"/>
      ${mouth}
      <path d="M22,84 L38,94 L38,74 Z" fill="#3ad0ff"/><path d="M78,84 L62,94 L62,74 Z" fill="#ffd23f"/>
      <circle cx="50" cy="86" r="6" fill="#8a4aff"/>
    </g>
  </svg>`;
}

function spawnClowns(){
  const box = $('#clownBg');
  if(!box || box.childElementCount) return;
  const N = 15;
  for(let i=0;i<N;i++){
    const el = document.createElement('span');
    el.className = 'clown';
    el.innerHTML = clownSVG(i % 3);
    const size = 34 + Math.random()*52;
    el.style.width = size + 'px';
    el.style.height = size + 'px';
    el.style.left = (Math.random()*90) + '%';
    el.style.top = (Math.random()*86) + '%';
    const durMove = (7 + Math.random()*7).toFixed(1);
    const durHue = (4 + Math.random()*4).toFixed(1);
    el.style.animationDuration = durMove + 's, ' + durHue + 's';
    el.style.animationDelay = (-Math.random()*8).toFixed(2) + 's, ' + (-Math.random()*durHue).toFixed(2) + 's';
    el.style.opacity = (0.28 + Math.random()*0.38).toFixed(2);
    box.appendChild(el);
  }
}
