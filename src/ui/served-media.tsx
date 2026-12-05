import {useEffect,useRef,useState} from 'react'
import type {Dish} from '../game/cooking/kitchen-rules'
const base='/served-media/'
const galleries:Partial<Record<Dish,string[]>>={
 cezve:['turkish00.webp','turkish01.webp','turkish02.webp','turkish03.webp','turkish.mp4'],
 toast:['nattotoast.mp4'],steak:['steak.mp4']
}
export function ServedMedia({dish}:{dish:Dish}){
 const files=galleries[dish],track=useRef<HTMLDivElement>(null),[index,setIndex]=useState(0)
 useEffect(()=>()=>{track.current?.querySelectorAll('video').forEach(video=>video.pause())},[])
 if(!files)return null
 const go=(next:number)=>{const container=track.current;if(!container)return;container.querySelectorAll('video').forEach(video=>video.pause());container.scrollTo({left:Math.max(0,Math.min(files.length-1,next))*container.clientWidth,behavior:'smooth'})}
 return <section className="served-gallery" aria-label="Served dish photos and video">
  <div className="served-gallery-track" ref={track} onScroll={()=>{
   const container=track.current;if(!container)return;const next=Math.round(container.scrollLeft/container.clientWidth);setIndex(next)
   container.querySelectorAll('video').forEach(video=>{if(Number(video.dataset.slide)!==next)video.pause()})
  }}>{files.map((file,i)=><div className="served-gallery-slide" key={file} role="group" aria-label={`${i+1} of ${files.length}`}>
   {file.endsWith('.mp4')?<video src={base+file} controls playsInline preload="none" poster={base+file.replace('.mp4','-poster.webp')} data-slide={i} aria-label="Finished recipe video"/>:<img src={base+file} alt={`Turkish coffee photo ${i+1}`} loading="lazy" decoding="async"/>}
  </div>)}</div>
  {files.length>1&&<div className="served-gallery-navigation"><button onClick={()=>go(index-1)} disabled={index===0} aria-label="Previous photo or video">←</button><span aria-live="polite">{index+1} / {files.length}</span><button onClick={()=>go(index+1)} disabled={index===files.length-1} aria-label="Next photo or video">→</button></div>}
 </section>
}
