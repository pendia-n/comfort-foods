import * as THREE from 'three'
// Shared illustrated ceramic/food finish, generated entirely in the shader.
export function kitchenSurface(color: string, roughness=.65, metalness=0, finish: 'wood'|'cheese'|'steak'|'glaze'='glaze') {
 const material=new THREE.MeshStandardMaterial({color,roughness,metalness})
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 kitchenPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nkitchenPosition=position;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 kitchenPosition;').replace('#include <color_fragment>',`#include <color_fragment>
   float grain=fract(sin(dot(floor(kitchenPosition*150.),vec3(12.9898,78.233,37.719)))*43758.5453);
   float bands=sin(kitchenPosition.x*27.+sin(kitchenPosition.z*9.)*.8);
   diffuseColor.rgb*=.97+grain*.06;
   ${finish==='wood'? `
     vec2 uvWood=kitchenPosition.xz;
     float ring=uvWood.y*34.+2.4*sin(uvWood.x*1.6+uvWood.y)+.65*bands;
     float seam=fract(uvWood.y*1.9);
     diffuseColor.rgb*=.94+.045*sin(ring)+.035*sin(ring*3.1)+.075*sin(floor(uvWood.y*1.9)*5.)-.19*(1.-smoothstep(.0,.018,seam));
   `:finish==='steak'?`
     vec2 q=kitchenPosition.xz;
     float cooked=1.-smoothstep(.15,.37,diffuseColor.r);
     float vein=q.y+.42*q.x+.046*sin(q.x*10.+sin(q.y*13.))+.019*sin(21.*q.x+q.y*24.);
     float web=abs(sin(vein*9.+2.*sin(vein*4.)+.36*sin(q.x*19.+q.y*13.)));
     float marble=abs(sin(vein*23.+sin(q.x*21.)+sin(q.y*13.)));
     float fat=(1.-smoothstep(.025,.19,web))*(.48+.38*sin(q.x*9.+q.y*12.))+.16*(1.-smoothstep(.01,.20,marble));
     fat=max(fat,smoothstep(.93,1.05,length(q*vec2(.88,1.22))+.045*sin(q.x*16.))*.65);
     float sear=smoothstep(.45,.94,sin(dot(q,vec2(16.,7.))+grain*.53));
     diffuseColor.rgb*=vec3(.78,.32,.38)*(.84+.12*grain+.08*sin(q.x*66.+q.y*48.));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.84,.5,.32),fat*(.55-.35*cooked));
     float grill=sear+.6*smoothstep(.72,.99,sin(dot(q,vec2(-7.,16.))+grain*.48));
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.31,.089,.027)*(.67+.6*grain),cooked*.85);
     diffuseColor.rgb*=1.-min(.74,grill*.62*cooked);
   `:finish==='cheese'?`
     vec3 q=kitchenPosition*8.;
     vec3 cell=floor(q);
     float seed=fract(sin(dot(cell,vec3(32.,17.,11.)))*713.);
     float pore=length(fract(q)-.5);
     float pit=(1.-smoothstep(.22,.32,pore))*step(.5,seed);
     diffuseColor.rgb*=vec3(1.,.97,.91)-pit*vec3(.09,.19,.28);
   `:''}
  `).replace('#include <opaque_fragment>',`
   float tone=max(.001,dot(outgoingLight,vec3(.2126,.7152,.0722)));
   float stepped=(floor(clamp(tone,0.,1.4)*4.)+.5)/4.;
   outgoingLight*=mix(1.,stepped/tone,.13);
   outgoingLight+=vec3(.020,.010,.004)*(1.-clamp(tone,0.,1.));
   #include <opaque_fragment>
  `)
 }
 material.customProgramCacheKey=()=> 'kitchen-v2-'+finish
 return material
}
