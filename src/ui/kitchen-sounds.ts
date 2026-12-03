let context:AudioContext|undefined,last=0;
export function kitchenSound(id:string){
 if(performance.now()-last<170)return;last=performance.now();
 try{context??=new AudioContext();void context.resume();const audio=context;
 const crack=/egg|yolk/.test(id),cut=/slice|cut|garlic|pepper|tomato/.test(id),pour=/pour|water|brew|cup/.test(id),motor=/blend|grind/.test(id);
 const length=motor?.22:crack?.10:cut?.075:pour?.24:.13;
 const buffer=audio.createBuffer(1,Math.ceil(audio.sampleRate*length),audio.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*Math.pow(1-i/data.length,crack?3:1);
 const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();source.buffer=buffer;filter.type='bandpass';filter.frequency.value=motor?140:cut?3300:crack?1700:pour?650:950;filter.Q.value=motor?2:.7;gain.gain.value=.075;source.connect(filter).connect(gain).connect(audio.destination);source.start();source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
 }catch{/* Audio unlock may require another gesture. */}
}
