import * as fs from 'fs';
import { HOLLYWOOD_SOUNDTRACK_PLAYLIST, MOOD_FOR_MODE, trackForMood } from '../src/services/soundService';
let pass=0, fail=0; const ok=(c:boolean,n:string)=>{c?pass++:fail++; console.log(c?'PASS':'FAIL',n);};
ok(HOLLYWOOD_SOUNDTRACK_PLAYLIST.length===8,'8 vocal songs incl country');
const moods=['menu','red-carpet','drama','romance','victory','sad','training','country'];
ok(moods.every(m=>trackForMood(m as any).mood===m),'all 8 moods mapped');
ok(new Set(HOLLYWOOD_SOUNDTRACK_PLAYLIST.map(t=>t.title)).size===8,'unique titles');
ok(HOLLYWOOD_SOUNDTRACK_PLAYLIST.every(t=>t.artist==='Josh Woodward'&&t.license==='CC BY 4.0'),'artist+license credit');
ok(MOOD_FOR_MODE['premiere']==='red-carpet'&&MOOD_FOR_MODE['relationships']==='romance','mode->mood');
for(const t of HOLLYWOOD_SOUNDTRACK_PLAYLIST){
  const p=`public/audio/vocal/${t.filename}`;
  const b64=fs.readFileSync(p,'utf8').replace(/\s+/g,'');
  const buf=Buffer.from(b64,'base64');
  ok(buf.length>500000,`${t.title} bundled ${(buf.length/1048576).toFixed(1)}MB`);
  ok(buf.subarray(4,8).toString()==='ftyp',`${t.title} valid AAC/MP4 container`);
}
const credits=fs.readFileSync('MUSIC-CREDITS.md','utf8');
ok(credits.includes('CC BY 4.0')&&credits.includes('commercial'),'license proof file');
console.log(`\n${pass} passed, ${fail} failed`); if(fail)process.exit(1);
