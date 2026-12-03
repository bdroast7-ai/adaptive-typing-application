import { useState, useCallback, useRef, useEffect, useMemo } from 'react';
import { splitGraphemes, graphemesEqual } from '../utils/graphemes';
import { saveKeystroke, updateCharacterStats } from '../db';
import { audioFeedback } from '../utils/audioFeedback';

interface TypingStats { wpm:number; accuracy:number; elapsedTime:number; totalKeystrokes:number; }
interface UseTypingEngineProps {
  targetText:string; language:string; strictMode:boolean; sessionId?:number;
  onComplete:(stats:TypingStats)=>void; timeLimitSeconds?:number;
}
export const useTypingEngine = ({targetText,language,strictMode,sessionId,onComplete,timeLimitSeconds}:UseTypingEngineProps) => {
  const targetGraphemes=useMemo(()=>splitGraphemes(targetText),[targetText]);
  const [state,setState]=useState({status:'idle' as 'idle'|'typing'|'finished',typedValue:'',typedGraphemes:[] as string[],cursorIndex:0,errors:new Map<number,string>(),lastErrorChar:'',startTime:null as number|null,endTime:null as number|null,elapsedTime:0,lastKeypressTime:0,totalKeystrokes:0});
  const timerRef=useRef<ReturnType<typeof setInterval>|null>(null);
  const onCompleteRef=useRef(onComplete);
  const completionSent=useRef(false);
  useEffect(()=>{onCompleteRef.current=onComplete;},[onComplete]);
  useEffect(()=>{completionSent.current=false;},[targetText,timeLimitSeconds]);
  const finish=(now:number,prev:typeof state)=>({...prev,status:'finished' as const,endTime:now,elapsedTime:prev.startTime?now-prev.startTime:0});
  useEffect(()=>{
    if(state.status!=='typing'||!state.startTime)return;
    timerRef.current=setInterval(()=>{
      setState(prev=>{
        if(prev.status!=='typing'||!prev.startTime)return prev;
        const elapsed=Date.now()-prev.startTime;
        if(timeLimitSeconds&&elapsed>=timeLimitSeconds*1000)return finish(prev.startTime+timeLimitSeconds*1000,prev);
        return {...prev,elapsedTime:elapsed};
      });
    },100);
    return()=>{if(timerRef.current)clearInterval(timerRef.current);};
  },[state.status,state.startTime,timeLimitSeconds]);
  useEffect(()=>{
    if(state.status!=='finished'||!state.startTime||completionSent.current)return;
    completionSent.current=true;
    const elapsed=Math.max(1,(state.endTime||Date.now())-state.startTime);
    const correct=state.typedGraphemes.reduce((n,char,i)=>n+(graphemesEqual(char,targetGraphemes[i]||'')?1:0),0);
    const wpm=Math.round((correct/5)/(elapsed/60000));
    const accuracy=state.totalKeystrokes?Math.round(correct/state.totalKeystrokes*100):100;
    onCompleteRef.current({wpm,accuracy:Math.max(0,Math.min(100,accuracy)),elapsedTime:elapsed,totalKeystrokes:state.totalKeystrokes});
  },[state.status,state.startTime,state.endTime,state.typedGraphemes,state.totalKeystrokes,targetGraphemes]);
  const handleInput=useCallback((value:string,isComposing=false)=>{
    const now=Date.now();
    setState(prev=>{
      if(prev.status==='finished')return prev;
      // Keep IME pre-edit text in the input, but only commit it at compositionend.
      if(isComposing)return {...prev,typedValue:value};
      const next=splitGraphemes(value);
      const isBackspace=next.length<prev.typedGraphemes.length;
      const errors=new Map<number,string>();
      let cursor=next.length;
      let hasError=false;
      for(let i=0;i<next.length;i++){
        const expected=targetGraphemes[i];
        if(expected===undefined){errors.set(i,next[i]);hasError=true;continue;}
        if(!graphemesEqual(next[i],expected)){
          const partial=isComposing&&i===next.length-1&&expected.startsWith(next[i]);
          if(partial){cursor=i;break;}
          errors.set(i,next[i]);hasError=true;
        }
      }
      if(strictMode&&hasError&&!isBackspace&&!isComposing){
        audioFeedback.playError();
        const index=Math.max(0,Array.from(errors.keys())[0]??Math.min(next.length-1,targetGraphemes.length-1));
        const expected=targetGraphemes[index];
        const wrong=next[index]||'';
        const visibleErrors=new Map<number,string>([[index,wrong]]);
        if(expected){
          const latency=prev.lastKeypressTime?now-prev.lastKeypressTime:0;
          void saveKeystroke({sessionId,expectedChar:expected,typedChar:wrong,latencyMs:latency,isError:true,timestamp:now}).catch(()=>undefined);
          const units=language==='bangla'?splitGraphemes(expected):[expected];
          for(const unit of units)void updateCharacterStats(unit,language,latency,false).catch(()=>undefined);
        }
        return {...prev,errors:visibleErrors,lastErrorChar:wrong,totalKeystrokes:prev.totalKeystrokes+1,lastKeypressTime:now};
      }
      const added=Math.max(0,next.length-prev.typedGraphemes.length);
      const total=prev.totalKeystrokes+added;
      if(added>0&&!isComposing){
        audioFeedback.playClick();
        for(let index=prev.typedGraphemes.length;index<next.length;index++){
          const expected=targetGraphemes[index];
          if(!expected)continue;
          const wrong=errors.has(index);
          const typed=next[index]||'';
          const latency=prev.lastKeypressTime?now-prev.lastKeypressTime:0;
          if(wrong)audioFeedback.playError();
          void saveKeystroke({sessionId,expectedChar:expected,typedChar:typed,latencyMs:latency,isError:wrong,timestamp:now}).catch(()=>undefined);
          const units=language==='bangla'?splitGraphemes(expected):[expected];
          for(const unit of units)void updateCharacterStats(unit,language,latency,!wrong).catch(()=>undefined);
        }
      }
      const startTime=prev.startTime||now;
      const complete=cursor>=targetGraphemes.length&&targetGraphemes.length>0;
      return {...prev,status:complete?'finished':(prev.status==='idle'?'typing':prev.status),typedValue:value,typedGraphemes:next,cursorIndex:cursor,errors,lastErrorChar:errors.size?Array.from(errors.values()).slice(-1)[0]:'',startTime,endTime:complete?now:null,elapsedTime:complete?now-startTime:prev.elapsedTime,totalKeystrokes:total,lastKeypressTime:now};
    });
  },[targetGraphemes,strictMode,sessionId,language]);
  const reset=useCallback(()=>{completionSent.current=false;setState({status:'idle',typedValue:'',typedGraphemes:[],cursorIndex:0,errors:new Map(),lastErrorChar:'',startTime:null,endTime:null,elapsedTime:0,lastKeypressTime:0,totalKeystrokes:0});},[]);
  useEffect(()=>{reset();},[targetText,reset]);
  const correctChars=state.typedGraphemes.reduce((n,char,i)=>n+(graphemesEqual(char,targetGraphemes[i]||'')?1:0),0);
  const elapsed=state.status==='finished'&&state.endTime&&state.startTime?state.endTime-state.startTime:state.elapsedTime;
  const wpm=state.startTime?Math.round((correctChars/5)/(Math.max(elapsed,1)/60000)):0;
  const accuracy=state.totalKeystrokes?Math.round(correctChars/state.totalKeystrokes*100):100;
  return {status:state.status,cursorIndex:state.cursorIndex,errors:state.errors,lastErrorChar:state.lastErrorChar,elapsedTime:elapsed,timeLeft:timeLimitSeconds?Math.max(0,Math.ceil(timeLimitSeconds-elapsed/1000)):0,targetGraphemes,typedValue:state.typedValue,handleInput,reset,stats:{wpm,accuracy:Math.max(0,Math.min(100,accuracy)),correctChars,totalChars:state.totalKeystrokes}};
};
