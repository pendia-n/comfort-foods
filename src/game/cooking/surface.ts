import * as THREE from 'three'
// Shared illustrated ceramic/food finish, generated entirely in the shader.
export function kitchenSurface(color: string, roughness=.65, metalness=0) {
 const material=new THREE.MeshStandardMaterial({color,roughness,metalness})
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 kitchenPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nkitchenPosition=position;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 kitchenPosition;').replace('#include <color_fragment>',`#include <color_fragment>
   float grain=fract(sin(dot(floor(kitchenPosition*150.),vec3(12.9898,78.233,37.719)))*43758.5453);
   float bands=sin(kitchenPosition.x*27.+sin(kitchenPosition.z*9.)*.8);
   diffuseColor.rgb*=.965+grain*.07+bands*.012;
  `).replace('#include <opaque_fragment>',`
   float tone=max(.001,dot(outgoingLight,vec3(.2126,.7152,.0722)));
   float stepped=(floor(clamp(tone,0.,1.4)*4.)+.5)/4.;
   outgoingLight*=mix(1.,stepped/tone,.32);
   outgoingLight+=vec3(.020,.010,.004)*(1.-clamp(tone,0.,1.));
   #include <opaque_fragment>
  `)
 }
 material.customProgramCacheKey=()=> 'kitchen-illustrated-surface-v1'
 return material
}
