import React, { useEffect, useRef } from 'react';
interface TypingCanvasProps {targetGraphemes:string[];cursorIndex:number;errors:Map<number,string>;status:'idle'|'typing'|'finished';language:string;typedValue:string;onInput:(value:string,isComposing?:boolean)=>void;strictMode:boolean;}
export const TypingCanvas:React.FC<TypingCanvasProps>=({targetGraphemes,cursorIndex,errors,status,language,typedValue,onInput,strictMode})=>{
 const inputRef=useRef<HTMLInputElement>(null);
 useEffect(()=>{const focus=()=>{if(status!=='finished')inputRef.current?.focus();};focus();window.addEventListener('focus',focus);return()=>window.removeEventListener('focus',focus);},[status]);
 return <div onClick={()=>inputRef.current?.focus()} className="p-6 md:p-10 bg-white border border-slate-200 rounded-xl shadow-sm min-h-[250px] relative cursor-text" style={{fontFamily:language==='bangla'?'Kalpurush, SolaimanLipi, Noto Sans Bengali, system-ui, sans-serif':'monospace'}}>
  <input ref={inputRef} type="text" className="absolute inset-0 opacity-0 cursor-default w-full h-full" value={typedValue} onChange={e=>onInput(e.target.value,(e.nativeEvent as InputEvent).isComposing)} onCompositionEnd={e=>onInput(e.currentTarget.value,false)} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} data-gramm="false" disabled={status==='finished'}/>
  <div className="text-2xl md:text-3xl leading-relaxed select-none break-words">{targetGraphemes.map((char,i)=>{
   let cls='inline-block transition-colors duration-100 ';
   if(errors.has(i))cls+='text-red-700 bg-red-100 underline decoration-red-500 rounded';
   else if(i<cursorIndex)cls+='text-slate-900';
   else if(i===cursorIndex)cls+='bg-blue-100 border-l-2 border-blue-600 text-slate-900';
   else cls+='text-slate-400';
   const visibleChar=errors.has(i)?errors.get(i)!:char;
   return <span key={i} className={cls}>{visibleChar===' '?'\u00a0':visibleChar}</span>;
  })}</div>
  {status==='idle'&&<div className="absolute bottom-4 left-0 right-0 text-center text-slate-500 text-sm">Start typing to begin… {strictMode?'· Strict mode on':''}</div>}
 </div>;
};
