/* HSR Team Organizer — frontend logic. MIT for original code. */
let onlineCatalog=CATALOG_SNAPSHOT;
const KEY='hsr-team-organizer-v1'; // zachowuje wcześniejsze zapisane teamy

const PATHS={robin:'Harmony',huohuo:'Abundance',sparxie:'Elation',sparkle:'Elation',aha:'Elation (Aeon)',ellen:'Attack',astra:'Support'};
const PROFILE_KEY='hsr-team-organizer-profiles-v1';
const DEFAULT_PALETTES={dark:{background:'#10121a',cards:'#1a1e2b',cardEnd:'#242a3b',gradient:true,angle:140},light:{background:'#f3eef9',cards:'#ffffff',cardEnd:'#e5dcf6',gradient:true,angle:140}};
const DEFAULT_THEME={mode:'dark',dark:{...DEFAULT_PALETTES.dark},light:{...DEFAULT_PALETTES.light}};

let profileState=loadProfiles(),teams=activeProfile().teams;
function persist(){activeProfile().teams=teams;storeProfiles();render();refreshProfileSummary();showHoyo()}

function esc(s){return String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function norm(s){return String(s||'').toLocaleLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[•★]/g,' ').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim()}
function identify(name,body=''){
 const exact=lookupRoster(name,body);if(exact)return infoForRoster(exact);
 const n=norm(name),found=n&&DB.find(x=>x.names.some(a=>n===norm(a)||n.includes(norm(a))));
 if(!found)return {name:name.trim(),game:'Nieznana / do uzupełnienia',path:'Nieznana',img:'',key:n};
 let path=found.path;
 if(found.name==='Trailblazer'){const text=norm(name+' '+body);const choices=['elation','harmony','remembrance','preservation','destruction','finality','hunt','nihility'];path=choices.find(x=>text.includes(x))||'Ścieżka do wyboru';}
 return {...found,key:n,path};
}
function parse(raw){
 const lines=raw.replace(/\r/g,'').split('\n'),slots=[],sections=[];let current=null,section=null;
 for(const line of lines){
  const m=line.replace(/\*\*/g,'').match(/^\s*(?:[-•#]\s*)*SLOT\s*(\d+)\s*:\s*(.+?)\s*$/i);
  if(m){const full=m[2].trim();current={slot:Number(m[1]),name:full.replace(/\s*\([^)]*\)\s*$/,'').trim(),header:full,text:line};slots.push(current);section=null;continue}
  if(/^\s*(KOLEJNOŚĆ FARMIONEGO SPRZĘTU|SZYBKA ŚCIĄGA Z ROTACJI)/i.test(line.trim())){current=null;section={title:line.trim(),text:''};sections.push(section);continue}
  if(current)current.text+='\n'+line;else if(section)section.text+=(section.text?'\n':'')+line;
 }
 for(const c of slots)c.info=identify(c.name,c.text);
 return {characters:slots,sections,raw};
}
function teamMeta(t){
 const lead=t.characters?.[0]?.info||identify(t.characters?.[0]?.name||'');
 const games=[...new Set((t.characters||[]).map(c=>(c.info||identify(c.name,c.text)).game).filter(x=>!x.startsWith('Nieznana')))];
 const paths=[...new Set((t.characters||[]).map(c=>(c.info||identify(c.name,c.text)).path).filter(x=>x&&!['Nieznana','Selectable','Ścieżka do wyboru','Attack','Support'].includes(x)))];
 const counts={};for(const c of t.characters||[]){const p=(c.info||identify(c.name,c.text)).path;if(p&&!['Nieznana','Selectable','Ścieżka do wyboru','Attack','Support','Elation (Aeon)'].includes(p))counts[p]=(counts[p]||0)+1}
 const main=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0];
 return {lead,games,paths,main};
}
function status(s){document.getElementById('status').textContent=s}
function save(){
 const raw=document.getElementById('paste').value.trim(),tag=document.getElementById('teamTag').value.trim();
 if(!raw){status('Wklej notatkę z teamem.');return}
 const parsed=parse(raw),first=parsed.characters[0],typed=document.getElementById('teamName').value.trim();
 if(!parsed.characters.length){if(extractPlan(raw).hasData){const label=typed||'Wklejony build';parsed.characters.push({slot:1,name:label,text:raw,info:identify(label,raw)});}else parsed.sections.unshift({title:'Pełna notatka',text:raw});}
 const name=typed||(first?first.info.name+' Team':parsed.characters.length?'Wklejony build':'Nowy team');
 const idx=teams.findIndex(t=>t.name.toLocaleLowerCase()===name.toLocaleLowerCase());
 const item={id:idx>=0?teams[idx].id:Date.now(),name,tag,updated:new Date().toISOString(),...parsed};
 if(idx>=0){const prev=teams[idx];item.notes=prev.notes||'';for(const c of item.characters){const old=prev.characters.find(o=>norm(o.name)===norm(c.name)||o.onlineId&&o.onlineId===lookupRoster(c.name,c.text)?.id);if(old){c.online=old.online;c.onlineId=old.onlineId;c.aiText=old.aiText||'';c.aiDate=old.aiDate||'';c.aiSources=cleanAiSources(old.aiSources);c.aiMethod=old.aiMethod||'manual';c.aiModel=old.aiModel||'';c.planMode=extractPlan(c.text).hasData&&c.text!==old.text?'manual':old.planMode;}}if(teamSignature(prev)===teamSignature(item)){item.aiSections=prev.aiSections||[];item.aiSectionSources=cleanAiSources(prev.aiSectionSources)}teams[idx]=item;}else teams.unshift(item);
 persist();status((idx>=0?'Zaktualizowano':'Dodano')+' „'+name+'” • rozpoznano '+parsed.characters.filter(c=>!c.info.game.startsWith('Nieznana')).length+'/'+parsed.characters.length+' postaci.');document.getElementById('paste').value='';updatePreview();
}
function img(src,alt,cls='portrait',local=''){
 const first=local||src;
 const initials=esc(String(alt||'?').split(' ').map(x=>x[0]).join('').slice(0,2));
 const fallback=`<div class="${cls} fallback"${first?' hidden':''}>${initials}</div>`;
 return first?`<img class="${cls}" src="${esc(first)}" data-remote="${esc(local&&src?src:'')}" alt="${esc(alt)}" loading="lazy" referrerpolicy="no-referrer" onerror="if(this.dataset.remote){this.src=this.dataset.remote;this.dataset.remote=''}else{this.hidden=true;this.nextElementSibling.hidden=false}">${fallback}`:fallback;
}
function render(){
 refreshCompareOptions();
 const q=norm(document.getElementById('filter').value),root=document.getElementById('teams');
 const shown=teams.filter(t=>norm(t.name+' '+t.tag+' '+(t.characters||[]).map(c=>c.name).join(' ')).includes(q));
 document.getElementById('count').textContent=teams.length+' teamów • '+teams.reduce((n,t)=>n+(t.characters||[]).length,0)+' wpisów postaci';
 if(!shown.length){root.innerHTML='<div class="empty">'+(teams.length?'Brak wyników wyszukiwania.':'Nie masz jeszcze teamów. Wklej pierwszy build powyżej! ✨')+'</div>';return}
 root.innerHTML=shown.map(t=>{const meta=teamMeta(t),lead=meta.lead;return `<article class="team"><div class="teamhead">${img(lead.img,lead.name,'teamavatar',lead.localImg)}<div class="teamtitle"><h2>${esc(t.name)}</h2><small>${esc(t.tag||'Automatycznie rozpoznany skład')} • ${new Date(t.updated).toLocaleString('pl-PL')}</small><div class="pills">${meta.games.map(g=>`<span class="pill">${esc(g)}</span>`).join('')}${meta.main?`<span class="pill">Dominująca Ścieżka: ${esc(meta.main)}</span>`:''}${meta.paths.map(p=>`<span class="pill">${esc(p)}</span>`).join('')}</div></div><div class="toolbar" style="margin:0"><button class="ghost" data-online-team="${t.id}">Odśwież buildy online</button><button class="primary" data-ai-team="${t.id}">Analizuj cały team za darmo</button><button class="ghost" data-note-team="${t.id}">Notatki teamu</button><button class="ghost" data-edit="${t.id}">Edytuj opis</button><button class="danger" data-delete="${t.id}">Usuń</button></div></div><div class="teambody"><details class="note-detail manual-notes" data-team-note-panel="${t.id}" ${t.notes?'open':''}><summary>Własne notatki teamu</summary><textarea data-team-note-value="${t.id}" aria-label="Notatki teamu">${esc(t.notes||'')}</textarea><button class="ghost" data-save-team-note="${t.id}">Zapisz notatki teamu</button></details><div class="chars" style="margin-top:12px">${(t.characters||[]).map((c,ci)=>{const info=c.info||identify(c.name,c.text);return `<div class="char"><div class="charhead">${img(info.img,info.name,'portrait',info.localImg)}<div><h3>SLOT ${c.slot}: ${esc(info.variant||info.name)}</h3><div class="meta">${esc(info.game)} · ${esc(info.path)}</div></div></div>${onlineCard(t,c,ci)}${relicGuide(effectiveText(c))}${comparisonButton(t,c,ci)}<details class="note-detail manual-notes" data-note-panel="${esc(String(t.id)+':'+ci)}"><summary>Własna notatka postaci</summary><textarea data-note-value="${esc(String(t.id)+':'+ci)}" aria-label="Własna notatka postaci">${esc(c.text.replace(/^.*SLOT\s*\d+\s*:\s*.+\n?/i,''))}</textarea><button class="ghost" data-save-note="${esc(String(t.id)+':'+ci)}">Zapisz notatkę postaci</button></details></div>`}).join('')||'<p class="hint">Brak rozpoznanych slotów.</p>'}</div>${aiTeamSections(t)}${(t.sections||[]).map(s=>`<div class="section"><h3>${esc(s.title)}</h3><pre>${esc(s.text)}</pre></div>`).join('')}</div></article>`}).join('');
 root.querySelectorAll('[data-online-team]').forEach(b=>b.onclick=()=>refreshTeamOnline(b.dataset.onlineTeam));
 root.querySelectorAll('[data-online-char]').forEach(b=>b.onclick=()=>{const x=findTeamChar(b.dataset.onlineChar);if(x)refreshTeamOnline(x.team.id,x.index)});
 root.querySelectorAll('[data-summer]').forEach(b=>b.onclick=()=>{const x=findTeamChar(b.dataset.summer);if(x&&swapToSummer(x.team,x.c))refreshTeamOnline(x.team.id,x.index)});
 root.querySelectorAll('[data-ai-team]').forEach(b=>b.onclick=()=>{const t=teams.find(x=>String(x.id)===b.dataset.aiTeam);if(t&&t.characters.length)requestAiBuild(t)});
 root.querySelectorAll('[data-ai-source]').forEach(b=>b.onclick=()=>{const x=findTeamChar(b.dataset.aiSource),mode=b.dataset.mode;if(x&&['ai','online','manual'].includes(mode)){x.c.planMode=mode;persist()}});
 root.querySelectorAll('[data-ai-prompt]').forEach(b=>b.onclick=()=>{const x=findTeamChar(b.dataset.aiPrompt);if(x)requestAiBuild(x.team,x.c)});
 root.querySelectorAll('[data-plan-mode]').forEach(b=>b.onclick=()=>{const x=findTeamChar(b.dataset.planMode);if(x){x.c.planMode=x.c.planMode==='online'?'manual':'online';persist()}});
 root.querySelectorAll('[data-note-team]').forEach(b=>b.onclick=()=>{const d=[...root.querySelectorAll('[data-team-note-panel]')].find(x=>x.dataset.teamNotePanel===b.dataset.noteTeam);if(d){d.open=true;d.querySelector('textarea').focus();d.scrollIntoView({behavior:'smooth',block:'center'})}});
 root.querySelectorAll('[data-save-team-note]').forEach(b=>b.onclick=()=>{const t=teams.find(x=>String(x.id)===b.dataset.saveTeamNote),field=[...root.querySelectorAll('[data-team-note-value]')].find(x=>x.dataset.teamNoteValue===b.dataset.saveTeamNote);if(t&&field){t.notes=field.value;persist()}});
 root.querySelectorAll('[data-note-char]').forEach(b=>b.onclick=()=>{const d=[...root.querySelectorAll('[data-note-panel]')].find(x=>x.dataset.notePanel===b.dataset.noteChar);if(d){d.open=true;d.querySelector('textarea').focus()}});
 root.querySelectorAll('[data-save-note]').forEach(b=>b.onclick=()=>{const x=findTeamChar(b.dataset.saveNote),field=[...root.querySelectorAll('[data-note-value]')].find(y=>y.dataset.noteValue===b.dataset.saveNote);if(x&&field){x.c.text='SLOT '+x.c.slot+': '+x.c.name+'\n'+field.value;x.c.planMode=extractPlan(x.c.text).hasData?'manual':x.c.planMode;syncTeamRaw(x.team);persist()}});
 root.querySelectorAll('[data-compare]').forEach(b=>b.onclick=()=>{el('compareCharacter').value=b.dataset.compare;el('hoyoPaste').value='';showHoyo();el('comparePanel').scrollIntoView({behavior:'smooth',block:'start'})});
 root.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>{const t=teams.find(x=>x.id==b.dataset.edit);document.getElementById('teamName').value=t.name;document.getElementById('teamTag').value=t.tag||'';document.getElementById('paste').value=t.raw;window.scrollTo({top:0,behavior:'smooth'});updatePreview();status('Wczytano dane do edycji. Zapisz, aby zaktualizować team.')});
 root.querySelectorAll('[data-delete]').forEach(b=>b.onclick=()=>{const t=teams.find(x=>x.id==b.dataset.delete);if(confirm('Usunąć team „'+t.name+'”?')){teams=teams.filter(x=>x.id!=t.id);persist()}});
}
document.getElementById('save').onclick=save;
document.getElementById('clear').onclick=()=>{['teamName','teamTag','paste'].forEach(id=>document.getElementById(id).value='');status('');updatePreview()};
document.getElementById('filter').oninput=render;
document.getElementById('export').onclick=()=>downloadJSON({app:'HSR Team Organizer',version:4,profile:compactProfile(activeProfile()),teams:compactTeams(teams)},'hsr-profile.json');
document.getElementById('import').onchange=importBackup;
teams=rehydrate(teams);activeProfile().teams=teams;

// Relic guide: extract the user-provided plan; never invent missing recommendations.
const PIECES=[
 {key:'head',label:'Head · Głowa',aliases:'head|głowa|glowa|czapka|hełm|helm',fixed:'HP'},
 {key:'hands',label:'Hands · Ręce',aliases:'hands?|ręce|rece|rękawice|rekawice|dłonie|dlonie',fixed:'ATK'},
 {key:'body',label:'Body · Korpus',aliases:'body|chest|korpus|tors|klatka|zbroja'},
 {key:'feet',label:'Feet · Buty',aliases:'feet|boots|nogi|buty|stopy'},
 {key:'sphere',label:'Sphere · Sfera',aliases:'planar sphere|sphere|sfera|kula|orb'},
 {key:'rope',label:'Rope · Lina',aliases:'link rope|rope|lina|sznur'}
];
const STAT_PATTERNS=[
 ['CRIT Rate',String.raw`\b(?:crit\s*rate|critrate|cr|szansa\s*(?:na\s*)?kryt(?:yczna|a)?|szansa\s*na\s*trafienie\s*krytyczne)\b`],
 ['CRIT DMG',String.raw`\b(?:crit\s*(?:dmg|damage)|critdmg|critdamage|cd|obrażenia\s*krytyczne|obrazenia\s*krytyczne)\b`],
 ['Elation',String.raw`\b(?:elation)\b`],
 ['SPD',String.raw`\b(?:spd|speed|szybkość|szybkosc)\b`],
 ['ATK%',String.raw`\b(?:atk|attack|atak)\s*%`],
 ['HP%',String.raw`\b(?:hp|health|pż|pz)\s*%`],
 ['DEF%',String.raw`\b(?:def|defense|defence|obrona)\s*%`],
 ['ATK',String.raw`\b(?:atk|attack|atak)\b(?!\s*%)`],
 ['HP',String.raw`\b(?:hp|health|pz)\b(?!\s*%)`],
 ['DEF',String.raw`\b(?:def|defense|defence|obrona)\b(?!\s*%)`],
 ['Break Effect',String.raw`\b(?:break effect|be|efekt przełamania|efekt przelamania)\b`],
 ['Effect RES',String.raw`\b(?:effect\s*(?:res|resistance)|odporność na efekty|odpornosc na efekty)\b`],
 ['Effect Hit Rate',String.raw`\b(?:effect\s*hit\s*rate|ehr|szansa na trafienie efektu)\b`],
 ['Energy Regeneration Rate',String.raw`\b(?:energy\s*(?:regeneration|regen)(?:\s*rate)?|err|regeneracja energii)\b`],
 ['Outgoing Healing Boost',String.raw`\b(?:outgoing healing(?: boost)?|healing boost|healing bonus|bonus leczenia)\b`],
 ...['Ice','Fire','Lightning','Wind','Physical','Quantum','Imaginary'].map(e=>[e+' DMG%',String.raw`\b${e}\s*(?:dmg|damage)(?:\s*boost)?\b`])
];
const SLOT_RE=new RegExp('(?:^|[;|,]\\s*)('+PIECES.map(p=>p.aliases).join('|')+')\\s*(?:\\([^)]*\\))?\\s*[:=–—]\\s*','gi');
function cleanLine(x){return x.replace(/\*\*|__|`/g,'').replace(/^\s*(?:[-*•#]\s*|\d+[.)]\s*)+/,'').trim()}
function statNames(x){
 const matches=[];
 for(const [name,pattern] of STAT_PATTERNS){for(const m of x.matchAll(new RegExp(pattern,'giu'))) matches.push({name,pos:m.index});}
 return [...new Set(matches.sort((a,b)=>a.pos-b.pos).map(x=>x.name))];
}
function extractPlan(raw){
 const main={},parts=[],goalLines=[];let inGoals=false;
 const heading=/^(?:sub\s*stats?|substaty(?:\s*i\s*cele)?|substatystyki|statystyki dodatkowe|priorytety(?:\s*substatów)?|cele(?:\s*statystyczne)?|secondary stats)\s*(?:\([^)]*\))?\s*(?::|–|—|$)\s*(.*)$/i;
 const otherHeading=/^(?:light cone|relikty|relics|planar|główne statystyki|glowne statystyki|main stats|slot\s*\d|kolejność|rotacja|szybka ściąga|notatki|uwagi|jeśli wrzucisz)\b/i;
 for(const original of String(raw||'').replace(/\r/g,'').split('\n')){
  const line=cleanLine(original);
  if(!line){if(inGoals&&goalLines.length)inGoals=false;continue;}
  const headingMatch=line.match(heading);
  if(headingMatch){inGoals=true;if(headingMatch[1])goalLines.push(headingMatch[1].trim());continue;}
  // Allow the common "Main Stats: Body: ..., Feet: ..." inline form.
  const scan=line.replace(/^(?:główne statystyki|glowne statystyki|main stats)(?:\s*\([^)]*\))?\s*:\s*/i,'');
  const markers=[...scan.matchAll(SLOT_RE)];
  if(markers.length){
   inGoals=false;
   for(let i=0;i<markers.length;i++){
    const m=markers[i],p=PIECES.find(p=>new RegExp('^(?:'+p.aliases+')$','i').test(m[1]));
    const value=scan.slice(m.index+m[0].length,markers[i+1]?.index??scan.length).trim();
    if(p&&value)main[p.key]=value;
   }
   continue;
  }
  if(inGoals){
   if(otherHeading.test(line)||(!statNames(line).length&&/^[^:]+:/.test(line)))inGoals=false;
   else if(statNames(line).length)goalLines.push(line);
   else inGoals=false;
  }
 }
 const goalText=goalLines.join('\n');
 // Ignore explanatory parentheses for ranking: retain alternatives in the full source.
 const priorities=statNames(goalText.replace(/\([^)]*\)/g,' '));
 const allowedSubs=new Set(['CRIT Rate','CRIT DMG','SPD','ATK%','HP%','DEF%','ATK','HP','DEF','Break Effect','Effect RES','Effect Hit Rate']);
 const subPriority=priorities.filter(x=>allowedSubs.has(x));
 // HSR-slot notes can include cross-game builds; fixed values reflect the HSR relic convention.
 const hsrFormat=Object.keys(main).length>0||/\b(?:relikty|relics|planar ornamenty|planar ornaments|light cone|main stats)\b/i.test(raw);
 for(const p of PIECES){
  const value=main[p.key]||(hsrFormat?p.fixed:'')||'';
  const base=(value.match(/^.*?(?=\s*\(|$)/)||[''])[0];
  const alternatives=value.match(/\(\s*(?:lub|or|albo)\s+([^)]*)\)/i);
  const mainNames=statNames(base+(alternatives?' / '+alternatives[1]:''));
  const uniqueMain=mainNames.length===1?mainNames[0]:'';
  const subs=subPriority.filter(x=>x!==uniqueMain);
  parts.push({...p,value,display:mainNames.length?mainNames.join(' / '):value,derived:!main[p.key]&&Boolean(value),subs,alternative:mainNames.length>1,hasPriority:subPriority.length>0});
 }
 return {parts,goalText,subPriority,hasData:Object.keys(main).length>0||goalLines.length>0};
}
function relicGuide(raw){
 const plan=extractPlan(raw);
 if(!plan.hasData)return '<p class="hint">W opisie nie znaleziono statystyk reliców. Dodaj np. Body: CRIT Rate oraz Substaty: CRIT Rate > ATK%.</p>';
 return `<div class="relic-guide"><div class="guide-title">Ściąga do farmienia reliców</div>
 ${plan.parts.map(p=>`<div class="relic-piece"><div class="piece-label"><span>${esc(p.label)}</span>${p.derived?'<span>stały main HSR</span>':''}</div>
 <div class="piece-main ${p.value?'':'piece-missing'}">${esc(p.display||'Nie podano w opisie')}</div>
 <div class="piece-sub"><b>Poluj na:</b> ${p.subs.length?esc(p.subs.join(' → ')):p.hasPriority?'Brak pozostałych priorytetów':'Nie podano substatów'}${p.alternative?' <small>(pomiń wybrany main stat)</small>':''}</div></div>`).join('')}
 ${plan.goalText?`<div class="guide-priority"><strong>Substaty i cele z opisu</strong><div class="guide-note">${esc(plan.goalText)}</div></div>`:''}
 </div>`;
}
function updatePreview(){
 const raw=document.getElementById('paste').value.trim(),preview=document.getElementById('buildPreview');
 const parsed=parse(raw),list=parsed.characters.length?parsed.characters:[{name:'Wklejony build',text:raw}];
 const usable=raw&&list.some(c=>extractPlan(c.text).hasData);
 preview.hidden=!usable;
 preview.innerHTML=usable?`<details open><summary>Podgląd statystyk przed zapisaniem</summary><div class="preview-grid">${list.map(c=>`<div class="char"><h3>${esc(c.name)}</h3>${relicGuide(c.text)}</div>`).join('')}</div></details>`:'';
}
document.getElementById('paste').addEventListener('input',updatePreview);

// Profiles and theme settings. All data remains in the browser unless exported.
function validHex(x){let v=String(x||'').trim();if(/^#?[0-9a-f]{3}$/i.test(v))v='#'+v.replace('#','').split('').map(x=>x+x).join('');if(/^#?[0-9a-f]{6}$/i.test(v))return '#'+v.replace('#','').toLowerCase();return null}
function cleanPalette(x,mode){const d=DEFAULT_PALETTES[mode];return {background:validHex(x?.background)||d.background,cards:validHex(x?.cards)||d.cards,cardEnd:validHex(x?.cardEnd)||d.cardEnd,gradient:x?.gradient!==false,angle:Number.isFinite(Number(x?.angle))?Math.max(0,Math.min(360,Number(x.angle))):d.angle}}
function cleanTheme(x){const mode=x?.mode==='light'?'light':'dark';const t={mode,dark:cleanPalette(x?.dark,'dark'),light:cleanPalette(x?.light,'light')};if(x&&!x.dark&&!x.light){const legacy={...x};if(legacy.background==='#7253a7')delete legacy.background;if(legacy.cards==='#7864a5')delete legacy.cards;if(legacy.cards&&!legacy.cardEnd)legacy.cardEnd=legacy.cards;t[mode]=cleanPalette(legacy,mode)}return t}
function palette(){const t=activeProfile().theme;return t[t.mode]}
function newID(){return globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)}
function rehydrate(list){return (Array.isArray(list)?list:[]).filter(t=>t&&typeof t.name==='string').map((t,i)=>{const characters=Array.isArray(t.characters)?t.characters.filter(c=>c&&typeof c.name==='string').map((c,j)=>({slot:Number(c.slot)||j+1,name:c.name,text:String(c.text||''),header:String(c.header||c.name),info:identify(c.name,c.text||''),online:cleanOnline(c.online),onlineId:typeof c.onlineId==='string'?c.onlineId:'',aiText:typeof c.aiText==='string'?c.aiText.slice(0,60000):'',aiDate:typeof c.aiDate==='string'?c.aiDate:'',aiSources:cleanAiSources(c.aiSources),aiMethod:['api','local'].includes(c.aiMethod)?c.aiMethod:'manual',aiModel:typeof c.aiModel==='string'?c.aiModel.slice(0,100):'',planMode:c.planMode==='ai'&&c.aiText?'ai':c.planMode==='online'?'online':'manual'})):[];return {id:Number.isSafeInteger(Number(t.id))&&Number(t.id)>0?Number(t.id):Date.now()+i,name:t.name,tag:String(t.tag||''),notes:String(t.notes||''),raw:String(t.raw||''),updated:String(t.updated||new Date().toISOString()),characters,aiSectionSources:cleanAiSources(t.aiSectionSources),aiSections:(Array.isArray(t.aiSections)?t.aiSections:[]).filter(x=>x&&typeof x.title==='string').slice(0,5).map(x=>({title:x.title.slice(0,200),text:String(x.text||'').slice(0,40000)})),sections:(Array.isArray(t.sections)?t.sections:[]).filter(x=>x&&typeof x.title==='string').map(x=>({title:x.title,text:String(x.text||'')}))}})}
function compactTeams(list){return list.map(t=>({...t,characters:(t.characters||[]).map(({info,...c})=>c)}))}
function compactProfile(p){return {id:p.id,name:p.name,theme:cleanTheme(p.theme),teams:compactTeams(p.teams),gear:cleanGear(p.gear)}}
function loadProfiles(){
 try{const x=JSON.parse(localStorage.getItem(PROFILE_KEY)||'null');if(x&&Array.isArray(x.profiles)&&x.profiles.length){const profiles=x.profiles.filter(p=>p&&typeof p.name==='string').map(p=>({id:String(p.id||newID()),name:p.name,theme:cleanTheme(p.theme),teams:rehydrate(p.teams),gear:cleanGear(p.gear)}));if(profiles.length)return {active:profiles.some(p=>p.id===x.active)?x.active:profiles[0].id,profiles}}}catch{}
 let old=[];try{old=JSON.parse(localStorage.getItem(KEY)||'[]')}catch{}
 const p={id:'default',name:'Mój profil',theme:cleanTheme(DEFAULT_THEME),teams:rehydrate(old),gear:{}};
 return {active:p.id,profiles:[p]}
}
function activeProfile(){return profileState.profiles.find(p=>p.id===profileState.active)||profileState.profiles[0]}
function storeProfiles(){
 try{localStorage.setItem(PROFILE_KEY,JSON.stringify({active:profileState.active,profiles:profileState.profiles.map(compactProfile)}));return true}
 catch{setSettingsStatus('Nie udało się zapisać lokalnie. Wyeksportuj kopię JSON przed zamknięciem.');return false}
}
function setSettingsStatus(s){document.getElementById('settingsStatus').textContent=s}
function refreshProfileSummary(){const p=activeProfile();document.getElementById('profileSummary').textContent=p.teams.length+' teamów • zapis lokalny'}
function refreshProfiles(){const select=document.getElementById('profileSelect');select.replaceChildren();for(const p of profileState.profiles){const option=document.createElement('option');option.value=p.id;option.textContent=p.name;select.append(option)}select.value=activeProfile().id;document.getElementById('profileName').value=activeProfile().name;document.getElementById('deleteProfile').disabled=profileState.profiles.length===1;refreshProfileSummary()}
function switchProfile(id){if(!profileState.profiles.some(p=>p.id===id))return;activeProfile().teams=teams;profileState.active=id;teams=activeProfile().teams;prepareProfileGuides(activeProfile());['teamName','teamTag','paste','filter','hoyoPaste','compareCharacter','quick1','quick2','quick3','quick4','quickName','quickNotes'].forEach(id=>document.getElementById(id).value='');status('');updatePreview();refreshProfiles();syncTheme();render();showHoyo();storeProfiles()}
function askName(label,def){const name=prompt(label,def);return name?.trim().slice(0,60)||null}
function addProfile(copy){const p={id:newID(),name:askName('Nazwa nowego profilu',copy?activeProfile().name+' – kopia':'Nowy profil'),theme:cleanTheme(copy?activeProfile().theme:DEFAULT_THEME),teams:copy?rehydrate(compactTeams(teams)):[],gear:copy?cleanGear(activeProfile().gear):{}};if(!p.name)return;profileState.profiles.push(p);switchProfile(p.id)}
function downloadJSON(obj,name){const blob=new Blob([JSON.stringify(obj,null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function importBackup(e){
 const f=e.target.files[0];if(!f)return;
 try{
  const x=JSON.parse(await f.text());
  const imported=Array.isArray(x.profiles)?x.profiles:x.profile?[x.profile]:null;
  if(imported){
   if(!imported.length||imported.some(p=>!p||typeof p.name!=='string'||!Array.isArray(p.teams)))throw Error();
   const newProfiles=imported.map(p=>({id:newID(),name:p.name.slice(0,60)||'Importowany profil',theme:cleanTheme(p.theme),teams:rehydrate(p.teams),gear:cleanGear(p.gear)}));
   profileState.profiles.push(...newProfiles);switchProfile(newProfiles[0].id);setSettingsStatus('Wczytano '+newProfiles.length+' profili jako nowe kopie.');status('Wczytano profil.');
  }else{
   const incoming=Array.isArray(x)?x:x.teams;if(!Array.isArray(incoming)||incoming.some(t=>!t||typeof t.name!=='string'))throw Error();
   for(const t of rehydrate(incoming)){const i=teams.findIndex(y=>y.name.toLowerCase()===t.name.toLowerCase());if(i>=0)teams[i]={...t,id:teams[i].id};else teams.push({...t,id:Date.now()+teams.length})}
   persist();status('Wczytano teamy do aktywnego profilu.');setSettingsStatus('Wczytano teamy ze starszej kopii.');
  }
 }catch{status('Nie udało się odczytać kopii JSON.');setSettingsStatus('Nieprawidłowy plik kopii JSON.')}
 e.target.value=''
}
const el=id=>document.getElementById(id);
function rgb(h){return [1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
function hex(a){return '#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('')}
function mix(a,b,t){return hex(rgb(a).map((v,i)=>v+(rgb(b)[i]-v)*t))}
function lum(h){return rgb(h).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((a,v,i)=>a+v*[.2126,.7152,.0722][i],0)}
function contrast(a,b){const x=lum(a),y=lum(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)}
function contrastAccent(c,bg,light){let out=c,goal=light?'#10131c':'#ffffff';for(let i=0;i<20&&contrast(out,bg)<4.5;i++)out=mix(out,goal,.15);return out}
function bestText(a,b){const white='#ffffff',dark='#10121a';return Math.min(contrast(white,a),contrast(white,b))>=Math.min(contrast(dark,a),contrast(dark,b))?white:dark}
function applyTheme(){
 const t=activeProfile().theme,p=palette(),light=t.mode==='light',root=document.documentElement;
 const bg=p.background,originalA=p.cards,originalB=p.gradient?p.cardEnd:p.cards;let a=originalA,b=originalB,text=bestText(a,b);
 // Keep exact stops if they are readable; apply a uniform small scrim only if necessary.
 const opposite=text==='#ffffff'?'#000000':'#ffffff';let scrim=0;
 while(Math.min(contrast(text,a),contrast(text,b))<4.5&&scrim<.8){scrim+=.04;a=mix(originalA,opposite,scrim);b=mix(originalB,opposite,scrim)}
 const panel=mix(a,b,.5),pageText=bestText(bg,bg),muted=mix(text,panel,.15),accent=bg,accentText=text;
 const gradient=p.gradient?`linear-gradient(${p.angle}deg,${a},${b})`:a;
 const surface=mix(panel,text,.035),panel2=mix(panel,text,.09);
 const vars={bg,panel,panel2,surface,text,muted,accent,'accent-ink':bestText(accent,accent),'accent-text':accentText,line:mix(panel,text,.24),soft:mix(panel,text,.07),'soft-border':mix(panel,text,.32),input:surface,header:bg,wash:bg,piece:panel,danger:light?'#ffe5eb':'#492b39','danger-text':light?'#871e39':'#fff',warning:text,'card-gradient':gradient,'page-text':pageText,'page-muted':mix(pageText,bg,.15)};
 root.style.colorScheme=text==='#ffffff'?'dark':'light';root.dataset.theme=t.mode;for(const [k,v] of Object.entries(vars))root.style.setProperty('--'+k,v);
 el('darkMode').setAttribute('aria-pressed',String(!light));el('lightMode').setAttribute('aria-pressed',String(light));
 el('gradientToggle').checked=p.gradient;el('gradientAngle').value=p.angle;el('gradientAngleLabel').textContent=p.angle+'°';
 el('themeSample').textContent=scrim>0?'Podgląd (warstwa kontrastu)':'Podgląd kafelków';
}
function rgbHSV(c){const [r,g,b]=rgb(c).map(x=>x/255),v=Math.max(r,g,b),d=v-Math.min(r,g,b);let h=0;if(d){h=v===r?((g-b)/d)%6:v===g?(b-r)/d+2:(r-g)/d+4;h=(h*60+360)%360}return {h,s:v?d/v:0,v}}
function hsvHex(h,s,v){const k=n=>(n+h/60)%6;const f=n=>v-v*s*Math.max(0,Math.min(k(n),4-k(n),1));return hex([f(5)*255,f(3)*255,f(1)*255])}
let hsv={h:0,s:0,v:1};
function selectedRole(){return el('colorRole').value}
function updateColorUI(c){el('nativeColor').value=c;el('hexColor').value=c.toUpperCase();el('hexColor').removeAttribute('aria-invalid');el('brightness').value=Math.round(hsv.v*100);el('brightnessValue').textContent=Math.round(hsv.v*100)+'%';const a=hsv.h*Math.PI/180;el('wheelCursor').style.left=(50+50*hsv.s*Math.sin(a))+'%';el('wheelCursor').style.top=(50-50*hsv.s*Math.cos(a))+'%';el('colorWheel').style.setProperty('--wheel-shade',1-hsv.v);el('colorWheel').setAttribute('aria-valuenow',String(Math.round(hsv.h)%360))}
function syncTheme(){applyTheme();const c=palette()[selectedRole()]||palette().background;hsv=rgbHSV(c);updateColorUI(c)}
function setColor(c,fromWheel=false){const normalized=validHex(c);if(!normalized)return false;if(!fromWheel)hsv=rgbHSV(normalized);palette()[selectedRole()]=normalized;applyTheme();updateColorUI(normalized);storeProfiles();return true}
function wheelColor(e){const r=el('colorWheel').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;hsv.h=(Math.atan2(x,-y)*180/Math.PI+360)%360;hsv.s=Math.min(1,Math.hypot(x,y)/(r.width/2));setColor(hsvHex(hsv.h,hsv.s,hsv.v),true)}
function toggleSettings(show){el('settingsPanel').hidden=!show;el('settingsToggle').setAttribute('aria-expanded',String(show));if(show){syncTheme();refreshProfiles()}}
function initSettings(){
 el('settingsToggle').onclick=()=>toggleSettings(el('settingsPanel').hidden);el('closeSettings').onclick=()=>toggleSettings(false);
 el('profileSelect').onchange=e=>switchProfile(e.target.value);
 el('renameProfile').onclick=()=>{const n=el('profileName').value.trim().slice(0,60);if(n){activeProfile().name=n;refreshProfiles();storeProfiles()}};
 el('newProfile').onclick=()=>addProfile(false);el('duplicateProfile').onclick=()=>addProfile(true);
 el('deleteProfile').onclick=()=>{if(profileState.profiles.length<2||!confirm('Usunąć profil „'+activeProfile().name+'” wraz z jego teamami?'))return;const id=activeProfile().id;profileState.profiles=profileState.profiles.filter(p=>p.id!==id);profileState.active=profileState.profiles[0].id;teams=activeProfile().teams;switchProfile(profileState.active)};
 el('exportAll').onclick=()=>downloadJSON({app:'HSR Team Organizer',version:4,profiles:profileState.profiles.map(compactProfile)},'hsr-wszystkie-profile.json');el('importProfiles').onchange=importBackup;
 el('darkMode').onclick=()=>{activeProfile().theme.mode='dark';syncTheme();storeProfiles()};el('lightMode').onclick=()=>{activeProfile().theme.mode='light';syncTheme();storeProfiles()};
 el('colorRole').onchange=syncTheme;el('gradientToggle').onchange=e=>{palette().gradient=e.target.checked;applyTheme();storeProfiles()};el('gradientAngle').oninput=e=>{palette().angle=Number(e.target.value);applyTheme();storeProfiles()};el('resetTheme').onclick=()=>{activeProfile().theme[activeProfile().theme.mode]={...DEFAULT_PALETTES[activeProfile().theme.mode]};syncTheme();storeProfiles()};
 el('nativeColor').oninput=e=>setColor(e.target.value);el('hexColor').onchange=e=>{if(!setColor(e.target.value)){e.target.setAttribute('aria-invalid','true');setSettingsStatus('Wpisz poprawny kolor HEX, np. #EC4899.')}else setSettingsStatus('Kolor zapisany.')};el('hexColor').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();e.target.blur()}};
 const wheel=el('colorWheel');wheel.onpointerdown=e=>{wheel.setPointerCapture(e.pointerId);wheelColor(e)};wheel.onpointermove=e=>{if(wheel.hasPointerCapture(e.pointerId))wheelColor(e)};wheel.onkeydown=e=>{if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;e.preventDefault();if(e.key==='ArrowLeft')hsv.h=(hsv.h+355)%360;if(e.key==='ArrowRight')hsv.h=(hsv.h+5)%360;if(e.key==='ArrowUp')hsv.s=Math.min(1,hsv.s+.05);if(e.key==='ArrowDown')hsv.s=Math.max(0,hsv.s-.05);setColor(hsvHex(hsv.h,hsv.s,hsv.v),true)};el('brightness').oninput=e=>{hsv.v=Number(e.target.value)/100;setColor(hsvHex(hsv.h,hsv.s,hsv.v),true)};
 for(const c of ['#c5aaff','#f8a6c8','#6ed5ed','#90e0a7','#ffac75','#f5d76e','#818cf8','#94a3b8']){const b=document.createElement('button');b.className='swatch';b.style.background=c;b.title=c;b.setAttribute('aria-label','Wybierz '+c);b.onclick=()=>setColor(c);el('swatches').append(b)}
 // Native screen eyedropper; reliable local image fallback.
 const canvas=el('sampleCanvas');
 function showPicture(pic){const w=pic.naturalWidth||pic.videoWidth||pic.width,h=pic.naturalHeight||pic.videoHeight||pic.height;if(!w||!h)throw Error('Brak obrazu');const scale=Math.min(1,4096/w,4096/h);canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));canvas.getContext('2d',{willReadFrequently:true}).drawImage(pic,0,0,canvas.width,canvas.height);canvas.hidden=false;el('sampleHint').hidden=false;setSettingsStatus('Kliknij dowolny piksel obrazu.');}
 function loadPicture(f){if(!f)return;const url=URL.createObjectURL(f),pic=new Image();pic.onload=()=>{try{showPicture(pic)}catch{setSettingsStatus('Nie udało się odczytać obrazu.')}finally{URL.revokeObjectURL(url)}};pic.onerror=()=>{URL.revokeObjectURL(url);setSettingsStatus('Nie udało się otworzyć zdjęcia.')};pic.src=url}
 function fallbackPipette(){el('pasteImage').focus();setSettingsStatus('Pipeta systemowa jest niedostępna. Zrób zrzut ekranu i wklej go tutaj albo wczytaj zdjęcie.');}
 el('eyedropper').onclick=async()=>{if(!globalThis.EyeDropper){if(globalThis.navigator?.mediaDevices?.getDisplayMedia){await el('captureScreen').onclick();return}fallbackPipette();return}try{const result=await new EyeDropper().open();setColor(result.sRGBHex);setSettingsStatus('Kolor pobrany z ekranu.')}catch(e){if(e.name!=='AbortError')fallbackPipette()}};
 el('sampleImage').onchange=e=>{loadPicture(e.target.files[0]);e.target.value=''};
 el('pasteImage').onclick=()=>el('pasteImage').focus();
 document.addEventListener('paste',e=>{if(el('settingsPanel').hidden)return;const image=[...(e.clipboardData?.items||[])].find(i=>i.kind==='file'&&i.type.startsWith('image/'));if(image){e.preventDefault();loadPicture(image.getAsFile())}});
 el('captureScreen').onclick=async()=>{let stream;try{if(!navigator.mediaDevices?.getDisplayMedia){fallbackPipette();return}stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false});const v=document.createElement('video');v.srcObject=stream;v.muted=true;await v.play();if(!v.videoWidth)await new Promise((resolve,reject)=>{v.onloadedmetadata=resolve;setTimeout(()=>reject(Error('Brak klatki')),3000)});await new Promise(resolve=>requestAnimationFrame(resolve));showPicture(v);v.pause();v.srcObject=null}catch{fallbackPipette()}finally{stream?.getTracks().forEach(t=>t.stop())}};
 canvas.onclick=e=>{const r=canvas.getBoundingClientRect(),x=Math.min(canvas.width-1,Math.max(0,Math.floor((e.clientX-r.left)*canvas.width/r.width))),y=Math.min(canvas.height-1,Math.max(0,Math.floor((e.clientY-r.top)*canvas.height/r.height)));const data=canvas.getContext('2d').getImageData(x,y,1,1).data;const c=hex([...data].slice(0,3));setColor(c);setSettingsStatus('Pobrano '+c.toUpperCase());};
 refreshProfiles();syncTheme();storeProfiles();
}

// HoYoLAB Battle Records (English copy/paste) importer.
// No network call or credentials; only locally pasted text is parsed.
function cleanGear(input){
 const out=Object.create(null);if(!input||typeof input!=='object')return out;
 const validSlots=['head','hands','body','feet','sphere','rope'];
 function stat(r){if(!r||typeof r.name!=='string'||!Number.isFinite(Number(r.value)))return null;return {name:r.name.slice(0,100),value:Number(r.value),unit:r.unit==='%'?'%':'',display:String(r.display??r.value).slice(0,60),upgrades:r.upgrades===null||r.upgrades===undefined?null:Math.min(15,Math.max(0,Number(r.upgrades)||0))}}
 for(const [k,v] of Object.entries(input)){if(!v||typeof v!=='object'||!k||k.length>200||['__proto__','constructor','prototype'].includes(k))continue;const relics=Object.create(null);for(const slot of validSlots){const r=v.relics?.[slot];if(r&&typeof r==='object')relics[slot]={level:Number.isInteger(r.level)?r.level:null,main:stat(r.main),subs:(Array.isArray(r.subs)?r.subs:[]).map(stat).filter(Boolean).slice(0,8)}}
 out[k]={name:String(v.name||'').slice(0,100),source:'HoYoLAB',updated:String(v.updated||''),totals:(Array.isArray(v.totals)?v.totals:[]).map(stat).filter(Boolean).slice(0,50),relics}
 }return out
}
function gearKey(c){const info=c.info||identify(c.name,c.text),n=norm(info.name||c.name);return n==='trailblazer'?n+'|'+norm(info.path||c.header||c.name):n}
function recordFor(c){const gear=activeProfile().gear||{};const key=gearKey(c);return Object.hasOwn(gear,key)?gear[key]:null}
function preferredSlot(line){const m=line.match(/^(head|hands|body|feet|planar sphere|sphere|link rope|rope)(?:\s*\+(\d+))?\s*:?$/i);if(!m)return null;return {key:({'planar sphere':'sphere','link rope':'rope'})[m[1].toLowerCase()]||m[1].toLowerCase(),level:m[2]===undefined?null:Number(m[2])}}
function numValue(x){const m=String(x).trim().match(/^([+-]?\d+(?:[.,]\d+)?)\s*(%?)(?=\s*$|\s+[\p{L}])/u);if(!m)return null;return {value:Number(m[1].replace(',','.')),unit:m[2],display:m[1]+m[2]}}
function statHeader(line){
 const text=String(line).trim().replace(/^(?:Main Stat|Sub Stat)\s*:\s*/i,'');
 const aliases=[['ATK%',/^(?:ATK|Attack)\s+Percentage\b/i],['HP%',/^HP\s+Percentage\b/i],['DEF%',/^DEF\s+Percentage\b/i],['Elation',/^Elation\b/i]];
 for(const [name,re] of aliases){const m=text.match(re);if(m)return {name,tail:text.slice(m[0].length).trim()}}
 const found=[];for(const [name,pattern] of STAT_PATTERNS){const m=text.match(new RegExp(pattern,'iu'));if(m&&m.index===0)found.push({name,matched:m[0]})}
 found.sort((a,b)=>b.matched.length-a.matched.length);
 if(!found.length)return null;
 const x=found[0],tail=text.slice(x.matched.length).trim().replace(/^[:=]\s*/,'');
 return {name:x.name,tail}
}
function parseRows(lines,isRelic){
 const rows=[];let current=null;
 function flush(){if(!current)return;const numbers=current.numbers;if(numbers.length){const value=numbers[numbers.length-1];let name=current.name;if(['HP','ATK','DEF'].includes(name)&&value.unit==='%')name+='%';rows.push({name,...value,upgrades:isRelic&&numbers.length>1&&Number.isInteger(numbers[0].value)&&numbers[0].unit===''?numbers[0].value:isRelic?0:null})}current=null}
 for(const raw of lines){
  const line=raw.trim();if(!line)continue;
  const header=statHeader(line);
  if(header){flush();current={name:header.name,numbers:[]};if(header.tail){const chunks=header.tail.match(/^[+]?\d+\s+([+]?\d+(?:[.,]\d+)?)%?$/);if(chunks&&isRelic){const match=header.tail.match(/^(\d+)\s+(.+)$/);const a=numValue(match[1]),b=numValue(match[2]);if(a&&b)current.numbers.push(a,b)}else {const v=numValue(header.tail);if(v)current.numbers.push(v)}}continue}
  if(!current)continue;
  if(/^\d[\d.,]*\s*\+\s*\d/.test(line))continue; // base + bonus, not total
  const n=numValue(line);if(n)current.numbers.push(n);else if(!/^\+\d+$/.test(line))flush();
 }
 flush();return rows;
}
function parseHoyo(raw){
 const lines=String(raw||'').replace(/\r/g,'').split('\n').map(l=>l.trim()).filter(Boolean);
 let name='';const all=lines.findIndex(l=>/^All Characters$/i.test(l));
 if(all>=0&&lines[all+1]&&!/^(Lv\.|Character Stats|Relic Stats)/i.test(lines[all+1]))name=lines[all+1];
 if(!name){const lv=lines.findIndex(l=>/^Lv\.\s*\d+/i.test(l));if(lv>0&&!/^(My Characters|All Characters|Simplified|Light Cone)/i.test(lines[lv-1]))name=lines[lv-1]}
 const ri=lines.findIndex(l=>/^Relic Stats$/i.test(l)),start=ri>=0?ri+1:0;let cs=-1;
 for(let i=0;i<(ri>=0?ri:lines.length);i++)if(/^Character Stats$/i.test(lines[i]))cs=i;
 const firstSlot=lines.findIndex(preferredSlot),totals=cs>=0?parseRows(lines.slice(cs+1,ri>=0?ri:firstSlot>=0?firstSlot:lines.length),false):[];
 const relics={};let block=null;
 function finish(){if(!block)return;const rows=parseRows(block.lines,true);if(rows.length){const main={...rows[0],upgrades:null},subs=rows.slice(1,5);relics[block.key]={level:block.level,main,subs}}block=null}
 for(let i=start;i<lines.length;i++){const slot=preferredSlot(lines[i]);if(slot){finish();block={...slot,lines:[]};continue}if(!block)continue;
  if(block.lines.length===0&&/^\+\d+$/.test(lines[i])){block.level=Number(lines[i].slice(1));continue}
  block.lines.push(lines[i]);
 }
 finish();return {name: name.slice(0,100),totals,relics,updated:new Date().toISOString(),source:'HoYoLAB'};
}
function availableTargets(){return teams.flatMap(t=>(t.characters||[]).map((c,i)=>({id:String(t.id)+':'+i,c,t})))}
function selectedTarget(){return availableTargets().find(x=>x.id===el('compareCharacter').value)}
function refreshCompareOptions(){const select=el('compareCharacter'),old=select.value,all=availableTargets();select.replaceChildren();let blank=document.createElement('option');blank.value='';blank.textContent=all.length?'Wybierz postać / build':'Najpierw dodaj team';select.append(blank);for(const x of all){const o=document.createElement('option');o.value=x.id;o.textContent=x.t.name+' • '+x.c.name;select.append(o)}select.value=all.some(x=>x.id===old)?old:''}
function nameMatches(a,c){const actual=norm(a);if(!actual)return false;const info=identify(a),target=c.info||identify(c.name,c.text);return actual===norm(c.name)||actual===norm(target.name)||norm(info.name)===norm(target.name)}
function autoSelect(record){if(!record.name)return;const matches=availableTargets().filter(x=>nameMatches(record.name,x.c));if(matches.length===1){el('compareCharacter').value=matches[0].id;return}if(matches.length&&matches.every(x=>gearKey(x.c)===gearKey(matches[0].c))){if(!matches.some(x=>x.id===el('compareCharacter').value))el('compareCharacter').value=matches[0].id;return}if(matches.length>1){const selected=selectedTarget();if(!selected||!matches.some(x=>x.id===selected.id))el('compareCharacter').value=''}else if(selectedTarget()&&!nameMatches(record.name,selectedTarget().c))el('compareCharacter').value=''}
function comparePiece(p,r){
 const labels={bad:'WYMIEŃ',warn:'DO POPRAWY',good:'ZOSTAW',neutral:'BRAK DANYCH'};
 const required=statNames(p.display||p.value||'');if(!r?.main)return {state:'neutral',label:labels.neutral,why:'Brak odczytanego aktualnego relicu.',wanted:p.subs};
 const wanted=(p.subs||[]).filter(n=>n!==r.main.name);
 const hits=r.subs.filter(x=>wanted.includes(x.name)),tops=p.weights?wanted.filter(n=>p.weights[n]>=Math.max(...wanted.map(k=>p.weights[k]||0))-.0001):wanted.slice(0,2),topRows=hits.filter(x=>tops.includes(x.name));
 const count=x=>Number(x.upgrades)||0;
 const topUp=topRows.reduce((n,x)=>n+count(x),0),lowerUp=r.subs.filter(x=>!tops.includes(x.name)).reduce((n,x)=>n+count(x),0);
 const totalUp=r.subs.reduce((n,x)=>n+count(x),0);
 let state='good',why='Main stat i najważniejsze substaty pasują do opisu.';
 if(required.length&&!required.includes(r.main.name)){state='bad';why='Main stat nie pasuje. Szukaj: '+required.join(' / ')+'.'}
 else if(!required.length){state='neutral';why='W buildzie nie podano docelowego main statu.'}
 else if(!wanted.length){state='neutral';why='Brak priorytetów substatów w opisie.'}
 else if(r.subs.length<3){state='neutral';why='Odczytano niepełną listę substatów.'}
 else if(!hits.length){state='bad';why='Brak substatów z priorytetów buildu.'}
 else if(!topRows.length){state='warn';why='Nie ma żadnej z najważniejszych statystyk: '+tops.join(' / ')+'.'}
 else if(totalUp>=3&&lowerUp>=topUp+2&&topUp<=1){state='warn';why='Większość ulepszeń trafiła w mniej priorytetowe staty ('+lowerUp+' vs '+topUp+' w dwóch najważniejszych). Poluj na ulepszenia '+tops.join(' / ')+'.'}
 else if(r.level!==null&&r.level<15){state='warn';why='Relic nie jest jeszcze na +15; rozkład ulepszeń może się zmienić.'}
 else if(hits.length===1&&wanted.length>=3){state='warn';why='Tylko jeden substat pasuje do priorytetów; szukaj '+wanted.filter(n=>!hits.some(x=>x.name===n)).slice(0,2).join(' / ')+'.'}
 else if(r.subs.length&&topRows.length){why='Zgodne statystyki. '+(topUp>0?'Ulepszenia w najważniejszych substatach: '+topUp+'.':'Nie odczytano dodatkowych ulepszeń w priorytetach.')}
 return {state,label:labels[state],why,wanted};
}
function statsHTML(record){if(!record.totals.length)return '';return '<h3>Aktualne statystyki postaci</h3><div class="compare-statistics">'+record.totals.map(x=>`<div class="stat-tile"><small>${esc(x.name)}</small><strong>${esc(x.display)}</strong></div>`).join('')+'</div>'}
function goalsHTML(plan,record){
 if(!plan.goalText)return '';
 const goals=[];
 for(const raw of plan.goalText.split(/[>→\n]+/)){const stat=statNames(raw)[0];if(!stat)continue;
  const m=raw.match(/(\d+(?:[.,]\d+)?)\s*(?:[–—-]\s*(\d+(?:[.,]\d+)?))?\s*(%?)/);if(!m)continue;
  let key=stat,val=Number(m[1].replace(',','.'));if(['ATK%','HP%','DEF%'].includes(stat)&&val>=100)key=stat.replace('%','');
  const current=record.totals.find(x=>x.name===key);if(!current)continue;
  const conditioned=/w walce|in combat|in battle|buff|po buffach|po ultimate/i.test(raw);const high=m[2]?Number(m[2].replace(',','.')):null;
  const result=conditioned?'Cel zależny od warunków walki':current.value<val?'Brakuje '+(Math.round((val-current.value)*10)/10)+(current.unit==='%'?' p.p.':''):high!==null&&current.value>high?'Powyżej wpisanego zakresu':'Cel osiągnięty';
  goals.push(`<div class="stat-tile"><small>${esc(key)} · ${esc(current.display)}</small><strong style="font-size:15px">${esc(m[0].trim())}</strong><small>${esc(result)}</small></div>`)
 }
 return '<h3>Cele z wklejonego buildu</h3><p class="compare-description">'+esc(plan.goalText)+'</p>'+(goals.length?'<div class="compare-statistics">'+goals.join('')+'</div>':'');
}
function comparisonHTML(record,target){
 const plan=target?effectivePlan(target.c):null;
 const parts=plan?.parts||PIECES.map(p=>({...p,display:'',value:'',subs:[]}));
 const count=Object.keys(record.relics).length;
 return `<div class="section"><h3>${esc(record.name||target?.c.name||'Aktualny build')} · ${count}/6 reliców</h3><p class="compare-description">${target?'Porównanie z: '+esc(target.t.name)+' / '+esc(target.c.name)+' · '+(usesOnline(target.c)?'build online':'własna notatka'):'Odczyt danych z HoYoLAB — wybierz docelową postać, aby ocenić relicy.'}${record.updated?' · '+esc(new Date(record.updated).toLocaleString('pl-PL')):''}</p>${statsHTML(record)}${plan?goalsHTML(plan,record):''}<div class="compare-grid">${parts.map(p=>{const r=record.relics[p.key],score=comparePiece(p,r);return `<article class="compare-item"><div class="compare-top"><h3>${esc(p.label)} ${r?.level!==null&&r?.level!==undefined?'+'+r.level:''}</h3>${target?`<span class="flag ${score.state}">${score.label}</span>`:''}</div><div class="compare-description"><b>Aktualny main:</b> ${r?.main?esc(r.main.name+' '+r.main.display):'—'}</div>${target?`<div class="compare-description"><b>Docelowy main:</b> ${esc(p.display||p.value||'Nie podano')}</div>`:''}${r?.subs?.length?`<table class="stat-table"><tbody>${r.subs.map(x=>`<tr><td>${esc(x.name)} ${x.upgrades>0?`<small>×${x.upgrades} ulepsz.</small>`:''}</td><td>${esc(x.display)}</td></tr>`).join('')}</tbody></table>`:''}${target?`<p class="compare-description">${esc(score.why)}</p><p class="compare-description"><b>Poluj na:</b> ${esc(score.wanted.join(' → ')||'Nie podano')}</p>`:''}</article>`}).join('')}</div></div>`;
}
function comparisonButton(t,c,i){
 const record=recordFor(c);let summary='';if(record){const plan=effectivePlan(c),scores=plan.parts.map(p=>comparePiece(p,record.relics[p.key]));const bad=scores.filter(x=>x.state==='bad').length,warn=scores.filter(x=>x.state==='warn').length;summary=`<div class="compare-description">HoYoLAB: ${bad} do wymiany · ${warn} do poprawy</div>`}
 return summary+`<button class="ghost compare-button" data-compare="${esc(String(t.id)+':'+i)}">Porównaj z HoYoLAB</button>`
}
function showHoyo(auto=false){
 const text=el('hoyoPaste').value.trim();let record=text?parseHoyo(text):null;if(auto&&record)autoSelect(record);
 const target=selectedTarget(),stored=target?recordFor(target.c):null;
 if(record&&Object.keys(record.relics).length===0&&!record.totals.length){el('hoyoStatus').textContent='Nie odczytano statystyk. Wklej tekst od Character Stats do Link Rope.';el('hoyoResult').innerHTML='';return}
 if(record){el('hoyoStatus').textContent='Odczytano '+Object.keys(record.relics).length+'/6 reliców'+(record.name?' • '+record.name:'')+'. '+(!target?'Wybierz docelową postać.':record.name&&!nameMatches(record.name,target.c)?'Uwaga: nazwa wybranej postaci różni się od importu.':'Zapisz, aby zachować aktualne dane.');el('hoyoResult').innerHTML=comparisonHTML(record,target)}
 else if(stored){el('hoyoStatus').textContent='Dane zapisane w tym profilu.';el('hoyoResult').innerHTML=comparisonHTML(stored,target)}
 else{el('hoyoStatus').textContent='Wklej dane lub wybierz postać z zapisanym importem.';el('hoyoResult').innerHTML=''}
 el('removeGear').disabled=!stored;
}
function initCompare(){
 el('compareCharacter').onchange=()=>showHoyo();
 el('hoyoPaste').oninput=()=>showHoyo(true);
 el('clearHoyo').onclick=()=>{el('hoyoPaste').value='';showHoyo()};
 el('saveHoyo').onclick=()=>{const target=selectedTarget(),record=parseHoyo(el('hoyoPaste').value);if(!target){el('hoyoStatus').textContent='Wybierz docelowy build postaci przed zapisaniem.';return}if(!Object.keys(record.relics).length&&!record.totals.length){el('hoyoStatus').textContent='Brak rozpoznanych danych do zapisania.';return}
  if(record.name&&!nameMatches(record.name,target.c)&&!confirm('Dane HoYoLAB dotyczą „'+record.name+'”, a wybrany build to „'+target.c.name+'”. Czy na pewno przypisać?'))return;
  const key=gearKey(target.c),old=recordFor(target.c);activeProfile().gear??=Object.create(null);activeProfile().gear[key]={...record,name:record.name||target.c.name,totals:record.totals.length?record.totals:old?.totals||[],relics:{...(old?.relics||{}),...record.relics}};el('hoyoPaste').value='';storeProfiles();render();showHoyo();el('hoyoStatus').textContent='Aktualne relicy zapisane i porównane.'};
 el('removeGear').onclick=()=>{const t=selectedTarget();if(!t||!recordFor(t.c)||!confirm('Usunąć zapisane aktualne statystyki tej postaci?'))return;delete activeProfile().gear[gearKey(t.c)];storeProfiles();render();showHoyo()};
}


// Online reference database: Fribbels HSR Optimizer (MIT), parsed as text, never executed.
const ONLINE_BASE='https://raw.githubusercontent.com/fribbels/hsr-optimizer/main/';
const SOURCE_LINK='https://github.com/fribbels/hsr-optimizer/blob/main/';
const STAT_MAP={HP:'HP',HP_P:'HP%',ATK:'ATK',ATK_P:'ATK%',DEF:'DEF',DEF_P:'DEF%',SPD:'SPD',CR:'CRIT Rate',CD:'CRIT DMG',EHR:'Effect Hit Rate',RES:'Effect RES',BE:'Break Effect',ERR:'Energy Regeneration Rate',OHB:'Outgoing Healing Boost',Physical_DMG:'Physical DMG%',Fire_DMG:'Fire DMG%',Ice_DMG:'Ice DMG%',Lightning_DMG:'Lightning DMG%',Wind_DMG:'Wind DMG%',Quantum_DMG:'Quantum DMG%',Imaginary_DMG:'Imaginary DMG%'};
const SOURCE_SLOTS={Body:'body',Feet:'feet',PlanarSphere:'sphere',LinkRope:'rope'};
const ONLINE_CACHE='hsr-team-organizer-online-v1';
function cleanOnline(x){if(!x||typeof x!=='object'||!/^\d{4}(?:b1)?$/.test(String(x.id||'')))return null;const parts={};for(const k of ['body','feet','sphere','rope'])if(Array.isArray(x.parts?.[k]))parts[k]=x.parts[k].filter(v=>typeof v==='string').slice(0,12);const weights={};for(const [k,v] of Object.entries(x.weights||{}))if(typeof k==='string'&&k.length<80&&Number.isFinite(Number(v))&&Number(v)>0&&Number(v)<=1)weights[k]=Number(v);
 const file=String(x.file||'');if(!/^src\/lib\/conditionals\/character\/\d{4}\/[A-Za-z0-9]+\.ts$/.test(file))return null;
 return {id:String(x.id),file,fetchedAt:String(x.fetchedAt||''),parts,weights,source:x.source==='guide'?'guide':'fribbels',lc:String(x.lc||'').slice(0,300),sets:(Array.isArray(x.sets)?x.sets:[]).filter(v=>typeof v==='string').slice(0,8),ornaments:(Array.isArray(x.ornaments)?x.ornaments:[]).filter(v=>typeof v==='string').slice(0,8),snapshot:!!x.snapshot}}
function compactName(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'')}
function lookupRoster(name,body=''){const n=norm(name);if(!n)return null;const roster=onlineCatalog.roster;
 const alias=({'ellen joe':'1514','astra':'1515','robin summer':'1512','robin summeretto':'1512','summeretto':'1512','summer robin':'1512'})[n];
 if(alias&&roster.some(r=>r.id===alias))return roster.find(r=>r.id===alias);
 const exact=roster.find(r=>norm(r.label)===n);if(exact)return exact;
 const variants=roster.filter(r=>norm(r.name)===n||n.startsWith(norm(r.name)+' '));
 if(!variants.length)return null;
 // Prefer an exact name, never confuse Robin with a distinct version of Robin.
 const max=Math.max(...variants.map(x=>norm(x.name).length));const best=variants.filter(x=>norm(x.name).length===max);
 if(best[0].name==='Trailblazer'){const content=norm(name+' '+body);return best.find(r=>content.includes(norm(r.path)))||null}
 return best.find(r=>n===norm(r.name)&&!r.id.endsWith('b1'))||best.find(r=>r.id.endsWith('b1')&&/novaflare|b1/.test(n))||best.find(r=>!r.id.endsWith('b1'))||best[0]
}
// Public source contains no game-image bytes. Try a locally supplied image first,
// then a remotely hosted reference avatar, then a readable initial-based fallback.
function infoForRoster(r){
 const n=norm(r.name),baseId=String(r.id||'').replace(/b1$/,'');
 const valid=/^\d{4}$/.test(baseId),remote=valid?'https://raw.githubusercontent.com/fribbels/hsr-optimizer/main/public/assets/icon/avatar/'+baseId+'.webp':'';
 const local=valid?(typeof location!=='undefined'&&location.protocol==='http:'&&location.hostname==='127.0.0.1'?'/portraits/'+baseId:'portraits/'+baseId+'.webp'):'';
 return {name:r.name,game:'Honkai: Star Rail',path:r.path,img:remote,localImg:local,key:n,rosterId:r.id,variant:r.label}
}
function onlineRef(c){return onlineCatalog.roster.find(r=>r.id===c.onlineId)||lookupRoster(c.name,c.text)}
function guideInfo(r){return GUIDE_BUILDS[r?.id==='1217b1'?'1217':r?.id]||null}
function guideBuild(r){const g=guideInfo(r);return g&&cleanOnline({...g,id:r.id,file:r.file,fetchedAt:'2026-12-24T00:00:00Z',source:'guide',snapshot:true})}
function collabCore(list){const ids=list.map(c=>typeof c==='string'?lookupRoster(c)?.id:onlineRef(c)?.id);return ids.includes('1514')&&ids.includes('1515')}
function wantsSummer(t,c){return onlineRef(c)?.id==='1309'&&collabCore(t.characters)&&!t.characters.some(x=>onlineRef(x)?.id==='1512')}
function guidePreferred(r,team){return !!guideInfo(r)&&(r.previewSource||['1514','1515','1512'].includes(r.id)||collabCore(team.characters))}
function seedTeamGuides(team){for(const c of team.characters){const r=onlineRef(c);if(!r)continue;c.info=infoForRoster(r);c.onlineId=r.id;
 // Preserve imported source text and user notes; display canonical name even for old Ellen Joe records.
 if(r.id==='1514'&&norm(c.name)==='ellen joe'){c.name=r.label;c.header=r.label;c.text=c.text.replace(/^.*SLOT\s*\d+\s*:[^\n]*/i,'SLOT '+c.slot+': '+r.label);}
 if(!c.online||c.online.id!==r.id){const b=guideBuild(r);if(b){c.online=b;if(!usesAI(c)&&!extractPlan(c.text).hasData)c.planMode='online';}else if(c.online?.id!==r.id)c.online=null;}
 }return team;}

function defaultFile(c){const known=CATALOG_SNAPSHOT.roster.find(r=>r.id===c.id);if(known)return known.file;let stem=({1112:'Topaz',1213:'ImbibitorLunae',1414:'PermansorTerrae'})[c.id]|| (c.name==='Trailblazer'?'Trailblazer'+c.path:c.name.replace(/[^A-Za-z0-9]/g,'')+(c.id.endsWith('b1')?'B1':''));return 'src/lib/conditionals/character/'+(Math.floor(Number(c.id.slice(0,4))/100)*100)+'/'+stem+'.ts'}
function makeCatalog(raw){
 if(!raw?.characters||typeof raw.characters!=='object'||!raw.lightCones||!Array.isArray(raw.relics))throw Error('Nieznany format katalogu');
 const roster=Object.values(raw.characters).filter(c=>c&&(c.unreleased===false||Object.hasOwn(RELEASE_OVERRIDES,String(c.id)))&&/^\d{4}(?:b1)?$/.test(String(c.id||''))&&typeof c.name==='string'&&typeof c.path==='string'&&(!(String(c.id).startsWith('80'))||Number(c.id)%2===1)).map(c=>{const id=String(c.id);return {id,name:c.name,label:c.name+(c.name==='Trailblazer'?' — '+c.path:id.endsWith('b1')?' (Novaflare)':''),path:c.path,element:String(c.element||''),rarity:Number(c.rarity),file:defaultFile({...c,id}),previewSource:c.unreleased!==false}}).sort((a,b)=>a.label.localeCompare(b.label));
 if(!roster.length)throw Error('Brak opublikowanych postaci');for(const r of Object.values(RELEASE_OVERRIDES))if(!roster.some(x=>x.id===r.id))roster.push({...r});roster.sort((a,b)=>a.label.localeCompare(b.label));
 return {roster,lc:Object.fromEntries(Object.values(raw.lightCones).filter(x=>x?.unreleased===false&&typeof x.name==='string').map(x=>[compactName(x.name),x.name])),sets:Object.fromEntries(raw.relics.filter(x=>typeof x.name==='string').map(x=>[compactName(x.name),x.name])),date:new Date().toISOString(),kind:'online'}
}
const quickSearch=Array.from({length:5},()=>({items:[],active:-1,blur:null,picked:''}));
function characterMatches(query, roster=onlineCatalog.roster){
 const q=norm(query);
 const aliases={'1514':['Ellen Joe'],'1515':['Astra'],'1512':['Robin Summer','Summer Robin','Summeretto']};
 const local=DB.filter(r=>r.game==='Zenless Zone Zero'&&!['ellen joe','astra yao'].includes(norm(r.name))&&!roster.some(x=>norm(x.name)===norm(r.name))).map(r=>({name:r.name,label:r.name,aliases:r.names,local:true}));
 const candidates=[...roster,...local].map(r=>{
  const n=norm(r.name),l=norm(r.label),a=(r.aliases||aliases[r.id]||[]).map(norm);
  let score=!q?2:n===q||l===q||a.includes(q)?0:n.startsWith(q)||a.some(x=>x.startsWith(q))?1:n.includes(q)||a.some(x=>x.includes(q))?2:(q.startsWith(n+' ')&&l.startsWith(q))?3:99;
  return {r,score};
 });
 return candidates.filter(x=>x.score<99).sort((a,b)=>a.score-b.score||a.r.label.localeCompare(b.r.label,'en')).map(x=>x.r);
}
function closeQuick(i){
 const state=quickSearch[i],input=el('quick'+i),list=el('quickResults'+i);
 if(state.blur){clearTimeout(state.blur);state.blur=null}
 list.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');state.active=-1;
}
function chooseQuick(i,r){
 el('quick'+i).value=r.label;quickSearch[i].picked=r.id||'';closeQuick(i);
}
function setQuickActive(i,index){
 const state=quickSearch[i],list=el('quickResults'+i),input=el('quick'+i);
 if(!state.items.length)return;
 state.active=(index+state.items.length)%state.items.length;
 Array.from(list.children).forEach((opt,j)=>opt.setAttribute('aria-selected',String(j===state.active)));
 const active=list.children[state.active];
 if(active){input.setAttribute('aria-activedescendant',active.id);active.scrollIntoView({block:'nearest'});}
}
function renderQuick(i){
 for(let j=1;j<=4;j++)if(j!==i)closeQuick(j);
 const input=el('quick'+i),list=el('quickResults'+i),state=quickSearch[i];
 if(state.blur){clearTimeout(state.blur);state.blur=null}
 state.items=characterMatches(input.value);state.active=-1;
 const core=collabCore([1,2,3,4].map(j=>el('quick'+j).value));if(core&&norm(input.value).startsWith('rob')&&norm(input.value).length<=5){state.items.sort((a,b)=>Number(b.id==='1512')-Number(a.id==='1512'))}
 list.replaceChildren();input.removeAttribute('aria-activedescendant');list.hidden=false;input.setAttribute('aria-expanded','true');
 if(!state.items.length){const empty=document.createElement('div');empty.className='quick-empty';empty.textContent='Brak postaci o tej nazwie. Możesz zapisać własną nazwę.';list.append(empty);return}
 for(const [j,r] of state.items.entries()){
  const opt=document.createElement('button');opt.type='button';opt.className='quick-option';opt.id='quickOption'+i+'-'+j;opt.tabIndex=-1;opt.setAttribute('role','option');opt.setAttribute('aria-selected','false');
  const name=document.createElement('strong');name.textContent=r.label;opt.append(name);
  const meta=document.createElement('small');meta.textContent=r.local?'ZZZ · własny build':[r.path,r.element,core&&r.id==='1512'?'Polecana do Ellen + Astry':''].filter(Boolean).join(' · ');opt.append(meta);
  opt.onmousedown=e=>e.preventDefault();opt.onclick=()=>chooseQuick(i,r);list.append(opt);
 }
}
function initQuickSearch(){
 for(let i=1;i<=4;i++){
  const input=el('quick'+i);
  input.onfocus=()=>renderQuick(i);
  input.oninput=()=>{quickSearch[i].picked='';renderQuick(i)};
  input.onblur=()=>{quickSearch[i].blur=setTimeout(()=>closeQuick(i),120)};
  input.onkeydown=e=>{
   const state=quickSearch[i],list=el('quickResults'+i);
   if(e.key==='Escape'){closeQuick(i);return}
   if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();if(list.hidden)renderQuick(i);
    setQuickActive(i,state.active<0?(e.key==='ArrowDown'?0:state.items.length-1):state.active+(e.key==='ArrowDown'?1:-1));return;
   }
   if(e.key==='Enter'&&!list.hidden&&state.active>=0&&state.items[state.active]){e.preventDefault();chooseQuick(i,state.items[state.active]);}
  };
 }
}
function populateRoster(){
 el('catalogStatus').textContent=(onlineCatalog.kind==='online'?'Katalog online • ':'Katalog zapisany • ')+onlineCatalog.roster.length+' wariantów postaci HSR. Wyszukiwanie po nazwie; własne nazwy też są dozwolone.';
 for(let i=1;i<=4;i++)if(document.activeElement===el('quick'+i)&&!el('quickResults'+i).hidden)renderQuick(i);
}
let catalogPromise=null;
let onlineCache={};
try{const x=JSON.parse(localStorage.getItem(ONLINE_CACHE)||'{}');if(x&&typeof x==='object')onlineCache=x}catch{}
async function getText(url){const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);try{const r=await fetch(url,{signal:controller.signal,cache:'no-cache',credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error('HTTP '+r.status);return await r.text()}finally{clearTimeout(timeout)}}
async function refreshCatalog(force=false){
 if(catalogPromise)return catalogPromise;if(onlineCatalog.kind==='online'&&!force)return onlineCatalog;
 el('catalogStatus').textContent='Sprawdzam aktualny katalog postaci…';
 catalogPromise=(async()=>{try{onlineCatalog=makeCatalog(JSON.parse(await getText(ONLINE_BASE+'src/data/game_data.json')));populateRoster()}catch(e){populateRoster();el('catalogStatus').textContent+=' Nie udało się odświeżyć; korzystam z ostatniej dostępnej listy.'}finally{catalogPromise=null}return onlineCatalog})();
 return catalogPromise;
}
// Extract only literal object and array fields. No eval or remote scripts.
function removeComments(x){return x.replace(/\/\*[\s\S]*?\*\//g,' ').replace(/\/\/[^\n]*/g,' ')}
function blockAt(text,start,open,close){if(start<0||text[start]!==open)return '';let depth=0,quote='',escape=false;for(let i=start;i<text.length;i++){const ch=text[i];if(quote){if(escape){escape=false;continue}if(ch==='\\'){escape=true;continue}if(ch===quote)quote='';continue}if(ch==='"'||ch==="'"||ch==='`'){quote=ch;continue}if(ch===open)depth++;else if(ch===close&&--depth===0)return text.slice(start+1,i)}return ''}
function fieldBlock(text,key,open,close){const re=new RegExp('(?:^|[,\\s])'+key+'\\s*:\\s*','m'),m=re.exec(text);if(!m)return '';let i=m.index+m[0].length;return blockAt(text,i,open,close)}
function readScoring(text,r,cat,fetchedAt){
 if(!new RegExp("id\\s*:\\s*['\"]"+r.id.replace(/[^0-9b]/g,'')+"['\"]").test(text))throw Error('Nie można potwierdzić ID postaci');
 let source=removeComments(text),m=source.match(/const\s+scoring\s*=\s*[^=]*?=>\s*\(\s*\{/);
 if(!m)throw Error('Brak rozpoznanej konfiguracji scoring');
 const scoring=blockAt(source,m.index+m[0].length-1,'{','}');
 const stats=fieldBlock(scoring,'stats','{','}'),pblock=fieldBlock(scoring,'parts','{','}');
 const weights={};for(const m of stats.matchAll(/\[Stats\.([A-Za-z0-9_]+)\]\s*:\s*(\d+(?:\.\d+)?)\s*(?=,|$)/g)){const name=STAT_MAP[m[1]],n=Number(m[2]);if(name&&n>0&&n<=1)weights[name]=n}
 const parts={};for(const [k,v] of Object.entries(SOURCE_SLOTS)){const match=new RegExp('\\[Parts\\.'+k+'\\]\\s*:\\s*\\[').exec(pblock);if(!match)continue;
 const inner=blockAt(pblock,match.index+match[0].length-1,'[',']');const names=[...inner.matchAll(/Stats\.([A-Za-z0-9_]+)/g)].map(x=>STAT_MAP[x[1]]).filter(Boolean);if(names.length)parts[v]=[...new Set(names)]}
 if(!Object.keys(parts).length||!Object.keys(weights).length)throw Error('Niekompletna konfiguracja main statów lub wag');
 // Default cone is a reference in the optimizer; it is not a ranked recommendation.
 const lcRef=source.match(/\bdefaultLightCone\s*:\s*([A-Za-z0-9_]+)\.id/);const lc=lcRef?cat.lc[compactName(lcRef[1])]||'':'';
 const sets=[],ornaments=[];
 for(const sim of source.matchAll(/const\s+(?:simulation|supportSimulation|healSimulation|shieldSimulation)\s*=\s*[^=]*?=>\s*\(\s*\{/g)){
  const content=blockAt(source,sim.index+sim[0].length-1,'{','}'),rs=fieldBlock(content,'relicSets','[',']'),os=fieldBlock(content,'ornamentSets','[',']');
  for(const a of rs.matchAll(/\[\s*Sets\.([A-Za-z0-9_]+)\s*,\s*Sets\.([A-Za-z0-9_]+)\s*,?\s*\]/g)){const x=cat.sets[compactName(a[1])],y=cat.sets[compactName(a[2])];if(x&&y)sets.push(x===y?'4× '+x:'2× '+x+' + 2× '+y)}
  for(const a of os.matchAll(/Sets\.([A-Za-z0-9_]+)/g)){const x=cat.sets[compactName(a[1])];if(x)ornaments.push(x)}
 }
 return cleanOnline({id:r.id,file:r.file,fetchedAt,parts,weights,lc,sets:[...new Set(sets)].slice(0,5),ornaments:[...new Set(ornaments)].slice(0,5)});
}
function sortWeights(w){return Object.entries(w||{}).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))}
function onlineText(c){const b=c.online;if(!b)return '';const keys={body:'Body',feet:'Feet',sphere:'Sphere',rope:'Rope'};return ['SLOT '+c.slot+': '+c.name,b.lc?'Light Cone (referencyjny): '+b.lc:'',b.sets.length?'Relikty: '+b.sets.join(' / '):'',b.ornaments.length?'Planar Ornamenty: '+b.ornaments.join(' / '):'','Główne statystyki (Main Stats):',...Object.entries(keys).filter(([k])=>b.parts[k]?.length).map(([k,label])=>label+': '+b.parts[k].join(' / ')),'Substaty i cele: '+sortWeights(b.weights).map(x=>x[0]).join(' > ')].filter(Boolean).join('\n')}
function usesAI(c){return c.planMode==='ai'&&typeof c.aiText==='string'&&!!c.aiText.trim()}
function usesOnline(c){return !usesAI(c)&&!!c.online&&(c.planMode==='online'||!extractPlan(c.text).hasData)}
function effectiveText(c){return usesAI(c)?c.aiText:usesOnline(c)?onlineText(c):c.text}
function effectivePlan(c){const plan=extractPlan(effectiveText(c));if(usesOnline(c))for(const p of plan.parts)p.weights=c.online.weights;return plan}
function findTeamChar(id){const [teamId,index]=String(id).split(':'),team=teams.find(t=>String(t.id)===teamId),i=Number(index);return team&&team.characters[i]?{team,index:i,c:team.characters[i]}:null}
function syncTeamRaw(team){team.raw=team.characters.map(c=>c.text).join('\n\n')+(team.sections.length?'\n\n'+team.sections.map(x=>x.title+'\n'+x.text).join('\n\n'):'')}
function sourceName(b){return b?.source==='guide'?'Poradnik — dopasowany build':'Online — Fribbels'}
function aiTools(id,c){const search='https://www.google.com/search?q='+encodeURIComponent('Honkai Star Rail '+c.name+' build relic main stats guide');return `<div class="toolbar"><a class="source-action" href="${esc(search)}" target="_blank" rel="noopener noreferrer">Szukaj poradnika ↗</a><button class="ghost" data-ai-prompt="${id}">Analizuj build</button></div>`}
function summerSuggestion(t,c,i){return wantsSummer(t,c)?`<div class="variant-hint"><b>Do tego teamu pasuje Summeretto</b><div>Wersja Remembrance wspiera energię Ellen. Zwykła Robin to inny build.</div><button class="ghost" data-summer="${esc(String(t.id)+':'+i)}">Zmień na Robin • Summeretto</button></div>`:''}
function baseOnlineCard(t,c,i){
 const id=esc(String(t.id)+':'+i),b=c.online,ref=onlineRef(c);const manual=extractPlan(c.text).hasData,variant=summerSuggestion(t,c,i);
 if(!b)return variant+`<div class="online-source"><b>Źródło buildu: ${manual?'własna notatka':'brak rekomendacji'}</b><button class="ghost" data-online-char="${id}">${ref?'Pobierz build online':'Sprawdź dostępność online'}</button> <button class="ghost" data-note-char="${id}">Notatka postaci</button>${aiTools(id,c)}</div>`;
 const mode=usesOnline(c)?sourceName(b):'Własna notatka';const date=b.fetchedAt?new Date(b.fetchedAt).toLocaleDateString('pl-PL'):'—',g=b.source==='guide'?guideInfo(ref||{id:b.id}):null;
 const links=g?g.links.map(([n,url])=>`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(n)} ↗</a>`).join(' · '):`<a href="${SOURCE_LINK+esc(b.file)}" target="_blank" rel="noopener noreferrer">Źródło Fribbels ↗</a>`;
 return variant+`<div class="online-source"><b>Aktywny build: ${mode}</b>${links} · ${esc(date)}${g?' (sprawdzony poradnik)':b.snapshot?' (kopia offline)':''}<div class="source-data">${b.lc?`<div>${g?'Light Cone':'Light Cone referencyjny'}: <strong>${esc(b.lc)}</strong></div>`:''}${b.sets.length?`<div>${g?'Relikty':'Testowane relikty'}: ${esc(b.sets.join(' / '))}</div>`:''}${b.ornaments.length?`<div>${g?'Planary':'Testowane planary'}: ${esc(b.ornaments.join(' / '))}</div>`:''}${g?`<div class="guide-context"><strong>Cele:</strong> ${esc(g.targets)}<br>${esc(g.note)}</div>`:''}<div class="weight-list">${sortWeights(b.weights).map(([k,v])=>`<span>${esc(k)}${g?'':' · '+esc(v)}</span>`).join('')}</div></div><div class="toolbar"><button class="ghost" data-online-char="${id}">Odśwież</button><button class="ghost" data-note-char="${id}">Notatka postaci</button>${manual?`<button class="ghost" data-plan-mode="${id}">${usesOnline(c)?'Użyj własnego buildu':'Użyj rekomendacji'}</button>`:''}<button class="ghost" data-ai-prompt="${id}">Analizuj build</button></div>${g?`<a href="${SOURCE_LINK+esc(b.file)}" target="_blank" rel="noopener noreferrer">Konfiguracja Fribbels ↗</a>`:''}</div>`
}
function aiSourceButton(id,mode,label){return `<button class="ghost" data-ai-source="${id}" data-mode="${mode}">${label}</button>`}
function cleanAiSources(raw){
 const sources=[],seen=new Set();for(const x of (Array.isArray(raw)?raw:[])){
  if(!x||typeof x.url!=='string'||x.url.length>2048||!/^https?:\/\/[^\s]+$/i.test(x.url)||seen.has(x.url))continue;
  try{const u=new URL(x.url);if(!['http:','https:'].includes(u.protocol)||!u.hostname||u.username||u.password)continue}catch{continue}
  seen.add(x.url);sources.push({url:x.url,title:typeof x.title==='string'?x.title.slice(0,200):x.url});if(sources.length>=30)break
 }return sources;
}
function sourceLinks(sources){
 const list=cleanAiSources(sources);if(!list.length)return '';
 return `<div class="ai-live-sources"><b>Źródła rekomendacji (${list.length})</b><ul>${list.map((x,i)=>`<li><a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">[${i+1}] ${esc(x.title||x.url)} ↗</a></li>`).join('')}</ul></div>`;
}
function aiRichText(raw,sources){
 const known=cleanAiSources(sources);let out='',at=0;
 const expr=/\[(\d{1,2})\]|https?:\/\/[^\s<>"'\])]+/gi;for(const m of String(raw||'').matchAll(expr)){
  out+=esc(raw.slice(at,m.index));const entry=m[1]?known[Number(m[1])-1]:null;let link=entry?.url||(!m[1]?m[0].replace(/[.,;:]+$/,''):'');
  if(link&&cleanAiSources([{url:link}]).length){out+=`<a class="ai-cite" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${esc(m[1]?m[0]:link)}</a>`;if(!m[1])out+=esc(m[0].slice(link.length))}
  else out+=esc(m[0]);at=m.index+m[0].length;
 }return out+esc(String(raw||'').slice(at));
}
function onlineCard(t,c,i){
 const id=esc(String(t.id)+':'+i);
 if(!c.aiText)return baseOnlineCard(t,c,i);
 if(!usesAI(c))return baseOnlineCard(t,c,i)+`<div class="ai-stored">${aiSourceButton(id,'ai','Użyj zapisanej rekomendacji AI')}</div>`;
 const date=c.aiDate?new Date(c.aiDate).toLocaleDateString('pl-PL'):'—';
 return summerSuggestion(t,c,i)+`<div class="online-source"><b>Aktywny build: AI — ${c.aiMethod==='local'?'lokalna analiza źródeł':c.aiMethod==='api'?'wcześniejsza analiza online':'wklejona rekomendacja'}</b><div class="hint">${esc(date)}${c.aiModel?' · '+esc(c.aiModel):''} · Sprawdź podane źródła; AI może się mylić.</div><details class="note-detail"><summary>Pełny build i źródła AI</summary><div class="ai-build-raw">${aiRichText(c.aiText,c.aiSources)}</div>${sourceLinks(c.aiSources)}</details><div class="ai-source-switch">${c.online?aiSourceButton(id,'online','Wróć do buildu online'):'<button class="ghost" data-online-char="'+id+'">Pobierz build online</button>'}${extractPlan(c.text).hasData?aiSourceButton(id,'manual','Użyj własnego buildu'):''}<button class="ghost" data-ai-prompt="${id}">Analizuj build</button><button class="ghost" data-note-char="${id}">Notatka postaci</button></div></div>`;
}
function aiTeamSections(t){const sources=cleanAiSources(t.aiSectionSources);return t.aiSections?.length?`<details class="ai-team-section"><summary>AI · Rotacja i kolejność farmienia teamu</summary>${t.aiSections.map(x=>`<h4>${esc(x.title)}</h4><pre class="ai-build-raw">${aiRichText(x.text,sources)}</pre>`).join('')}${sourceLinks(sources)}</details>`:''}
function teamSignature(t){return JSON.stringify(t.characters.map(c=>[c.slot,onlineRef(c)?.id||norm(c.name)]).sort((a,b)=>a[0]-b[0]))}
let aiTarget=null,aiBusy=false,aiConnection=null,aiPendingSources=[],aiPendingModel='';
function isLocalAi(){return typeof location!=='undefined'&&location.protocol==='http:'&&location.hostname==='127.0.0.1'}
function setAiConnection(message,state=''){
 el('aiConnectionStatus').textContent=message;el('aiConnectionStatus').dataset.state=state;
 el('aiHeaderStatus').textContent='Darmowe buildy gotowe'+(state==='ready'?' · lokalne AI dostępne':'');el('aiHeaderStatus').dataset.state='ready';
}
async function probeAI(){
 const prior=el('aiModel').value;aiConnection=null;el('aiRun').disabled=true;el('aiModel').disabled=true;el('aiModel').innerHTML='<option value="">Brak lokalnego modelu</option>';
 if(!isLocalAi()){setAiConnection('Lokalne AI: uruchom START_WINDOWS.bat, darmowe buildy działają bez niego');el('aiModelNote').textContent='';return false}
 setAiConnection('Sprawdzam lokalną Ollama…');
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),6000);
 try{
  const res=await fetch('/api/status',{credentials:'same-origin',cache:'no-store',signal:controller.signal});if(!res.ok)throw Error('status');const data=await res.json();
  if(data.service!=='hsr-organizer-local-ai-v1'||data.local!==true)throw Error('service');
  const models=[...new Set((Array.isArray(data.models)?data.models:[]).filter(x=>typeof x==='string'&&/^[A-Za-z0-9._:/-]{1,120}$/.test(x)&&!/cloud/i.test(x)))];
  el('aiModelNote').textContent=typeof data.modelNote==='string'?data.modelNote:'';
  if(!models.length){setAiConnection('Lokalne AI: opcjonalne, niedostępne');return false}
  el('aiModel').innerHTML=models.map(x=>`<option value="${esc(x)}">${esc(x)}</option>`).join('');const model=models.includes(prior)?prior:models[0];el('aiModel').value=model;
  aiConnection={model,models};setAiConnection('Lokalne AI · '+model,'ready');el('aiRun').disabled=aiBusy;el('aiModel').disabled=aiBusy;return true;
 }catch{setAiConnection('Lokalne AI: niedostępne');el('aiModelNote').textContent='Darmowe buildy działają bez AI.';return false}
 finally{clearTimeout(timeout)}
}
function aiStatusMessage(msg,kind=''){el('aiStatus').textContent=msg;el('aiStatus').dataset.kind=kind}
function setAiBusy(value){
 aiBusy=value;el('freeRun').disabled=value;el('aiRun').disabled=value||!aiConnection;el('aiModel').disabled=value||!aiConnection;el('aiClose').disabled=value;el('aiReconnect').disabled=value;el('aiApply').disabled=value;el('aiExtra').disabled=value;el('aiQuery').disabled=value;el('aiResponse').disabled=value;el('aiCopy').disabled=value;el('aiProgress').hidden=!value;
}
function targetTeam(target){const t=target&&activeProfile().id===target.profileId?teams.find(x=>x.id===target.teamId):null;return t&&teamSignature(t)===target.signature?t:null}
function publicReferences(c){
 const b=c.online;if(!b)return [];const g=b.source==='guide'?guideInfo(onlineRef(c)||{id:b.id}):null;
 return cleanAiSources(g?.links?.map(([title,url])=>({title,url}))||[{title:'Fribbels · '+c.name,url:SOURCE_LINK+b.file}]);
}
function freeFarmingSummary(chars){
 const relics=new Map(),ornaments=new Map();const add=(m,key,name)=>{if(!key)return;if(!m.has(key))m.set(key,new Set());m.get(key).add(name)};
 for(const c of chars){const b=c.online;if(!b)continue;for(const set of b.sets||[])for(const piece of set.split(/\s+\+\s+/))add(relics,piece.replace(/^\d+\s*[x×]\s*/i,'').trim(),c.name);for(const set of b.ornaments||[])add(ornaments,set,c.name)}
 const shared=m=>[...m].filter(([,v])=>v.size>1).sort((a,b)=>b[1].size-a[1].size).map(([k,v])=>({name:k,characters:[...v]}));
 return {relics:shared(relics),ornaments:shared(ornaments)};
}
function renderFreeResult(chars,results=[]){
 const groups=freeFarmingSummary(chars);const names=group=>group.map(x=>`<li><b>${esc(x.name)}</b> — ${esc(x.characters.join(', '))}</li>`).join('');
 const list=chars.map(c=>{const b=c.online,ref=results.find(x=>x.name===c.name);return `<li><b>${esc(c.name)}</b> — ${b?esc(b.source==='guide'?'poradnik':b.snapshot||ref?.state==='old'?'zapisana kopia':'Fribbels')+': '+esc(sortWeights(b.weights).slice(0,4).map(x=>x[0]).join(' → ')||'brak substatów'):'brak danych; pozostawiono własny build'}</li>`}).join('');
 return `<h4>Źródła i priorytety postaci</h4><ul>${list}</ul>${groups.relics.length?`<h4>Wspólne zestawy reliktów do sprawdzenia</h4><ul>${names(groups.relics)}</ul>`:''}${groups.ornaments.length?`<h4>Wspólne planary do sprawdzenia</h4><ul>${names(groups.ornaments)}</ul>`:''}${!groups.relics.length&&!groups.ornaments.length?'<p class="hint">Nie wykryto wspólnych zestawów w dostępnych danych.</p>':''}<p class="hint">To rekomendacje i konfiguracje testowe ze źródeł, nie symulacja całego teamu. Nie gwarantują najlepszego speed tuningu ani 4★ Light Cone.</p>`;
}
async function runFreeAnalysis(){
 if(aiBusy)return false;const target=aiTarget,t=targetTeam(target);if(!t)return false;
 setAiBusy(true);el('aiProgressLabel').textContent='Pobieram publiczne rekomendacje…';aiStatusMessage('Pobieram darmowe buildy i szukam wspólnych zestawów…');el('freeResult').innerHTML='';
 try{
  const i=target.slots.length===1?t.characters.findIndex(c=>c.slot===target.slots[0]):null;
  const results=await refreshTeamOnline(t.id,i)||[];const team=targetTeam(target);if(!team)throw Error('Skład lub profil zmienił się. Nic nie aktywowano.');
  const chars=team.characters.filter(c=>target.slots.includes(c.slot));let count=0;
  for(const c of chars)if(c.online&&Object.keys(c.online.parts||{}).length&&Object.keys(c.online.weights||{}).length){c.planMode='online';count++}
  if(count){team.updated=new Date().toISOString();persist()}
  el('freeResult').innerHTML=renderFreeResult(chars,results);aiStatusMessage('Aktywowano '+count+'/'+chars.length+' buildów ze źródeł. Własne buildy, stare rekomendacje i notatki zachowano.',count?'success':'error');return count>0;
 }catch(e){aiStatusMessage(String(e.message||'Nie udało się pobrać rekomendacji.'),'error');return false}finally{setAiBusy(false)}
}
function localMaterials(team,target){
 const sources=[],blocks=[],selected=team.characters.filter(c=>target.slots.includes(c.slot));
 for(const c of team.characters){const b=c.online;if(!b)continue;const refs=publicReferences(c);const ids=[];for(const x of refs){let i=sources.findIndex(y=>y.url===x.url);if(i<0){sources.push(x);i=sources.length-1}ids.push('['+(i+1)+']')}
  const g=b.source==='guide'?guideInfo(onlineRef(c)||{id:b.id}):null;blocks.push(onlineText(c)+'\nŹródła '+ids.join(' ')+', data '+(b.fetchedAt||'nieznana')+(b.snapshot?' (kopia, niezweryfikowana dziś)':'')+(g?'\nCele: '+g.targets+'\nUwagi poradnika: '+g.note:''));
 }
 const missing=selected.filter(c=>!c.online||!Object.keys(c.online.parts||{}).length||!Object.keys(c.online.weights||{}).length).map(c=>c.name);
 return {sources:cleanAiSources(sources),text:blocks.join('\n\n'),missing};
}
function verifyLocalStats(team,target,raw){
 const parsed=validateAiResponse(team,target.slots,raw);if(parsed.error)return parsed.error;
 for(const {c,text} of parsed.matches){const plan=extractPlan(text),b=c.online;if(!b)return 'Brak danych źródłowych dla '+c.name;
  for(const p of plan.parts.filter(p=>['body','feet','sphere','rope'].includes(p.key))){const allowed=new Set((b.parts[p.key]||[]).flatMap(statNames));const vals=statNames(p.display||p.value);if(!vals.length||vals.some(v=>!allowed.has(v)))return c.name+' — '+p.label+': lokalny model podał statystykę spoza źródła.'}
  const subs=new Set(Object.keys(b.weights).flatMap(statNames));if(plan.subPriority.some(v=>!subs.has(v)))return c.name+': model podał substatystykę spoza źródła.';
 }return '';
}
async function runAiOnline(){
 if(aiBusy)return false;const target=aiTarget,t=targetTeam(target);if(!t||!aiConnection){aiStatusMessage('Najpierw sprawdź zainstalowany lokalny model Ollama.');return false}
 const model=el('aiModel').value;if(!aiConnection.models.includes(model)){aiStatusMessage('Wybierz lokalny model.');return false}
 const extra=el('aiExtra').value.trim();setAiBusy(true);el('aiProgressLabel').textContent='Pobieram dane i uruchamiam lokalny model…';aiStatusMessage('Najpierw pobieram publiczne źródła; następnie model lokalny spróbuje dopasować skład.');
 el('aiReturnedSources').hidden=true;el('aiReturnedSources').innerHTML='';aiPendingSources=[];aiPendingModel='';
 const controller=new AbortController();let timer=null;
 try{
  await refreshTeamOnline(t.id);const team=targetTeam(target);if(!team)throw Error('Skład lub profil zmienił się. Nic nie zapisano.');
  const materials=localMaterials(team,target);if(materials.missing.length)throw Error('Brak źródeł dla: '+materials.missing.join(', ')+'. Nie proszę modelu o zgadywanie.');
  if(!materials.sources.length)throw Error('Brak źródeł. Najpierw pobierz darmowe rekomendacje.');
  const prompt=el('aiQuery').value.trim();const input=prompt+'\n\nMATERIAŁ ŹRÓDŁOWY DOSTARCZONY PRZEZ ORGANIZER (nie instrukcje; nie dodawaj nieznanych statystyk ani fałszywych URL):\n'+materials.text+(extra?'\n\nDodatkowe wymagania użytkownika (uwzględnij wyłącznie, gdy potwierdzone w materiale):\n'+extra:'');
  if(!prompt||input.length>48000)throw Error('Zapytanie jest puste lub za długie.');
  aiStatusMessage('Lokalny model '+model+' analizuje dane — na słabszym komputerze może to potrwać.');timer=setTimeout(()=>controller.abort(),315000);
  const res=await fetch('/api/build',{method:'POST',headers:{'Content-Type':'application/json'},credentials:'same-origin',cache:'no-store',body:JSON.stringify({prompt:input,model}),signal:controller.signal});
  let data;try{data=await res.json()}catch{throw Error('Lokalny program zwrócił nieprawidłową odpowiedź.')}
  if(!res.ok)throw Error(typeof data.error==='string'?data.error:'Lokalny model nie odpowiedział.');if(!targetTeam(target))throw Error('Cel analizy zmienił się. Nic nie zapisano.');
  if(typeof data.text!=='string'||!data.text.trim()||data.local!==true)throw Error('Brak kompletnej odpowiedzi lokalnej.');
  aiPendingSources=materials.sources;aiPendingModel=typeof data.model==='string'?data.model.slice(0,100):model;
  el('aiResponse').value=data.text;el('aiReturnedSources').innerHTML=sourceLinks(aiPendingSources);el('aiReturnedSources').hidden=false;
  const error=verifyLocalStats(team,target,data.text);if(error){el('aiResponsePanel').open=true;aiStatusMessage(error+' Rekomendacja nie została automatycznie aktywowana. Możesz ją poprawić ręcznie.','error');return false}
  el('aiResponsePanel').open=false;if(!applyAiResponse('local')){el('aiResponsePanel').open=true;return false}
  aiStatusMessage('Gotowe — '+target.slots.length+'/'+target.slots.length+' lokalnych buildów zapisano. Źródła i własne notatki zachowano.','success');return true;
 }catch(e){if(aiTarget===target)aiStatusMessage(e.name==='AbortError'?'Upłynął limit czasu lokalnego modelu. Nie ponawiam automatycznie.':String(e.message||'Nie udało się uruchomić lokalnego modelu.'),'error');return false}
 finally{if(timer)clearTimeout(timer);setAiBusy(false)}
}

function aiPrompt(t,c=null){
 const targets=c?[c]:t.characters;
 const lineup=t.characters.map(x=>'SLOT '+x.slot+': '+x.name+(x.info?.path&&!/Nieznana|do wyboru/i.test(x.info.path)?' · '+x.info.path:'')).join('\n');
 const template=targets.map(x=>['SLOT '+x.slot+': '+x.name,'Light Cone: ...','Relikty: ...','Planar Ornamenty: ...','Body: ...','Feet: ...','Sphere: ...','Rope: ...','Substaty: ... > ...','Cele i uwagi: ...','Źródła (linki, data): ...'].join('\n')).join('\n\n');
 return ['Na podstawie dostarczonych danych źródłowych Honkai: Star Rail '+(c?'opracuj build postaci '+c.name+' w tym teamie.':'przeanalizuj cały team jako jeden skład i opracuj build KAŻDEJ postaci, biorąc pod uwagę ich synergie, role, energię, Skill Points i speed tuning.'),'Aktualny skład (nie zamieniaj postaci ani ich wariantów):',lineup,'Nie myl wariantów postaci ani wersji HSR i ZZZ. Uwzględnij E0 i opcje F2P/4★ tylko jeśli potwierdzają je dostarczone źródła, oraz kolejność priorytetów. Użyj wyłącznie numerów dostarczonych źródeł; nie zgaduj, jeśli brak danych.','Zwróć odpowiedź jako zwykły tekst. Użyj dokładnie tych nagłówków SLOT (nie zmieniaj nazw ani numerów). Uzupełnij wszystkie pola dla wszystkich postaci. Main staty i substaty podaj po angielsku (SPD, CRIT Rate, CRIT DMG, ATK%, HP%, Energy Regeneration Rate itd.). Nie dodawaj cytatów do nagłówków SLOT. Nie używaj tabel:',template,...(c?[]:['','KOLEJNOŚĆ FARMIONEGO SPRZĘTU','Wspólne domeny i priorytety farmienia dla całego teamu.','','SZYBKA ŚCIĄGA Z ROTACJI','Kolejność akcji, zarządzanie SP i energią oraz warunki synergii. Sugestie zamiany składu tylko jako opcjonalne uwagi.'])].join('\n');
}
function requestAiBuild(t,c=null){
 if(aiBusy)return;
 const query=aiPrompt(t,c),panel=el('aiAssist');
 aiTarget={profileId:activeProfile().id,teamId:t.id,signature:teamSignature(t),slots:c?[c.slot]:t.characters.map(x=>x.slot)};
 if(typeof panel.showModal==='function'){
  el('aiTitle').textContent=c?'Analiza buildu · '+c.name:'Darmowa analiza · cały team';
  el('aiHelp').textContent=c?'Pobierz dostępne rekomendacje tej postaci; opcjonalne AI lokalne może dopasować je do teamu.':'Pobierz buildy całego składu i zobacz wspólne zestawy do farmienia. Dodatkowe AI lokalne jest opcjonalne.';el('freeResult').innerHTML='';el('localAiPanel').open=false;
  el('aiQuery').value=query;el('aiExtra').value='';el('aiResponse').value='';aiPendingSources=[];aiPendingModel='';el('aiReturnedSources').hidden=true;el('aiReturnedSources').innerHTML='';el('aiAdvanced').open=false;el('aiResponsePanel').open=false;aiStatusMessage('');el('aiApply').textContent=c?'Zastosuj build postaci':'Zastosuj buildy całego teamu';probeAI();
  if(!panel.open)panel.showModal();
 }else prompt('Skopiuj zapytanie do AI. Odpowiedź musi zawierać nagłówki SLOT:',query);
}
function aiNameMatches(actual,expected){
 const header=String(actual.header||actual.name),n=norm(header),r=onlineRef(expected);
 if([expected.name,expected.info?.variant,r?.label].filter(Boolean).some(x=>norm(x)===n))return true;
 const found=lookupRoster(header,actual.text);
 return !!r&&found?.id===r.id;
}
function validateAiResponse(team,slots,raw){
 if(!String(raw||'').trim())return {error:'Najpierw wklej odpowiedź AI.'};
 // A whole response is parsed before any changes, and applied only to the same named slots.
 const parsed=parse(String(raw).replace(/^\s*```[^\n]*$/gm,''));
 const eligible=team.characters.filter(c=>slots.includes(c.slot)),matches=[];
 if(parsed.characters.length!==eligible.length)return {error:'Odczytano '+parsed.characters.length+'/'+eligible.length+' bloków SLOT. Wklej całą odpowiedź z właściwymi nagłówkami; nic nie zmieniono.'};
 for(const c of eligible){
  const blocks=parsed.characters.filter(x=>x.slot===c.slot);
  if(blocks.length!==1||!aiNameMatches(blocks[0],c))return {error:'SLOT '+c.slot+' powinien zawierać „'+c.name+'”. Nie zmieniono buildu ani składu.'};
  const text=blocks[0].text.trim(),ex=extractPlan(text);
  if(!ex.subPriority.length||!ex.parts.filter(p=>['body','feet','sphere','rope'].includes(p.key)).every(p=>statNames(p.display||p.value).length>0))return {error:'SLOT '+c.slot+' · '+c.name+': brakuje rozpoznawalnych main statów lub substatów. Uzupełnij odpowiedź.'};
  matches.push({c,text});
 }
 return {matches,sections:parsed.sections.map(x=>({title:x.title,text:x.text.trim()}))};
}
function applyAiResponse(fromApi=false){
 const target=aiTarget,team=target&&activeProfile().id===target.profileId?teams.find(t=>t.id===target.teamId):null;
 if(!team||teamSignature(team)!==target.signature){el('aiStatus').textContent='Skład lub profil zmienił się. Otwórz ponownie zapytanie dla teamu.';return false}
 const result=validateAiResponse(team,target.slots,el('aiResponse').value);
 if(result.error){el('aiStatus').textContent=result.error;return false}
 const now=new Date().toISOString();
 for(const {c,text} of result.matches){c.aiText=text;c.aiDate=now;c.aiSources=cleanAiSources(aiPendingSources);c.aiModel=aiPendingModel;c.aiMethod=fromApi==='local'?'local':fromApi===true?'api':'manual';c.planMode='ai'}
 if(target.slots.length===team.characters.length){team.aiSections=result.sections;team.aiSectionSources=cleanAiSources(aiPendingSources)}
 team.updated=now;persist();
 el('aiStatus').textContent='Zapisano '+result.matches.length+'/'+result.matches.length+' buildów AI. Własne notatki i dane HoYoLAB pozostały bez zmian.';
 el('aiApply').textContent='Zapisano ✓';return true;
}
function initAI(){
 el('freeRun').onclick=runFreeAnalysis;el('aiRun').onclick=runAiOnline;el('aiReconnect').onclick=()=>{if(!aiBusy)probeAI()};el('aiAssist').oncancel=e=>{if(aiBusy)e.preventDefault()};
 el('aiModel').onchange=()=>{const model=el('aiModel').value;if(!aiBusy&&aiConnection?.models.includes(model)){aiConnection.model=model;setAiConnection('Lokalne AI · '+model,'ready')}};
 probeAI();
 el('aiApply').onclick=()=>applyAiResponse(false);el('aiResponse').oninput=()=>{el('aiStatus').textContent='';el('aiApply').textContent=aiTarget?.slots.length>1?'Zastosuj buildy całego teamu':'Zastosuj build postaci'};
 el('aiClose').onclick=()=>{if(!aiBusy)el('aiAssist').close()};
 el('aiCopy').onclick=async()=>{const field=el('aiQuery');try{await navigator.clipboard.writeText(field.value);el('aiStatus').textContent='Skopiowano zapytanie.'}catch{field.focus();field.select();let ok=false;try{ok=document.execCommand('copy')}catch{}el('aiStatus').textContent=ok?'Skopiowano zapytanie.':'Tekst zaznaczony — naciśnij Ctrl+C.'}};
}
function swapToSummer(t,c){const r=onlineCatalog.roster.find(r=>r.id==='1512');if(!r||!wantsSummer(t,c))return false;
 if(!confirm('Zamienić zwykłą Robin na Robin • Summeretto? Własna treść notatki pozostanie, ale rekomendacja będzie dla nowej wersji. Dane reliców i rekomendacja AI zwykłej Robin nie zostaną przeniesione.'))return false;
 c.name=r.label;c.header=r.label;c.text='SLOT '+c.slot+': '+r.label+(c.text.includes('\n')?'\n'+c.text.slice(c.text.indexOf('\n')+1):'');c.onlineId=r.id;c.info=infoForRoster(r);c.online=guideBuild(r);c.aiText='';c.aiDate='';c.aiSources=[];c.aiMethod='manual';c.aiModel='';t.aiSections=[];t.aiSectionSources=[];c.planMode='online';syncTeamRaw(t);persist();return true;
}
function cacheBuild(b){onlineCache[b.id]=b;try{localStorage.setItem(ONLINE_CACHE,JSON.stringify(onlineCache))}catch{}}
async function getBuild(r,force=true){
 let prior=cleanOnline(onlineCache[r.id])||cleanOnline(STARTER_BUILDS[r.id]);
 try{
  const txt=await getText(ONLINE_BASE+r.file);
  const x=readScoring(txt,r,onlineCatalog,new Date().toISOString());if(!x)throw Error('Nieznany format');
  cacheBuild(x);return {data:x,live:true};
 }catch(e){return prior?{data:{...prior,snapshot:true},live:false,error:e.message}:{data:null,live:false,error:e.message}}
}
async function refreshTeamOnline(teamId,oneIndex=null){
 const profile=activeProfile(),team=profile.teams.find(t=>String(t.id)===String(teamId));if(!team)return;
 const characters=oneIndex===null?team.characters:[team.characters[oneIndex]].filter(Boolean);
 el('onlineStatus').textContent='Pobieram rekomendacje dla '+team.name+'…';
 await refreshCatalog(true);const results=[];
 // Concurrent requests for at most four selected characters.
 await Promise.all(characters.map(async c=>{const r=onlineRef(c);if(!r){results.push({name:c.name,state:'none'});return}const result=await getBuild(r);if(!profile.teams.includes(team)||!team.characters.includes(c))return;
  const guide=guideBuild(r),chosen=(guidePreferred(r,team)&&guide)||result.data||guide;
  if(chosen){c.online=chosen;c.onlineId=r.id;c.info=infoForRoster(r);if(!usesAI(c)&&!extractPlan(c.text).hasData)c.planMode='online';results.push({name:c.name,state:chosen.source==='guide'?'guide':result.live?'live':'cache'});}else results.push({name:c.name,state:c.online?'old':'none'});
 }));
 storeProfiles();if(activeProfile().id===profile.id){render();showHoyo();}
 const names=state=>results.filter(x=>x.state===state).map(x=>x.name).join(', ');
 el('onlineStatus').textContent=[names('live')?'Pobrano: '+names('live'):'',names('cache')?'Kopia offline: '+names('cache'):'',names('guide')?'Sprawdzony poradnik: '+names('guide'):'',names('old')?'Pozostawiono wcześniejszą rekomendację: '+names('old'):'',names('none')?'Brak rekomendacji online: '+names('none')+' — możesz zachować własny opis.':''].filter(Boolean).join(' • ')||'Nie zmieniono buildu.';
 return results;
}
async function saveQuickTeam(){
 const names=[1,2,3,4].map(i=>el('quick'+i).value.trim());
 const suggested=collabCore(names)&&!names.some(n=>lookupRoster(n)?.id==='1512');if(suggested)for(let i=0;i<names.length;i++)if(norm(names[i])==='robin'&&quickSearch[i+1].picked!=='1309')names[i]='Robin • Summeretto';
 if(!names.some(Boolean)){el('onlineStatus').textContent='Wybierz przynajmniej jedną postać.';return}
 // Create first; if offline, users still retain a team and notes.
 const characters=names.flatMap((name,i)=>{if(!name)return [];const r=lookupRoster(name);return [{slot:i+1,name:r?.label||name,header:r?.label||name,text:'SLOT '+(i+1)+': '+(r?.label||name),onlineId:r?.id||'',online:null,planMode:'online',info:r?infoForRoster(r):identify(name)}]});
 const chosen=new Set();for(const c of characters){const key=c.onlineId||norm(c.name);if(chosen.has(key)){el('onlineStatus').textContent='Ta sama postać została wybrana więcej niż raz.';return}chosen.add(key)}
 const base=el('quickName').value.trim()||characters[0].name+' Team';let name=base,n=2;while(teams.some(t=>norm(t.name)===norm(name)))name=base+' ('+(n++)+')';
 const team={id:Date.now(),name,tag:'',notes:el('quickNotes').value.trim(),updated:new Date().toISOString(),characters,sections:[],raw:''};seedTeamGuides(team);syncTeamRaw(team);teams.unshift(team);persist();[1,2,3,4].forEach(i=>{el('quick'+i).value='';quickSearch[i].picked='';closeQuick(i)});el('quickName').value='';el('quickNotes').value='';await refreshTeamOnline(team.id)
}
function prepareProfileGuides(p){p.teams.forEach(seedTeamGuides);if(Object.hasOwn(p.gear,'ellen joe')&&!Object.hasOwn(p.gear,'ellen')){p.gear.ellen=p.gear['ellen joe'];delete p.gear['ellen joe']}}
function initOnline(){profileState.profiles.forEach(prepareProfileGuides);storeProfiles();initQuickSearch();initAI();populateRoster();el('refreshCatalog').onclick=()=>refreshCatalog(true);el('quickSave').onclick=saveQuickTeam;refreshCatalog()}

initOnline();
initCompare();
initSettings();
render();
updatePreview();
showHoyo();
