import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const skyFragment = `
  varying vec2 vUv;
  uniform float uTime;
  uniform float uNight;
  uniform float uAurora;
  uniform float uAspect;
  uniform sampler2D uHdr;
  uniform float uHasHdr;
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float fbm(vec2 p) {
    float v=0.0, a=0.5;
    for(int i=0;i<5;i++) { v+=a*noise(p); p=p*2.03+vec2(13.1,7.7); a*=0.5; }
    return v;
  }
  float noise3(vec3 p) {
    vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
    float n=dot(i,vec3(1.0,57.0,113.0));
    vec4 h=fract(sin(n+vec4(0.0,1.0,57.0,58.0))*43758.5453);
    vec4 k=fract(sin(n+vec4(113.0,114.0,170.0,171.0))*43758.5453);
    return mix(mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y),
               mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y),f.z);
  }
  void main() {
    vec2 uv=vUv;
    float h=smoothstep(0.42,1.0,uv.y);
    vec3 day=mix(vec3(0.77,0.91,0.94),vec3(0.24,0.62,0.88),h);
    day=mix(day,vec3(0.64,0.84,0.90),1.0-smoothstep(0.0,0.4,uv.y));
    vec2 sunDelta=(uv-vec2(0.80,0.70))*vec2(uAspect,1.0);
    float sd=length(sunDelta);
    day+=vec3(1.0,0.85,0.59)*0.26*exp(-sd*6.0);
    day=mix(day,vec3(1.0,0.97,0.83),1.0-smoothstep(0.024,0.029,sd));
    if(uHasHdr>0.5) {
      vec3 hdr=texture2D(uHdr,vec2(fract(0.17+uv.x*.27),.57+uv.y*.24)).rgb;
      vec3 mapped=pow(1.0-exp(-max(hdr,vec3(0.0))*.9),vec3(1.0/2.2));
      day=mix(day,mapped,.24*smoothstep(.52,.78,uv.y));
    }
    // Integrate a shallow, moving cloud volume and forward scattered sunlight.
    float trans=1.0;
    vec3 cloudLight=vec3(0.0);
    if(uv.y>.48) {
      for(int j=0;j<6;j++) {
        float z=float(j)/5.0;
        vec3 p=vec3(uv.x*7.0+uTime*.009,uv.y*15.0,z*1.7);
        float density=noise3(p)*.72+noise3(p*2.1+8.0)*.28;
        density=smoothstep(.56,.79,density)*sin(z*3.14159)*smoothstep(.48,.7,uv.y);
        float alpha=density*.19;
        float scatter=exp(-sd*5.0);
        cloudLight+=trans*alpha*mix(vec3(.91,.96,1.0),vec3(1.0,.89,.69),scatter);
        trans*=1.0-alpha;
      }
      day=day*trans+cloudLight;
    }
    float cloud=fbm(vec2(uv.x*5.0+uTime*0.003,uv.y*24.0));
    float wisps=smoothstep(0.54,0.78,cloud)*smoothstep(0.48,0.67,uv.y)*(1.0-smoothstep(0.91,1.1,uv.y));
    day=mix(day,vec3(0.94,0.98,1.0),wisps*0.55);
    vec3 night=mix(vec3(0.20,0.35,0.51),vec3(0.025,0.065,0.17),smoothstep(0.38,1.0,uv.y));
    vec2 cell=uv*vec2(380.0*uAspect,380.0);
    float star=step(0.996,hash(floor(cell)))*(1.0-smoothstep(0.0,0.38,length(fract(cell)-0.5)));
    night+=star*smoothstep(0.5,0.8,uv.y)*0.8;
    float wave=uv.y-(0.68+0.07*sin(uv.x*7.0+uTime*0.035)+0.025*sin(uv.x*18.0));
    float curtain=exp(-abs(wave)*15.0)*(.45+.55*noise(vec2(uv.x*110.0,uv.y*2.0)));
    night+=mix(vec3(0.08,0.72,0.58),vec3(0.40,0.19,0.73),smoothstep(0.65,0.95,uv.y))*curtain*(0.5+uAurora*0.7);
    vec3 color=mix(day,night,uNight);
    gl_FragColor=vec4(pow(max(color,vec3(0.0)),vec3(2.2)),1.0);
  }
`;

function hash(x, z) {
  const n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
function noise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  let fx = x - ix, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
  return THREE.MathUtils.lerp(
    THREE.MathUtils.lerp(hash(ix, iz), hash(ix + 1, iz), fx),
    THREE.MathUtils.lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), fx), fz);
}
function fbm(x, z) {
  return noise(x,z)*0.53 + noise(x*2.1+8,z*2.1)*0.27 +
    noise(x*4.3,z*4.3+4)*0.13 + noise(x*8.7,z*8.7)*0.07;
}
const peaks = [
  [-42,-18,10,10,8],[-28,-16,9.5,7,7],[-19,-17,10.3,6.7,7],
  [-12,-16,7.5,5,6],[-7,-20,4.2,5,7],[-1,-25,4.6,7,6],
  [7,-22,5.5,5,7],[14,-17,9.2,6,7],[22,-15,10.5,7,7],[35,-18,10,9,8]
];
function elevation(x,z) {
  const ox=x, oz=z;
  x += (fbm(x*0.22,z*0.22)-0.5)*2.5;
  z += (fbm(ox*0.19+20,oz*0.19)-0.5)*2.5;
  let h = 0;
  for (const [px,pz,amp,wx,wz] of peaks) {
    const d = Math.sqrt(((x-px)/wx)**2+((z-pz)/wz)**2);
    h = Math.max(h, amp * Math.max(0, 1-d*0.70)**1.35);
  }
  const ridges = 1-Math.abs(fbm(x*0.65,z*0.42)*2-1);
  const shore = THREE.MathUtils.smoothstep(-z, 5.5, 10);
  return Math.max(-0.18, (h*(0.56+0.58*ridges)+(fbm(x*1.4,z*0.9)-0.48)*1.3)*shore-0.15);
}

function createTerrain() {
  const geo = new THREE.PlaneGeometry(110, 31, 360, 110);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -20.5);
  const pos = geo.attributes.position;
  const colors = [];
  const rock = new THREE.Color('#527687'), snow = new THREE.Color('#e4f5f7');
  const pine = new THREE.Color('#3b805b'), ice = new THREE.Color('#a4d8e7');
  const c = new THREE.Color();
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), z=pos.getZ(i), h=elevation(x,z);
    pos.setY(i,h);
    const slope = Math.hypot(elevation(x+0.12,z)-h,elevation(x,z+0.12)-h)/0.12;
    const snowAmount = THREE.MathUtils.smoothstep(h - slope*0.55 + fbm(x,z)*0.75, 2.0, 4.0);
    c.copy(pine).lerp(rock, THREE.MathUtils.smoothstep(h,0.5,2.5))
      .lerp(snow,snowAmount).lerp(ice,0.08*fbm(x*2,z*2));
    colors.push(c.r,c.g,c.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  trimWaterline(geo);
  geo.computeVertexNormals();
  return geo;
}
function trimWaterline(geo) {
  const p=geo.attributes.position, indices=geo.index.array, kept=[];
  for(let i=0;i<indices.length;i+=3) {
    if(p.getY(indices[i])>0 || p.getY(indices[i+1])>0 || p.getY(indices[i+2])>0)
      kept.push(indices[i],indices[i+1],indices[i+2]);
  }
  geo.setIndex(kept);
}

function createDisplacement() {
  const size=128, data=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const i=(y*size+x)*4;
    const n=Math.round(255*fbm(x*.08,y*.08));
    data.set([n,n,n,255],i);
  }
  const map=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;
  map.repeat.set(18,5); map.needsUpdate=true;
  return map;
}

function weatherMaterial(material, foliage=false) {
  material.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWeather;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeather=position;');
    shader.fragmentShader=shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWeather;
        float weatherHash(vec3 p) { return fract(sin(dot(p,vec3(17.1,73.7,29.3)))*43758.5); }
        float weatherNoise(vec3 p) {
          vec3 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(mix(weatherHash(i),weatherHash(i+vec3(1,0,0)),f.x),
                         mix(weatherHash(i+vec3(0,1,0)),weatherHash(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(weatherHash(i+vec3(0,0,1)),weatherHash(i+vec3(1,0,1)),f.x),
                         mix(weatherHash(i+vec3(0,1,1)),weatherHash(i+vec3(1,1,1)),f.x),f.y),f.z);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float grain=weatherNoise(vWeather*5.0)*.55+weatherNoise(vWeather*19.0)*.30+weatherNoise(vWeather*53.0)*.15;
        float strata=sin(vWeather.y*19.0+weatherNoise(vWeather*1.8)*5.0);
        diffuseColor.rgb*=.83+.29*grain+.035*strata;`);
    if(foliage) shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
      // A small transmission term gives sunlit needles a soft green rim.
      float back=pow(clamp(dot(normalize(vViewPosition),-normal)*.5+.5,0.0,1.0),3.0);
      outgoingLight+=diffuseColor.rgb*vec3(.22,.45,.12)*back;
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>foliage?'weather-foliage':'weather-rock';
  return material;
}

function createTree() {
  const pieces=[];
  for(const [radius,height,y] of [[.9,.58,-.20],[.68,.52,.02],[.44,.44,.28]]) {
    const cone=new THREE.ConeGeometry(radius,height,6);
    cone.translate(0,y,0); pieces.push(cone.toNonIndexed()); cone.dispose();
  }
  // Radial branchlets repeat at decreasing scales up the trunk.
  const up=new THREE.Vector3(0,1,0), q=new THREE.Quaternion();
  for(let tier=0;tier<3;tier++) for(let j=0;j<6;j++) {
    const angle=j*Math.PI/3+tier*.6;
    const r=.65-tier*.18, y=-.28+tier*.21;
    const branch=new THREE.ConeGeometry(.18-tier*.035,.46-tier*.07,4);
    const dir=new THREE.Vector3(Math.cos(angle),-.4,Math.sin(angle)).normalize();
    q.setFromUnitVectors(up,dir);
    branch.applyQuaternion(q);
    branch.translate(Math.cos(angle)*r,y,Math.sin(angle)*r);
    pieces.push(branch.toNonIndexed()); branch.dispose();
    if(tier===0) for(const side of [-1,1]) {
      const twig=new THREE.ConeGeometry(.075,.23,4);
      const a=angle+side*.65;
      q.setFromUnitVectors(up,new THREE.Vector3(Math.cos(a),-.5,Math.sin(a)).normalize());
      twig.applyQuaternion(q);
      twig.translate(Math.cos(angle)*.78+Math.cos(a)*.08,y-.07,Math.sin(angle)*.78+Math.sin(a)*.08);
      pieces.push(twig.toNonIndexed()); twig.dispose();
    }
  }
  const merged=mergeGeometries(pieces);
  pieces.forEach(g=>g.dispose());
  return merged;
}

const postFragment=`
  varying vec2 vUv;
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform vec2 uPixel;
  float viewDepth(float d) { return 22.0/(220.0-d*(220.0-.1)); }
  void main() {
    vec3 color=texture2D(tColor,vUv).rgb;
    float depth=texture2D(tDepth,vUv).r;
    float center=viewDepth(depth), occlusion=0.0;
    vec3 bloom=vec3(0.0);
    for(int i=0;i<8;i++) {
      float angle=float(i)*.785398;
      vec2 dir=vec2(cos(angle),sin(angle));
      float other=viewDepth(texture2D(tDepth,vUv+dir*uPixel*5.0).r);
      float delta=center-other;
      occlusion+=smoothstep(.025,.16,delta)*(1.0-smoothstep(.35,2.0,delta));
      vec3 bright=texture2D(tColor,vUv+dir*uPixel*8.0).rgb;
      bloom+=max(bright-vec3(1.05),vec3(0.0));
    }
    if(depth<.9999) color*=1.0-min(.22,occlusion*.035);
    color+=bloom*.045;
    color=color/(1.0+max(max(color.r,max(color.g,color.b))-1.0,0.0)*.55);
    float luma=dot(color,vec3(.2126,.7152,.0722));
    color=mix(vec3(luma),color,1.05);
    gl_FragColor=vec4(max(color,vec3(0.0)),1.0);
    #include <colorspace_fragment>
  }
`;

const waterFragment = `
  varying vec3 vWorld;
  uniform float uTime;
  uniform float uNight;
  void main() {
    float a=sin(vWorld.z*17.0+sin(vWorld.x*1.7+uTime*.3)*1.8+uTime*.65);
    float b=sin(vWorld.z*5.0+vWorld.x*.7-uTime*.35);
    float ripple=pow(max(0.0,a*.55+b*.45),12.0);
    vec3 water=mix(vec3(.13,.53,.64),vec3(.055,.15,.29),uNight);
    water+=mix(vec3(.55,.80,.84),vec3(.28,.62,.72),uNight)*ripple*.75;
    float path=exp(-abs(vWorld.x-(30.0-vWorld.z)*.24)*.55);
    water+=vec3(1.0,.84,.55)*path*pow(max(0.0,a*.6+b*.4),5.0)*.75*(1.0-uNight);
    gl_FragColor=vec4(pow(max(water,vec3(0.0)),vec3(2.2)),0.47+ripple*.25);
  }
`;

export default function Landscape({ dark, hdrUrl='/lago-disola-1k.hdr', fallbackUrl }) {
  const host = useRef(null);
  const settings = useRef({ dark });
  settings.current = { dark };
  useEffect(() => {
    const el = host.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias:true, alpha:false, powerPreference:'high-performance' });
    } catch {
      el.classList.add('landscape-fallback');
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
    renderer.autoClear = false;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled=true;
    renderer.shadowMap.type=THREE.PCFShadowMap;
    renderer.shadowMap.autoUpdate=false;
    renderer.shadowMap.needsUpdate=true;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(43,1,0.1,220);
    camera.position.set(0,8,30);
    camera.lookAt(0,6.1,-3);
    const skyScene = new THREE.Scene();
    const skyCamera = new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    const emptyHdr=new THREE.DataTexture(new Uint8Array([0,0,0,255]),1,1);
    emptyHdr.needsUpdate=true;
    const skyMat = new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0},uNight:{value:0},uAurora:{value:0},uAspect:{value:1},uHdr:{value:emptyHdr},uHasHdr:{value:0}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.0,1.0);}',
      fragmentShader:skyFragment, depthTest:false, depthWrite:false
    });
    const skyGeo = new THREE.PlaneGeometry(2,2);
    skyScene.add(new THREE.Mesh(skyGeo,skyMat));
    const terrainGeo = createTerrain();
    const displacement=createDisplacement();
    const terrainMat = weatherMaterial(new THREE.MeshStandardMaterial({
      vertexColors:true, roughness:0.92, flatShading:true,
      displacementMap:displacement, displacementScale:.16, displacementBias:-.08
    }));
    const terrain = new THREE.Mesh(terrainGeo,terrainMat);
    terrain.castShadow=true; terrain.receiveShadow=true;
    scene.add(terrain);
    const reflection = new THREE.Mesh(terrainGeo,terrainMat);
    reflection.scale.y=-1;
    scene.add(reflection);
    const ambient = new THREE.HemisphereLight(0xe1f6ff,0x79a7ba,2.1);
    const sun = new THREE.DirectionalLight(0xffedcf,2.5);
    sun.position.set(18,24,-15);
    sun.castShadow=true;
    sun.shadow.mapSize.set(1024,1024);
    Object.assign(sun.shadow.camera,{left:-38,right:38,top:38,bottom:-38,near:1,far:100});
    sun.shadow.camera.updateProjectionMatrix();
    sun.shadow.bias=-.0005; sun.shadow.normalBias=.025; sun.shadow.radius=3;
    scene.add(ambient,sun);
    const treeGeo = createTree();
    const treeMat = weatherMaterial(new THREE.MeshStandardMaterial({color:0x28734c,roughness:.86,flatShading:true}),true);
    const count=1400;
    const trees = new THREE.InstancedMesh(treeGeo,treeMat,count);
    const treeMirror = new THREE.InstancedMesh(treeGeo,treeMat,count);
    const dummy = new THREE.Object3D();
    const mirrorMatrix=new THREE.Matrix4().makeScale(1,-1,1);
    let index=0;
    for(let i=0;i<count*3 && index<count;i++) {
      const x=(hash(i,17)-0.5)*100, z=-6.5-hash(i,42)*5.5;
      const h=elevation(x,z);
      if(h<0.04 || h>2.5) continue;
      const size=0.28+hash(i,83)*0.72;
      dummy.position.set(x,h+size*0.43,z);
      dummy.scale.set(size*0.25,size,size*0.25);
      dummy.rotation.y=hash(i,31)*6.28;
      dummy.updateMatrix();
      trees.setMatrixAt(index,dummy.matrix);
      const tint=new THREE.Color().setRGB(.72+hash(i,3)*.28,.78+hash(i,5)*.22,.74+hash(i,9)*.26);
      trees.setColorAt(index,tint);
      dummy.matrix.premultiply(mirrorMatrix);
      treeMirror.setMatrixAt(index,dummy.matrix);
      treeMirror.setColorAt(index,tint);
      index++;
    }
    trees.count=treeMirror.count=index;
    trees.castShadow=true; trees.receiveShadow=true;
    scene.add(trees,treeMirror);
    // Low, grassy headlands frame the water on both sides of the view.
    const bankGeo = new THREE.PlaneGeometry(64,22,240,90);
    bankGeo.rotateX(-Math.PI/2); bankGeo.translate(0,0,1);
    const bankPos=bankGeo.attributes.position, bankColors=[];
    const grass=new THREE.Color('#67ac45'), moss=new THREE.Color('#367d43'), stone=new THREE.Color('#8b9a82');
    const bankColor=new THREE.Color();
    function bankHeight(x,z) {
      const left=Math.max(0,1-((x+17)/10)**2-((z+1)/10)**2);
      const right=Math.max(0,1-((x-18)/11)**2-((z+2)/10)**2);
      const shape=Math.max(left,right);
      return shape>0 ? shape**1.5*(1.4+fbm(x*.55,z*.55)*1.1)-.12 : -.25;
    }
    for(let i=0;i<bankPos.count;i++) {
      const x=bankPos.getX(i), z=bankPos.getZ(i), h=bankHeight(x,z);
      bankPos.setY(i,h);
      bankColor.copy(moss).lerp(grass,fbm(x*1.5,z*1.5))
        .lerp(stone,1-THREE.MathUtils.smoothstep(h,0.02,.24));
      bankColors.push(bankColor.r,bankColor.g,bankColor.b);
    }
    bankGeo.setAttribute('color',new THREE.Float32BufferAttribute(bankColors,3));
    trimWaterline(bankGeo);
    bankGeo.computeVertexNormals();
    const bankMat=weatherMaterial(new THREE.MeshStandardMaterial({
      vertexColors:true,roughness:.9,displacementMap:displacement,displacementScale:.045
    }),true);
    const bank=new THREE.Mesh(bankGeo,bankMat);
    bank.castShadow=true; bank.receiveShadow=true; scene.add(bank);
    const bankMirror=new THREE.Mesh(bankGeo,bankMat);
    bankMirror.scale.y=-1; scene.add(bankMirror);
    const bankTrees=new THREE.InstancedMesh(treeGeo,treeMat,600);
    let bi=0;
    for(let i=0;i<3000 && bi<600;i++) {
      const x=(hash(i,92)-.5)*54, z=(hash(i,72)-.5)*18;
      const h=bankHeight(x,z);
      if(h<.2) continue;
      const size=.3+hash(i,27)*.8;
      dummy.position.set(x,h+size*.44,z);
      dummy.scale.set(size*.22,size,size*.22);
      dummy.rotation.y=hash(i,64)*6.28; dummy.updateMatrix();
      bankTrees.setMatrixAt(bi++,dummy.matrix);
    }
    bankTrees.count=bi; scene.add(bankTrees);
    bankTrees.castShadow=true; bankTrees.receiveShadow=true;
    const bankTreeMirror=new THREE.InstancedMesh(treeGeo,treeMat,bi);
    for(let i=0;i<bi;i++) {
      bankTrees.getMatrixAt(i,dummy.matrix);
      dummy.matrix.premultiply(mirrorMatrix);
      bankTreeMirror.setMatrixAt(i,dummy.matrix);
    }
    scene.add(bankTreeMirror);
    const waterGeo = new THREE.PlaneGeometry(180,110,180,110);
    waterGeo.rotateX(-Math.PI/2);
    waterGeo.translate(0,0.015,18);
    const waterMat = new THREE.ShaderMaterial({
      uniforms:{uTime:{value:0},uNight:{value:0}},
      vertexShader:`
        varying vec3 vWorld;
        uniform float uTime;
        vec3 gerstner(vec3 p,vec2 d,float wavelength,float steep,float speed) {
          float k=6.28318/wavelength;
          float phase=k*dot(d,p.xz)-speed*uTime;
          float amp=steep/k;
          return vec3(d.x*amp*cos(phase),amp*sin(phase),d.y*amp*cos(phase));
        }
        void main(){
          vec3 p=position;
          p+=gerstner(position,normalize(vec2(1.0,.25)),2.8,.025,.9);
          p+=gerstner(position,normalize(vec2(.3,1.0)),1.4,.018,1.3);
          vec4 w=modelMatrix*vec4(p,1.0); vWorld=w.xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader:waterFragment, transparent:true, depthWrite:false
    });
    const water = new THREE.Mesh(waterGeo,waterMat);
    water.renderOrder=2;
    scene.add(water);
    let disposed=false, envTarget=null, hdrTexture=null;
    const pmrem=new THREE.PMREMGenerator(renderer);
    new HDRLoader().load(hdrUrl, texture=>{
      if(disposed) { texture.dispose(); return; }
      hdrTexture=texture;
      texture.mapping=THREE.EquirectangularReflectionMapping;
      envTarget=pmrem.fromEquirectangular(texture);
      scene.environment=envTarget.texture;
      scene.environmentIntensity=.35;
      skyMat.uniforms.uHdr.value=texture;
      skyMat.uniforms.uHasHdr.value=1;
    },undefined,()=>{ /* Procedural sky remains available if the HDR fails. */ });
    const target=new THREE.WebGLRenderTarget(1,1,{
      type:renderer.extensions.has('EXT_color_buffer_float')?THREE.HalfFloatType:THREE.UnsignedByteType
    });
    target.depthTexture=new THREE.DepthTexture(1,1,THREE.UnsignedIntType);
    const postScene=new THREE.Scene();
    const postMat=new THREE.ShaderMaterial({
      uniforms:{tColor:{value:target.texture},tDepth:{value:target.depthTexture},uPixel:{value:new THREE.Vector2(1,1)}},
      vertexShader:'varying vec2 vUv; void main(){vUv=uv; gl_Position=vec4(position.xy,0.0,1.0);}',
      fragmentShader:postFragment,depthTest:false,depthWrite:false
    });
    const postGeo=new THREE.PlaneGeometry(2,2);
    postScene.add(new THREE.Mesh(postGeo,postMat));
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let raf=0, last=0, night=Number(settings.current.dark);
    let pointerX=0, pointerY=0, driftX=0, driftY=0;
    const move = e => {
      pointerX=(e.clientX/window.innerWidth-.5)*.5;
      pointerY=(e.clientY/window.innerHeight-.5)*.25;
    };
    const leave = () => { pointerX=0; pointerY=0; };
    window.addEventListener('pointermove',move,{passive:true});
    document.documentElement.addEventListener('pointerleave',leave);
    function resize() {
      const w=el.clientWidth, h=el.clientHeight;
      if(!w || !h) return;
      renderer.setSize(w,h);
      const ratio=renderer.getPixelRatio();
      target.setSize(Math.floor(w*ratio),Math.floor(h*ratio));
      postMat.uniforms.uPixel.value.set(1/(w*ratio),1/(h*ratio));
      camera.aspect=w/h; camera.updateProjectionMatrix();
      skyMat.uniforms.uAspect.value=w/h;
    }
    const observer = new ResizeObserver(resize);
    observer.observe(el); resize();
    const lost = event => { event.preventDefault(); el.classList.add('landscape-fallback'); };
    const restored = () => { el.classList.remove('landscape-fallback'); resize(); };
    renderer.domElement.addEventListener('webglcontextlost',lost);
    renderer.domElement.addEventListener('webglcontextrestored',restored);
    function frame(ms) {
      raf=requestAnimationFrame(frame);
      if(document.hidden || ms-last<32) return;
      last=ms;
      driftX+=(pointerX-driftX)*.025;
      driftY+=(pointerY-driftY)*.025;
      camera.position.set(reduced.matches?0:driftX,8+(reduced.matches?0:driftY),30);
      camera.lookAt(0,6.1,-3);
      night+=(Number(settings.current.dark)-night)*0.08;
      const time=reduced.matches?0:ms/1000;
      skyMat.uniforms.uTime.value=time;
      skyMat.uniforms.uNight.value=night;
      skyMat.uniforms.uAurora.value=night;
      waterMat.uniforms.uTime.value=time;
      waterMat.uniforms.uNight.value=night;
      ambient.intensity=2.1-night*1.15;
      sun.intensity=2.5-night*1.7;
      sun.color.setHex(night>0.5?0x9ecbff:0xffedcf);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(skyScene,skyCamera);
      renderer.clearDepth();
      renderer.render(scene,camera);
      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(postScene,skyCamera);
    }
    raf=requestAnimationFrame(frame);
    return () => {
      disposed=true;
      cancelAnimationFrame(raf); observer.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      renderer.domElement.removeEventListener('webglcontextrestored',restored);
      window.removeEventListener('pointermove',move);
      document.documentElement.removeEventListener('pointerleave',leave);
      [terrainGeo,treeGeo,waterGeo,skyGeo,bankGeo,postGeo].forEach(g=>g.dispose());
      [terrainMat,treeMat,waterMat,skyMat,bankMat,postMat].forEach(m=>m.dispose());
      target.dispose(); displacement.dispose(); emptyHdr.dispose(); hdrTexture?.dispose();
      envTarget?.dispose(); pmrem.dispose(); sun.shadow.map?.dispose();
      renderer.dispose(); renderer.domElement.remove();
    };
  }, []);
  return <div ref={host} className="landscape" aria-hidden="true"
    style={fallbackUrl ? {backgroundImage: 'url("' + fallbackUrl + '")'} : undefined} />;
}
