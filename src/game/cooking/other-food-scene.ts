import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { kitchenSurface } from './surface'
import type { OtherDish, OtherProgress } from '../../ui/other-dishes'

const material = (color: string, roughness = 0.56) => kitchenSurface(color,roughness)

function clear(group: THREE.Group) {
  for (const child of [...group.children]) child.traverse(object => {
    const mesh = object as THREE.Mesh
    mesh.geometry?.dispose()
    const materials = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : []
    for (const item of materials) {
      const map = (item as THREE.MeshStandardMaterial).map
      map?.dispose()
      item.dispose()
    }
  })
  group.clear()
}

function mesh(group: THREE.Group, geometry: THREE.BufferGeometry, color: string, position: [number, number, number], scale?: [number, number, number]) {
  const item = new THREE.Mesh(geometry, material(color))
  item.position.set(...position)
  if (scale) item.scale.set(...scale)
  item.castShadow = true
  item.receiveShadow = true
  group.add(item)
  if(geometry instanceof THREE.ExtrudeGeometry){
    const ink=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:'#695044',side:THREE.BackSide}))
    ink.scale.setScalar(1.014);item.add(ink)
  }
  return item
}

function root(group: THREE.Group, name: string, action: string, position: [number, number, number], draggable = true) {
  const item = new THREE.Group()
  item.name = name
  item.userData.draggable = draggable
  item.userData.action = action
  item.position.set(...position)
  group.add(item)
  return item
}

function almondFlakeGeometry() {
  const shape = new THREE.Shape()
  shape.moveTo(-0.20, 0)
  shape.bezierCurveTo(-0.12, 0.075, 0.12, 0.075, 0.20, 0)
  shape.bezierCurveTo(0.12, -0.075, -0.12, -0.075, -0.20, 0)
  return new THREE.ExtrudeGeometry(shape, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, steps: 1 })
}

function oatFlakeGeometry() {
  const shape = new THREE.Shape()
  shape.moveTo(-0.16, 0)
  shape.bezierCurveTo(-0.12, 0.085, 0.06, 0.095, 0.16, 0.035)
  shape.bezierCurveTo(0.20, 0.005, 0.14, -0.075, 0.04, -0.085)
  shape.bezierCurveTo(-0.08, -0.095, -0.19, -0.06, -0.16, 0)
  return new THREE.ExtrudeGeometry(shape, { depth: 0.014, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1, steps: 1 })
}

function tag(group: THREE.Group, text: string, position: [number, number, number], visible = true) {
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 96
  const context = canvas.getContext('2d')
  if (!context) return
  context.fillStyle = '#fffaf0'
  context.fillRect(4, 8, 376, 80)
  context.strokeStyle = '#b9956d'
  context.lineWidth = 5
  context.strokeRect(4, 8, 376, 80)
  context.fillStyle = '#43352b'
  context.font = 'bold 34px sans-serif'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text.toUpperCase(), 192, 49, 350)
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }))
  label.position.set(...position)
  label.scale.set(.94,.21,1)
  label.renderOrder = 4
  label.visible = visible
  group.add(label)
}

function addDish(group: THREE.Group, p: OtherProgress) {
  const plank = mesh(group, new RoundedBoxGeometry(6.1, 0.12, 4.5, 4, .055), '#c99762', [-0.02, -0.35, 0.02])
  plank.receiveShadow = true
  mesh(group, new THREE.BoxGeometry(5.8, 0.025, 0.06), '#b9824f', [-0.02, -0.29, -1.45])

  if (p.kind === 'coffee') {
    const coffee = Math.min(1, (p.brewMlMeasured ?? 0) / 225)
    const carafe = root(group, 'coffee-carafe', 'coffee:carafe', [-0.75, .21, -.12])
    const glass = mesh(carafe, new THREE.CylinderGeometry(.35, .60, .78, 38, 1, true), '#b9d1d2', [0,.25,0])
    glass.material.transparent = true
    glass.material.opacity = .31
    glass.material.side = THREE.DoubleSide
    mesh(carafe, new THREE.CylinderGeometry(.56, .56, .045, 36), '#dfe4dc', [0,-.14,0])
    const lip = new THREE.Mesh(new THREE.TorusGeometry(.36,.025,10,30), material('#dbe8e3'))
    lip.position.y=.63
    lip.rotation.x=-Math.PI/2
    carafe.add(lip)
    const carafeLoop=new THREE.CatmullRomCurve3([[.37,.54],[.74,.56],[.83,.34],[.76,.10],[.55,.03]].map(([x,y])=>new THREE.Vector3(x,y,0)))
    mesh(carafe,new THREE.TubeGeometry(carafeLoop,32,.045,12,false),'#37554c',[0,0,0])
    for(const [y,r] of [[.5,.4],[.59,.37],[-.125,.59]]){
      const collar=mesh(carafe,new THREE.TorusGeometry(r,.024,10,48),y>.53?'#b57842':'#36554a',[0,y,0])
      collar.rotation.x=Math.PI/2
    }
    for(let i=0;i<5;i++){
      const tick=mesh(carafe,new THREE.BoxGeometry(i%2?.09:.18,.017,.013),'#446e60',[0,.015+i*.088,.56-i*.028])
      tick.rotation.x=-.26
    }
    if (coffee > 0) {
      const liquid = .58 * coffee
      mesh(carafe, new THREE.CylinderGeometry(.56 - liquid*.31, .557, liquid, 36), '#633b27', [0,-.112 + liquid*.5,0])
    }
    tag(carafe,'Coffee receiver',[0,.43,.5],p.filterRemoved===true)

    const filter = new THREE.Group()
    filter.position.set(p.filterRemoved ? .57 : -.75, p.filterRemoved ? 0 : .16, p.filterRemoved ? -.85 : -.12)
    group.add(filter)
    const paperColor = p.filterTorn ? '#8c4e2d' : '#eacfa8'
    const cone = mesh(filter, new THREE.CylinderGeometry(.64, .18, .48, 40, 1, true), paperColor, [0,.88,0])
    cone.material.side=THREE.DoubleSide
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12
      const fold=mesh(filter,new THREE.CylinderGeometry(.015,.006,.649,6),'#d0ad86',[.409*Math.sin(a),.875,.409*Math.cos(a)])
      fold.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(.46*Math.sin(a),.48,.46*Math.cos(a)).normalize())
    }
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.64,.031,10,40), material('#f5e6cc'))
    rim.position.y=1.11
    rim.rotation.x=-Math.PI/2
    filter.add(rim)
    const groundsPercent = p.groundsPercent || (p.grounds ? 100 : 0)
    const groundsPosition: [number, number, number] = groundsPercent > 0 ? [0,.92,0] : [-2.20, 0.05, 0.86]
    const grounds = root(groundsPercent > 0 ? filter : group, 'coffee-grounds', 'coffee:grounds', groundsPosition)
    if (groundsPercent > 0) {
      const fill = groundsPercent / 100
      mesh(grounds, new THREE.CylinderGeometry(0.46 * fill, 0.46 * fill, (p.levelTamped ? 0.045 : 0.11) * fill, 32), '#402b1c', [0, 0.025, 0])
      for (let i = 0; i < Math.round(22 * fill); i += 1) mesh(grounds, new THREE.SphereGeometry(0.035, 8, 6), '#654629', [Math.sin(i * 13) * 0.35 * fill, 0.055 + (i % 3) * 0.012, Math.cos(i * 9) * 0.35 * fill], [1.5, 0.5, 1])
    } else {
      mesh(grounds, new THREE.CylinderGeometry(0.37, 0.30, 0.12, 24), '#eee6d8', [0, 0, 0])
      const mound=new THREE.SphereGeometry(.31,36,16)
      const v=mound.attributes.position
      for(let i=0;i<v.count;i++)v.setY(i,v.getY(i)*.45+.012*Math.sin(7*i))
      mound.computeVertexNormals()
      mesh(grounds,mound,'#55321f',[0,.065,0])
      for(let i=0;i<42;i++){
        const a=i*2.4,r=Math.sqrt(i)*.046
        mesh(grounds,new THREE.SphereGeometry(.018,5,4),i%3?'#3c2016':'#805134',[r*Math.cos(a),.068+.45*Math.sqrt(.098-r*r),r*Math.sin(a)])
      }
      tag(grounds, 'Coffee grounds', [0, 0.43, 0])
    }

    const tamper = root(group, 'coffee-tamper', 'coffee:tamper', [-.90, 0.07, 1.15])
    mesh(tamper, new THREE.CylinderGeometry(0.20, 0.24, 0.12, 20), '#936b45', [0, 0, 0])
    mesh(tamper, new THREE.CylinderGeometry(0.08, 0.08, 0.40, 16), '#745238', [0, 0.23, 0])
    tag(tamper, 'Level', [0, 0.64, 0])

    // A clear kettle silhouette, including the spout, lid, and a dark handle.
    const kettle = root(group, 'coffee-kettle', 'coffee:kettle', [-2.51, 0.04, -1.02])
    const profile=[[0,0],[.34,0],[.46,.06],[.5,.22],[.48,.43],[.37,.61],[.24,.66],[0,.66]]
    mesh(kettle,new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),48),'#286358',[0,0,0])
    mesh(kettle,new THREE.CylinderGeometry(.28,.31,.05,36),'#d0a969',[0,.68,0])
    mesh(kettle,new THREE.SphereGeometry(.079,16,10),'#543826',[0,.76,0])
    const neck=new THREE.CatmullRomCurve3([[.36,.16],[.58,.22],[.68,.56],[.8,.72],[.91,.73]].map(([x,y])=>new THREE.Vector3(x,y,0)))
    mesh(kettle,new THREE.TubeGeometry(neck,28,.058,12,false),'#c3ab84',[0,0,0])
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.045, 10, 24), material('#55483c'))
    loop.position.set(-0.43, 0.38, 0)
    kettle.add(loop)
    kettle.rotation.y=-.44
    tag(kettle, 'Hot water', [0, 1.05, 0])

    // Cup and saucer are separate so the cup itself can be set onto the plate.
    mesh(group, new THREE.CylinderGeometry(0.73, 0.58, 0.08, 40), '#eee7dc', [1.45, -0.03, -.13])
    const cupPosition: [number, number, number] = p.plated ? [1.45, 0.02, -.13] : [1.93, 0.05, 1.26]
    const cup = root(group, 'coffee-cup', 'coffee:cup', cupPosition)
    const wall = mesh(cup, new THREE.CylinderGeometry(0.47, 0.39, 0.59, 36, 1, true), '#f3eee4', [0, 0.31, 0])
    wall.material.side = THREE.DoubleSide
    mesh(cup, new THREE.CylinderGeometry(0.40, 0.40, 0.035, 36), '#f9f5ed', [0, 0.025, 0])
    const handle = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.055, 12, 28), material('#f3eee4'))
    handle.position.set(0.48, 0.33, 0)
    handle.rotation.y = .10
    cup.add(handle)
    cup.rotation.y=-.22
    const saucerRim=mesh(group,new THREE.TorusGeometry(.664,.029,10,60),'#286358',[1.45,.013,-.13])
    saucerRim.rotation.x=Math.PI/2
    for(let i=0;i<20;i++){
      const a=i*Math.PI/10
      const decal=mesh(cup,new THREE.SphereGeometry(.055,10,6),i%2?'#36705b':'#d19762',[.442*Math.sin(a),.32,.442*Math.cos(a)],[.61,1.8,.26])
      decal.rotation.order='YXZ';decal.rotation.y=a;decal.rotation.z=i%2?.42:-.42
    }
    for(const y of [.15,.49,.59]){
      const rim=mesh(cup,new THREE.TorusGeometry(.39+y*.135,.014,8,48),y>.5?'#c29758':'#286358',[0,y,0])
      rim.rotation.x=Math.PI/2
    }
    if (p.cupPercent !== null && p.cupPercent > 0) {
      const fill = Math.max(.01, .54 * Math.min(1, p.cupPercent / 100))
      mesh(cup, new THREE.CylinderGeometry(.385 + fill * .12, .383, fill, 32), '#62432c', [0, .041 + fill / 2, 0])
    }
    tag(cup, 'Coffee cup', [0, 0.78, 0], !p.plated)

    tag(filter, p.filterTorn ? 'Torn filter' : 'Paper filter', [0, 1.55, 0], !p.filterRemoved)
  } else {
    // A wide prep board keeps every requested ingredient visible before it is added.
    mesh(group, new THREE.BoxGeometry(2.7, 0.1, 4.15), '#ba8556', [-2.12, -0.22, 0.05])
    const bowl = mesh(group, new THREE.LatheGeometry([[0,0],[.46,0],[.49,.065],[.57,.09],[.72,.16],[.88,.29],[1.02,.52],[1.11,.79],[1.12,.88],[1.08,.91],[1.035,.85],[.96,.56],[.83,.34],[.65,.21],[.46,.16],[0,.16]].map(([r,y])=>new THREE.Vector2(r,y)),64), '#f2dcc2', [0.52, 0, 0])
    bowl.material.side = THREE.DoubleSide
    const glaze=[[.49,.04],[.58,.08],[.75,.155],[.91,.29],[1.05,.52],[1.116,.74],[1.121,.81]]
    const shell=mesh(group,new THREE.LatheGeometry(glaze.map(([r,y])=>new THREE.Vector2(r,y)),72),'#146764',[.52,0,0])
    shell.material.roughness=.21
    for(const [radius,height] of [[1.119,.765],[1.11,.705],[.591,.09]]){
      const trim=mesh(group,new THREE.TorusGeometry(radius,.012,8,64),'#efba65',[.52,height,0]);trim.rotation.x=Math.PI/2
    }
    const swirl=new THREE.Group();swirl.name='live-yogurt';swirl.position.set(.52,.155,0);group.add(swirl);swirl.visible=false
    mesh(swirl,new THREE.SphereGeometry(1,36,16),'#fff4d7',[0,.115,0],[.82,.19,.82])
    const path=Array.from({length:110},(_,i)=>{
      const t=i/109,r=.69*(1-t),a=t*25
      return new THREE.Vector3(Math.cos(a)*r,.195+.21*t+.022*Math.sin(a*2),Math.sin(a)*r)
    })
    mesh(swirl,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(path),120,.115,10,false),'#fff9e9',[0,0,0])
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.096, .032, 12, 64), material('#286358'))
    rim.rotation.x = Math.PI / 2
    rim.position.set(.52,.886,0)
    group.add(rim)
    const yogurtFill = (p.yogurtGrams ?? (p.yogurt ? 150 : 0)) / 150
    if (yogurtFill > 0) {
      const radius=.89*Math.min(1.15,Math.sqrt(yogurtFill))
      const surface=new THREE.SphereGeometry(1,40,22)
      const position=surface.attributes.position
      for(let i=0;i<position.count;i++){
        const x=position.getX(i), z=position.getZ(i), angle=Math.atan2(z,x)
        const r=1+.046*Math.sin(angle*3)+.024*Math.sin(angle*9)
        position.setXYZ(i,x*r,position.getY(i)*.19+.027*Math.sin(angle*5+x*4),z*r)
      }
      surface.computeVertexNormals()
      const dollop=mesh(group,surface,'#fff6de',[.52,.493,0],[radius,1,radius])
      dollop.material.roughness=.29
    }

    const placement = (index: number, fallback: [number, number, number]): [number, number, number] => {
      fallback[1]+=.22
      const point = p.placements?.[index]
      return point ? [0.52 + (point[0] - .5) * 1.76, fallback[1], (point[1] - .5) * 1.76] : fallback
    }
    const produce = (name: string, action: string, added: boolean, staging: [number, number, number], serving: [number, number, number]) => {
      const item = root(group, name, action, added ? serving : staging)
      if (!added) {
        const dish = mesh(item, new THREE.CylinderGeometry(0.39, 0.32, 0.10, 24), '#eee4d4', [0, 0, 0])
        dish.material.side = THREE.DoubleSide
      }
      tag(item, name, [0, 0.45, 0], !added)
      return item
    }

    const yogurt = produce('yogurt', 'fruit:yogurt', p.yogurt, [-2.72, 0.02, 1.20], [0.52, 0.40, 0])
    if(!p.yogurt)mesh(yogurt, new THREE.SphereGeometry(0.29, 20, 14), '#fffdf5', [0, 0.10, 0], [1, 0.42, 1])
    const kiwi = produce('kiwi', 'fruit:kiwi', p.kiwi, [-1.58, 0.02, 1.20], placement(0, [0.12, 0.49, -0.30]))
    const kiwiSliceCount = p.kiwiSlices || (p.kiwi ? 5 : 0)
    if(!p.kiwi&&kiwiSliceCount<5) {
      const whole=mesh(kiwi,new THREE.SphereGeometry(.22,26,18),'#87663f',
        [kiwiSliceCount ? .37 : 0,.14,-.12],[Math.max(.4,1.18-kiwiSliceCount*.17),.83,.94])
      whole.material.roughness=.96
      for(let i=0;i<28;i++){
        const a=i*2.399, r=.041+(i%6)*.028
        mesh(kiwi,new THREE.SphereGeometry(.007,5,4),i%2?'#b18d57':'#62482f',
          [whole.position.x+Math.cos(a)*r*whole.scale.x,.14+Math.sqrt(.048-r*r)*.83,-.12+Math.sin(a)*r*.94])
      }
    }

    for (let k = 0; k < kiwiSliceCount; k += 1) {
      const x = (k - (kiwiSliceCount - 1) / 2) * (kiwiSliceCount > 1 ? 0.20 : 0)
      const z = Math.sin(k * 1.7) * 0.06
      const thickness = .027 + (p.kiwiThickness?.[k] ?? .5) * .079
      const y = 0.08 + k * .009, face = y + thickness / 2
      mesh(kiwi, new THREE.CylinderGeometry(.225, .22, thickness, 34), '#806344', [x, y, z])
      mesh(kiwi, new THREE.CylinderGeometry(.213, .21, .008, 34), '#79b449', [x, face + .003, z])
      mesh(kiwi, new THREE.CylinderGeometry(.075, .07, .009, 25), '#e1ec9e', [x, face + .006, z], [1.18, 1, .88])
      for (let i = 0; i < 18; i += 1) {
        const a = i * Math.PI / 9, r = .09 + (i % 4) * .013
        const seed = mesh(kiwi, new THREE.SphereGeometry(.013, 8, 5), '#35291b',
          [x + Math.cos(a) * r, face + .013, z + Math.sin(a) * r], [1.5, .35, .75])
        seed.rotation.y = -a
      }
    }
    const blueberries = produce('blueberries', 'fruit:blueberries', p.blueberries, [-2.72, 0.02, 0], placement(1, [0.78, 0.47, 0.16]))
    for (let i = 0; i < (p.blueberries ? Math.max(1, Math.round((p.blueberryGrams ?? 50) / 10)) : 5); i += 1) {
      const x = Math.sin(i * 7) * 0.21, z = Math.cos(i * 9) * 0.21
      const y = .20 + (i % 2) * .03
      const berry = mesh(blueberries, new THREE.SphereGeometry(.128 + (i % 3) * .006, 18, 12),
        ['#354365', '#53638e', '#263655'][i % 3], [x, y, z], [1.05, .91, 1])
      berry.material.roughness = .75
      for (let mark = 0; mark < 5; mark++) {
        const a = mark * Math.PI * .4
        mesh(blueberries, new THREE.SphereGeometry(.022, 7, 5), '#425276',
          [x + Math.cos(a) * .035, y + .114, z + Math.sin(a) * .035], [1.05, .38, .85])
      }
      mesh(blueberries, new THREE.CylinderGeometry(.026, .022, .008, 6), '#252941', [x, y + .119, z])
    }
    const almonds = produce('almonds', 'fruit:almonds', p.almonds, [-1.58, 0.02, 0], placement(2, [0.36, 0.49, 0.34]))
    for (let i = 0; i < (p.almonds ? Math.max(1, Math.round((p.almondGrams ?? 35) / 7)) : 5); i += 1) {
      const flake = mesh(almonds, almondFlakeGeometry(), i % 3 ? '#bd895c' : '#a96c3c', [-0.22 + i * 0.11, 0.13 + (i % 2) * 0.025, Math.sin(i * 8) * 0.15])
      flake.rotation.set(-Math.PI / 2, i * 0.71, (i % 2 ? 1 : -1) * 0.08)
    }
    const oats = produce('oats', 'fruit:oats', p.oats, [-2.72, 0.02, -1.18], [0.63, 0.73, -0.42])
    for (let i = 0; i < (p.oats ? Math.max(1, Math.round((p.oatGrams ?? 60) / 4)) : 16); i += 1) {
      const flake = mesh(oats, oatFlakeGeometry(), i % 3 ? '#ead7aa' : '#d9c18e', [Math.sin(i * 7) * 0.25, 0.13 + (i % 3) * 0.018, Math.cos(i * 5) * 0.20])
      flake.rotation.set(-Math.PI / 2, i * 0.53, (i % 2 ? 1 : -1) * 0.06)
    }
    const flax = produce('flaxseed', 'fruit:flaxseed', p.flaxseed, [-1.58, 0.02, -1.18], [0.22, 0.50, 0.08])
    for (let i = 0; i < (p.flaxseed ? Math.max(1, Math.round((p.flaxseedGrams ?? 20))) : 20); i += 1) mesh(flax, new THREE.SphereGeometry(0.045, 8, 6), '#634323', [Math.sin(i * 13) * 0.25, 0.14, Math.cos(i * 9) * 0.24], [1.5, 0.55, 0.8])

    // The staging tray's six positions have clear wells, making each ingredient legible.

    if (p.fruitArrangement === 'crescent') group.rotation.y = 0.14
    if (p.fruitArrangement === 'scattered') group.rotation.y = -0.12
  }
}

export function renderOtherDish(group: THREE.Group, kind: OtherDish, progress: OtherProgress) {
  clear(group)
  addDish(group, progress)
  group.name = `other-dish-${kind}`
}
