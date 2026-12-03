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
  `)
 }
 material.customProgramCacheKey=()=> 'kitchen-illustrated-surface-v1'
 return material
}
