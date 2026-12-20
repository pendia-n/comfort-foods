import { kitchenSurface } from './surface'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { Run } from './kitchen-rules'

type SpecialDish = 'cezve' | 'steak'
export type SpecialRecipeView = { dish: SpecialDish; run?: Run; stepId?: string; elapsed: number; progress: number; flow: number; served: boolean }
type Nodes = {
  root: THREE.Group; coffee: THREE.Group; steak: THREE.Group; grinder: THREE.Group; cezve: THREE.Group; blender: THREE.Group
  cezveLiquid: THREE.Mesh; cezveFoam: THREE.Mesh; coffeeCupLiquid: THREE.Mesh; blenderLiquid: THREE.Mesh; remainderLiquid: THREE.Mesh; steakMesh: THREE.Mesh; steakFat: THREE.Group
  steakReady: THREE.Group; rawSteak: THREE.Group; pepperRaw: THREE.Group; pepperSlices: THREE.Group; yellowRaw: THREE.Group; yellowSlices: THREE.Group
  garlicRaw: THREE.Group; garlicSlices: THREE.Group; tomatoRaw: THREE.Group; tomatoSlices: THREE.Group; tomatoDice: THREE.Group
  chiliRaw: THREE.Group; chiliPieces: THREE.Group; oliveOil: THREE.Group; toast: THREE.Group; toastHalves: THREE.Group; plate: THREE.Group
  bacon: THREE.Group; steam: THREE.Group; panSteam: THREE.Group; stream: THREE.Mesh; decantStream: THREE.Mesh; cupStream: THREE.Mesh; waterJug: THREE.Group; beans: THREE.Group; grounds: THREE.Group
  butter: THREE.Group; coconut: THREE.Group; cinnamon: THREE.Group; remainder: THREE.Group
}

const mat = (color: string, roughness = .58, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
let warmRamp: THREE.DataTexture | null = null
function toon(color: string) {
  if (!warmRamp) {
    warmRamp = new THREE.DataTexture(new Uint8Array([43,35,43,255,105,73,71,255,187,133,98,255,246,218,173,255]),4,1,THREE.RGBAFormat)
    warmRamp.magFilter=THREE.NearestFilter;warmRamp.minFilter=THREE.NearestFilter;warmRamp.generateMipmaps=false;warmRamp.colorSpace=THREE.SRGBColorSpace;warmRamp.needsUpdate=true
  }
  return new THREE.MeshToonMaterial({color,gradientMap:warmRamp})
}
function woodMaterial() {
  const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256
  const ctx=canvas.getContext('2d')!
  ctx.fillStyle='#bd8959';ctx.fillRect(0,0,256,256)
  let seed=8128
  const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  for(let i=0;i<320;i++){
    const y=rand()*256, hue=rand()<.5?'#74452d':'#f0c58b'
    ctx.globalAlpha=.04+rand()*.12;ctx.strokeStyle=hue;ctx.lineWidth=.4+rand()*2.2
    ctx.beginPath();ctx.moveTo(0,y);ctx.bezierCurveTo(70,y+(rand()-.5)*8,170,y+(rand()-.5)*8,256,y+(rand()-.5)*5);ctx.stroke()
  }
  ctx.globalAlpha=1
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(2,1)
  return new THREE.MeshToonMaterial({map:texture,gradientMap:warmRamp??undefined,color:'#fff'})
}
function outline(parent:THREE.Object3D,source:THREE.Mesh,color='#4a302c',scale=1.035){
  const shell=new THREE.Mesh(source.geometry,new THREE.MeshBasicMaterial({color,side:THREE.BackSide}))
  shell.position.copy(source.position);shell.quaternion.copy(source.quaternion);shell.scale.copy(source.scale).multiplyScalar(scale);shell.renderOrder=source.renderOrder-1;parent.add(shell)
  return shell
}
const rounded = (w: number, h: number, d: number, radius = .12) => new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, w * .18, h * .42, d * .18))
const addMesh = (parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, x = 0, y = 0, z = 0) => {
  const mesh = new THREE.Mesh(geometry, material)
  mesh.position.set(x, y, z); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh)
  return mesh
}
function tube(points: THREE.Vector3[], radius: number, material: THREE.Material, parent: THREE.Object3D, segments = 32) {
  return addMesh(parent, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), segments, radius, 10, false), material)
}
function lathe(parent: THREE.Object3D, points: [number, number][], material: THREE.Material, x: number, y: number, z: number, segments = 64) {
  return addMesh(parent, new THREE.LatheGeometry(points.map(([r, h]) => new THREE.Vector2(r, h)), segments), material, x, y, z)
}
// A single continuous skin with recessed shoulders and a curled calyx.
function produceSkin(color:string, seed:number, bell:boolean){
  const g=new THREE.Group(),geo=new THREE.SphereGeometry(1,72,48)
  const pos=geo.attributes.position,colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),a=Math.atan2(z,x)
    const lobes=Math.cos(a*(bell?4:7)+seed+.23*y)
    const r=(bell?.47:.54)*(1+(bell?.112:.028)*lobes+.022*Math.sin(3*a))
    const radial=bell?Math.pow(Math.max(.00001,1-y*y),-.23)*(1+.09*y):1
    const dimple=Math.exp(-14*(1-y*y))
    const h=(bell?.504:.406)*y-(y>0?.15:-.05)*dimple+(bell?.055:.014)*lobes*(1-dimple)*y
    pos.setXYZ(i,x*r*radial,h+(bell?.5:.38),z*r*radial)
    const tint=.83+.12*y+.06*lobes
    colors.push(tint+.09,tint,tint*.91)
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
  const skin=new THREE.MeshPhysicalMaterial({color,vertexColors:true,roughness:.31,clearcoat:.32,clearcoatRoughness:.22})
  addMesh(g,geo,skin)
  const green=mat('#41632a',.54),top=bell?.89:.68
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3+seed
    const leaf=addMesh(g,new THREE.SphereGeometry(1,14,8),green,.135*Math.cos(a),top+.045,.135*Math.sin(a))
    leaf.scale.set(.18,.024,.052);leaf.rotation.y=-a;leaf.rotation.z=.33
  }
  tube([new THREE.Vector3(0,top-.04,0),new THREE.Vector3(.012,top+.13,0),new THREE.Vector3(.11,top+(bell?.25:.17),.04)],bell?.054:.029,green,g)
  return g
}
function pepper(color:string,seed:number){return produceSkin(color,seed,true)}
function tomato(){return produceSkin('#ec3920',.7,false)}
function garlic() {
  const g = new THREE.Group()
  const ivory = mat('#f6e5c4'), crease = mat('#d4c6a9', .6)
  for (let i=0;i<3;i++) {
    const unit = new THREE.Group(); unit.name = 'garlic-clove-' + i; unit.position.x = (i - 1) * .28; g.add(unit)
    const clove=addMesh(unit,new THREE.SphereGeometry(.22,32,20),ivory,0,.23,0)
    clove.scale.set(.8,1.15,.82)
    const v=clove.geometry.attributes.position
    for(let k=0;k<v.count;k++){
      const t=v.getY(k)/.22
      v.setXYZ(k,v.getX(k)*(1-.46*t)+.06*t*t,v.getY(k),v.getZ(k)*(1-.43*t))
    }
    clove.geometry.computeVertexNormals()
    tube([new THREE.Vector3(-.04,.38,0),new THREE.Vector3(.01,.49,0)],.012,crease,unit,8)
  }
  return g
}
function longChili(parent: THREE.Object3D, x: number, z: number, color = '#d83228') {
  const g = new THREE.Group(); g.position.set(x,.16,z);g.scale.setScalar(.68);g.rotation.y=-.52;parent.add(g)
  const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-.72,0,0),new THREE.Vector3(-.34,.04,.05),new THREE.Vector3(.08,.02,.02),new THREE.Vector3(.48,-.06,-.04),new THREE.Vector3(.78,-.19,-.08)])
  const chili=new THREE.TubeGeometry(curve,36,.14,12,false)
  const v=chili.attributes.position
  for(let i=0;i<v.count;i++){
    const t=Math.floor(i/13)/36,c=curve.getPointAt(t)
    const pt=new THREE.Vector3().fromBufferAttribute(v,i).lerp(c,t*t)
    v.setXYZ(i,pt.x,pt.y+.19*t*t,pt.z)
  }
  chili.computeVertexNormals()
  addMesh(g,chili,mat(color,.23))
  tube([new THREE.Vector3(-.73,.02,0),new THREE.Vector3(-.84,.12,.02),new THREE.Vector3(-.92,.1,.02)],.035,mat('#587447',.5),g,12)
  return g
}
function steakShape() {
  const shape = new THREE.Shape()
  const points = 40
  for (let i=0;i<points;i++) {
    const a=2*Math.PI*i/points, wobble=1+Math.sin(a*3+1.1)*.075+Math.cos(a*5-.6)*.035
    const x=Math.cos(a)*1.06*wobble, y=Math.sin(a)*.72*wobble
    if (!i) shape.moveTo(x,y); else shape.lineTo(x,y)
  }
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape,{depth:.30,bevelEnabled:true,bevelSegments:8,steps:1,bevelSize:.12,bevelThickness:.10,curveSegments:12})
  geometry.rotateX(-Math.PI/2)
  return geometry
}
// A cross-section, with a browned edge, tapered ends, rose centre and grain.
function carvedSteak(index:number){
  const piece=new THREE.Group()
  const outline=new THREE.Shape()
  const len=.50-.041*(index-2)**2
  for(let i=0;i<36;i++){
    const a=2*Math.PI*i/36
    const x=.123*Math.cos(a)*(1+.08*Math.sin(5*a+index))
    const z=len*Math.sin(a)+.03*Math.sin(3*a+index)
    if(i===0)outline.moveTo(x,z);else outline.lineTo(x,z)
  }
  outline.closePath()
  const crust=new THREE.ExtrudeGeometry(outline,{depth:.115,bevelSegments:4,bevelSize:.02,bevelThickness:.018})
  crust.rotateX(-Math.PI/2)
  addMesh(piece,crust,mat('#64301d',.5))
  const center=addMesh(piece,crust,mat('#ce7161',.32),0,.069,0)
  center.scale.set(.81,.54,.88)
  for(let i=0;i<8;i++){
    const z=len*(i-3.5)/5
    tube([new THREE.Vector3(-.064,.142,z-.025),new THREE.Vector3(.012,.143,z),new THREE.Vector3(.060,.142,z+.03)],i%3?.004:.007,mat(i%3?'#a24938':'#f1af89',.42),piece,6)
  }
  return piece
}
function toastSlice(parent: THREE.Object3D, x: number, z: number) {
  const g = new THREE.Group(); g.position.set(x,.78,z); parent.add(g)
  addMesh(g,rounded(1.48,.21,.9,.16),toon('#a75c33'),0,.05,0)
  const interior=addMesh(g,new RoundedBoxGeometry(1.34,.11,.76,8,.045),toon('#e6bd79'),0,.18,0)
  interior.name='bread-interior';interior.userData.rest=new Float32Array(interior.geometry.attributes.position.array)
  const crumb=toon('#f2d89d')
  for(let i=0;i<12;i++){
    const c=addMesh(g,new THREE.SphereGeometry(.025,8,6),crumb,Math.sin(i*9.3)*.52,.244,Math.cos(i*4.7)*.29)
    c.scale.set(1,.15,1)
  }
  return g
}
function cup(parent: THREE.Object3D, x: number, z: number, ceramic: THREE.Material) {
  const g = new THREE.Group(); g.position.set(x,.74,z); parent.add(g)
  lathe(g,[[0,0],[.28,0],[.39,.09],[.43,.67],[.40,.75],[.37,.68],[.34,.15],[0,.12]],ceramic,0,0,0,56)
  const handle=tube([new THREE.Vector3(.36,.54,0),new THREE.Vector3(.70,.56,0),new THREE.Vector3(.78,.42,0),new THREE.Vector3(.68,.24,0),new THREE.Vector3(.39,.27,0)],.055,ceramic,g,32)
  handle.castShadow=true
  for(const [h,r] of [[.72,.408],[.61,.426],[.14,.397]]){
    addMesh(g,new THREE.TorusGeometry(r,.012,8,56),mat('#ab723a',.28,.42),0,h,0).rotation.x=Math.PI/2
  }
  const enamel=mat('#195e6e',.23)
  for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    const petal=addMesh(g,new THREE.SphereGeometry(1,10,6),enamel,.416*Math.sin(a),.395,.416*Math.cos(a))
    petal.scale.set(.034,.12,.018);petal.rotation.y=a;petal.rotation.z=i%2?.28:-.28
  }
  return g
}

export function createSpecialRecipes(scene: THREE.Scene) {
  const n = {} as Nodes
  toon('#fff')
  n.root = new THREE.Group(); n.root.name = 'recipe-diorama'
  n.coffee = new THREE.Group(); n.coffee.position.set(0,0,0); n.root.add(n.coffee)
  n.steak = new THREE.Group(); n.steak.position.set(0,0,0); n.root.add(n.steak)
  const wood = woodMaterial(), lightWood = toon('#d6a66f'), ceramic = mat('#fff8e9',.23)
  const dark = mat('#34302e',.28,.22), copper = mat('#da743e',.31,.54), copperLight = mat('#e0a071',.24,.62)
  const board = (parent: THREE.Group) => {
    const b=addMesh(parent,rounded(6.8,.22,4.2,.22),wood,0,.62,0)
    for(let i=0;i<7;i++) addMesh(parent,rounded(6.15,.012,.018,.008),mat(i%2?'#c79360':'#98643f',.8),0,.738,-1.63+i*.53)
    for(const x of [-3.1,3.1]) for(const z of [-1.75,1.75]) addMesh(parent,new THREE.SphereGeometry(.035,12,8),mat('#765034',.52),x,.741,z)
    b.receiveShadow=true
  }
  board(n.coffee); board(n.steak)
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(42,42),mat('#d6bea0',.9));floor.rotation.x=-Math.PI/2;floor.position.y=.43;floor.receiveShadow=true;n.root.add(floor)
  const wall=addMesh(n.root,rounded(24,8,.32,.28),toon('#efe2cc'),0,4.35,-4.3);wall.receiveShadow=true
  addMesh(n.root,rounded(22,1.55,.18,.12),toon('#c8d3c4'),0,1.7,-4.06)
  for(let x=-10;x<=10;x+=1.1)addMesh(n.root,rounded(.025,1.42,.035,.01),mat('#b4c1b2',.74),x,1.7,-3.94)
  for(let y=1.05;y<2.5;y+=.72)addMesh(n.root,rounded(21.5,.025,.035,.01),mat('#b4c1b2',.74),0,y,-3.93)
  addMesh(n.root,rounded(5.15,2.55,.22,.12),mat('#78604a',.42),0,3.55,-3.98)
  addMesh(n.root,rounded(4.78,2.22,.08,.08),new THREE.MeshBasicMaterial({color:'#a9c5c6'}),0,3.57,-3.82)
  addMesh(n.root,rounded(.105,2.35,.12,.04),toon('#f4e3c9'),0,3.55,-3.73)
  addMesh(n.root,rounded(4.95,.11,.12,.04),toon('#f4e3c9'),0,3.55,-3.73)
  const sill=addMesh(n.root,rounded(5.5,.18,.48,.08),wood,0,2.25,-3.75);sill.castShadow=true
  const shelf=addMesh(n.root,rounded(3.2,.16,.68,.08),wood,-6.2,2.55,-3.55);shelf.castShadow=true
  for(const [x,color] of [[-7.15,'#809678'],[-6.3,'#b98560'],[-5.45,'#d7c39e']] as [number,string][]){
    lathe(n.root,[[0,0],[.19,0],[.23,.1],[.22,.55],[.17,.61],[0,.58]],toon(color),x,2.65,-3.46,36)
    const stopper=addMesh(n.root,new THREE.SphereGeometry(.14,16,12),toon('#728766'),x,3.35,-3.46);stopper.scale.set(1,.12,1)
  }
  lathe(n.root,[[0,0],[.22,0],[.29,.13],[.24,.5],[.18,.54],[0,.52]],toon('#bd805a'),5.9,.7,-2.65,40)
  for(let i=0;i<9;i++){
    const leaf=addMesh(n.root,new THREE.SphereGeometry(.12,12,8),toon(i%2?'#62835c':'#78936a'),5.9+Math.sin(i*2.7)*.34,1.34+(i%3)*.10,-2.65+Math.cos(i*2.7)*.28)
    leaf.scale.set(.55,1.8,.48);leaf.rotation.z=Math.sin(i*1.6)*.5
  }

  // Coffee station: turned copper cezve, hand grinder, blender, serving cup and a ceramic remainder pot.
  const beanMat=mat('#6a3b25',.46), coffeeMat=mat('#42251d',.24), metal=mat('#8b8178',.22,.72)
  n.grinder=new THREE.Group(); n.grinder.position.set(-2.2,.75,-.7); n.coffee.add(n.grinder)
  const walnut=mat('#68361f',.42),brass=mat('#dc9645',.25,.58)
  lathe(n.grinder,[[0,0],[.44,0],[.45,.09],[.38,.14],[.33,.68],[.39,.77],[.36,.88],[0,.88]],walnut,0,0,0)
  for(const [h,r] of [[.11,.41],[.67,.34],[.78,.38],[1.24,.5]]){
    addMesh(n.grinder,new THREE.TorusGeometry(r,.024,10,48),brass,0,h,0).rotation.x=Math.PI/2
  }
  lathe(n.grinder,[[.20,.84],[.46,1.05],[.51,1.24],[.47,1.24],[.426,1.07],[.15,.88],[0,.86]],brass,0,0,0)
  addMesh(n.grinder,new THREE.CylinderGeometry(.056,.067,.58,20),metal,0,1.17,0)
  const crank=new THREE.Group();crank.name='crank';crank.position.set(0,1.45,0);n.grinder.add(crank)
  tube([new THREE.Vector3(),new THREE.Vector3(.26,.08,0),new THREE.Vector3(.65,.085,0),new THREE.Vector3(.65,.24,0)],.04,metal,crank)
  lathe(crank,[[0,0],[.075,0],[.11,.07],[.085,.21],[0,.23]],walnut,.65,.19,0)
  const drawer=new THREE.Group();n.grinder.add(drawer)
  addMesh(drawer,rounded(.55,.21,.56,.035),walnut,0,.225,.07)
  addMesh(drawer,rounded(.58,.305,.066,.028),wood,0,.265,.37)
  addMesh(drawer,new THREE.SphereGeometry(.062,16,10),brass,0,.26,.45)
  const scoop=new THREE.Group();n.coffee.add(scoop)
  lathe(scoop,[[0,0],[.28,0],[.37,.07],[.42,.24],[.39,.25],[.34,.10],[0,.08]],ceramic,0,0,0)
  addMesh(scoop,rounded(.16,.095,.64,.04),walnut,0,.16,.66)
  const grip=new THREE.Group();scoop.add(grip)
  const skin=mat('#bb7850',.7)
  const palm=addMesh(grip,new THREE.SphereGeometry(.18,20,14),skin,.02,.28,.8);palm.scale.set(1.1,.64,1.14)
  for(let i=0;i<4;i++)addMesh(grip,new THREE.CapsuleGeometry(.048,.1,4,8),skin,-.092,.17,.65+i*.093).rotation.z=.34
  addMesh(grip,new THREE.CapsuleGeometry(.065,.14,4,8),skin,.109,.21,.73).rotation.x=.64
  const hand=grip.clone()
  hand.position.set(.63,.08,-.80)
  const milling=new THREE.Group();milling.add(hand);n.coffee.add(milling)
  const arm=new THREE.Group();n.coffee.add(arm)
  addMesh(arm,new THREE.CapsuleGeometry(.123,.52,5,16),skin,0,0,.32).rotation.x=Math.PI/2
  const cotton=mat('#266259',.86)
  addMesh(arm,new THREE.CylinderGeometry(.31,.16,6,24),cotton,0,0,3.54).rotation.x=Math.PI/2
  addMesh(arm,new THREE.CylinderGeometry(.178,.174,.14,24),mat('#448773',.78),0,0,.55).rotation.x=Math.PI/2
  n.beans=new THREE.Group();n.coffee.add(n.beans)
  let flipAt=-Infinity,flipped=false
  let loadingAt=-Infinity,loaded=false,grindSeconds=0,turn=0
  const beanGeo=new THREE.SphereGeometry(1,32,20)
  const v=beanGeo.attributes.position, shades=[]
  for(let j=0;j<v.count;j++){
    const x=v.getX(j),z=v.getZ(j),y=v.getY(j)
    const groove=Math.exp(-90*(z+.11*Math.sin(4*x))**2)*Math.max(y,0)
    v.setXYZ(j,x*.094,(y-.55*groove)*.056,z*.062)
    const shade=1-.86*groove;shades.push(shade,shade,shade)
  }
  beanGeo.computeVertexNormals();beanGeo.setAttribute('color',new THREE.Float32BufferAttribute(shades,3));beanMat.vertexColors=true
  for(let i=0;i<26;i++){
    const radius=.058*Math.sqrt(i)
    const bean=addMesh(n.beans,beanGeo,beanMat,Math.sin(i*2.4)*radius,.045+(i%3)*.035,Math.cos(i*2.4)*radius)
    bean.rotation.y=i;bean.userData.rest=bean.position.clone().add(new THREE.Vector3(0,.123,0))
  }
  n.grounds=new THREE.Group(); n.grounds.position.set(0,.298,.07); drawer.add(n.grounds)
  for(let i=0;i<34;i++){const ground=addMesh(n.grounds,new THREE.SphereGeometry(.035,10,8),mat(i%3?'#573527':'#76503a',.68),Math.sin(i*8)*.21,.06+(i%6)*.012,Math.cos(i*3)*.21);ground.scale.set(1.4,.4,1)}

  n.cezve=new THREE.Group(); n.cezve.position.set(-.25,.77,-.35); n.coffee.add(n.cezve)
  const potBody=lathe(n.cezve,[[0,0],[.40,0],[.53,.1],[.48,.22],[.36,.52],[.27,.82],[.28,.91],[.34,.94],[.32,1.02],[.27,.99],[.24,.87],[.31,.53],[.39,.21],[0,.13]],copper,0,0,0,72)
  potBody.material.side=THREE.DoubleSide
  for(const [r,h] of [[.516,.15],[.473,.245],[.328,.64],[.31,.69],[.277,.85]]){
    addMesh(n.cezve,new THREE.TorusGeometry(r,.014,8,64),copperLight,0,h,0).rotation.x=Math.PI/2
  }
  const spout=new THREE.Shape()
  spout.moveTo(-.25,-.16);spout.lineTo(-.52,0);spout.lineTo(-.25,.16);spout.closePath()
  const pourLip=addMesh(n.cezve,new THREE.ExtrudeGeometry(spout,{depth:.028,bevelSize:.014,bevelThickness:.014,bevelSegments:3}),copperLight,0,1.005,0)
  pourLip.rotation.x=Math.PI/2
  tube([new THREE.Vector3(.26,.65,0),new THREE.Vector3(.48,.73,.11),new THREE.Vector3(.62,.8,.22)],.064,copperLight,n.cezve)

  const lip=addMesh(n.cezve,new THREE.TorusGeometry(.325,.044,12,72),copperLight,0,1.0,0);lip.rotation.x=Math.PI/2
  tube([new THREE.Vector3(.56,.78,.18),new THREE.Vector3(.83,.83,.5),new THREE.Vector3(1.03,.86,.89),new THREE.Vector3(1.22,.93,1.36)],.103,mat('#613523',.34),n.cezve,28)
      addMesh(n.cezve,new THREE.CylinderGeometry(.70,.73,.11,64),dark,0,-.08,0)
  const fire=addMesh(n.cezve,new THREE.TorusGeometry(.52,.05,10,72),mat('#e77e42',.32,.22),0,.0,0); fire.rotation.x=Math.PI/2
  fire.name='burner-ring'
  n.cezveLiquid=addMesh(n.cezve,new THREE.CylinderGeometry(.26,.39,1,48),coffeeMat,0,.18,0); n.cezveLiquid.name='liquid'
  n.cezveFoam=addMesh(n.cezve,new THREE.CylinderGeometry(.28,.29,.12,48),mat('#d39b66',.38),0,.25,0);n.cezveFoam.name='foam';n.cezveFoam.visible=false
  addMesh(n.coffee,rounded(1.35,.10,1.05,.12),lightWood,-2.16,.78,.7)
  const jar=new THREE.Group(); jar.position.set(1.18,.75,-.4); n.coffee.add(jar)
  addMesh(jar,new THREE.CylinderGeometry(.55,.50,1.2,48,1,true),new THREE.MeshPhysicalMaterial({color:'#a9c9c4',roughness:.11,metalness:.04,transparent:true,opacity:.42,side:THREE.DoubleSide}),0,.63,0)
  const jarHandle=tube([new THREE.Vector3(.48,1.03,0),new THREE.Vector3(.78,1.02,0),new THREE.Vector3(.85,.72,0),new THREE.Vector3(.75,.38,0),new THREE.Vector3(.47,.35,0)],.046,metal,jar,32)
  jarHandle.castShadow=true
  const ring=addMesh(jar,new THREE.TorusGeometry(.53,.052,12,64),metal,0,1.25,0);ring.rotation.x=Math.PI/2
  addMesh(jar,new THREE.CylinderGeometry(.52,.52,.11,48),dark,0,.12,0)
  const blade1=addMesh(jar,rounded(.66,.035,.075,.025),metal,0,.23,0);blade1.name='blade-a';blade1.rotation.y=.56
  const blade2=addMesh(jar,rounded(.66,.035,.075,.025),metal,0,.23,0);blade2.name='blade-b';blade2.rotation.y=-.56
  addMesh(jar,new THREE.TorusGeometry(.13,.04,8,24),metal,.3,1.37,0)
  n.blenderLiquid=addMesh(jar,new THREE.CylinderGeometry(.46,.43,.95,48),coffeeMat,0,.16,0);n.blenderLiquid.name='blend-liquid'
  const swirl=addMesh(jar,new THREE.TorusGeometry(.25,.028,8,40),mat('#ba8053',.28),0,.2,0);swirl.name='swirl';swirl.rotation.x=Math.PI/2
  n.blender=jar
  const cupGroup=cup(n.coffee,2.45,-.35,ceramic)
  n.coffeeCupLiquid=addMesh(cupGroup,new THREE.CylinderGeometry(.34,.32,.65,48),coffeeMat,0,.15,0);n.coffeeCupLiquid.name='cup-liquid'
  addMesh(n.coffee,new THREE.CylinderGeometry(.67,.64,.08,56),ceramic,2.45,.78,-.35)
  addMesh(n.coffee,new THREE.TorusGeometry(.49,.024,8,48),mat('#bd8c57',.32,.2),2.45,.83,-.35).rotation.x=Math.PI/2
  n.remainder=new THREE.Group();n.remainder.position.set(2.45,.75,1.15);n.coffee.add(n.remainder)
  lathe(n.remainder,[[0,0],[.34,0],[.44,.12],[.45,.52],[.4,.60],[.37,.52],[.36,.16],[0,.15]],mat('#829183',.28),0,0,0,56)
  n.remainderLiquid=addMesh(n.remainder,new THREE.CylinderGeometry(.34,.36,.48,40),coffeeMat,0,.4,0);n.remainderLiquid.name='remainder-liquid';n.remainderLiquid.visible=false
  tube([new THREE.Vector3(.4,.42,0),new THREE.Vector3(.73,.5,0),new THREE.Vector3(.86,.25,0),new THREE.Vector3(.43,.2,0)],.05,mat('#829183',.28),n.remainder,28)
  n.butter=new THREE.Group();n.butter.position.set(-.8,.78,1.25);n.coffee.add(n.butter)
  for(let i=0;i<4;i++){const b=addMesh(n.butter,rounded(.28,.18,.26,.06),mat('#f0d27e',.32),i*.25,.06,0);b.rotation.y=i*.25}
  n.coconut=new THREE.Group();n.coconut.position.set(.05,.79,1.35);n.coffee.add(n.coconut)
  lathe(n.coconut,[[0,0],[.26,0],[.37,.12],[.4,.3],[.32,.38],[.16,.36],[0,.34]],mat('#d4c18e',.45),0,0,0,48)
  n.cinnamon=new THREE.Group();n.cinnamon.position.set(.88,.81,1.3);n.coffee.add(n.cinnamon)
  const spice=mat('#9a5533',.68);for(let i=0;i<24;i++)addMesh(n.cinnamon,new THREE.SphereGeometry(.025,8,6),spice,Math.sin(i*6.2)*.24,.08,Math.cos(i*8.1)*.22)
  n.steam=new THREE.Group();n.steam.position.set(-.25,1.8,-.35);n.coffee.add(n.steam)
  const steamMat=new THREE.MeshBasicMaterial({color:'#fff4df',transparent:true,opacity:.24})
  for(let i=0;i<7;i++){const puff=addMesh(n.steam,new THREE.SphereGeometry(.10+i*.008,14,10),steamMat,Math.sin(i*2)*.22,i*.17,Math.cos(i*1.6)*.13);puff.name='steam'}
  n.steam.visible=false
  n.waterJug=new THREE.Group();n.waterJug.position.set(-1.8,.78,.72);n.coffee.add(n.waterJug)
  lathe(n.waterJug,[[0,0],[.24,0],[.32,.08],[.34,.40],[.29,.50],[.15,.58],[.09,.70],[.08,.76],[0,.76]],mat('#b7c5b5',.25,.08),0,0,0,56)
  tube([new THREE.Vector3(.13,.54,0),new THREE.Vector3(.42,.63,0),new THREE.Vector3(.56,.44,0),new THREE.Vector3(.42,.22,0),new THREE.Vector3(.30,.21,0)],.045,mat('#788b7d',.32),n.waterJug,28)
  tube([new THREE.Vector3(.04,.67,0),new THREE.Vector3(-.12,.91,0),new THREE.Vector3(-.35,1.0,0)],.055,mat('#788b7d',.32),n.waterJug,18)
  const jugLid=addMesh(n.waterJug,new THREE.SphereGeometry(.16,22,14),mat('#839281',.34),0,.76,0);jugLid.scale.set(1,.17,1)
  n.waterJug.visible=false
  const waterPath = new THREE.CatmullRomCurve3([new THREE.Vector3(-2.06,1.64,.72),new THREE.Vector3(-1.32,2.03,.30),new THREE.Vector3(-.56,1.8,-.25)])
  n.stream=addMesh(n.coffee,new THREE.TubeGeometry(waterPath,24,.035,10,false),mat('#c4d9d3',.18));n.stream.visible=false
  const decantPath=new THREE.CatmullRomCurve3([new THREE.Vector3(1.22,1.48,-.35),new THREE.Vector3(1.38,1.32,-.37),new THREE.Vector3(1.38,1.06,-.4)])
  n.decantStream=addMesh(n.coffee,new THREE.TubeGeometry(decantPath,20,.045,12,false),mat('#49281e',.2));n.decantStream.visible=false
  const cupPath=new THREE.CatmullRomCurve3([new THREE.Vector3(1.66,2.54,-.2),new THREE.Vector3(1.95,2.08,-.25),new THREE.Vector3(2.42,1.56,-.30)])
  n.cupStream=addMesh(n.coffee,new THREE.TubeGeometry(cupPath,24,.035,10,false),mat('#452a22',.24));n.cupStream.visible=false
  n.coffee.visible=false

  // Steak station: curated mise-en-place, curved produce, engraved pan and recognizable finished sandwich.
  n.plate=new THREE.Group();n.plate.position.set(1.95,.79,.64);n.steak.add(n.plate)
  addMesh(n.plate,new THREE.CylinderGeometry(1.07,1.00,.15,64),ceramic,0,.02,0)
  const plateRim=addMesh(n.plate,new THREE.TorusGeometry(.88,.045,12,72),mat('#c7a77e',.24),0,.105,0);plateRim.rotation.x=Math.PI/2
  n.pepperRaw=new THREE.Group();n.pepperRaw.position.set(-2.45,.76,-1.1);n.steak.add(n.pepperRaw)
  const red=pepper('#ce493a',1.2);red.rotation.z=-.1;n.pepperRaw.add(red)
  n.yellowRaw=new THREE.Group();n.yellowRaw.position.set(-1.22,.76,-1.2);n.steak.add(n.yellowRaw)
  const yellow=pepper('#e2ae42',2.4);yellow.rotation.z=.08;n.yellowRaw.add(yellow)
  n.tomatoRaw=new THREE.Group();n.tomatoRaw.position.set(.15,.77,-1.15);n.steak.add(n.tomatoRaw);const tomatoWhole=tomato();n.tomatoRaw.add(tomatoWhole)
  n.garlicRaw=new THREE.Group();n.garlicRaw.position.set(1.36,.78,-1.1);n.steak.add(n.garlicRaw);n.garlicRaw.add(garlic())
  n.chiliRaw=new THREE.Group();n.chiliRaw.position.set(2.58,.78,-1.02);n.steak.add(n.chiliRaw);longChili(n.chiliRaw,0,0,'#c93027')
  n.rawSteak=new THREE.Group();n.rawSteak.position.set(-2.36,.82,1.16);n.steak.add(n.rawSteak)
  addMesh(n.rawSteak,new THREE.CylinderGeometry(.9,.86,.10,56),ceramic,0,.03,0)
  const rawCut=addMesh(n.rawSteak,steakShape(),kitchenSurface('#be6554',.43,0,'steak'),0,.16,0);rawCut.name='resting-steak';rawCut.scale.set(.68,.72,1)
  rawCut.rotation.y=-.34
  rawCut.scale.set(.71,.61,.83)
  const labelPlates=[[-2.45,-1.1],[-1.22,-1.2],[.15,-1.15],[1.36,-1.1],[2.58,-1.02]]
  for(const [x,z] of labelPlates){const dish=addMesh(n.steak,new THREE.CylinderGeometry(.55,.48,.06,40),ceramic,x,.74,z);dish.receiveShadow=true}
  // Re-add ingredients atop their dishes after the ceramic mise-en-place saucers.
  n.pepperRaw.position.y=.81;n.yellowRaw.position.y=.81;n.tomatoRaw.position.y=.81;n.garlicRaw.position.y=.81;n.chiliRaw.position.y=.81
  // Prep board with a rounded perimeter and a dark, metal-rimmed skillet.
  addMesh(n.steak,rounded(3.75,.12,2.05,.16),lightWood,-.55,.77,.95)
  for(let i=0;i<5;i++)addMesh(n.steak,rounded(3.38,.01,.018,.007),mat('#b98250',.78),-.55,.84,.18+i*.36)
  const pan=new THREE.Group();pan.position.set(-.2,.83,.85);n.steak.add(pan)
  addMesh(pan,new THREE.LatheGeometry([[0,0],[1.10,0],[1.21,.04],[1.31,.20],[1.37,.46],[1.31,.46],[1.21,.34],[1.16,.29],[0,.29]].map(([r,y])=>new THREE.Vector2(r,y)),72),dark,0,0,0)
  const panLip=addMesh(pan,new THREE.TorusGeometry(1.34,.04,14,72),metal,0,.46,0);panLip.rotation.x=Math.PI/2
  const burnerRing=addMesh(pan,new THREE.TorusGeometry(.92,.045,10,64),mat('#000000',.3,.15),0,-.01,0);burnerRing.rotation.x=Math.PI/2;burnerRing.name='burner-ring'
  addMesh(pan,new THREE.CylinderGeometry(1.22,1.16,.045,64),mat('#544943',.28,.18),0,.285,0)
  const handleGroup=new THREE.Group();handleGroup.position.set(1.22,.33,0);pan.add(handleGroup)
  addMesh(handleGroup,rounded(.44,.19,.28,.05),metal,.22,.036,0)
  for(const x of [.58,.91])addMesh(handleGroup,new THREE.CylinderGeometry(.036,.036,.03,14),metal,x,.2,0)
  addMesh(handleGroup,new THREE.SphereGeometry(.15,20,12),mat('#4a3027',.42),1.13,.08,0)
  addMesh(handleGroup,new THREE.TorusGeometry(.093,.024,8,24),metal,1.32,.08,0).rotation.x=Math.PI/2
  const handlePath=new THREE.CatmullRomCurve3([new THREE.Vector3(0,0,0),new THREE.Vector3(.35,.04,0),new THREE.Vector3(.75,.05,0),new THREE.Vector3(1.13,.08,0)])
  addMesh(handleGroup,new THREE.TubeGeometry(handlePath,28,.15,16,false),mat('#4a3027',.42))
  const oil=addMesh(pan,new THREE.CircleGeometry(.65,48),mat('#d7a344',.22,.12),0,.319,0);oil.rotation.x=-Math.PI/2;oil.visible=false
  n.oliveOil=new THREE.Group();n.oliveOil.position.set(-.2,1.16,.85);n.steak.add(n.oliveOil)
  for(let i=0;i<24;i++){const drop=addMesh(n.oliveOil,new THREE.SphereGeometry(.09,16,10),mat('#c89c46',.22,.08),Math.sin(i*9)*.92,.02,Math.cos(i*5)*.8);drop.scale.set(1,.12,1)}
  n.steakMesh=addMesh(pan,steakShape(),kitchenSurface('#a64e43',.34,0,'steak'),-.08,.37,0);n.steakMesh.name='steak';n.steakMesh.scale.set(.82,.83,.94)
  // The tips and the steak share a pivot through the entire turn.
  const tongs=new THREE.Group()
  tongs.visible=false
  n.steakMesh.add(tongs)
  const tongGrip=mat('#41291e',.5)
  for(const side of [-1,1]){
    const y=.15+side*.27
    const jaw=addMesh(tongs,new THREE.SphereGeometry(1,20,12),metal,.04,y,.51)
    jaw.scale.set(.18,.048,.22)
    tube([new THREE.Vector3(.04,y,.54),new THREE.Vector3(.04,y,.95),new THREE.Vector3(.04,.15+side*.16,1.9),new THREE.Vector3(.04,.15,3.8)],.049,metal,tongs)
    tube([new THREE.Vector3(.04,.15+side*.16,1.9),new THREE.Vector3(.04,.15+side*.094,2.7),new THREE.Vector3(.04,.15,3.8)],.08,tongGrip,tongs)
  }
  n.steakFat=new THREE.Group();n.steakFat.name='steak-fat-lines';pan.add(n.steakFat)
  const fat=mat('#f1d7ae',.42)
  for(let i=0;i<4;i++)tube([new THREE.Vector3(-.78+i*.23,.76,-.38),new THREE.Vector3(-.35+i*.21,.76,-.20),new THREE.Vector3(.12+i*.16,.76,-.12)],.018,fat,n.steakFat,22)
  n.steakReady=new THREE.Group();n.steakReady.position.copy(n.plate.position);n.steak.add(n.steakReady)
  for(let i=0;i<2;i++){
    const bread=toastSlice(n.steakReady,-.33+i*.66,0)
    bread.position.y=.16;bread.scale.set(.51,.76,1.15);bread.rotation.y=(i-.5)*.24
  }
  const cookedVeg=new THREE.Group();n.steakReady.add(cookedVeg)
  const meatFan=new THREE.Group();n.steakReady.add(meatFan)
  for(let i=0;i<5;i++){
    const piece=carvedSteak(i)
    piece.position.set((i-2)*.214,.435+i*.019,.07*Math.cos(i))
    piece.rotation.set(.04,(i-2)*.14-.27,-.32)
    meatFan.add(piece)
  }
  for(let i=0;i<19;i++){
    const a=i*2.4,r=.31+.40*(i%4)/3
    const x=Math.sin(a)*r,z=Math.cos(a)*r*.77
    tube([new THREE.Vector3(x-.18,.35,z+.04),new THREE.Vector3(x,.39,z-.035),new THREE.Vector3(x+.14,.37,z+.035)],.049,mat(i%3?'#c73c1a':'#efa224',.34),cookedVeg,8)
    const herb=addMesh(meatFan,new THREE.SphereGeometry(.041,9,6),mat(i%2?'#627028':'#415c25',.72),x*.7,.59+.09*x,z*.56)
    herb.scale.set(.52,.38,1.6);herb.rotation.y=a
  }
  n.pepperSlices=new THREE.Group();n.pepperSlices.position.set(-2.35,.87,-.65);n.steak.add(n.pepperSlices)
  n.yellowSlices=new THREE.Group();n.yellowSlices.position.set(-1.22,.87,-.65);n.steak.add(n.yellowSlices)
  for(let i=0;i<8;i++){
    const r=addMesh(n.pepperSlices,rounded(.68,.045,.09,.04),mat(i%2?'#d4503c':'#bd3c31',.36),i*.1-.3,.02,Math.sin(i*2)*.21);r.rotation.y=(i-3)*.12
    const y=addMesh(n.yellowSlices,rounded(.58,.04,.08,.035),mat('#edc557',.36),i*.075-.25,.02,Math.cos(i*2)*.18);y.rotation.y=(i-3)*.1
  }
  n.garlicSlices=new THREE.Group();n.garlicSlices.position.set(1.35,.88,-.65);n.steak.add(n.garlicSlices)
  for(let clove=0;clove<3;clove++){
    const bundle=new THREE.Group();bundle.name='sliced-garlic-clove-'+clove;bundle.position.x=(clove-1)*.30;n.garlicSlices.add(bundle)
    for(let i=0;i<3;i++){
      const x=(i-1)*.10
      const disc=addMesh(bundle,new THREE.CylinderGeometry(.085,.09,.024,32),toon('#f4ead7'),x,.025,Math.sin(i*2+clove)*.045)
      disc.rotation.z=(i-1)*.12
      const ring=addMesh(bundle,new THREE.TorusGeometry(.047,.006,6,24),mat('#d6c6a7',.65),x,.039,disc.position.z)
      ring.rotation.x=Math.PI/2
    }
  }
  n.tomatoSlices=new THREE.Group();n.tomatoSlices.position.set(.1,.86,-.65);n.steak.add(n.tomatoSlices)
  for(let i=0;i<5;i++){
    const sl=addMesh(n.tomatoSlices,new THREE.CylinderGeometry(.33,.31,.06,40),mat('#d94932',.38),i*.18-.36,.02,Math.sin(i*3)*.16);sl.scale.set(1,.55,.84)
    const flesh=addMesh(n.tomatoSlices,new THREE.TorusGeometry(.24,.024,8,32),mat('#fa8362',.38),sl.position.x,.057,sl.position.z)
    flesh.rotation.x=-Math.PI/2
    for(let k=0;k<12;k++){
      const a=k*Math.PI/6,r=.14+.032*Math.sin(3*a)
      const seed=addMesh(sl,new THREE.SphereGeometry(.019,8,5),mat('#ffd887'),r*Math.cos(a),.035,r*Math.sin(a))
      seed.scale.set(1.6,.48,.8);seed.rotation.y=-a
    }
  }
  n.tomatoDice=new THREE.Group();n.tomatoDice.position.set(.1,.9,.95);n.steak.add(n.tomatoDice)
  for(let i=0;i<25;i++){const d=addMesh(n.tomatoDice,rounded(.14,.08,.13,.025),mat(i%3?'#d84a35':'#e6674b',.42),((i%5)-2)*.17,.025+Math.floor(i/5)*.04,(Math.floor(i/5)-2)*.14);d.rotation.y=i*.5}
  n.chiliPieces=new THREE.Group();n.chiliPieces.position.set(2.48,.88,.96);n.steak.add(n.chiliPieces)
  for(let i=0;i<6;i++){
    const piece=addMesh(n.chiliPieces,new THREE.TorusGeometry(.105,.05,12,28),mat('#c63227',.34),i*.2-.5,.05,Math.sin(i*2)*.18);piece.rotation.x=Math.PI/2
    addMesh(n.chiliPieces,new THREE.SphereGeometry(.025,10,8),mat('#f5dfb1',.58),piece.position.x,.104,piece.position.z)
  }
  n.toast=new THREE.Group();n.toast.position.set(-.2,.33,.85);n.steak.add(n.toast)
  const first=toastSlice(n.toast,-.52,0), second=toastSlice(n.toast,.52,0)
  first.visible=false;second.visible=false
  n.toast.userData.slices=[first,second]
  n.toastHalves=new THREE.Group();n.toast.add(n.toastHalves)
  for(let i=0;i<4;i++){
    const source=i<2?-.52:.52, side=i%2
    const half=toastSlice(n.toastHalves,source+(side?-.17:.17),0)
    half.scale.x=.5;half.scale.z=.72;half.visible=false
  }
  const spatula=new THREE.Group();spatula.name='spatula'
  addMesh(spatula,rounded(.78,.055,.34,.1),metal,0,.0,-.35)
  const spatulaHandle=new THREE.CylinderGeometry(.055,.07,.8,20)
  const shaft=addMesh(spatula,spatulaHandle,wood,0,.38,.04);shaft.rotation.x=.15
  addMesh(spatula,new THREE.SphereGeometry(.095,18,12),mat('#75472e',.48),0,.78,.08)
  const toastPress = new THREE.Group()
  const pressMetal = mat('#b8b2a1', .42)
  addMesh(toastPress,new THREE.CylinderGeometry(.34,.38,.07,48),pressMetal,0,.035,0)
  const handle = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-.23,.065,0),new THREE.Vector3(-.17,.23,0),
    new THREE.Vector3(.17,.23,0),new THREE.Vector3(.23,.065,0),
  ])
  tube(handle.points,.037,pressMetal,toastPress)
  addMesh(toastPress,rounded(.30,.085,.10,.04),wood,0,.24,0)
  n.steak.add(toastPress)
  n.steak.add(spatula);n.plate.visible=false;n.steakReady.visible=false
  n.panSteam=new THREE.Group();n.panSteam.position.set(-.2,1.2,.85);n.steak.add(n.panSteam)
  const panSteamMaterial=new THREE.MeshBasicMaterial({color:'#fff1df',transparent:true,opacity:.085,depthWrite:false})
  for(let i=0;i<8;i++){const puff=addMesh(n.panSteam,new THREE.SphereGeometry(.085+i*.009,14,10),panSteamMaterial,Math.sin(i*2)*.35,i*.15,Math.cos(i*1.5)*.24);puff.name='steam'}
  n.panSteam.visible=false
  n.bacon=new THREE.Group();n.bacon.position.copy(n.rawSteak.position);n.steak.add(n.bacon)
  const steakSlices=Array.from({length:5},(_,i)=>{
    const part=carvedSteak(i)
    n.bacon.add(part)
    return part
  })
  const drips=mat('#d9a64a',.19,.04)
  drips.transparent=true;drips.opacity=.39
  oil.material=drips
  n.oliveOil.children.forEach((v,i)=>{
    const drop=v as THREE.Mesh
    drop.material=drips
    const size=.21+.36*Math.sin(i*17)**2
    v.scale.set(size,.065,size*1.36)
  })
  n.stream.visible=false
  n.steak.visible=false
  scene.add(n.root)
  return {
    nodes:n,
    async loadGrinder(){
      loadingAt=performance.now();loaded=true
      await new Promise(resolve=>setTimeout(resolve,2400))
    },
    update(state: SpecialRecipeView) {
      n.coffee.visible=state.dish==='cezve'; n.steak.visible=state.dish==='steak'
      const measures=state.run?.measures??[], has=(id:string)=>measures.some(m=>m.id===id), count=(prefix:string)=>measures.filter(m=>m.id.startsWith(prefix)).length
      if(state.dish==='cezve'){
        const beansMeasure=measures.find(m=>m.id==='cezve-beans')?.amount??(state.stepId==='cezve-beans'?state.progress:0)
        n.beans.visible=!has('cezve-grind')
        n.beans.children.forEach((bean,i)=>{bean.visible=i<(state.run?Math.round(Math.max(0,Math.min(40,beansMeasure))/20*26):26)})
        loaded=has('cezve-grind')||state.stepId==='cezve-grind'&&(loaded||state.run?.started!=null)
        if(!loaded)loadingAt=-Infinity
        grindSeconds=has('cezve-grind')?15:loaded?Math.min(15,state.run?.activeSeconds??0):0
        if(!loaded)turn=0
        const water=measures.filter(m=>m.id.startsWith('cezve-water')).reduce((a,m)=>a+m.amount,0)+(state.stepId?.startsWith('cezve-water')?state.progress:0)
        const foamCount=count('cezve-foam')
        n.steam.visible=water>0&&(state.stepId?.startsWith('cezve-foam')===true||foamCount>0)
        n.cezveLiquid.scale.y=Math.max(.02,Math.min(.64,water/300*.64)); n.cezveLiquid.position.y=.11+n.cezveLiquid.scale.y*.5
        n.cezveFoam.visible=foamCount>0||state.stepId?.startsWith('cezve-foam')===true
        const foamProgress=state.stepId?.startsWith('cezve-foam')?Math.min(1.3,state.run?.foamHeight??0):0
        n.cezveFoam.scale.set(.9+foamProgress*.72,.65+foamProgress*3,.9+foamProgress*.72);n.cezveFoam.position.y=.27+foamProgress*.12
        const lift=state.stepId?.startsWith('cezve-foam')&&state.run?.flow===0?.70:0
        n.cezve.position.y=.77+lift+Math.sin(state.elapsed*5)*.018*(foamProgress>.8?1:0)
        n.grounds.visible=grindSeconds>0
        n.grounds.scale.setScalar(Math.sqrt(grindSeconds/15))
        const decanted=has('cezve-decant')?.48:state.stepId==='cezve-decant'?Math.min(.48,state.progress/200*.48):0
        n.blenderLiquid.scale.y=Math.max(.015,Math.min(.9,decanted+(has('cezve-butter')?.10:0)+(has('cezve-coconut')?.10:0)+(has('cezve-cinnamon')?.08:0)))
        n.blenderLiquid.position.y=.16+n.blenderLiquid.scale.y*.48
        const blend=state.stepId==='cezve-blend'&&state.run?.flow===1; n.blender.userData.blending=blend
        const swirl=n.blender.getObjectByName('swirl');if(swirl)swirl.visible=has('cezve-decant')
        n.coffeeCupLiquid.scale.y=Math.max(.015,Math.min(.78,has('cup-cezve')?.78:state.stepId==='cup-cezve'?state.progress*.78:0))
        n.coffeeCupLiquid.position.y=.15+n.coffeeCupLiquid.scale.y*.5
        n.butter.visible=has('cezve-butter')||state.stepId==='cezve-butter'
        n.coconut.visible=has('cezve-coconut')||state.stepId==='cezve-coconut'
        n.cinnamon.visible=has('cezve-cinnamon')||state.stepId==='cezve-cinnamon'
        n.remainder.visible=has('serve-cezve')||state.stepId==='serve-cezve'
        n.remainderLiquid.visible=n.remainder.visible
        n.remainderLiquid.scale.y=n.remainder.visible?.40:.01;n.remainderLiquid.position.y=.22+n.remainderLiquid.scale.y*.45
        n.stream.visible=state.flow>.02 && state.stepId?.startsWith('cezve-water')===true
        n.decantStream.visible=state.flow>.02&&state.stepId==='cezve-decant'
        n.cupStream.visible=state.flow>.02&&state.stepId==='cup-cezve'
        n.stream.scale.set(1,Math.max(.05,state.flow),1);n.decantStream.scale.set(1,Math.max(.05,state.flow),1);n.cupStream.scale.set(1,Math.max(.05,state.flow),1)
        n.cezve.rotation.z=state.stepId==='cezve-decant'?-.20*state.flow:0
        n.waterJug.visible=state.stepId?.startsWith('cezve-water')===true
        n.waterJug.rotation.z=n.waterJug.visible?-.12-state.flow*.28:0
      } else {
        for(const obj of n.steak.children)if(obj.userData.hideForServing)obj.visible=true
        const redCuts=count('steak-red-slice'),yellowCuts=count('steak-yellow-slice'),garlicCuts=count('steak-garlic')
        const tomatoCuts=count('steak-tomato-slice'),diceCuts=count('steak-tomato-dice'),chiliCuts=count('steak-whole-red')
        n.pepperRaw.visible=redCuts<3;n.pepperRaw.scale.x=Math.max(.35,1-redCuts*.25);n.pepperSlices.visible=redCuts>0
        n.pepperSlices.children.forEach((o,i)=>o.visible=i<redCuts*3)
        n.yellowRaw.visible=yellowCuts<3;n.yellowRaw.scale.x=Math.max(.35,1-yellowCuts*.25);n.yellowSlices.visible=yellowCuts>0
        n.yellowSlices.children.forEach((o,i)=>o.visible=i<yellowCuts*3)
        n.garlicRaw.visible=true
        n.garlicRaw.children[0]?.children.forEach((clove,i)=>{clove.visible=i>=garlicCuts})
        n.garlicSlices.visible=true
        n.garlicSlices.children.forEach((o,i)=>o.visible=i<garlicCuts)
        n.tomatoRaw.visible=tomatoCuts<5;n.tomatoRaw.scale.x=Math.max(.2,1-tomatoCuts*.16);n.tomatoSlices.visible=tomatoCuts>0
        n.tomatoSlices.children.forEach((o,i)=>o.visible=Math.ceil((i+1)/2)<=tomatoCuts)
        n.tomatoDice.visible=diceCuts>0
        n.tomatoDice.children.forEach((o,i)=>o.visible=i<diceCuts*5)
        n.chiliRaw.visible=chiliCuts<6;n.chiliPieces.visible=chiliCuts>0
        n.chiliPieces.children.forEach((o,i)=>o.visible=i<chiliCuts*2)
        n.oliveOil.visible=has('steak-olive')||state.stepId==='steak-olive'
        oil.visible=n.oliveOil.visible
        const oilAmount=has('steak-olive')?measures.find(m=>m.id==='steak-olive')?.amount??15:state.stepId==='steak-olive'?state.progress:0
        oil.scale.setScalar(Math.max(.12,Math.min(1.35,oilAmount/15)))
        const startedSearing=has('steak-side1')||state.stepId?.startsWith('steak-side')===true
        n.rawSteak.visible=(!startedSearing||has('steak-rest'))&&count('steak-cut')===0&&!state.served
        const restingSteak=n.rawSteak.getObjectByName('resting-steak') as THREE.Mesh
        ;(restingSteak.material as THREE.MeshToonMaterial).color.set(has('steak-side2')?'#82483b':'#be6554')
        const cooked=state.stepId==='steak-side1'?Math.min(1,state.elapsed/60)*.55:state.stepId==='steak-side2'?.58+Math.min(1,state.elapsed/60)*.42:has('steak-side2')?1:0
        ;(n.steakMesh.material as THREE.MeshStandardMaterial).color.set('#a64e43').lerp(new THREE.Color('#63352c'),cooked)
        n.steakMesh.position.y=.37;
        const motion=state.run?.points.at(-1);n.steakMesh.position.x=-.025+(state.stepId?.startsWith('steak-side')&&motion?(motion[0]-.5)*.25:0);
        n.steakMesh.rotation.z=0
        const panHot=state.stepId?.startsWith('steak-side')||state.stepId?.startsWith('steak-veg')
        const ring=pan.getObjectByName('burner-ring') as THREE.Mesh|undefined
        if(ring)(ring.material as THREE.MeshStandardMaterial).emissive.set(panHot?'#e35221':'#000000')
        const toastCuts=count('steak-toast-cut'), presses=count('steak-press')
        const pressingSlice=state.stepId?.startsWith('steak-press')?Number(state.stepId.slice('steak-press'.length))<2?0:1:-1
        n.toast.userData.slices.forEach((s:THREE.Group,i:number)=>{
          s.visible=!state.served&&count('steak-cut')===0&&count('steak-scoop')>0&&(i===0?toastCuts===0:toastCuts<2)&&(presses>i*2||pressingSlice===i)
          const firstStep=i*2, secondStep=firstStep+1
          const firstDone=has('steak-press'+firstStep), secondDone=has('steak-press'+secondStep)
          const pressing=state.stepId==='steak-press'+firstStep||state.stepId==='steak-press'+secondStep
          const flip=state.stepId==='steak-press'+secondStep?state.progress:secondDone?1:0
          s.rotation.z=0;void flip
          s.position.y=.78;s.scale.y=1
          const interior=s.getObjectByName('bread-interior') as THREE.Mesh
          if(interior){const positions=interior.geometry.attributes.position,rest=interior.userData.rest as Float32Array;
            const pressure=pressing&&state.flow>0?1:0;
            for(let vertex=0;vertex<positions.count;vertex++){const x=rest[vertex*3],y=rest[vertex*3+1],z=rest[vertex*3+2];positions.setY(vertex,y-(y>0?.045*pressure*Math.exp(-x*x/.22-z*z/.08):0));}
            positions.needsUpdate=true;interior.geometry.computeVertexNormals();}

          const toastColor=Math.min(1,((firstDone?1:0)+(secondDone?1:0)+(pressing?state.progress:0))/2)
          s.traverse(o=>{if(o instanceof THREE.Mesh&&(o.material instanceof THREE.MeshStandardMaterial||o.material instanceof THREE.MeshToonMaterial)&&o.geometry instanceof RoundedBoxGeometry)o.material.color.set('#e6bd79').lerp(new THREE.Color('#9c592f'),toastColor*.72)})
        })
        n.toastHalves.children.forEach((s,i)=>{s.visible=count('steak-scoop')>0&&toastCuts>=(i<2?1:2)&&presses>=(i<2?2:4)})
        const completedCuts = count('steak-cut')
        n.bacon.visible=completedCuts>0&&!has('top-steak')
        steakSlices.forEach((part,index)=>{
          const cut=index<completedCuts||completedCuts===4
          part.position.set((index-2)*.302,.116,cut?.053*Math.sin(index*4):0)
          part.rotation.y=cut?-.18:.0
        })
        const assembled=has('serve-steak')||state.served
        const serving=has('top-steak-vegetables')||assembled
        n.bacon.visible=n.bacon.visible&&!assembled
        n.plate.visible=serving;n.steakReady.visible=serving
        meatFan.visible=has('top-steak')||assembled
        n.toastHalves.visible=!serving
        handleGroup.visible=!serving
        pan.visible=!assembled
        n.oliveOil.visible=n.oliveOil.visible&&!has('steak-scoop')&&!assembled
        oil.visible=n.oliveOil.visible
        if(assembled){
          for(const obj of n.steak.children)if(obj.visible&&obj!==n.plate&&obj!==n.steakReady){obj.userData.hideForServing=true;obj.visible=false}
        }
        n.steakMesh.visible=startedSearing&&!has('steak-rest')&&!assembled
        n.steakFat.visible=false
        if(has('steak-side1')&&!flipped)flipAt=performance.now()
        flipped=has('steak-side1')
        const action=state.stepId??''
        const scooped=has('steak-scoop')
        const cookingStarted=(id:string)=>has(id)||(action===id&&state.run?.started!=null)
        const plated=has('top-steak-vegetables')||assembled
        const ingredients=[
          {group:n.pepperSlices, phase:'steak-veg1',ready:redCuts>0},
          {group:n.yellowSlices, phase:'steak-veg1',ready:yellowCuts>0},
          {group:n.tomatoDice, phase:'steak-veg1',ready:diceCuts>0},
          {group:n.chiliPieces, phase:'steak-veg2',ready:chiliCuts>0},
          {group:n.garlicSlices, phase:'steak-veg3',ready:garlicCuts>0},
        ]
        const vegTime = performance.now()
        ingredients.forEach(({group,phase,ready},index)=>{
          group.userData.prepPosition??=group.position.clone()
          const stage=plated?'plated':scooped?'scooped':cookingStarted(phase)?'pan':'prep'
          if(group.userData.vegStage!==stage){
            group.userData.vegStage=stage
            group.userData.vegFrom=group.position.clone()
            group.userData.vegScale=group.scale.x
            group.userData.vegStarted=vegTime
          }
          const target=group.userData.prepPosition.clone()
          let scale=1
          if(stage==='scooped'){
            target.set(1.70+(index%3)*.19,1.02,-.48+Math.floor(index/3)*.25)
            scale=.43
          }else if(stage==='pan'){
            target.set(pan.position.x+(index%3-1)*.44,pan.position.y+.345,pan.position.z+(Math.floor(index/3)-.5)*.49)
            scale=.55
          }
          const step=Math.min(1,(vegTime-group.userData.vegStarted)/470)
          group.position.copy(group.userData.vegFrom).lerp(target,step)
          if(stage==='pan'||stage==='scooped')group.position.y+=Math.sin(step*Math.PI)*.32
          group.scale.setScalar(THREE.MathUtils.lerp(group.userData.vegScale,scale,step))
          group.visible=ready&&!plated
        })
        n.tomatoSlices.visible=tomatoCuts>diceCuts
        const spatula=n.steak.getObjectByName('spatula') as THREE.Group
        toastPress.visible=action.startsWith('steak-press')
        if(toastPress.visible){
          const bread=n.toast.userData.slices[pressingSlice] as THREE.Group
          toastPress.position.set(n.toast.position.x+bread.position.x,n.toast.position.y+bread.position.y+(state.flow>0?.11:.32),n.toast.position.z+bread.position.z)
        }
        spatula.visible=action==='steak-scoop'||action==='top-steak-vegetables'||action==='top-steak'
        if(spatula.visible){
          const pressing=action.startsWith('steak-press')
          const sliceIndex=pressingSlice<0?0:pressingSlice
          spatula.position.set(-.2+(sliceIndex===0?-.52:.52),1.48-(pressing&&state.flow>0?.16:0),1.20)
          spatula.rotation.z=pressing?Math.sin(state.elapsed*4)*.06:0
        }
        n.panSteam.visible=Boolean(panHot)
      }
      n.root.visible=true
    },
    animate(time:number) {
      if(n.steak.visible){
        const plated=n.steakReady.visible&&!pan.visible
        const x=plated?-.06:1.95,z=plated?.37:.64
        n.plate.position.set(x,.81,z)
        n.plate.scale.setScalar(plated?1.49:1)
        n.steakReady.position.copy(n.plate.position);n.steakReady.scale.copy(n.plate.scale)
      }
      if(n.steakMesh.visible){
        const f=flipped?THREE.MathUtils.smoothstep(performance.now()-flipAt,0,760):0
        tongs.visible=f>0&&f<1
        n.steakMesh.rotation.z=Math.PI*f
        n.steakMesh.position.y=.406+.249*f+.98*Math.sin(f*Math.PI)
      }
      n.steam.children.forEach((p,i)=>{p.position.x=Math.sin(time*.7+i*1.9)*.24;p.position.y=i*.17+Math.sin(time*1.2+i)*.04})
      n.panSteam.children.forEach((p,i)=>{p.position.x=Math.sin(time*.68+i*1.5)*.31;p.position.y=i*.15+Math.sin(time*1.1+i)*.035})
      if(n.coffee.visible){
        const t=(performance.now()-loadingAt)/1000
        const smooth=THREE.MathUtils.smoothstep
        const lift=smooth(t,.1,.76)-smooth(t,1.83,2.4)
        const tip=smooth(t,.74,1.38)-smooth(t,1.55,1.9)
        scoop.position.set(-2.16-.04*lift,.836+1.70*lift,.7-1.10*lift)
        scoop.rotation.x=-1.52*tip
        grip.visible=t<2.4
        scoop.updateMatrix()
        turn+=(grindSeconds-turn)*.25
        crank.rotation.y=turn*5.8
        milling.visible=loaded&&t>=2.4&&grindSeconds<15
        milling.position.set(-2.2+.65*Math.cos(crank.rotation.y)-.65,2.2,-.7-.65*Math.sin(crank.rotation.y))
        arm.visible=grip.visible||milling.visible
        if(grip.visible)arm.position.set(.05,.28,.85).applyMatrix4(scoop.matrix)
        else arm.position.copy(milling.position).add(new THREE.Vector3(.65,.38,.04))
        arm.rotation.set(-.21,-.57,0)
        drawer.position.z=.54*smooth(turn,13.8,15)
        n.beans.children.forEach((bean,i)=>{
          const fall=loaded?smooth(t,.87+i*.018,1.20+i*.018):0
          const rest=bean.userData.rest as THREE.Vector3
          bean.position.copy(rest).applyMatrix4(scoop.matrix)
          const phase=i*2.4+turn*.47
          const radius=(.16+.047*(i%5))*(1-turn/24)
          bean.position.lerp(new THREE.Vector3(-2.2+radius*Math.sin(phase),1.92+(i%3)*.033-turn*.015,-.7+radius*Math.cos(phase)),fall)
          bean.scale.setScalar(1-smooth(turn,14.4-i*.52,15-i*.52))
        })
      }
      const foam=n.cezveFoam;if(foam.visible){foam.rotation.y=time*.15}
      n.blender.rotation.y=0
      const swirl=n.blender.getObjectByName('swirl');if(swirl&&swirl.visible)swirl.rotation.z=time*2.6
      const bladeA=n.blender.getObjectByName('blade-a'),bladeB=n.blender.getObjectByName('blade-b')
      if(n.blender.userData.blending){if(bladeA)bladeA.rotation.y=time*6;if(bladeB)bladeB.rotation.y=-time*6}
      n.pepperSlices.rotation.y=Math.sin(time*.35)*.025
      n.tomatoDice.rotation.y=Math.sin(time*.4)*.02
    },
    focus(dish:SpecialDish,camera:THREE.PerspectiveCamera,target:THREE.Vector3){
      const distance=Math.max(9.7,12.3/camera.aspect)
      camera.position.set(distance*.048,1.26+distance*.72,distance*.69)
      if(dish==='cezve')target.set(0,1.22,0)
      else target.set(0,1.24,.23)
      camera.lookAt(target)
    },
  }
}
