import { ENGLISH_KEYBOARD_LAYOUT, BANGLA_KEYBOARD_LAYOUT, BIJOY_TO_KEY } from '../config/layouts';
interface VirtualKeyboardProps {language:'english'|'bangla';expectedChar:string;activeKeys:Set<string>;unlockedChars?:string[];wrongChar?:string;}
export default function VirtualKeyboard({language,expectedChar,activeKeys,unlockedChars=[],wrongChar=''}:VirtualKeyboardProps){
 const layout=language==='english'?ENGLISH_KEYBOARD_LAYOUT:BANGLA_KEYBOARD_LAYOUT;
 const physical=(char:string)=>language==='bangla'?(Array.from(char).map(part=>BIJOY_TO_KEY[part]).find(Boolean)||char.toLowerCase()):char.toLowerCase();
 const expectedKey=physical(expectedChar);const wrongKey=physical(wrongChar);
 return <div className="w-full max-w-5xl mx-auto mt-7 select-none">
  <div className="flex items-center justify-between mb-3 px-2"><span className="text-sm font-medium">{language==='english'?'QWERTY layout':'Bijoy-style visual layout'}</span><span className="text-xs text-slate-500">Red = incorrect · Blue = next key</span></div>
  <div className="space-y-2 overflow-x-auto">
   {layout.map((row,ri)=><div key={ri} className="flex justify-center gap-1 min-w-max">
    {ri===1&&<div className="w-6 md:w-10"/>}{ri===2&&<div className="w-10 md:w-14"/>}{ri===3&&<div className="w-14 md:w-20"/>}
    {row.map((key,ki)=>{
     const pressed=activeKeys.has(key.physicalKey.toLowerCase());const expected=key.physicalKey.toLowerCase()===expectedKey;const wrong=!!wrongKey&&key.physicalKey.toLowerCase()===wrongKey;
     const unlocked=!unlockedChars.length||unlockedChars.includes(key.normal)||unlockedChars.includes(key.shift);
     const style=wrong?'bg-red-100 border-red-500 text-red-800':pressed?'bg-slate-200 border-slate-400':expected?'bg-blue-50 border-blue-600 ring-2 ring-blue-100':!unlocked?'bg-slate-50 border-slate-200 opacity-40':'bg-white border-slate-200';
     return <div key={ri+'-'+ki} className={'relative px-2 py-2 md:px-3 md:py-3 rounded-md min-w-[34px] md:min-w-[44px] text-center border '+style}>
      <div className="text-[10px] text-slate-500 mb-0.5">{key.shift}</div><div className="text-sm font-semibold">{key.normal}</div>{language==='bangla'&&<div className="text-[9px] text-slate-400 mt-0.5">{key.physicalKey}</div>}
     </div>;
    })}
   </div>)}
   <div className="flex justify-center"><div className={'w-1/2 max-w-sm text-center py-3 rounded-md border text-xs '+(activeKeys.has(' ')?'bg-slate-200 border-slate-400':expectedKey===' '?'bg-blue-50 border-blue-600':'bg-white border-slate-200')}>Space</div></div>
  </div>
 </div>;
}
