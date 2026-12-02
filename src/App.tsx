import { useState, useEffect, useCallback, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Keyboard, Trophy, Activity, Target, Settings, Download, Upload, Volume2, VolumeX, Timer, FileText, HelpCircle, RotateCcw } from 'lucide-react';
import { db, saveSession, unlockCharacter, exportData, importData, clearAllData } from './db';
import { useTypingEngine } from './hooks/useTypingEngine';
import { TypingCanvas } from './components/TypingCanvas';
import VirtualKeyboard from './components/VirtualKeyboard';
import { generateAdaptiveText } from './utils/textGenerator';
import { audioFeedback } from './utils/audioFeedback';
import { INITIAL_UNLOCKED_CHARS, ENGLISH_KEYBOARD_LAYOUT, BANGLA_KEYBOARD_LAYOUT } from './config/layouts';

type Language = 'english' | 'bangla';
type PracticeMode = 'progressive' | 'free' | 'story' | 'fun' | 'custom';
type UnlockSpeed = 'slow' | 'normal' | 'fast';
const DURATIONS = [{label:'15s',seconds:15},{label:'30s',seconds:30},{label:'1m',seconds:60},{label:'2m',seconds:120},{label:'5m',seconds:300}];
const STORIES = {
  english: [
    'Small steps every day can create meaningful progress. Practice with patience, stay curious, and celebrate what you learn.',
    'A good book can take us to new places. Reading a little every day builds knowledge, imagination, and confidence.',
    'Technology is most useful when it solves real problems. Thoughtful design makes everyday work easier for everyone.'
  ],
  bangla: [
    'প্রতিদিন অল্প অল্প অনুশীলন করলে দক্ষতা বাড়ে। ধৈর্য ধরে শিখুন এবং নিজের অগ্রগতিকে গুরুত্ব দিন।',
    'বই আমাদের নতুন জগৎ চিনতে সাহায্য করে। নিয়মিত পড়লে জ্ঞান, কল্পনা ও আত্মবিশ্বাস বাড়ে।',
    'প্রযুক্তি মানুষের বাস্তব সমস্যার সমাধান করলে সবচেয়ে বেশি কাজে লাগে। ভালো নকশা কাজকে সহজ করে।'
  ]
};
const FUN = {
  english: ['I will sleep in five minutes, said the person who kept scrolling for two hours.','Tea first, then my brain will agree to start the day.','The keyboard knows all my mistakes but still never judges me.','I opened one tab and somehow ended up with twenty.'],
  bangla: ['আম্মু আমি পাস্তা খাবো।','দোস্ত, আজকে কিন্তু তোর খাওয়ানোর কথা ছিল।','আর পাঁচ মিনিট পর ঘুমাবো বলে দুই ঘণ্টা রিলস দেখে ফেললাম।','পরীক্ষার আগের রাতে মনে হয় পুরো বইটাই সিলেবাসের বাইরে।','এক কাপ চা ছাড়া সকালে আমার ব্রেনের কীবোর্ড কাজ করে না।']
};

function applyOptions(text: string, language: Language, opts: {punctuation:boolean; numbers:boolean; capitals:boolean; wordLimit:number}) {
  let result = text;
  if (!opts.punctuation) result = result.replace(/[.,!?;:'"()—–\-।]/g, '');
  if (!opts.capitals) result = result.toLocaleLowerCase();
  if (opts.numbers) result += language === 'bangla' ? ' ২০২৬ ১২৩ ৪৫' : ' 2026 123 45';
  return result.trim().split(/\s+/).slice(0, opts.wordLimit).join(' ');
}

function applyCustomOptions(text: string, opts: {punctuation:boolean; numbers:boolean; capitals:boolean; wordLimit:number}) {
  let result = text;
  if (!opts.punctuation) result = result.replace(/[.,!?;:'"()—–\-।]/g, '');
  if (!opts.numbers) result = result.replace(/[0-9০-৯]/g, '');
  if (!opts.capitals) result = result.toLocaleLowerCase();
  return result.trim().split(/\s+/).slice(0, opts.wordLimit).join(' ');
}

export default function App() {
  const [language, setLanguage] = useState<Language>('english');
  const [mode, setMode] = useState<PracticeMode>('free');
  const [strictMode, setStrictMode] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [soundMode, setSoundMode] = useState<'mechanical'|'funny'>('mechanical');
  const [unlockSpeed, setUnlockSpeed] = useState<UnlockSpeed>('normal');
  const [timerChoice, setTimerChoice] = useState(0);
  const [punctuation, setPunctuation] = useState(true);
  const [numbers, setNumbers] = useState(false);
  const [capitals, setCapitals] = useState(true);
  const [wordLimit, setWordLimit] = useState(40);
  const [sessionId] = useState<number | undefined>(undefined);
  const [targetText, setTargetText] = useState('');
  const [customText, setCustomText] = useState('');
  const [showComplete, setShowComplete] = useState(false);
  const [activeKeys, setActiveKeys] = useState<Set<string>>(new Set());
  const [fileMessage, setFileMessage] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);

  const characterStats = useLiveQuery(() => db.characterStats.where('language').equals(language).toArray(), [language]);
  const recentSessions = useLiveQuery(() => db.sessions.where('language').equals(language).reverse().limit(6).toArray(), [language]);
  useEffect(() => { audioFeedback.initialize().catch(() => undefined); }, []);
  useEffect(() => { audioFeedback.setMode(soundMode); }, [soundMode]);

  const startText = useCallback(async (selectedMode: PracticeMode = mode) => {
    setShowComplete(false);
    setFileMessage('');
    if (selectedMode === 'custom') {
      if (!customText.trim()) {
        setTargetText('');
        setFileMessage('Paste text or upload a TXT/PDF file to begin custom practice.');
        return;
      }
      setTargetText(applyCustomOptions(customText.trim(), {punctuation,numbers,capitals,wordLimit}));
    } else if (selectedMode === 'progressive') {
      const stats = await db.characterStats.where('language').equals(language).toArray();
      const initialized = stats.length ? stats : await Promise.all(INITIAL_UNLOCKED_CHARS[language].map(char => unlockCharacter(char, language))).then(() => db.characterStats.where('language').equals(language).toArray());
      const generated = generateAdaptiveText(initialized, language, Math.min(wordLimit, 40));
      setTargetText(applyOptions(generated || STORIES[language][0], language, {punctuation,numbers,capitals,wordLimit}));
    } else {
      const pool = selectedMode === 'fun' ? FUN[language] : STORIES[language];
      const sentence = pool[Math.floor(Math.random() * pool.length)];
      setTargetText(applyOptions(sentence, language, {punctuation,numbers,capitals,wordLimit}));
    }
  }, [mode, customText, language, punctuation, numbers, capitals, wordLimit]);

  useEffect(() => {
    const initialize = async () => {
      const stats = await db.characterStats.where('language').equals(language).toArray();
      if (!stats.some(s => s.isUnlocked)) {
        for (const char of INITIAL_UNLOCKED_CHARS[language]) await unlockCharacter(char, language);
      }
      await startText(mode);
    };
    void initialize();
  }, [language]);

  const unlockAll = async () => {
    const layout = language === 'english' ? ENGLISH_KEYBOARD_LAYOUT : BANGLA_KEYBOARD_LAYOUT;
    const chars = Array.from(new Set(layout.flatMap(row => row.flatMap(key => [key.normal,key.shift])).filter(Boolean)));
    for (const char of chars) await unlockCharacter(char, language);
  };

  useEffect(() => {
    if (!characterStats || mode !== 'progressive') return;
    const unlocked = characterStats.filter(s => s.isUnlocked);
    const factor = unlockSpeed === 'fast' ? 0.5 : unlockSpeed === 'slow' ? 2 : 1;
    const ready = unlocked.length > 0 && unlocked.every(s => s.totalAttempts >= Math.round(20 * factor) && s.correctAttempts / Math.max(1,s.totalAttempts) >= 0.95 && s.averageLatency <= 250 * (unlockSpeed === 'fast' ? 1.5 : 1));
    if (!ready) return;
    const layout = language === 'english' ? ENGLISH_KEYBOARD_LAYOUT : BANGLA_KEYBOARD_LAYOUT;
    const all = Array.from(new Set(layout.flatMap(row => row.flatMap(k => [k.normal,k.shift]))));
    const next = all.find(char => !unlocked.some(s => s.character === char));
    if (next) void unlockCharacter(next, language);
  }, [characterStats, language, mode, unlockSpeed]);

  const handleComplete = useCallback(async (finalStats: {wpm:number;accuracy:number;elapsedTime:number;totalKeystrokes:number}) => {
    setShowComplete(true);
    audioFeedback.playComplete();
    await saveSession({date:Date.now(),wpm:finalStats.wpm,accuracy:finalStats.accuracy,language,duration:finalStats.elapsedTime,totalKeystrokes:finalStats.totalKeystrokes});
  }, [language]);

  const typingEngine = useTypingEngine({targetText,language,strictMode,sessionId,onComplete:handleComplete,timeLimitSeconds:timerChoice || undefined});
  useEffect(() => {
    const down = (e: KeyboardEvent) => setActiveKeys(prev => new Set(prev).add(e.key.toLowerCase()));
    const up = (e: KeyboardEvent) => setActiveKeys(prev => { const next = new Set(prev); next.delete(e.key.toLowerCase()); return next; });
    window.addEventListener('keydown',down); window.addEventListener('keyup',up);
    return () => { window.removeEventListener('keydown',down); window.removeEventListener('keyup',up); };
  }, []);

  const handleFile = async (file?: File) => {
    if (!file) return;
    setIsReadingFile(true); setFileMessage('');
    try {
      let text = '';
      if (file.name.toLowerCase().endsWith('.txt')) text = await file.text();
      else if (file.name.toLowerCase().endsWith('.pdf')) {
        const pdfjsUrl = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs';
        const pdfjs: any = await import(/* @vite-ignore */ pdfjsUrl);
        pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
        const pdf = await pdfjs.getDocument({data: await file.arrayBuffer()}).promise;
        const pages: string[] = [];
        for (let pageNo=1; pageNo<=pdf.numPages; pageNo++) {
          const page = await pdf.getPage(pageNo);
          const content = await page.getTextContent();
          pages.push(content.items.map((item: any) => item.str || '').join(' '));
        }
        text = pages.join('\n');
      } else throw new Error('Please choose a .txt or .pdf file.');
      if (!text.trim()) throw new Error('No selectable text was found. Scanned/image-only PDFs need OCR first.');
      setCustomText(text.trim());
      setMode('custom');
      setTargetText(applyCustomOptions(text.trim(), {punctuation,numbers,capitals,wordLimit}));
      setShowComplete(false);
      setFileMessage('File loaded. Start typing when ready.');
    } catch (error) {
      setFileMessage(error instanceof Error ? error.message : 'Could not read this file.');
    } finally { setIsReadingFile(false); }
  };

  const handleExport = async () => {
    const data = await exportData();
    const blob = new Blob([JSON.stringify(data,null,2)],{type:'application/json'});
    const url = URL.createObjectURL(blob); const a = document.createElement('a');
    a.href=url; a.download='typing-data.json'; a.click(); URL.revokeObjectURL(url);
  };
  const handleImport = () => {
    const input=document.createElement('input'); input.type='file'; input.accept='.json';
    input.onchange=async()=>{ const file=input.files?.[0]; if(!file)return; try { const data=JSON.parse(await file.text()); await importData(data); window.location.reload(); } catch { setFileMessage('Invalid backup file. No data was imported.'); } };
    input.click();
  };
  const toggleAudio=()=>{ const enabled=!audioEnabled; setAudioEnabled(enabled); audioFeedback.setEnabled(enabled); };
  const errorsByCharacter = useMemo(() => (characterStats||[]).filter(s=>s.totalAttempts>0).map(s=>({...s,errors:s.totalAttempts-s.correctAttempts,rate:(s.totalAttempts-s.correctAttempts)/s.totalAttempts})).sort((a,b)=>b.errors-a.errors).slice(0,5),[characterStats]);
  const unlockedCount = characterStats?.filter(s=>s.isUnlocked).length || 0;
  const lastError = typingEngine.lastErrorChar || Array.from(typingEngine.errors.values()).slice(-1)[0] || '';

  return <main className="min-h-screen bg-[#f7f8fa] text-slate-900 p-4 md:p-8">
    <div className="max-w-7xl mx-auto">
      <header className="flex flex-wrap items-center justify-between gap-4 mb-7">
        <div className="flex items-center gap-3"><div className="p-3 bg-white border rounded-xl"><Keyboard className="w-6 h-6"/></div><div><h1 className="text-2xl font-bold">Professional Typing Engine</h1><p className="text-sm text-slate-500">{mode==='progressive'?'Progressive practice': 'Free choice practice'} · {unlockedCount} keys unlocked</p></div></div>
        <div className="flex flex-wrap gap-2">
          <button onClick={toggleAudio} className="p-2.5 bg-white border rounded-lg" title="Sound">{audioEnabled?<Volume2/>:<VolumeX/>}</button>
          <button onClick={()=>setShowGuide(v=>!v)} className="p-2.5 bg-white border rounded-lg" title="Bangla guide"><HelpCircle/></button>
          <button onClick={()=>setShowSettings(v=>!v)} className="p-2.5 bg-white border rounded-lg" title="Settings"><Settings/></button>
          <button onClick={()=>setLanguage(v=>v==='english'?'bangla':'english')} className="px-4 py-2 bg-white border rounded-lg">{language==='english'?'🇺🇸 English':'🇧🇩 বাংলা'}</button>
        </div>
      </header>

      <section className="bg-white border rounded-xl p-4 md:p-5 mb-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3"><h2 className="font-semibold">Choose your practice</h2><span className="text-xs text-slate-500">No mode is locked behind another</span></div>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
          {([{id:'progressive',label:'Progressive'},{id:'free',label:'Free practice'},{id:'story',label:'Book / Story'},{id:'fun',label:'Fun mode'},{id:'custom',label:'My text / PDF'}] as {id:PracticeMode;label:string}[]).map(item=><button key={item.id} onClick={()=>{typingEngine.reset();setMode(item.id);void startText(item.id);}} className={`px-3 py-3 rounded-lg border text-sm font-medium ${mode===item.id?'bg-slate-900 text-white border-slate-900':'bg-white hover:bg-slate-50'}`}>{item.label}</button>)}
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-4">
          <label className="text-sm text-slate-600 flex items-center gap-2"><Timer size={16}/> Countdown</label>
          <select value={timerChoice} onChange={e=>{typingEngine.reset();setTimerChoice(Number(e.target.value));}} className="border rounded-lg px-3 py-2 text-sm"><option value={0}>No limit</option>{DURATIONS.map(d=><option key={d.seconds} value={d.seconds}>{d.label}</option>)}</select>
          <button onClick={()=>{typingEngine.reset();void startText(mode);}} className="px-4 py-2 rounded-lg bg-blue-600 text-white text-sm">New text</button>
          <button onClick={()=>{typingEngine.reset();setTargetText(mode==='custom'&&customText.trim()?applyCustomOptions(customText.trim(),{punctuation,numbers,capitals,wordLimit}):targetText);setShowComplete(false);}} className="px-3 py-2 rounded-lg border text-sm"><RotateCcw size={15} className="inline mr-1"/>Restart</button>
        </div>
      </section>

      {showSettings&&<section className="bg-white border rounded-xl p-5 mb-5">
        <h2 className="font-semibold mb-4">Practice options</h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={punctuation} onChange={e=>setPunctuation(e.target.checked)}/> Punctuation</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={numbers} onChange={e=>setNumbers(e.target.checked)}/> Numbers</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={capitals} onChange={e=>setCapitals(e.target.checked)}/> Capital letters</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={strictMode} onChange={e=>setStrictMode(e.target.checked)}/> Strict mode (reject wrong input)</label>
          <label className="text-sm">Word limit: <select className="ml-2 border rounded px-2 py-1" value={wordLimit} onChange={e=>setWordLimit(Number(e.target.value))}>{[10,20,30,40,60,100].map(n=><option key={n} value={n}>{n}</option>)}</select></label>
          <label className="text-sm">Unlock speed: <select className="ml-2 border rounded px-2 py-1" value={unlockSpeed} onChange={e=>setUnlockSpeed(e.target.value as UnlockSpeed)}><option value="slow">Slow</option><option value="normal">Normal</option><option value="fast">Fast</option></select></label>
          <label className="text-sm">Sound style: <select className="ml-2 border rounded px-2 py-1" value={soundMode} onChange={e=>setSoundMode(e.target.value as 'mechanical'|'funny')}><option value="mechanical">Mechanical</option><option value="funny">Funny synth</option></select></label>
          <button onClick={()=>void unlockAll()} className="px-3 py-2 rounded-lg border text-sm">Unlock all keys</button>
        </div>
        <div className="flex flex-wrap gap-2 mt-5 pt-4 border-t"><button onClick={()=>void handleExport()} className="px-3 py-2 border rounded-lg text-sm"><Download size={15} className="inline mr-1"/>Export data</button><button onClick={handleImport} className="px-3 py-2 border rounded-lg text-sm"><Upload size={15} className="inline mr-1"/>Import backup</button><button onClick={()=>{if(confirm('Clear all local typing history?'))void clearAllData().then(()=>window.location.reload());}} className="px-3 py-2 border border-red-200 text-red-600 rounded-lg text-sm">Clear data</button></div>
      </section>}

      {mode==='custom'&&<section className="bg-white border rounded-xl p-4 mb-5"><div className="flex flex-wrap items-center justify-between gap-3 mb-3"><h2 className="font-semibold flex items-center gap-2"><FileText size={18}/> Custom text</h2><label className="px-3 py-2 bg-slate-900 text-white rounded-lg text-sm cursor-pointer">{isReadingFile?'Reading…':'Upload TXT / PDF'}<input type="file" accept=".txt,.pdf,text/plain,application/pdf" className="hidden" disabled={isReadingFile} onChange={e=>void handleFile(e.target.files?.[0])}/></label></div><textarea value={customText} onChange={e=>setCustomText(e.target.value)} rows={4} placeholder="Paste your notes or story here…" className="w-full border rounded-lg p-3 text-sm"/><div className="flex items-center justify-between mt-2"><span className="text-xs text-slate-500">{fileMessage||'Text-based PDFs supported; scanned PDFs need OCR.'}</span><button onClick={()=>{setTargetText(applyCustomOptions(customText.trim(),{punctuation,numbers,capitals,wordLimit}));setShowComplete(false);}} disabled={!customText.trim()} className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm disabled:opacity-40">Use this text</button></div></section>}

      {showGuide&&<section className="bg-white border rounded-xl p-5 mb-5"><h2 className="font-semibold mb-3">বাংলা টাইপিং গাইড</h2><p className="text-sm text-slate-700 mb-2">এই অ্যাপের ভিজ্যুয়াল কীবোর্ডটি Bijoy-ধাঁচের ম্যাপ দেখায়। আপনার কম্পিউটারে যে Bijoy/Unicode ইনপুট পদ্ধতি চালু আছে, তার ম্যাপের সঙ্গে মিলিয়ে নিন—লেআউট ভেদে key sequence বদলাতে পারে।</p><ul className="list-disc pl-5 text-sm space-y-2"><li>Shift চেপে key-এর উপরের/shift অক্ষর লিখুন (যেমন এই চার্টে K → থ)।</li><li>যুক্তাক্ষর গঠনে ব্যঞ্জনবর্ণের মাঝে হসন্ত (্) ব্যবহার হয়; চার্টে G-তে হসন্ত দেখানো হয়েছে।</li><li>কার-চিহ্ন সাধারণত ব্যঞ্জনের পরে বসে; আলাদা হসন্ত যোগ করবেন না।</li><li>স্বরবর্ণের কিছু ইনপুট পদ্ধতিতে হসন্ত/কারের সমন্বয় লাগে; নিজের layout guide অনুসরণ করুন।</li></ul><div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-sm">{(language==='bangla'?BANGLA_KEYBOARD_LAYOUT:ENGLISH_KEYBOARD_LAYOUT).flat().slice(0,16).map(k=><div key={k.physicalKey} className="border rounded p-2"><b>{k.physicalKey.toUpperCase()}</b><span className="mx-2 text-slate-400">/</span>{k.normal} · {k.shift}</div>)}</div></section>}

      <section className="grid grid-cols-3 gap-3 mb-5">
        <div className="bg-white border rounded-xl p-4"><div className="text-xs text-slate-500 mb-1">WPM</div><div className="text-3xl font-semibold tabular-nums">{typingEngine.stats.wpm}</div></div>
        <div className="bg-white border rounded-xl p-4"><div className="text-xs text-slate-500 mb-1">Accuracy</div><div className="text-3xl font-semibold tabular-nums">{typingEngine.stats.accuracy}%</div></div>
        <div className="bg-white border rounded-xl p-4"><div className="text-xs text-slate-500 mb-1">{timerChoice?'Time left':'Time'}</div><div className="text-3xl font-semibold tabular-nums">{timerChoice?typingEngine.timeLeft:Math.floor(typingEngine.elapsedTime/1000)}s</div></div>
      </section>

      <div className="relative mb-5">
        <TypingCanvas targetGraphemes={typingEngine.targetGraphemes} cursorIndex={typingEngine.cursorIndex} errors={typingEngine.errors} status={typingEngine.status} language={language} typedValue={typingEngine.typedValue} onInput={typingEngine.handleInput} strictMode={strictMode}/>
        {showComplete&&<div className="absolute inset-0 bg-white/95 rounded-xl flex items-center justify-center"><div className="text-center p-8"><Trophy className="w-12 h-12 mx-auto mb-3 text-blue-600"/><h2 className="text-2xl font-bold mb-5">Practice complete</h2><div className="flex justify-center gap-8 mb-6"><div><div className="text-4xl font-semibold">{typingEngine.stats.wpm}</div><div className="text-sm text-slate-500">WPM</div></div><div><div className="text-4xl font-semibold">{typingEngine.stats.accuracy}%</div><div className="text-sm text-slate-500">Accuracy</div></div></div><button onClick={()=>{typingEngine.reset();void startText(mode);}} className="px-6 py-3 bg-blue-600 text-white rounded-lg">Next practice</button></div></div>}
      </div>

      <VirtualKeyboard language={language} expectedChar={typingEngine.targetGraphemes[typingEngine.cursorIndex]||''} activeKeys={activeKeys} unlockedChars={mode==='progressive'?(characterStats||[]).filter(s=>s.isUnlocked).map(s=>s.character):[]} wrongChar={lastError}/>
      {lastError&&<p className="text-sm text-red-600 text-center mt-3">Last incorrect input: {lastError}</p>}

      <section className="grid md:grid-cols-2 gap-4 mt-8">
        <div className="bg-white border rounded-xl p-5"><h2 className="font-semibold flex items-center gap-2 mb-3"><Target size={17}/> Most-mistyped characters</h2>{errorsByCharacter.length?errorsByCharacter.map(s=><div key={s.character} className="flex items-center justify-between py-2 border-b last:border-0 text-sm"><span className="font-semibold text-red-600 text-lg">{s.character}</span><span>{s.errors} errors / {s.totalAttempts} attempts ({Math.round(s.rate*100)}%)</span></div>):<p className="text-sm text-slate-500">Character error insights appear after practice.</p>}</div>
        <div className="bg-white border rounded-xl p-5"><h2 className="font-semibold flex items-center gap-2 mb-3"><Activity size={17}/> Recent sessions</h2>{recentSessions?.length?recentSessions.map(s=><div key={s.id} className="flex items-center justify-between py-2 border-b last:border-0 text-sm"><span>{new Date(s.date).toLocaleDateString()} · {s.language}</span><span className="font-medium">{s.wpm} WPM · {s.accuracy}%</span></div>):<p className="text-sm text-slate-500">Your completed sessions will appear here.</p>}</div>
      </section>
      <p className="text-xs text-slate-400 text-center mt-8">Sound: {soundMode==='funny'?'Funny synth preference selected':'Mechanical'} · Game mode is planned for a future release.</p>
    </div>
  </main>;
}
