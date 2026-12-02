type SoundMode = 'mechanical' | 'funny';
class AudioFeedbackSystem {
 private audioContext:AudioContext|null=null;
 private enabled=true;
 private mode:SoundMode='mechanical';
 async initialize(){
  if(typeof window==='undefined'||this.audioContext)return;
  const AudioCtor=window.AudioContext||(window as any).webkitAudioContext;
  if(AudioCtor)this.audioContext=new AudioCtor();
 }
 setEnabled(enabled:boolean){this.enabled=enabled;}
 setMode(mode:SoundMode){this.mode=mode;}
 isEnabled(){return this.enabled;}
 private tone(frequency:number,duration:number,wave:OscillatorType='sine',volume=0.06,delay=0){
  if(!this.enabled||!this.audioContext)return;
  const ctx=this.audioContext;
  if(ctx.state==='suspended')void ctx.resume().catch(()=>undefined);
  const osc=ctx.createOscillator();const gain=ctx.createGain();
  osc.type=wave;osc.frequency.value=frequency;gain.gain.setValueAtTime(0,ctx.currentTime+delay);
  gain.gain.linearRampToValueAtTime(volume,ctx.currentTime+delay+0.008);
  gain.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+delay+duration);
  osc.connect(gain);gain.connect(ctx.destination);osc.start(ctx.currentTime+delay);osc.stop(ctx.currentTime+delay+duration+0.02);
 }
 playClick(){
  if(this.mode==='funny'){this.tone(392,0.055,'triangle',0.045);this.tone(523,0.06,'sine',0.035,0.045);}
  else this.tone(820,0.035,'square',0.025);
 }
 playError(){this.tone(180,0.09,'sawtooth',0.045);}
 playComplete(){
  if(this.mode==='funny'){[392,494,587,784].forEach((f,i)=>this.tone(f,0.18,'triangle',0.045,i*0.11));}
  else [523,659,784].forEach((f,i)=>this.tone(f,0.12,'sine',0.035,i*0.09));
 }
}
export const audioFeedback=new AudioFeedbackSystem();
