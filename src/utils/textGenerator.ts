import { CharacterStats } from '../db';
import { splitGraphemes } from './graphemes';
type Language='english'|'bangla';
const WORDS={
 english:['the','and','that','this','there','their','then','than','these','those','time','team','learn','write','read','type','practice','people','place','small','steps','start','stay','smart','train','train','note','tone','into','one','ten','tea','eat','in','it','to','at','not','on','an','a'],
 bangla:['তার','তারা','তা','কাত','আমি','আমরা','তুমি','বাংলা','ভাষা','দেশ','মানুষ','সময়','শিক্ষা','বই','কলম','জ্ঞান','কাজ','ভালো','নতুন','শিখি','লিখি','পড়ি','প্রতিদিন','অনুশীলন','সুন্দর','স্বাধীনতা','বাংলাদেশ']
};
const PARAGRAPHS={
 english:['The best way to learn is to practice a little every day. Read carefully, type with patience, and notice each small improvement.','Good tools should make difficult work feel simple. A clear goal, steady practice, and useful feedback can build confidence over time.','Every new skill begins with a few mistakes. Keep learning, stay curious, and turn each attempt into a better one.'],
 bangla:['প্রতিদিন অল্প অল্প অনুশীলন করলে দক্ষতা বাড়ে। ধৈর্য ধরে শিখুন এবং নিজের অগ্রগতিকে গুরুত্ব দিন।','বই আমাদের নতুন জগৎ চিনতে সাহায্য করে। নিয়মিত পড়লে জ্ঞান, কল্পনা ও আত্মবিশ্বাস বাড়ে।','প্রযুক্তি মানুষের বাস্তব সমস্যার সমাধান করলে সবচেয়ে বেশি কাজে লাগে। ভালো নকশা কাজকে সহজ করে।']
};
export const generatePseudoWord=(unlockedChars:string[],language:Language,length=4):string=>{
 void unlockedChars;
 const candidates=WORDS[language].filter(word=>splitGraphemes(word).length<=length+2);
 if(!candidates.length)return PARAGRAPHS[language][0];
 return candidates[Math.floor(Math.random()*candidates.length)];
};
export const generateBanglaPseudoWord=(unlockedChars:string[],wordLength:number)=>generatePseudoWord(unlockedChars,'bangla',wordLength);
export const generateAdaptiveText=(characterStats:CharacterStats[],language:Language,wordCount=20):string=>{
 const unlocked=characterStats.filter(s=>s.isUnlocked);
 const slow=unlocked.filter(s=>s.totalAttempts>=5).sort((a,b)=>b.averageLatency-a.averageLatency).slice(0,3).map(s=>s.character);
 const words=WORDS[language].filter(word=>Array.from(word).every(char=>unlocked.some(s=>s.character===char)));
 const available=words.length?words:WORDS[language];
 const ordered=[...available.filter(w=>slow.some(c=>w.includes(c))),...available];
 const unique=Array.from(new Set(ordered));
 const selected=Array.from({length:Math.max(1,wordCount)},(_,i)=>unique[i%unique.length]);
 return selected.join(' ');
};
export const shouldUnlockNewChar=(currentUnlocked:CharacterStats[],minAccuracy=0.95,maxLatency=250,minAttempts=20):boolean=>{
 return currentUnlocked.length>0&&currentUnlocked.every(stat=>stat.totalAttempts>=minAttempts&&stat.correctAttempts/Math.max(1,stat.totalAttempts)>=minAccuracy&&stat.averageLatency<=maxLatency);
};
export const getNextCharToUnlock=(_allStats:CharacterStats[],currentUnlocked:string[],language:Language):string|null=>{
 const priority=language==='english'?'etaoinshrdlcumfpgwybvkxjqz'.split(''):['া','ি','ু','ক','ত','র','ন','ব','ম','স','দ','প','ল','হ','য','গ','ে','চ'];
 return priority.find(char=>!currentUnlocked.includes(char))||null;
};
