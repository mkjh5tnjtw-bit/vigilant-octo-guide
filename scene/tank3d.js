/* ---------- 展缸 3D：轨道相机 + 点鱼聚焦 ---------- */
const TV = { ready:false, renderer:null, scene:null, camera:null, group:null, decor:null, pLight:null, fish:[], t:0, idx:-1, userYaw:0, pitch:0.06, zoom:1, focus:null, focusKey:'' };

function ensureTankView(){
  if(TV.ready) return;
  const canvas = $('#tankCanvas');
  if(!canvas) return;
  try{
    const renderer = new THREE.WebGLRenderer({ canvas, antialias:true, alpha:true });
    renderer.setPixelRatio(DPR());
    renderer.setClearAlpha(0);
    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x05121c, 0.10);
    const camera = new THREE.PerspectiveCamera(46, 1.8, 0.1, 60);
    camera.position.set(0, 0.12, 5.2);
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(0xcfeaff, 0.85));
    const l1 = new THREE.DirectionalLight(0xffffff, 1.0); l1.position.set(3, 5, 5); scene.add(l1);
    const l2 = new THREE.DirectionalLight(0x66c8ff, 0.9); l2.position.set(-4, 1, 3); scene.add(l2);
    const l3 = new THREE.PointLight(0xffd8a0, 0.7, 8); l3.position.set(0, 2, 3); scene.add(l3);

    /* 可重建的缸内布景（每个展缸完全不同，见 buildTankDecor） */
    const decor = new THREE.Group();
    scene.add(decor);
    const pLight = new THREE.PointLight(0xffd8a0, 0.7, 8);
    pLight.position.set(0, 2, 3);
    scene.add(pLight);
    TV.decor = decor; TV.pLight = pLight;

    const group = new THREE.Group();
    scene.add(group);

    TV.renderer = renderer; TV.scene = scene; TV.camera = camera; TV.group = group;
    TV.ready = true;
  }catch(e){ console.error(e); }
}
