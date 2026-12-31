'use strict';
(()=>{
const KEY='a-torre-combate-v1',MAX=999999,MAX_SHEETS=300,MAX_FIGHTERS=80,MAX_SAVED=300,MAX_ABILITIES=30;
const $=id=>document.getElementById(id);
const el=(tag,cls,txt)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(txt!==undefined)n.textContent=txt;return n};
const button=(txt,fn,cls='')=>{const n=el('button','cb-button '+cls,txt);n.type='button';n.addEventListener('click',fn);return n};
const uid=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
const string=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const integer=(v,min,max)=>{const n=Number(v);return Number.isFinite(n)?Math.max(min,Math.min(max,Math.trunc(n))):min};
const kinds=['Monstro','NPC','Guardião','Aliado','Outro'];
function cleanSheet(x){
 if(!x||typeof x!=='object'||!string(x.name,100)||!Number.isInteger(x.maxHp)||x.maxHp<1||x.maxHp>MAX)throw Error('Ficha inválida: nome e HP máximo são obrigatórios.');
 return {id:string(x.id,100)||uid(),name:string(x.name,100),kind:kinds.includes(x.kind)?x.kind:'Outro',maxHp:x.maxHp,defense:string(x.defense,60),attributes:string(x.attributes,4000),abilities:Array.isArray(x.abilities)?x.abilities.slice(0,MAX_ABILITIES).filter(a=>a&&typeof a==='object'&&(string(a.name,100)||string(a.description,1500))).map(a=>({name:string(a.name,100)||'Habilidade',description:string(a.description,1500)})):[],notes:string(x.notes,4000)};
}
function cleanFighter(f){
 if(!f||!f.sheet||!Number.isInteger(f.hp))throw Error('Participante inválido.');
 const sheet=cleanSheet(f.sheet);return {id:string(f.id,100)||uid(),name:string(f.name,100)||sheet.name,sheet,hp:integer(f.hp,0,sheet.maxHp)};
}
function cleanState(x){
 if(!x||x.version!==1||!Array.isArray(x.sheets)||!Array.isArray(x.fighters)||x.sheets.length>MAX_SHEETS||x.fighters.length>MAX_FIGHTERS)throw Error('Formato de backup incompatível.');
 const rawSaved=x.saved===undefined?[]:x.saved;
 if(!Array.isArray(rawSaved)||rawSaved.length>MAX_SAVED)throw Error('Participantes salvos inválidos.');
 const sheets=x.sheets.map(cleanSheet),fighters=x.fighters.map(cleanFighter),saved=rawSaved.map(f=>({...cleanFighter(f),lastEncounter:string(f.lastEncounter,100)||'Encontro sem nome',savedAt:string(f.savedAt,40)}));
 if(new Set(sheets.map(s=>s.id)).size!==sheets.length||new Set([...fighters,...saved].map(f=>f.id)).size!==fighters.length+saved.length)throw Error('Identificadores duplicados.');
 return {version:1,sheets,fighters,saved,encounterName:string(x.encounterName,100)};
}
const initial=()=>({version:1,sheets:[],fighters:[],saved:[],encounterName:''});
function parkParticipants(current,ids,now=new Date().toISOString()){
 const chosen=new Set(ids),moving=current.fighters.filter(f=>chosen.has(f.id));
 if(current.saved.length+moving.length>MAX_SAVED)throw Error('Limite de participantes salvos atingido. Exporte um backup e libere espaço na reserva antes de continuar.');
 const moved=moving.map(f=>({...f,lastEncounter:current.encounterName||'Encontro sem nome',savedAt:now}));
 return {...current,fighters:current.fighters.filter(f=>!chosen.has(f.id)),saved:[...moved,...current.saved]};
}
function resumeParticipants(current,ids){
 const chosen=new Set(ids),moving=current.saved.filter(f=>chosen.has(f.id));
 if(current.fighters.length+moving.length>MAX_FIGHTERS)throw Error('Limite de participantes no encontro atingido.');
 const names=new Set(current.fighters.map(f=>f.name));
 const fighters=moving.map(({lastEncounter,savedAt,...f})=>{let name=f.name,n=2;while(names.has(name))name=f.name.slice(0,90)+' #'+n++;names.add(name);return {...f,name}});
 return {...current,saved:current.saved.filter(f=>!chosen.has(f.id)),fighters:[...current.fighters,...fighters]};
}
function alterHp(f,delta){return {...f,hp:integer(f.hp+delta,0,f.sheet.maxHp)}}
let state=initial(),storageOK=true,editId=null;
try{const raw=localStorage.getItem(KEY);if(raw)state=cleanState(JSON.parse(raw))}catch(e){storageOK=false}
const message=(t,error=false)=>{const n=$('combat-status');n.textContent=t;n.classList.toggle('error',error)};
function save(next,notice='',refresh=true){
 try{if(storageOK)localStorage.setItem(KEY,JSON.stringify(next));else throw Error('Armazenamento indisponível.');}
 catch(e){message('Não foi possível salvar. Exporte seus dados; nenhuma alteração foi aplicada. '+e.message,true);return false}
 state=next;if(refresh)render();if(notice)message(notice);return true;
}
function renderLibrary(){
 const host=$('library-list'),q=$('sheet-search').value.trim().toLocaleLowerCase('pt-BR');host.replaceChildren();
 const rows=state.sheets.filter(s=>[s.name,s.kind,s.attributes].join(' ').toLocaleLowerCase('pt-BR').includes(q));
 if(!rows.length){const empty=el('div','cb-empty');empty.append(el('strong','',q?'Nenhum resultado':'Sua biblioteca está vazia'),el('span','',q?'Tente outro termo.':'Crie a primeira ficha de monstro ou NPC. Nenhum atributo oficial foi definido.'));host.append(empty);return}
 for(const s of rows){const card=el('article','library-item');card.append(el('span','fighter-type',s.kind),el('h3','',s.name),el('p','library-meta',s.maxHp+' HP'+(s.defense?' · Defesa '+s.defense:'')+' · '+s.abilities.length+' habilidades'));
 const actions=el('div','cb-actions');actions.append(button('+ Novo (HP cheio)',()=>addFighter(s),'cb-primary'),button('Editar',()=>openSheet(s)),button('Excluir',()=>{if(confirm('Excluir a ficha de '+s.name+'? Participantes já adicionados ao encontro não serão alterados.'))save({...state,sheets:state.sheets.filter(x=>x.id!==s.id)},'Ficha excluída.')}));const count=state.saved.filter(f=>f.sheet.id===s.id).length;if(count)actions.append(button('Retomar ('+count+')',()=>{const drawer=$('combat-saved');drawer.open=true;$('saved-search').value=s.name;renderSaved();drawer.scrollIntoView({block:'nearest'})}));card.append(actions);host.append(card)}
}
function addFighter(s){
 if(state.fighters.length>=MAX_FIGHTERS){message('Limite de '+MAX_FIGHTERS+' participantes.',true);return}
 const names=new Set([...state.fighters,...state.saved].map(f=>f.name));let name=s.name,n=2;while(names.has(name))name=s.name.slice(0,90)+' #'+n++;
 const f={id:uid(),name,sheet:JSON.parse(JSON.stringify(s)),hp:s.maxHp};save({...state,fighters:[...state.fighters,f]},name+' adicionado ao combate.');
}
function changeHp(id,delta){const f=state.fighters.find(x=>x.id===id);if(!f)return;const next=alterHp(f,delta);if(save({...state,fighters:state.fighters.map(x=>x.id===id?next:x)},next.name+': '+next.hp+' / '+next.sheet.maxHp+' HP.',false)){const c=[...$('encounter-list').querySelectorAll('.fighter')].find(n=>n.dataset.fighter===id);if(c)updateHp(c,next);else renderEncounter();renderSummary()}}
function updateHp(card,f){
 const max=f.sheet.maxHp,pct=f.hp/max*100;
 card.classList.toggle('defeated',f.hp===0);card.querySelector('.fighter-state').textContent=f.hp===0?'0 HP': 'Em combate';
 card.querySelector('.hp-number').textContent=f.hp+' / '+max;const track=card.querySelector('.hp-track');track.setAttribute('aria-valuenow',String(f.hp));const fill=card.querySelector('.hp-fill');fill.style.width=pct+'%';fill.classList.toggle('low',pct<=25);fill.classList.toggle('mid',pct>25&&pct<=50);
}
function renderSummary(){const host=$('encounter-summary');host.replaceChildren();for(const [n,label] of [[state.fighters.length,'participantes'],[state.fighters.filter(f=>f.hp>0).length,'com HP'],[state.fighters.filter(f=>f.hp===0).length,'com 0 HP']]){const t=el('span');t.append(el('strong','',String(n)),' '+label);host.append(t)}$('reset-hp').disabled=!state.fighters.length;$('clear-encounter').disabled=!state.fighters.length&&!state.encounterName}
function attribute(name,value){const a=el('div','attribute');a.append(el('span','',name),el('strong','',value));return a}
function renderEncounter(){
 const host=$('encounter-list'),opened=new Map([...host.querySelectorAll('.fighter')].map(c=>[c.dataset.fighter,!!c.querySelector('details')?.open]));host.replaceChildren();renderSummary();
 if(!state.fighters.length){const empty=el('div','cb-empty');empty.append(el('strong','','Nenhum participante'),el('span','','Recupere participantes salvos ou adicione novas fichas da biblioteca. Cada participante tem seu próprio HP.'));host.append(empty);return}
 for(const f of state.fighters){const s=f.sheet,card=el('article','fighter');card.dataset.fighter=f.id;const head=el('div','fighter-head'),title=el('div');title.append(el('span','fighter-type',s.kind),el('h3','',f.name));head.append(title,el('span','fighter-state'));card.append(head);
 const label=el('div','hp-label');label.append(el('span','','PONTOS DE VIDA'),el('strong','hp-number'));const track=el('div','hp-track');track.setAttribute('role','progressbar');track.setAttribute('aria-label','Vida de '+f.name);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(s.maxHp));track.append(el('div','hp-fill'));card.append(label,track);
 const tools=el('div','hp-tools'),amount=el('input');amount.type='number';amount.min='1';amount.max=String(MAX);amount.step='1';amount.value='5';amount.setAttribute('aria-label','Quantidade de dano ou cura para '+f.name);
 const apply=sign=>{if(!amount.checkValidity()||!amount.value||!Number.isInteger(Number(amount.value))){amount.reportValidity();message('Informe um valor inteiro positivo.',true);return}changeHp(f.id,sign*Number(amount.value))};
 tools.append(amount,button('− Dano',()=>apply(-1),'damage'),button('+ Cura',()=>apply(1),'heal'));card.append(tools);
 const quick=el('div','quick-hp');for(const n of [-10,-5,-1,1,5,10])quick.append(button((n>0?'+':'')+n,()=>changeHp(f.id,n),n<0?'damage':'heal'));card.append(quick);
 const grid=el('div','attribute-grid');if(s.defense)grid.append(attribute('Defesa / CA',s.defense));for(const line of s.attributes.split('\n').filter(x=>x.trim())){const i=line.indexOf(':');grid.append(attribute(i>=0?line.slice(0,i).trim():'Atributo',i>=0?line.slice(i+1).trim():line.trim()))}if(grid.childElementCount)card.append(grid);
 const d=el('details','fighter-details');d.open=opened.has(f.id)?opened.get(f.id):true;d.append(el('summary','','Habilidades e notas · '+s.abilities.length));
 if(!s.abilities.length)d.append(el('p','fighter-note','Nenhuma habilidade cadastrada.'));
 for(const a of s.abilities){const box=el('div','ability-card');box.append(el('strong','',a.name),el('p','',a.description));d.append(box)}if(s.notes){d.append(el('span','eyebrow','NOTAS DO MESTRE'),el('p','fighter-note',s.notes))}card.append(d);
 const foot=el('div','fighter-footer');foot.append(button('Restaurar HP',()=>changeHp(f.id,s.maxHp)),button('Guardar',()=>parkSaved([f.id])),button('Remover',()=>{if(confirm('Remover '+f.name+' definitivamente deste encontro, sem salvar seu HP?'))save({...state,fighters:state.fighters.filter(x=>x.id!==f.id)},'Participante removido.')}));card.append(foot);updateHp(card,f);host.append(card)}
}
function renderSaved(){
 const host=$('saved-list'),q=$('saved-search').value.trim().toLocaleLowerCase('pt-BR');host.replaceChildren();
 $('saved-count').textContent=String(state.saved.length);
 const rows=state.saved.filter(f=>[f.name,f.sheet.name,f.sheet.kind,f.lastEncounter].join(' ').toLocaleLowerCase('pt-BR').includes(q));
 const alive=rows.filter(f=>f.hp>0);
 $('resume-alive').disabled=!alive.length||state.fighters.length+alive.length>MAX_FIGHTERS;
 if(!rows.length){const empty=el('div','cb-empty');empty.append(el('strong','',q?'Nenhum resultado':'Nenhum participante salvo'),el('span','',q?'Tente outro termo.':'Encerre um encontro ou guarde um participante para recuperar sua vida depois.'));host.append(empty);return}
 for(const f of rows){
 const card=el('article','library-item saved-card'+(f.hp===0?' saved-zero':''));card.append(el('span','fighter-type',f.sheet.kind),el('h3','',f.name),el('p','library-meta','Último encontro: '+f.lastEncounter));
 const hp=el('div','hp-label');hp.append(el('span','','HP SALVO'),el('strong','hp-number',f.hp+' / '+f.sheet.maxHp));const track=el('div','hp-track');track.setAttribute('role','progressbar');track.setAttribute('aria-label','HP salvo de '+f.name);track.setAttribute('aria-valuemin','0');track.setAttribute('aria-valuemax',String(f.sheet.maxHp));track.setAttribute('aria-valuenow',String(f.hp));const pct=f.hp/f.sheet.maxHp*100,fill=el('div','hp-fill'+(pct<=25?' low':pct<=50?' mid':''));fill.style.width=pct+'%';track.append(fill);card.append(hp,track);
 const actions=el('div','cb-actions');const resume=button('Retomar',()=>{if(f.hp===0&&!confirm(f.name+' está com 0 HP. Retomar sem restaurar a vida?'))return;resumeSaved([f.id])},'cb-primary');resume.disabled=state.fighters.length>=MAX_FIGHTERS;actions.append(resume,button('Excluir',()=>{if(confirm('Excluir '+f.name+' dos participantes salvos? A ficha-base será preservada.'))save({...state,saved:state.saved.filter(x=>x.id!==f.id)},'Participante salvo excluído.')}));card.append(actions);host.append(card);
 }
}
function resumeSaved(ids){try{const next=resumeParticipants(state,ids);save(next,ids.length===1?'Participante recuperado com o HP salvo.':'Participantes recuperados com o HP salvo.')}catch(e){message(e.message,true)}}
function parkSaved(ids,end=false){try{const named={...state,encounterName:string($('encounter-name').value,100)};const next=parkParticipants(named,ids);if(end)next.encounterName='';if(save(next,end?'Encontro encerrado. O HP dos participantes foi salvo.':'Participante guardado com o HP atual.')){const drawer=$('combat-saved');drawer.open=true;$('saved-search').value='';renderSaved()}}catch(e){message(e.message,true)}}
function render(){renderLibrary();renderSaved();renderEncounter();$('encounter-name').value=state.encounterName}
function addAbility(a={name:'',description:''}){
 const host=$('ability-fields');if(host.childElementCount>=MAX_ABILITIES){$('sheet-error').textContent='Limite de '+MAX_ABILITIES+' habilidades.';return}
 const row=el('div','ability-edit'),l1=el('label','','Nome da habilidade'),name=el('input'),l2=el('label','','Efeito, dano, custo ou condição'),desc=el('textarea');
 name.maxLength=100;name.value=a.name;name.className='ability-name';name.placeholder='Ex.: Golpe pesado';desc.maxLength=1500;desc.value=a.description;desc.className='ability-description';desc.rows=2;l1.append(name);l2.append(desc);row.append(l1,l2,button('Remover habilidade',()=>row.remove()));host.append(row);
}
function openSheet(s){
 editId=s?.id||null;$('sheet-dialog-title').textContent=s?'Editar ficha':'Nova ficha';$('sheet-name').value=s?.name||'';$('sheet-kind').value=s?.kind||'Monstro';$('sheet-hp').value=s?.maxHp||10;$('sheet-defense').value=s?.defense||'';$('sheet-attributes').value=s?.attributes||'';$('sheet-notes').value=s?.notes||'';$('sheet-error').textContent='';$('ability-fields').replaceChildren();for(const a of s?.abilities||[])addAbility(a);$('sheet-dialog').showModal();$('sheet-name').focus()
}
$('new-sheet').onclick=()=>openSheet(null);$('sheet-search').oninput=renderLibrary;$('add-ability').onclick=()=>addAbility();for(const id of ['close-dialog','cancel-sheet'])$(id).onclick=()=>$('sheet-dialog').close();
$('sheet-form').onsubmit=e=>{e.preventDefault();try{
 const s=cleanSheet({id:editId||uid(),name:$('sheet-name').value,kind:$('sheet-kind').value,maxHp:Number($('sheet-hp').value),defense:$('sheet-defense').value,attributes:$('sheet-attributes').value,notes:$('sheet-notes').value,abilities:[...$('ability-fields').children].map(a=>({name:a.querySelector('.ability-name').value,description:a.querySelector('.ability-description').value}))});
 if(!editId&&state.sheets.length>=MAX_SHEETS)throw Error('Limite de fichas atingido.');
 const sheets=editId?state.sheets.map(x=>x.id===editId?s:x):[...state.sheets,s];if(save({...state,sheets},editId?'Ficha atualizada. Os participantes atuais mantêm suas fichas originais.':'Ficha criada.'))$('sheet-dialog').close();else $('sheet-error').textContent='Não foi possível salvar a ficha.';
 }catch(e){$('sheet-error').textContent=e.message}};
$('encounter-name').onchange=()=>{if(save({...state,encounterName:string($('encounter-name').value,100)},'Nome do encontro salvo.',false))renderSummary();else $('encounter-name').value=state.encounterName};
$('reset-hp').onclick=()=>{if(confirm('Restaurar a vida de todos os participantes?'))save({...state,fighters:state.fighters.map(f=>({...f,hp:f.sheet.maxHp}))},'HP restaurado.')};
$('clear-encounter').onclick=()=>{if(confirm('Encerrar o encontro e guardar todos os participantes com o HP atual?'))parkSaved(state.fighters.map(f=>f.id),true)};
$('saved-search').oninput=renderSaved;
$('resume-alive').onclick=()=>{const q=$('saved-search').value.trim().toLocaleLowerCase('pt-BR');const ids=state.saved.filter(f=>f.hp>0&&[f.name,f.sheet.name,f.sheet.kind,f.lastEncounter].join(' ').toLocaleLowerCase('pt-BR').includes(q)).map(f=>f.id);if(ids.length)resumeSaved(ids)};
$('saved-jump').addEventListener('click',()=>$('combat-saved').open=true);
if(location.hash==='#combat-saved')$('combat-saved').open=true;
window.addEventListener('hashchange',()=>{if(location.hash==='#combat-saved')$('combat-saved').open=true});
$('export-data').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='a-torre-combate-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Backup solicitado.')};
$('import-data').onclick=()=>$('import-file').click();$('import-file').onchange=async()=>{const input=$('import-file');try{const f=input.files[0];if(!f)return;if(f.size>10000000)throw Error('Arquivo maior que 10 MB.');const next=cleanState(JSON.parse(await f.text()));if(confirm('Substituir as fichas, o encontro e os participantes salvos atuais pelo backup?')){if(save(next,'Backup importado.'))render()}}catch(e){message('Importação recusada: '+e.message,true)}finally{input.value=''}};
render();if(!storageOK)message('O armazenamento local está indisponível ou contém dados inválidos. Nenhum dado será sobrescrito.',true);
})();
