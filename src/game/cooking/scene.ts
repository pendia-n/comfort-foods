import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import * as THREE from 'three'
import { kitchenSurface } from './surface'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { CookingProgress } from './progress'
import { renderOtherDish } from './other-food-scene'
import type { OtherDish, OtherProgress } from '../../ui/other-dishes'
import { createSpecialRecipes, type SpecialRecipeView } from './special-recipes'

function foldedEgg(seed: number) {
  const shape = new THREE.Shape()
  for (let i=0;i<32;i++) {
    const angle=i*Math.PI/16, r=1+Math.sin(angle*3+seed)*.14+Math.cos(angle*5-seed)*.07
    const x=Math.cos(angle)*r,z=Math.sin(angle)*r
    if(i===0)shape.moveTo(x,z);else shape.lineTo(x,z)
  }
  shape.closePath()
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.38,bevelEnabled:true,bevelSegments:3,bevelSize:.17,bevelThickness:.14,steps:2})
  geo.rotateX(-Math.PI/2)
  const pos=geo.attributes.position
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i), raised=Math.sin(x*5.5+z*2+seed)*.105+Math.cos(z*6-seed)*.086
    pos.setY(i,pos.getY(i)+raised)
  }
  geo.computeVertexNormals()
  return geo
}
function softBox(w:number,h:number,d:number){return new RoundedBoxGeometry(w,h,d,3,Math.min(w,h,d)*.14)}
const modelUrl = (name: string) => '/assets/models/' + name + '.glb'
const mat = (color: string, roughness = 0.75, metalness = 0) => kitchenSurface(color,roughness,metalness)
type KitchenActionHandlers = {
  onCheeseCut: () => void
  onPanMoved: (onHeat: boolean) => void
  onOpenNatto: () => void
  onAddMustard: () => void
  onStirNatto: () => void
  onOtherDishMove: (kind: OtherDish, item: string) => void
}
function cheeseWedge(width: number, depth: number, thickness: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape()
  shape.moveTo(0, 0)
  shape.lineTo(width, 0)
  shape.quadraticCurveTo(width * 0.88, depth * 0.9, width * 0.5, depth)
  shape.quadraticCurveTo(width * 0.12, depth * 0.9, 0, 0)
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: 0.025, bevelThickness: 0.02 })
  geometry.rotateX(-Math.PI / 2)
  return geometry
}
export class CookingScene {
  private readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100)
  private readonly loader = new GLTFLoader()
  private readonly groups: Record<string, THREE.Group> = {}
  private readonly butterMaterial = mat('#f9db8a', .32)
  private readonly mustardMaterial = mat('#e5a137', .36)
  private readonly dotGeometry = new THREE.SphereGeometry(1, 12, 8)
  private readonly eggCustardColor = new THREE.Color('#f7c668')
  private readonly eggBurntColor = new THREE.Color('#a7662c')
  private readonly eggWhiteColor = new THREE.Color('#f8f0cd')
  private readonly scrambleMaterial = mat('#f7c668', .45)
  private readonly cheesePieces: THREE.Group[] = []
  private readonly cheeseCutMarks: THREE.Mesh[] = []
  private readonly meshes: Record<string, THREE.Object3D> = {}
  private animation = 0
  private steamTime = 0
  private disposed = false
  private dragPoint: { x: number; y: number } | null = null
  private dragObject: THREE.Group | null = null
  private dragOffset = new THREE.Vector3()
  private dragStartPosition = new THREE.Vector3()
  private knifeCutTriggered = false
  private nattoStirTriggered = false
  private interactionHandlers: KitchenActionHandlers | null = null
  private activeOtherDish: OtherDish | null = null
  private activeOtherProgress: OtherProgress | null = null
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointerNdc = new THREE.Vector2()
  private readonly canvasResize = new ResizeObserver(() => this.resize())
  private wallAd?: THREE.Mesh<THREE.PlaneGeometry,THREE.MeshBasicMaterial>
  private wallAdLink = ''
  private adTimer = 0
  private async refreshWallAd() {
    try {
      const response=await fetch('https://balagan.live/api/sponsors/feed?scope=game')
      const {rows=[]}=await response.json()
      const active=rows.filter((row:{ends?:number;count:number;link:string})=>row.count&&row.link&&(!row.ends||row.ends*1000>Date.now()))
      const row=active[Math.floor(Math.random()*active.length)]
      if(!row){if(this.wallAd)this.wallAd.visible=false;return}
      const url=new URL(row.link);if(url.protocol!=='https:')return
      const texture=await new THREE.TextureLoader().setCrossOrigin('anonymous').loadAsync('https://balagan.live/api/sponsors/media?id='+encodeURIComponent(row.id)+'&n=0')
      if(this.disposed){texture.dispose();return}
      texture.colorSpace=THREE.SRGBColorSpace
      if(!this.wallAd){
        this.wallAd=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({side:THREE.DoubleSide}))
        this.wallAd.position.set(5,1.75,-3.80);this.scene.add(this.wallAd)
      }
      this.wallAd.material.map?.dispose();this.wallAd.material.map=texture;this.wallAd.material.needsUpdate=true
      const image=texture.image as HTMLImageElement
      const width=Math.min(2,2.1*image.width/image.height)
      this.wallAd.scale.set(width,width*image.height/image.width,1);this.wallAd.visible=true;this.wallAdLink=url.href;this.canvas.dataset.wallAd='loaded'
    }catch(error){this.canvas.dataset.wallAd=error instanceof Error?error.message:'unavailable'}
  }
  private readonly cameraTarget = new THREE.Vector3(0, 1.3, -0.1)
  private readonly specialRecipes: ReturnType<typeof createSpecialRecipes>

  private readonly reflections: THREE.WebGLRenderTarget
  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
    this.renderer.setSize(window.innerWidth, window.innerHeight, false)
    const room=new RoomEnvironment()
    const pmrem=new THREE.PMREMGenerator(this.renderer)
    this.reflections=pmrem.fromScene(room,0,.1,100,{size:64})
    this.scene.environment=this.reflections.texture
    this.scene.environmentIntensity=.2
    room.dispose();pmrem.dispose()
    this.renderer.shadowMap.enabled=true
    this.renderer.shadowMap.type=THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.03
    this.scene.background = new THREE.Color('#e6cdb0')
    this.camera.position.set(0, 8.6, 16)
    this.camera.lookAt(this.cameraTarget)
    this.makeKitchen()
    this.specialRecipes = createSpecialRecipes(this.scene)
    this.scene.traverse(obj=>{
      if(obj instanceof THREE.Mesh && obj.material?.isMeshStandardMaterial && !obj.material.transparent){
        obj.receiveShadow=true
        if(obj.geometry.type!=='PlaneGeometry') obj.castShadow=true
      }
    })
    this.loadFood('toast-slice', 'toast', 2.45)
    this.loadFood('scrambled-egg', 'egg', 1.25)
    this.loadFood('natto-pile', 'natto', 0.95)
    this.canvasResize.observe(this.canvas)
    this.canvas.addEventListener('pointerdown', this.onPointerDown)
    window.addEventListener('pointermove', this.onPointerMove)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('pointercancel', this.onPointerUp)
    this.canvas.addEventListener('wheel', this.onWheel, { passive: false })
    void this.refreshWallAd();this.adTimer=window.setInterval(()=>void this.refreshWallAd(),60000)
    this.resize()
    this.draw()
  }

  private makeKitchen(): void {
    const warmWall = new THREE.Mesh(softBox(20, 12, 0.35), mat('#344e47'))
    warmWall.position.set(0, 5, -4.9)
    this.scene.add(warmWall)
    const counter = new THREE.Mesh(softBox(15.5, 0.48, 8), kitchenSurface('#995b36', .56,0,'wood'))
    counter.position.set(0, 0.36, 0)
    counter.castShadow = true
    counter.receiveShadow = true
    this.scene.add(counter)
    const backsplash = new THREE.Mesh(softBox(15.5, 2.5, 0.22), mat('#aac4b2',.28))
    backsplash.position.set(0, 1.75, -3.96)
    backsplash.receiveShadow=true
    this.scene.add(backsplash)
    const detail=(geo: THREE.BufferGeometry, color:string,x:number,y:number,z:number)=>{
      const item=new THREE.Mesh(geo,mat(color,.42))
      item.position.set(x,y,z)
      item.castShadow=item.receiveShadow=true
      this.scene.add(item)
      return item
    }
    for(const y of [1.18,1.8,2.42]) detail(softBox(15.45,.019,.02),'#68877b',0,y,-3.83)
    for(const x of [-3.15,3.15]){
      detail(new THREE.CylinderGeometry(.32,.23,.5,24),'#bd603c',x,3.53,-3.54)
      for(let i=0;i<13;i++){
        const angle=i*2.4
        const leaf=detail(new THREE.SphereGeometry(1,10,7),['#477847','#87ab53','#385c3b'][i%3],x+.21*Math.cos(angle),3.88+.09*(i%4),-3.54+.21*Math.sin(angle))
        leaf.scale.set(.12,.33,.06)
        leaf.rotation.set(Math.sin(angle),0,-Math.cos(angle))
      }
    }
    detail(softBox(7.7,.045,.045),'#efae51',0,3.13,-3.14)
    for(const x of [-1.7,0,1.8]){
      detail(new THREE.CylinderGeometry(.282,.29,.26,28),'#fff1c8',x,3.65,-3.58)
      detail(new THREE.SphereGeometry(.075,16,10),'#c18439',x,4.18,-3.58)
    }
    for (let x = -7; x <= 7; x += 1.4) {
      const tileLine = new THREE.Mesh(softBox(0.025, 2.45, 0.03), mat('#68877b'))
      tileLine.position.set(x, 1.75, -3.81)
      this.scene.add(tileLine)
    }
    const shelf = new THREE.Mesh(softBox(7.8, 0.16, 0.85), mat('#93633e'))
    shelf.position.set(0, 3.2, -3.55)
    this.scene.add(shelf)
    for (const x of [-1.7, 0, 1.8]) {
      const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.78, 24), mat(x < 0 ? '#b9c2ae' : '#c59a68', 0.22))
      jar.position.set(x, 3.68, -3.58)
      this.scene.add(jar)
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.08, 24), mat('#56483d', 0.32, 0.1))
      lid.position.set(x, 4.1, -3.58)
      this.scene.add(lid)
    }
    const ambient = new THREE.HemisphereLight('#fff5e6', '#70533d', 1.45)
    this.scene.add(ambient)
    const windowLight = new THREE.DirectionalLight('#fff0d1', 2.6)
    windowLight.position.set(-5, 10, 8)
    windowLight.shadow.normalBias=.014
    windowLight.shadow.bias=-.00015
    windowLight.castShadow = true
    windowLight.shadow.mapSize.set(1024, 1024)
    windowLight.shadow.camera.left = -12
    windowLight.shadow.camera.right = 12
    windowLight.shadow.camera.top = 12
    windowLight.shadow.camera.bottom = -12
    this.scene.add(windowLight)
    const fill = new THREE.DirectionalLight('#c5dbef', 0.75)
    fill.position.set(7, 5, -1)
    this.scene.add(fill)

    // Induction burner and shallow pan.
    const burner = new THREE.Mesh(new THREE.CylinderGeometry(2.15, 2.15, 0.08, 48), mat('#342e2b', 0.28))
    burner.position.set(-3.7, 0.68, -0.2)
    this.scene.add(burner)
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.63, 0.055, 10, 64), mat('#d97e4a', 0.42))
    ring.rotation.x = Math.PI / 2
    ring.position.set(-3.7, 0.76, -0.2)
    this.scene.add(ring)
    this.groups.pan = new THREE.Group()
    this.groups.pan.position.set(-3.7, 0.94, -0.2)
    this.scene.add(this.groups.pan)
    const pan = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.16, 0.34, 48, 1, false), mat('#4c5052', 0.27, 0.55))
    pan.position.set(0, 0, 0)
    pan.castShadow = true
    this.groups.pan.add(pan)
    const panInterior = new THREE.Mesh(new THREE.CircleGeometry(1.23, 48), mat('#88736a', 0.38))
    panInterior.rotation.x = -Math.PI / 2
    panInterior.position.set(0, 0.18, 0)
    this.groups.pan.add(panInterior)
    const handle = new THREE.Mesh(softBox(2.45, 0.22, 0.42), mat('#2d3134', 0.36, 0.2))
    handle.position.set(2.1, 0.06, 0)
    this.groups.pan.add(handle)
    const handleEnd = new THREE.Mesh(softBox(0.52, 0.26, 0.5), mat('#bc9266', 0.58))
    handleEnd.position.set(3.15, 0.06, 0)
    this.groups.pan.add(handleEnd)
    this.groups.panButter = new THREE.Group()
    this.groups.panButter.position.set(-0.05, 0.24, 0.02)
    this.groups.pan.add(this.groups.panButter)
    this.groups.panButter.add(this.cube(0.46, 0.16, 0.38, '#f7df8e', 0.42))
    this.groups.eggPan = new THREE.Group()
    this.groups.eggPan.position.set(0, 0.26, 0)
    this.groups.pan.add(this.groups.eggPan)
    this.groups.yolks = new THREE.Group()
    for (let i = 0; i < 2; i += 1) {
      const yolk = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16), mat('#efae3f', 0.32))
      yolk.scale.set(1.25, 0.45, 1)
      yolk.position.set(i ? 0.42 : -0.42, 0.18, -0.02)
      this.groups.yolks.add(yolk)
    }
    this.groups.eggPan.add(this.groups.yolks)
    this.groups.eggWhite = new THREE.Group()
    for (const x of [-.42, .42]) {
      const white = new THREE.Mesh(this.dotGeometry, mat('#fbf2d9', .27))
      white.position.set(x, .026, .035)
      white.scale.set(.55, .043, .50)
      this.groups.eggWhite.add(white)
    }
    this.groups.eggPan.add(this.groups.eggWhite)
    this.groups.curds = new THREE.Group()
    for (let i = 0; i < 29; i++) {
      const curd = new THREE.Mesh(foldedEgg(i * 1.91), this.scrambleMaterial)
      const radius = .96 * Math.sqrt(i / 29)
      curd.position.set(Math.cos(i * 2.399) * radius, .04 + .016 * (i % 4), Math.sin(i * 2.399) * radius);
      curd.rotation.y = i * .7
      curd.scale.set(.14 + .021 * (i % 4), .12 + .014 * (i % 6), .095 + .023 * (i % 5))
      curd.castShadow = true
      this.groups.curds.add(curd)
    }
    this.groups.eggPan.add(this.groups.curds)

    // Board and plate area.
    const board = new THREE.Mesh(softBox(5.2, 0.16, 3.8), kitchenSurface('#e6b778',.58,0,'wood'))
    board.position.set(3.2, 0.68, -0.35)
    board.castShadow = true
    board.receiveShadow=true
    this.scene.add(board)
    for (let i = 0; i < 3; i += 1) {
      const grain = new THREE.Mesh(softBox(4.8, 0.012, 0.035), mat('#c89965'))
      grain.position.set(3.2, 0.77, -1.35 + i * 0.9)
      this.scene.add(grain)
    }
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 1.93, 0.22, 64), mat('#faf8f1', 0.28))
    plate.position.set(3.05, 0.85, -0.35)
    plate.castShadow = true
    this.scene.add(plate)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.055, 12, 64), mat('#d7c9b4', 0.27))
    rim.rotation.x = Math.PI / 2
    rim.position.set(3.05, 0.98, -0.35)
    this.scene.add(rim)
    this.groups.toast = new THREE.Group()
    this.groups.toast.position.set(3.05, 1.02, -0.35)
    this.scene.add(this.groups.toast)
    this.groups.toastModel = new THREE.Group()
    this.groups.toast.add(this.groups.toastModel)
    this.groups.cheese = new THREE.Group()
    this.groups.toast.add(this.groups.cheese)
    this.groups.cheeseBoard = new THREE.Group()
    this.groups.cheeseBoard.position.set(1.35, 1.5, 2.45)
    this.scene.add(this.groups.cheeseBoard)
    const boardTop = new THREE.Mesh(new RoundedBoxGeometry(2.5,.12,2.35,4,.055),kitchenSurface('#b57c48',.6,0,'wood'))
    boardTop.position.set(0, -0.12, 0)
    this.groups.cheeseBoard.add(boardTop)
    for (const x of [-0.98, 0.98]) for (const z of [-0.87, 0.87]) {
      const leg = this.cube(0.14, 1.42, 0.14, '#a97849', 0.6)
      leg.position.set(x, -0.84, z)
      this.groups.cheeseBoard.add(leg)
    }
    this.groups.cheeseWheel = new THREE.Group()
    this.groups.cheeseWheel.position.copy(this.groups.cheeseBoard.position)
    this.scene.add(this.groups.cheeseWheel)
    this.groups.cheeseBrick = new THREE.Group()
    this.groups.cheeseWheel.add(this.groups.cheeseBrick)
    // Cut faces and the intact block share a board contact plane.
    const cheeseShape=(width:number)=>{
      const geo=new THREE.BoxGeometry(width,.48,.88,58,18,32)
      const pos=geo.attributes.position,colors=[]
      const eyes=[[-.62,.16,.092],[-.41,-.22,.058],[-.26,.24,.046],[.05,-.13,.098],[.36,.19,.076],[.61,-.22,.072],[.69,.2,.04]]
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i)
        let pit=0
        for(const [a,b,r] of eyes){
          const u=x-a*width/1.82,v=y>.20?z-b:y-b*.55
          pit=Math.max(pit,1-(u*u+v*v)/(r*r))
        }
        const top=y>.20&&Math.abs(z)<.395&&Math.abs(x)<width*.47
        const front=z>.43&&Math.abs(y)<.19&&Math.abs(x)<width*.47
        if(!top&&!front)pit=0
        const pt=new THREE.Vector3(x,y,z),core=pt.clone().clampScalar(-1,1)
        core.x=THREE.MathUtils.clamp(x,-width/2+.033,width/2-.033)
        core.y=THREE.MathUtils.clamp(y,-.207,.207)
        core.z=THREE.MathUtils.clamp(z,-.407,.407)
        pt.sub(core).setLength(.033).add(core)
        pos.setXYZ(i,pt.x,pt.y-(top?pit*.052:0),pt.z-(front?pit*.044:0))
        const rim=Math.max(0,(Math.abs(y)-.18)*12)
        colors.push(1-.24*pit,.94-.36*pit-.16*rim,.83-.41*pit-.2*rim)
      }
      geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals()
      const m=mat('#ffbb48',.43);m.vertexColors=true
      const item=new THREE.Mesh(geo,m);item.position.y=.18
      return item
    }
    this.groups.cheeseBrick.add(cheeseShape(1.82))
    for (let i = 0; i < 4; i += 1) {
      const mark = new THREE.Mesh(softBox(0.022, 0.018, 0.78), mat('#c5a47b', 0.58))
      mark.position.set(-0.55 + i * 0.366, 0.262, 0)
      mark.visible = false
      this.cheeseCutMarks.push(mark)
      this.groups.cheeseWheel.add(mark)
    }
    for (let i = 0; i < 5; i += 1) {
      const piece = new THREE.Group()
      const slice=cheeseShape(1)
      slice.position.y = .18
      slice.userData.draggable = true
      piece.add(slice)
      const top = new THREE.Mesh(softBox(1, 0.018, 0.80), mat('#fff3de', 0.42))
      top.position.y = 0.249
      top.visible=false;piece.add(top)
      piece.visible = false
      this.cheesePieces.push(piece)
      this.groups.cheeseWheel.add(piece)
    }
    this.groups.knife = new THREE.Group()
    this.groups.knife.rotation.y=-Math.PI/2
    this.groups.knife.position.set(1.35,2.18,2.95)
    this.scene.add(this.groups.knife)
    this.groups.demoCoffee = new THREE.Group()
    this.groups.demoFruit = new THREE.Group()
    this.groups.demoCoffee.position.set(3.1, 0.79, -0.35)
    this.groups.demoFruit.position.set(3.1, 0.79, -0.35)
    this.scene.add(this.groups.demoCoffee, this.groups.demoFruit)
    this.groups.toastButter = new THREE.Group()
    this.groups.toast.add(this.groups.toastButter)
    this.groups.nattoToast = new THREE.Group()
    this.groups.toast.add(this.groups.nattoToast)
    this.groups.eggToast = new THREE.Group()
    this.groups.toast.add(this.groups.eggToast)
    this.groups.olive = new THREE.Group()
    this.groups.toast.add(this.groups.olive)
    this.groups.oilLines = new THREE.Group()
    this.groups.toast.add(this.groups.oilLines)

    // Small recipe ingredients and tools.
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.88, 0.72, 0.34, 32), mat('#f2eee6', 0.27))
    bowl.position.set(0.45, 0.84, 1.9)
    this.meshes.toastBowl=bowl
    this.scene.add(bowl)
    this.groups.natto = new THREE.Group()
    this.groups.natto.position.set(-1.1, 0.98, 1.95)
    this.scene.add(this.groups.natto)
    const mustard = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.29, 0.72, 24), mat('#e5bb48', 0.34))
    mustard.position.set(1.85, 1.12, 2.2)
    this.meshes.toastMustard=mustard
    this.scene.add(mustard)
    const boardEggs = new THREE.Group()
    boardEggs.position.set(-5.9, 1.02, 2.2)
    this.scene.add(boardEggs)
    this.groups.rawEggs = boardEggs
    for (let i = 0; i < 3; i += 1) {
      const egg = new THREE.Mesh(new THREE.SphereGeometry(0.35, 24, 20), mat('#f7eee0', 0.24))
      egg.scale.set(0.78, 1.1, 0.78)
      egg.position.set(i * 0.82, 0.12, 0)
      boardEggs.add(egg)
    }
    const packageMesh = new THREE.Mesh(softBox(1.25, 0.16, 0.95), mat('#a6b48b', 0.7))
    packageMesh.position.set(-1.1, 0.82, 1.95)
    this.scene.add(packageMesh)
    const label = new THREE.Mesh(softBox(0.45, 0.018, 0.35), mat('#e6d5a9', 0.7))
    label.position.set(-1.1, 0.915, 1.95)
    this.scene.add(label)
    this.groups.nattoFlap = new THREE.Group()
    this.groups.nattoFlap.position.set(-1.1, 0.99, 1.95)
    const nattoLid = this.cube(0.74, 0.05, 0.84, '#d9e0bf', 0.64)
    nattoLid.userData.draggable = true
    this.groups.nattoFlap.add(nattoLid)
    this.scene.add(this.groups.nattoFlap)
    this.groups.mustardTrail = new THREE.Group()
    this.groups.mustardTrail.position.set(-1.1, 1.13, 1.95)
    this.scene.add(this.groups.mustardTrail)
    this.groups.mustardPacket = new THREE.Group()
    this.groups.mustardPacket.position.set(-2.15, 1.01, 1.95)
    const mustardSachet = this.cube(0.32, 0.07, 0.23, '#d9a82f', 0.48)
    mustardSachet.userData.draggable = true
    this.groups.mustardPacket.add(mustardSachet)
    const sachetTip = this.cube(0.08, 0.075, 0.23, '#f4d77b', 0.48)
    sachetTip.position.x = 0.2
    this.groups.mustardPacket.add(sachetTip)
    this.scene.add(this.groups.mustardPacket)
    this.groups.chopsticks = new THREE.Group()
    this.groups.chopsticks.position.set(-2.35, 1.12, 1.95)
    for (const z of [-0.08, 0.08]) {
      const stick = this.cube(1.25, 0.055, 0.055, '#865a39', 0.56)
      stick.position.set(0, 0, z)
      stick.rotation.z = z < 0 ? -0.03 : 0.03
      stick.userData.draggable = true
      this.groups.chopsticks.add(stick)
    }
    this.scene.add(this.groups.chopsticks)
    const knifeBlade = new THREE.Mesh(softBox(1.38, 0.22, 0.055), mat('#afc9ce', .28,.22))
    knifeBlade.position.set(-0.50, 0.02, 0)
    knifeBlade.userData.draggable = true
    this.groups.knife.add(knifeBlade)
    const edge=new THREE.Mesh(softBox(1.37,.036,.058),mat('#f9faf7',.23,.12))
    edge.position.set(-.5,-.076,0)
    this.groups.knife.add(edge)
    const knifeHandle = new THREE.Mesh(softBox(0.85, 0.13, 0.3), mat('#765238', 0.5))
    knifeHandle.position.set(0.65, 0.01, 0)
    knifeHandle.userData.draggable = true
    this.groups.knife.add(knifeHandle)
    for(const x of [.36,.61,.86]){
      const rivet=new THREE.Mesh(new THREE.SphereGeometry(.028,12,8),mat('#d7ba82',.25,.4))
      rivet.position.set(x,.076,0);this.groups.knife.add(rivet)
    }
    const skin = mat('#d69a72', 0.72)
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.22, 18, 12), skin)
    palm.scale.set(1.24, 0.62, 0.90)
    palm.position.set(.74,.16,.04)
    const wrist=new THREE.Mesh(new THREE.CapsuleGeometry(.145,.87,6,16),skin)
    wrist.position.set(1.33,.24,.14);wrist.rotation.z=-1.42
    this.groups.knife.add(wrist)
    for(const [x,r,h,color] of [[4,.222,5,0x266259],[1.55,.19,.16,0x448773]]){
      const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(r,r*.96,h,24),new THREE.MeshStandardMaterial({color,roughness:.86}))
      sleeve.rotation.z=wrist.rotation.z;sleeve.position.set(x,.24+(x-1.33)*.15,.14)
      this.groups.knife.add(sleeve)
    }
    this.groups.knife.add(palm)
    for (let i = 0; i < 4; i += 1) {
      const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 4, 8), skin)
      finger.rotation.x = -.52
      finger.position.set(0.48 + i * 0.11, 0.088, 0.136)
      this.groups.knife.add(finger)
    }
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.18, 4, 8), skin)
    thumb.rotation.set(0.12, 0.2, -0.72)
    thumb.position.set(0.90, 0.13, -0.10)
    this.groups.knife.add(thumb)
    this.groups.steam = new THREE.Group()
    this.groups.steam.position.set(-3.7, 1.45, -0.2)
    this.scene.add(this.groups.steam)
    for (let i = 0; i < 4; i += 1) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.13 + i * 0.025, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff8ed', transparent: true, opacity: 0.18 }))
      puff.position.set(Math.sin(i * 2) * 0.42, i * 0.32, Math.cos(i) * 0.3)
      this.groups.steam.add(puff)
    }
    this.meshes.ring = ring
    this.meshes.plate = plate
    this.meshes.plateRim = rim
  }

  private cube(x: number, y: number, z: number, color: string, roughness = 0.7): THREE.Mesh {
    const item = new THREE.Mesh(softBox(x, y, z), mat(color, roughness))
    item.castShadow = true
    item.receiveShadow = true
    return item
  }

  private loadFood(name: string, target: string, maxSize: number): void {
    const url = modelUrl(name)
    if (!url) return
    this.loader.load(url, gltf => {
      if (this.disposed) return
      const group = target === 'toast' ? this.groups.toastModel : new THREE.Group()
      const model = gltf.scene
      const bounds = new THREE.Box3().setFromObject(model)
      const size = bounds.getSize(new THREE.Vector3())
      const center = bounds.getCenter(new THREE.Vector3())
      model.position.sub(center)
      model.scale.setScalar(maxSize / Math.max(size.x, size.y, size.z, 0.001))
      model.traverse(object => {
        const mesh = object as THREE.Mesh
        if (mesh.isMesh) { mesh.castShadow = true; mesh.receiveShadow = true }
      })
      group.add(model)
      if (target !== 'toast') { group.visible = false; this.scene.add(group); this.groups[target] = group }
      if (target === 'egg') group.position.set(-3.7, 1.32, -0.2)
      else if (target === 'natto') group.position.set(-1.1, 1.04, 1.95)
    }, undefined, error => console.warn(`Unable to load ${name} food model`, error))
  }

  setProgress(p: CookingProgress): void {
    this.showClassicKitchen()
    this.activeOtherDish = null
    this.activeOtherProgress = null
    const step = p.currentStep
    this.groups.demoCoffee.visible = false
    this.groups.demoFruit.visible = false
    this.meshes.plate.visible = step >= 10
    this.meshes.plateRim.visible = step >= 10
    this.meshes.ring.visible = true
    this.groups.cheeseBoard.visible = step === 0
    this.groups.cheeseWheel.visible = step === 0
    this.groups.knife.visible = step === 0
    this.groups.pan.visible = true
    this.groups.pan.position.set(-3.7, 0.94, p.heatPhase === 'off' ? -0.2 - .86 : -0.2)
    this.groups.nattoFlap.visible = step === 2 && !p.nattoOpened
    this.groups.mustardPacket.visible = step === 2 && !p.mustardAdded
    this.groups.chopsticks.visible = step === 3 && p.nattoOpened && p.mustardAdded
    const cutStops = p.cheeseWidths.slice(0, 4).map(value => THREE.MathUtils.clamp(value, 5, 95)).sort((a, b) => a - b)
    this.groups.cheeseBrick.visible = p.cheeseCuts === 0
    this.cheeseCutMarks.forEach((mark, index) => {
      const stop = cutStops[index]
      mark.visible = false
      if (stop !== undefined) mark.position.x = -0.91 + stop / 100 * 1.82
    })
    const bounds = [0, ...cutStops, 100]
    this.cheesePieces.forEach((piece, index) => {
      const show = index < bounds.length - 1 && p.cheeseCuts > 0
      piece.visible = show
      if (show) {
        const start = bounds[index], end = bounds[index + 1]
        const width = Math.max(0.06, (end - start) / 100 * 1.82 - 0.025)
        piece.position.set(-0.91 + (start + end) / 200 * 1.82+(index-p.cheeseCuts/2)*.035, 0, index*.012)
        piece.children.forEach((object, childIndex) => {
          const mesh = object as THREE.Mesh
          if (childIndex === 0) mesh.scale.x = width
          else mesh.scale.x = width / 1.78
        })
      }
    })
    const showToast = step >= 10 || p.cheeseOnToast || p.toastButterGrams !== null || p.complete
    this.groups.toast.visible = false
    this.groups.panButter.visible = p.panButter && step < 10
    this.groups.panButter.scale.setScalar(p.panButterGrams === undefined ? 1 : .5 + p.panButterGrams / 14)
    this.groups.rawEggs.visible = p.eggsCracked < 2 && step <= 4
    this.groups.rawEggs.children.forEach((egg, index) => { egg.visible = index >= p.eggsCracked + p.eggsWasted })
    this.groups.yolks.children.forEach((yolk, index) => { yolk.visible = index < p.eggsCracked && index >= p.yolksBroken })
    this.groups.eggWhite.children.forEach((white, index) => { white.visible = index < p.eggsCracked })
    this.setEggDoneness(p.doneness)
    this.groups.eggPan.visible = p.eggsCracked > 0 && step >= 4 && step <= 9
    this.groups.yolks.visible = p.yolksBroken < 2
    this.groups.steam.visible = p.heatPhase === 'heat' || (p.heatLevel !== null && step >= 5 && step <= 9)
    this.groups.natto.visible = p.nattoOpened && !p.nattoSpoons && step <= 11
    this.groups.mustardTrail.visible = p.nattoOpened && !p.nattoSpoons && step <= 11
    this.groups.mustardTrail.clear()
    p.mustardSpots?.forEach((stop, i) => {
      const drop = new THREE.Mesh(this.dotGeometry, this.mustardMaterial)
      drop.position.set((stop - .5) * 1.31, .02, (i - 1.5) * .16)
      drop.scale.set(.081, .022, .11)
      this.groups.mustardTrail.add(drop)
    })
    this.groups.toast.visible = showToast
    this.groups.toastModel.visible = showToast
    this.groups.cheese.clear()
    this.groups.toastButter.clear()
    this.groups.nattoToast.clear()
    this.groups.eggToast.clear()
    this.groups.oilLines.clear()
    if (p.butterPaths?.length) {
      for (const line of p.butterPaths) {
        for (let i = 1; i < line.length; i++) {
          const [a, b] = [line[i - 1], line[i]]
          const distance = Math.hypot(b[0] - a[0], b[1] - a[1])
          const dots = Math.max(1, Math.ceil(distance * 15))
          for (let j = 0; j <= dots; j++) {
            const x = THREE.MathUtils.lerp(a[0], b[0], j / dots) - .5
            const z = THREE.MathUtils.lerp(a[1], b[1], j / dots) - .5
            if (Math.abs(x) > .36 || Math.abs(z) > .30) continue
            const butter = new THREE.Mesh(this.dotGeometry, this.butterMaterial)
            butter.position.set(x * 1.72, .13 + .008 * Math.sin(j), z * 1.39)
            butter.scale.set(.061, .018, .052)
            this.groups.toastButter.add(butter)
          }
        }
      }
    } else if (p.toastButterGrams) {
      const butter = new THREE.Mesh(this.dotGeometry, this.butterMaterial)
      butter.scale.set(.42, .035, .33)
      butter.position.set(-.04, .1, -.05)
      this.groups.toastButter.add(butter)
    }
    if (p.cheeseOnToast) {
      for (let i = 1; i < bounds.length; i++) {
        const start = bounds[i - 1] / 100, end = bounds[i] / 100
        const slice = new THREE.Mesh(cheeseWedge(Math.max(.05, (end - start) * 1.64 - .014), .82, .075), mat('#fff1cb', .34))
        slice.position.set((start + end - 1) * .82, .2, -.13)
        slice.castShadow = true
        this.groups.cheese.add(slice)
      }
    }
    if (p.nattoSpoons !== null && p.nattoSpoons > 0) {
      const source = this.groups.natto
      const clone = source?.children[0]?.clone(true)
      if (clone) {
        clone.scale.multiplyScalar(0.75 + p.nattoSpoons * 0.2)
        clone.position.set(0.1, 0.27, 0.1)
        this.groups.nattoToast.add(clone)
      } else {
        for (let i = 0; i < 12; i += 1) {
          const bean = new THREE.Mesh(new THREE.SphereGeometry(0.105, 12, 8), mat('#8c5526', 0.3))
          bean.position.set(Math.sin(i * 2.2) * 0.35, 0.24 + (i % 3) * 0.05, Math.cos(i * 1.6) * 0.32)
          bean.scale.set(1.25, 0.75, 0.82)
          this.groups.nattoToast.add(bean)
        }
      }
    }
    if (p.eggOnToast && this.groups.egg) {
      const clone = this.groups.egg.children[0]?.clone(true)
      if (clone) {
        clone.scale.multiplyScalar(0.62 + p.doneness / 500)
        clone.position.set(0, 0.4, 0)
        if (p.plateStyle === 'crescent') clone.position.x = 0.23
        if (p.plateStyle === 'scattered') clone.rotation.y = 0.35
        this.groups.eggToast.add(clone)
      }
    }
    if (p.oilMl !== null && p.oilMl > 0) {
      for (let i = 0; i < Math.max(3, Math.round(p.oilMl * 5)); i += 1) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), mat('#d8a73b', 0.24, 0.05))
        drop.scale.set(1.5, 0.35, 1)
        drop.position.set(Math.sin(i * 12.5) * 0.83, 0.31 + i % 2 * 0.015, Math.cos(i * 9.3) * 0.56)
        this.groups.oilLines.add(drop)
      }
    }
    if (this.groups.toast.visible) {
      this.groups.toast.position.x = 3.05 + (p.plateStyle === 'crescent' ? 0.18 : p.plateStyle === 'scattered' ? -0.24 : 0)
      this.groups.toast.position.z = -0.35 + (p.plateStyle === 'scattered' ? 0.12 : 0)
    }
    const ring = this.meshes.ring as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
    ring.material.color.set(p.heatPhase === 'heat' ? '#f27e49' : '#d97e4a')
  }

  setOtherDish(kind: OtherDish, progress: OtherProgress): void {
    this.showClassicKitchen()
    this.meshes.toastBowl.visible=this.meshes.toastMustard.visible=false
    this.activeOtherDish = kind
    this.activeOtherProgress = progress
    this.meshes.plate.visible = false
    this.meshes.plateRim.visible = false
    this.meshes.ring.visible = false
    this.groups.demoCoffee.visible = kind === 'coffee'
    this.groups.demoFruit.visible = kind === 'fruit'
    this.groups.mustardTrail.visible = false
    this.groups.cheeseBoard.visible = false
    this.groups.cheeseWheel.visible = false
    this.groups.knife.visible = false
    this.groups.pan.visible = false
    this.groups.nattoFlap.visible = false
    this.groups.mustardPacket.visible = false
    this.groups.chopsticks.visible = false
    this.groups.natto.visible = false
    this.groups.rawEggs.visible = false
    if (this.groups.egg) this.groups.egg.visible = false
    this.groups.toast.visible = false
    renderOtherDish(kind === 'coffee' ? this.groups.demoCoffee : this.groups.demoFruit, kind, progress)
  }

  focusRecipe(dish: 'toast' | 'fruit' | 'coffee' | 'cezve' | 'steak', group = 1, served = false): void {
    if (dish === 'cezve' || dish === 'steak') {
      this.specialRecipes.focus(dish, this.camera, this.cameraTarget)
      return
    }
    let focus: [number, number, number] = [1.35, 1.58, 2.45]
    let distance = 6.2
    if (dish === 'toast') {
      if (served || group >= 11) {
        focus = [3.05, 1.1, -.35]
        distance = served ? 4.9 : 5.7
      } else if (group === 3 || group === 4) {
        focus = [-1.1, 1, 1.95]
        distance = 4.8
      } else if (group > 1) {
        focus = [-3.7, 1.11, .02]
        distance = group === 5 ? 7.4 : 6.1
      }
    } else if (dish === 'fruit') {
      focus = served ? [3.62, 1, -.35] : [2.65, .94, -.25]
      distance = served ? 4.8 : Math.max(8.35,11.3/this.camera.aspect)
    } else {
      focus = served ? [4.73, .99, .07] : [3.05, 1.16, -.35]
      distance = served ? 3 : Math.max(8.5,12/this.camera.aspect)
    }
    if(dish==='toast'&&!served)distance=Math.max(distance,4.6/this.camera.aspect)
    this.cameraTarget.set(...focus)
    this.camera.position.copy(this.cameraTarget).add(new THREE.Vector3(distance * .13, distance * .64, distance * .76))
    this.camera.lookAt(this.cameraTarget)
  }

  setSpecialRecipe(state: SpecialRecipeView): void {
    for (const child of this.scene.children) {
      if (child === this.specialRecipes.nodes.root || child === this.actionCue || child === this.wallAd || child instanceof THREE.Light) continue
      child.visible = false
    }
    this.specialRecipes.update(state)
  }

  private showClassicKitchen(): void {
    this.specialRecipes.nodes.root.visible = false
    this.meshes.toastBowl.visible=this.meshes.toastMustard.visible=true
    for (const child of this.scene.children) {
      if (child === this.specialRecipes.nodes.root) continue
      child.visible = true
    }
  }

  private resize = (): void => {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth)
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight)
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.pointerType === 'mouse') return
    const bounds=this.canvas.getBoundingClientRect()
    this.pointerNdc.set((event.clientX-bounds.left)/bounds.width*2-1,-(event.clientY-bounds.top)/bounds.height*2+1)
    this.raycaster.setFromCamera(this.pointerNdc,this.camera)
    if(this.wallAd?.visible&&this.raycaster.intersectObject(this.wallAd).length){window.open(this.wallAdLink,'_blank','noopener,noreferrer');return}
    this.dragPoint = { x: event.clientX, y: event.clientY }
    this.knifeCutTriggered = false
    this.nattoStirTriggered = false
    this.updatePointerRay(event)
    const draggable: THREE.Group[] = [this.groups.knife, this.groups.cheeseWheel, this.groups.pan, this.groups.nattoFlap, this.groups.mustardPacket, this.groups.chopsticks].filter(group => group.visible)
    const dishRoot = this.activeOtherDish === 'coffee' ? this.groups.demoCoffee : this.activeOtherDish === 'fruit' ? this.groups.demoFruit : null
    if (dishRoot?.visible) draggable.push(...dishRoot.children.filter((child): child is THREE.Group => child instanceof THREE.Group && child.userData.draggable))
    const hit = this.raycaster.intersectObjects(draggable, true)[0]
    this.dragObject = hit ? draggable.find(group => this.isDescendantOf(hit.object, group)) ?? null : null
    if (this.dragObject) {
      this.dragObject.getWorldPosition(this.dragStartPosition)
      const planeY = this.dragStartPosition.y
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY)
      const point = new THREE.Vector3()
      if (this.raycaster.ray.intersectPlane(plane, point)) this.dragOffset.copy(this.dragStartPosition).sub(point)
      const names: Array<[THREE.Group, string]> = [
        [this.groups.knife, 'knife'], [this.groups.cheeseWheel, 'cheese'], [this.groups.pan, 'pan'],
        [this.groups.nattoFlap, 'natto-flap'], [this.groups.mustardPacket, 'mustard-packet'], [this.groups.chopsticks, 'chopsticks'],
      ]
      this.canvas.dataset.draggingObject = names.find(([group]) => group === this.dragObject)?.[1] ?? 'ingredient'
    } else {
      delete this.canvas.dataset.draggingObject
    }
    try { this.canvas.setPointerCapture(event.pointerId) } catch { /* Window listeners continue the drag. */ }
    this.canvas.classList.add('is-dragging-scene')
  }
  private onPointerMove = (event: PointerEvent): void => {
    if (!this.dragPoint) return
    const dx = event.clientX - this.dragPoint.x
    const dy = event.clientY - this.dragPoint.y
    const bounds=this.canvas.getBoundingClientRect()
    this.pointerNdc.set((event.clientX-bounds.left)/bounds.width*2-1,-(event.clientY-bounds.top)/bounds.height*2+1)
    this.raycaster.setFromCamera(this.pointerNdc,this.camera)
    if(this.wallAd?.visible&&this.raycaster.intersectObject(this.wallAd).length){window.open(this.wallAdLink,'_blank','noopener,noreferrer');return}
    this.dragPoint = { x: event.clientX, y: event.clientY }
    if (this.dragObject) {
      this.updatePointerRay(event)
      const objectWorldPosition = this.dragObject.getWorldPosition(new THREE.Vector3())
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -objectWorldPosition.y)
      const point = new THREE.Vector3()
      if (!this.raycaster.ray.intersectPlane(plane, point)) return
      const previous = this.dragObject.position.clone()
      this.dragObject.getWorldPosition(previous)
      const next = point.add(this.dragOffset)
      const worldTarget = next.clone()
      const localTarget = this.dragObject.parent ? this.dragObject.parent.worldToLocal(worldTarget) : worldTarget
      this.dragObject.position.set(localTarget.x, localTarget.y, localTarget.z)
      if (this.dragObject === this.groups.knife && !this.knifeCutTriggered) {
        this.groups.knife.rotation.z = -0.18
        const cheese = this.groups.cheeseWheel.position
        const vx = next.x - previous.x
        const vz = next.z - previous.z
        const lengthSquared = vx * vx + vz * vz
        const t = lengthSquared > 0 ? THREE.MathUtils.clamp(((cheese.x - previous.x) * vx + (cheese.z - previous.z) * vz) / lengthSquared, 0, 1) : 0
        const distance = Math.hypot(previous.x + t * vx - cheese.x, previous.z + t * vz - cheese.z)
        if (distance < 0.82 && Math.hypot(dx, dy) > 2 && lengthSquared > 0.004) {
          this.knifeCutTriggered = true
          this.interactionHandlers?.onCheeseCut()
          this.canvas.dataset.lastKnifeAction = 'slice'
        }
      }
      if (this.dragObject === this.groups.chopsticks && !this.nattoStirTriggered) {
        const pack = new THREE.Vector3(-1.1, 0, 1.95)
        const vx = next.x - previous.x
        const vz = next.z - previous.z
        const lengthSquared = vx * vx + vz * vz
        const t = lengthSquared > 0 ? THREE.MathUtils.clamp(((pack.x - previous.x) * vx + (pack.z - previous.z) * vz) / lengthSquared, 0, 1) : 0
        const distance = Math.hypot(previous.x + t * vx - pack.x, previous.z + t * vz - pack.z)
        if (distance < 0.76 && lengthSquared > 0.12) {
          this.nattoStirTriggered = true
          this.interactionHandlers?.onStirNatto()
          this.canvas.dataset.lastNattoAction = 'stir'
        }
      }
      return
    }
    const offset = this.camera.position.clone().sub(this.cameraTarget)
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), -dx * 0.008)
    const radius = offset.length()
    offset.y = THREE.MathUtils.clamp(offset.y + dy * 0.025, 3, 11)
    offset.setLength(radius)
    this.camera.position.copy(this.cameraTarget).add(offset)
    this.camera.lookAt(this.cameraTarget)
    this.canvas.dataset.cameraOrbit = `${this.camera.position.x.toFixed(2)},${this.camera.position.y.toFixed(2)},${this.camera.position.z.toFixed(2)}`
  }
  private onPointerUp = (): void => {
    if (this.dragObject) {
      const currentWorld = this.dragObject.getWorldPosition(new THREE.Vector3())
      const moved = currentWorld.distanceTo(this.dragStartPosition)
      if (this.dragObject === this.groups.pan && moved > 0.2) {
        const position = currentWorld
        const onHeat = Math.hypot(position.x + 3.7, position.z + 0.2) < 1.45
        this.interactionHandlers?.onPanMoved(onHeat)
      } else if (this.dragObject === this.groups.nattoFlap && moved > 0.48) {
        this.interactionHandlers?.onOpenNatto()
      } else if (this.dragObject === this.groups.mustardPacket) {
        const position = currentWorld
        if (Math.hypot(position.x + 1.1, position.z - 1.95) < 0.78) this.interactionHandlers?.onAddMustard()
      }
      const item = this.dragObject.userData.action as string | undefined
      if (item && this.activeOtherDish) {
        const position = currentWorld
        const target = this.activeOtherDish === 'fruit' ? this.groups.demoFruit.position : this.groups.demoCoffee.position
        const targetX = this.activeOtherDish === 'fruit' ? target.x + 0.52
          : item === 'coffee:cup' ? target.x + 1.63
          : item === 'coffee:kettle' && this.activeOtherProgress?.step === 5 ? target.x + 2.35
          : target.x - 0.75
        const targetZ = this.activeOtherDish === 'fruit' ? target.z
          : item === 'coffee:cup' ? target.z + 0.42
          : item === 'coffee:kettle' && this.activeOtherProgress?.step === 5 ? target.z + 1.20
          : target.z - 0.12
        if (Math.hypot(position.x - targetX, position.z - targetZ) < 1.08) this.interactionHandlers?.onOtherDishMove(this.activeOtherDish, item)
      }
    }
    this.dragPoint = null
    this.groups.knife.rotation.z = 0
    this.dragObject = null
    delete this.canvas.dataset.draggingObject
    this.canvas.classList.remove('is-dragging-scene')
  }
  private updatePointerRay(event: PointerEvent): void {
    const rect = this.canvas.getBoundingClientRect()
    this.pointerNdc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointerNdc, this.camera)
  }
  private isDescendantOf(object: THREE.Object3D, parent: THREE.Object3D): boolean {
    let current: THREE.Object3D | null = object
    while (current) {
      if (current === parent) return true
      current = current.parent
    }
    return false
  }
  setInteractionHandlers(handlers: KitchenActionHandlers | null): void {
    this.interactionHandlers = handlers
  }
  private onWheel = (event: WheelEvent): void => {
    event.preventDefault()
    const offset = this.camera.position.clone().sub(this.cameraTarget)
    offset.setLength(THREE.MathUtils.clamp(offset.length() + event.deltaY * 0.008, 2.8, 32))
    this.camera.position.copy(this.cameraTarget).add(offset)
    this.camera.lookAt(this.cameraTarget)
  }
  setEggDoneness(doneness: number): void {
    if (!this.groups.curds) return
    this.groups.curds.visible = doneness >= 20
    this.groups.eggWhite.visible = doneness < 70
    this.groups.curds.scale.y = .58 + doneness / 125
    this.groups.curds.children.forEach((curd, i) => { curd.visible = i < 5 + 24 * doneness / 91 })
    this.scrambleMaterial.color.copy(this.eggWhiteColor).lerp(this.eggCustardColor, Math.min(1, doneness / 58))
    this.scrambleMaterial.color.lerp(this.eggBurntColor, THREE.MathUtils.smoothstep(doneness, 95, 100))
  }

  private actionCue?: THREE.Group
  private stirLast?: number[]
  private readonly pourOrigin=new THREE.Vector3()
  private readonly pourEnd=new THREE.Vector3()
  private readonly pourVector=new THREE.Vector3()
  private readonly stirIntersection=new THREE.Vector3()

  stirPoint(event: PointerEvent): [number,number] | null {
    this.updatePointerRay(event)
    const pan=this.groups.pan.position
    if(!this.raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-pan.y-.29),this.stirIntersection))return null
    const x=(this.stirIntersection.x-pan.x)/2.35+.5, y=(this.stirIntersection.z-pan.z)/2.35+.5
    return Math.hypot(x-.5,y-.5)<=.51 ? [THREE.MathUtils.clamp(x,0,1),THREE.MathUtils.clamp(y,0,1)] : null
  }

  stirAt(point: number[]) {
    const old=this.stirLast
    this.stirLast=point.slice()
    this.setActionCue('finish-eggs',point[0],point[1],1)
    if(!old)return
    const x=(point[0]-.5)*2.35,z=(point[1]-.5)*2.35
    const dx=Math.max(-.25,Math.min(.25,(point[0]-old[0])*2.05)), dz=Math.max(-.25,Math.min(.25,(point[1]-old[1])*2.05))
    for(const curd of this.groups.curds.children){
      const influence=Math.max(0,1-Math.hypot(curd.position.x-x,curd.position.z-z)/.64)
      const nx=curd.position.x+dx*influence,nz=curd.position.z+dz*influence
      const length=Math.max(1,Math.hypot(nx,nz)/1.06)
      curd.position.x=nx/length;curd.position.z=nz/length
      curd.rotation.y+=(dx-dz)*influence*2
      curd.rotation.z=(dx+dz)*influence*.75
    }
  }

  releaseStir(){ this.stirLast=undefined }

  setActionCue(id: string | null, x = .5, y = .5, intensity = .5): void {
    if (!this.actionCue) {
      this.actionCue = new THREE.Group()
      const blade = new THREE.Mesh(softBox(.12, .07, .77), mat('#dfebed', .25, .8))
      blade.name = 'blade'
      const handle = new THREE.Mesh(softBox(.13, .10, .40), mat('#593e35'))
      handle.position.z = .54
      blade.add(handle)
      const spoon = new THREE.Mesh(softBox(.065, .075, .80), mat('#bd8754'))
      spoon.name = 'spoon'
      const spatulaProfile=new THREE.Shape()
      spatulaProfile.moveTo(-.11,0);spatulaProfile.lineTo(.11,0)
      spatulaProfile.quadraticCurveTo(.17,.13,.15,.25)
      spatulaProfile.quadraticCurveTo(.01,.29,-.15,.25)
      spatulaProfile.quadraticCurveTo(-.17,.13,-.11,0)
      const spoonHead = new THREE.Mesh(new THREE.ExtrudeGeometry(spatulaProfile,{depth:.025,bevelEnabled:true,bevelThickness:.013,bevelSize:.02,bevelSegments:2}), mat('#bd8754'))
      spoonHead.rotation.x=-Math.PI/2
      spoonHead.position.z = -.43
      spoon.add(spoonHead)
      const stream = new THREE.Group()
      stream.name = 'stream'
      for (let i = 0; i < 9; i++) {
        const bead = new THREE.Mesh(new THREE.SphereGeometry(.043, 10, 8), mat('#dae9d7', .2))
        bead.scale.y = 1.65
        stream.add(bead)
      }
      for(let i=0;i<9;i++){
        const streamPart=new THREE.Mesh(new THREE.CylinderGeometry(.038,.038,1,12),mat('#fff3dd',.28))
        streamPart.name='ribbon';stream.add(streamPart)
      }
      const vessel=new THREE.Group()
      vessel.name='vessel'
      const glazed=mat('#7e9d8a',.26,.15)
      const bowlProfile=[[0,0],[.22,0],[.34,.12],[.36,.41],[.38,.49],[.355,.50],[.335,.43],[.30,.16],[0,.10]]
      const bowl=new THREE.Mesh(new THREE.LatheGeometry(bowlProfile.map(([r,y])=>new THREE.Vector2(r,y)),40),glazed)
      vessel.add(bowl)
      const lip=new THREE.Mesh(new THREE.SphereGeometry(1,20,10),glazed)
      lip.position.set(.338,.405,0);lip.scale.set(.20,.083,.15);vessel.add(lip)
      const mouth=new THREE.Object3D();mouth.name='mouth';mouth.position.set(.49,.448,0);vessel.add(mouth)
      const grip=new THREE.Mesh(new THREE.TorusGeometry(.20,.031,7,24),glazed)
      grip.position.set(-.42,.25,0);vessel.add(grip)
      const jugHand=new THREE.Group()
      jugHand.name='jug-hand'
      const knuckle=mat('#d99467',.72)
      const palm=new THREE.Mesh(new THREE.SphereGeometry(.173,24,16),knuckle)
      palm.scale.set(1.1,1.08,.72)
      jugHand.add(palm)
      for(let i=0;i<4;i++){
        const finger=new THREE.Mesh(new THREE.CapsuleGeometry(.043,.124,5,12),knuckle)
        finger.rotation.z=1.47;finger.position.set(.103,.116-i*.077,.094);jugHand.add(finger)
      }
      const thumb=new THREE.Mesh(new THREE.CapsuleGeometry(.059,.16,5,12),knuckle)
      thumb.position.set(.08,.091,.14);thumb.rotation.z=-1.07;jugHand.add(thumb)
      for(const [len,x,r,tone] of [[.48,-.26,.129,0xd99467],[4,-2.39,.214,0x266259],[.15,-.43,.178,0x448773]]){
        const part=new THREE.Mesh(new THREE.CylinderGeometry(r*.89,r,len,20),mat(tone,.74))
        part.position.x=x;part.rotation.z=-Math.PI/2;jugHand.add(part)
      }
      jugHand.position.set(-.65,.25,0)
      vessel.add(jugHand)
      stream.add(vessel)
      const contact=new THREE.Mesh(new THREE.SphereGeometry(1,24,12),mat('#fff3dd',.34))
      contact.name='contact';stream.add(contact)
      this.actionCue.add(blade, spoon, stream)
      this.scene.add(this.actionCue)
    }
    const cue = this.actionCue
    cue.visible = Boolean(id)
    if (!id) { const mound=this.groups.demoFruit.getObjectByName('live-yogurt');if(mound)mound.visible=false;this.targetCutX=1.35;this.groups.knife.visible = this.groups.cheeseBoard.visible; return }
    if(id.startsWith('cheese')){
      cue.visible=false
      this.groups.knife.visible=true
      this.targetCutX=1.35+(x-.5)*1.82
      return
    }
    const slice = /^(cheese|kiwi|spread|steak-(red|yellow|garlic|tomato|whole-red|toast-cut|cut))/.test(id)
    this.groups.knife.visible = /^cheese/.test(id) ? false : this.groups.cheeseBoard.visible
    const stir = /stir|tamp|finish-eggs|cezve-butter|cezve-coconut|cezve-cinnamon|steak-(olive|avocado)/.test(id)
    const pour = /grounds|mustard|bloom$|brew|cup|top-|oil|drip|yogurt|berries|almonds|oats|flax|cezve-water|cezve-decant|cezve-butter|cezve-coconut|cezve-cinnamon/.test(id)
    cue.children.forEach(item => { item.visible = item.name === 'blade' ? slice : item.name === 'spoon' ? stir : pour && (id !== 'drip' && id !== 'brew' || intensity > .005) })
    let anchor: [number, number, number] = [0.5, 1.03, 0]
    if (/^cheese/.test(id)) anchor = [1.35, 1.72, 2.45]
    else if (/^kiwi/.test(id)) anchor = [1.52, 1.03, .85]
    else if (/yogurt|berries|almonds|oats|flax/.test(id)) anchor = [3.62, 1.08, -.35]
    else if (/^stir-eggs|^finish-eggs/.test(id)) anchor = [-3.7, 1.32, -.2]
    else if (/natto-stir|mustard/.test(id)) anchor = [-1.1, 1.14, 1.95]
    else if (/^spread|^top-|^oil/.test(id)) anchor = [3.05, 1.45, -.35]
    else if (id === 'drip') anchor = [2.35, .91, -.47]
    else if (/^grounds|^tamp|^bloom|^brew/.test(id)) anchor = [2.35, 1.86, -.47]
    else if (id === 'cup') anchor = [5.45, 1.37, .85]
    else if (/^cezve-beans/.test(id)) anchor = [-2.16, 1.12, .7]
    else if (/^cezve-grind/.test(id)) anchor = [-2.2, 1.9, -.7]
    else if (/^cezve-water|^cezve-foam|^cezve-decant/.test(id)) anchor = [-.25, 1.55, -.35]
    else if (/^cezve-(salt|butter|coconut|cinnamon)/.test(id)) anchor = [.15, 1.0, 1.3]
    else if (/^cezve-blend/.test(id)) anchor = [1.18, 1.65, -.4]
    else if (/^cup-cezve|^serve-cezve/.test(id)) anchor = [2.45, 1.25, -.35]
    else if (/^steak-red/.test(id)) anchor = [-2.45, 1.2, -1.1]
    else if (/^steak-yellow/.test(id)) anchor = [-1.22, 1.2, -1.2]
    else if (/^steak-garlic/.test(id)) anchor = [1.36, 1.16, -1.1]
    else if (/^steak-tomato/.test(id)) anchor = [.15, 1.16, -1.15]
    else if (/^steak-whole-red/.test(id)) anchor = [2.58, 1.15, -1.02]
    else if (/^steak-(olive|heat|side|veg|avocado|scoop)/.test(id)) anchor = [-.2, 1.25, .85]
    else if (/^steak-press/.test(id)) anchor = [-.2, 1.33, .85]
    else if (/^steak-toast-cut/.test(id)) anchor = [-.2, 1.27, .85]
    else if (/^steak-cut/.test(id)) anchor = [-2.32, 1.16, 1.35]
    else if (/^top-steak|^serve-steak/.test(id)) anchor = [2.15, 1.2, -.1]
    const sweep=id==='finish-eggs'?2.35:1.55
    cue.position.set(anchor[0] + (x - .5) * (pour && id!=='brew'?.44:sweep), anchor[1], anchor[2] + (y - .5) * (pour && id!=='brew'?.38:sweep))
    const stream = cue.getObjectByName('stream')!
    stream.userData.liquid=/yogurt|bloom$|brew|cup|mustard|oil/.test(id)
    stream.userData.thickness=id==='yogurt'?2.35:/oil|brew|bloom|cup/.test(id)?.62:1
    stream.userData.flow=Math.max(.12,Math.min(1,intensity))
    stream.userData.food=id
    const shade = /bloom|brew/.test(id) ? '#8dd7ee' : id === 'cup' || id === 'drip' || /^grounds/.test(id) ? '#9b5735' :
      /egg|oil|mustard/.test(id) ? '#edae4d' : /berries/.test(id) ? '#4a5278' : '#e7c7a0'
    stream.children.forEach(item => {
      if(!(item instanceof THREE.Mesh))return
      item.material.color.set(id==='yogurt'?'#fff5dc':shade)
      if(id==='berries')item.geometry instanceof THREE.SphereGeometry&&item.scale.set(1.9,1.8,1.9)
    })
  }

  private chopAt=-Infinity
  private cutX=1.35
  private targetCutX=1.35
  private cutParticleGroup=new THREE.Group()
  cutCheese(position:number){
    this.chopAt=performance.now()
    this.cutX=1.35+(position-.5)*1.82
    if(!this.cutParticleGroup.parent){
      this.groups.cheeseWheel.add(this.cutParticleGroup)
      for(let i=0;i<11;i++){
        this.cutParticleGroup.add(new THREE.Mesh(new THREE.DodecahedronGeometry(.009+i%3*.005),mat('#efb349')))
      }
    }
  }
  loadGrinder(){return this.specialRecipes.loadGrinder()}
  private draw = (): void => {
    if (this.disposed) return
    this.animation = requestAnimationFrame(this.draw)
    if(this.groups.knife.visible){
      const t=(performance.now()-this.chopAt)/1000
      const depth=t<.18?THREE.MathUtils.smoothstep(t,0,.18):1-THREE.MathUtils.smoothstep(t,.24,.51)
      if(t>=.51)this.cutX+=(this.targetCutX-this.cutX)*.27
      this.groups.knife.position.set(this.cutX,2.19-.65*depth,2.95)
      this.groups.knife.rotation.set(0,-Math.PI/2,0)
      this.groups.cheeseBrick.scale.y=1-.042*depth
      this.cutParticleGroup.visible=t>.12
      if(t>.12){
        const f=Math.min(1,(t-.12)*3)
        this.cutParticleGroup.children.forEach((c,i)=>c.position.set(this.cutX-1.35+Math.sin(i*9)*f*.17,-.04+.095*Math.sin(f*Math.PI),.43+f*(.06+i*.029)))
      }
    }
    this.steamTime += 0.016
    this.specialRecipes.animate(this.steamTime)
    if (this.groups.steam) this.groups.steam.children.forEach((puff, i) => {
      puff.position.y = i * 0.32 + Math.sin(this.steamTime * 1.3 + i) * 0.05
      const material = (puff as THREE.Mesh).material as THREE.MeshBasicMaterial
      material.opacity = 0.12 + (Math.sin(this.steamTime + i) + 1) * 0.035
    })
    const stream = this.actionCue?.getObjectByName('stream')
    if (this.actionCue?.visible && stream?.visible) {
      const vessel=stream.getObjectByName('vessel')!
      const contact=stream.getObjectByName('contact')!
      const liquid=Boolean(stream.userData.liquid), flow=Number(stream.userData.flow)
      vessel.visible=stream.userData.food!=='drip'
      vessel.rotation.z=-.42-flow*.67
      const jugHand=vessel.getObjectByName('jug-hand')!
      jugHand.visible=stream.userData.food==='yogurt'
      jugHand.rotation.z=-vessel.rotation.z-.29
      vessel.position.set(-.61,.62+Math.sin(this.steamTime*2)*.018,.04)
      stream.updateMatrixWorld(true)
      vessel.getObjectByName('mouth')!.getWorldPosition(this.pourOrigin)
      stream.worldToLocal(this.pourOrigin)
      this.pourEnd.set(.075,.045,0)
      const ribbonColor=stream.userData.food==='yogurt'
      if(ribbonColor){
        const f=THREE.MathUtils.clamp(flow,0,1)
        this.pourEnd.y=-.12+f*.42
        vessel.position.y=.97+f*.13
        vessel.updateWorldMatrix(true,true)
        vessel.getObjectByName('mouth')!.getWorldPosition(this.pourOrigin)
        stream.worldToLocal(this.pourOrigin)
        const mound=this.groups.demoFruit.getObjectByName('live-yogurt')
        if(mound){mound.visible=true;mound.scale.setScalar(Math.sqrt(f))}
      }
      contact.visible=liquid
      contact.position.copy(this.pourEnd)
      contact.scale.set((ribbonColor?.23:.15)*flow,.019+(ribbonColor?.045:0)*flow,(ribbonColor?.18:.12)*flow)
      const [x0,y0,z0]=this.pourOrigin.toArray()
      const column=(t:number,out:THREE.Vector3)=>out.set(x0+(.075-x0)*t,y0+(this.pourEnd.y-y0)*(t*.36+t*t*.64),z0*(1-t))
      const axis=new THREE.Vector3(0,1,0)
      const end=new THREE.Vector3()
      stream.children.forEach((piece,i)=>{
        if(piece===vessel||piece===contact)return
        if(piece.name==='ribbon'){
          piece.visible=liquid
          const t=(i-9)/9
          column(t,this.pourVector);column(t+1/9,end)
          piece.position.copy(this.pourVector).lerp(end,.5)
          end.sub(this.pourVector)
          piece.quaternion.setFromUnitVectors(axis,end.clone().normalize())
          const thickness=stream.userData.thickness*(.60+flow*.42)*(1-t*.26)
          piece.scale.set(thickness,end.length()+.045,thickness)
          return
        }
        piece.visible=!liquid
        const phase=(i/9+this.steamTime*(stream.userData.food==='berries'?.8:1.55))%1
        column(phase,piece.position)
        piece.position.x+=Math.sin(i*8)*phase*.14
        piece.position.z+=Math.cos(i*13)*phase*.11
        piece.rotation.set(phase*6,i,phase*9)
        const size=stream.userData.food==='berries'?1.65:stream.userData.food==='flax'?.41:.86
        piece.scale.set(size,size*.73,size)
      })
    }
    this.renderer.render(this.scene, this.camera)
  }

  capturePlate(): string {
    this.renderer.render(this.scene, this.camera)
    return this.canvas.toDataURL('image/png')
  }

  dispose(): void {
    this.disposed = true
    clearInterval(this.adTimer)
    cancelAnimationFrame(this.animation)
    this.canvasResize.disconnect()
    this.canvas.removeEventListener('pointerdown', this.onPointerDown)
    window.removeEventListener('pointermove', this.onPointerMove)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('pointercancel', this.onPointerUp)
    this.canvas.removeEventListener('wheel', this.onWheel)
    this.reflections.dispose()
    this.renderer.dispose()
    this.dotGeometry.dispose()
    this.scrambleMaterial.dispose()
    this.butterMaterial.dispose()
    this.mustardMaterial.dispose()
    this.scene.traverse(object => {
      const mesh = object as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
      for (const material of materials) material.dispose()
    })
  }
}
