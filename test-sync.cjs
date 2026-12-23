const fs=require("fs"),assert=require("node:assert/strict");
const s=fs.readFileSync("panggung-lirik.js","utf8");
eval(s.slice(s.indexOf("  function splitWords"),s.indexOf("  function lastAt"))+`
const line={words:"Aku pulang",startTimeMs:1000,syllables:[{startTimeMs:1000,numChars:1},{startTimeMs:1180,numChars:3},{startTimeMs:1490,numChars:6,endTimeMs:2400}]};
const row=spotifyLine(line,3000);
assert.deepEqual(row.words.map(w=>[w.text,w.at]),[["Aku",1000],["pulang",1490]]);
assert.equal(spotifyLine(line,1400).words,undefined);
assert.equal(spotifyLine({...line,syllables:line.syllables.slice(1)},3000).words,undefined);
const bare={start:1050,text:"Aku pulang"};
assert.equal(addMissingWords([bare],[row])[0],row);
assert.equal(addMissingWords([bare],[{...row,text:"Lagu lain"}])[0],bare);
const ref=fillRefrains(makeTimeline([row,{start:4000,end:5400,text:row.text}],6000));
assert.equal(ref[1].timed,false);assert.equal(ref[1].words[1].at,4490);
console.log("Syllables, invalid timing, partial sources and refrain tests passed");
`);
