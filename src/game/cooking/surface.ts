import * as THREE from 'three'
// Shared illustrated ceramic/food finish, generated entirely in the shader.
export function kitchenSurface(color: string, roughness=.65, metalness=0, finish: 'wood'|'steak'|'glaze'='glaze') {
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
     float fibre=sin(kitchenPosition.x*54.+3.*sin(kitchenPosition.z*9.)+grain);
     float sear=smoothstep(.78,.97,sin(dot(kitchenPosition.xz,vec2(17.,8.))+grain*.35));
     float cooked=clamp((diffuseColor.g-diffuseColor.b)*6.,0.,1.);
     diffuseColor.rgb*=.92+.11*fibre+.18*grain-sear*.46*cooked;
     diffuseColor.rgb+=vec3(.18,.12,.06)*smoothstep(.86,1.,fibre)*grain;
   `:''}
  `).replace('#include <opaque_fragment>',`
   float tone=max(.001,dot(outgoingLight,vec3(.2126,.7152,.0722)));
   float stepped=(floor(clamp(tone,0.,1.4)*4.)+.5)/4.;
   outgoingLight*=mix(1.,stepped/tone,.32);
   outgoingLight+=vec3(.020,.010,.004)*(1.-clamp(tone,0.,1.));
   #include <opaque_fragment>
  `)
 }
 material.customProgramCacheKey=()=> 'kitchen-v2-'+finish
 return material
}
