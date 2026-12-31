'use strict';
(()=>{
const KEY='a-torre-combate-v1',MAX=999999,MAX_SHEETS=300,MAX_FIGHTERS=80,MAX_ABILITIES=30;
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
function cleanState(x){
 if(!x||x.version!==1||!Array.isArray(x.sheets)||!Array.isArray(x.fighters)||x.sheets.length>MAX_SHEETS||x.fighters.length>MAX_FIGHTERS)throw Error('Formato de backup incompatível.');
 const sheets=x.sheets.map(cleanSheet),fighters=x.fighters.map(f=>{if(!f||!f.sheet||!Number.isInteger(f.hp))throw Error('Participante inválido.');const sheet=cleanSheet(f.sheet);return {id:string(f.id,100)||uid(),name:string(f.name,100)||sheet.name,sheet,hp:integer(f.hp,0,sheet.maxHp)}});
 if(new Set(sheets.map(s=>s.id)).size!==sheets.length||new Set(fighters.map(f=>f.id)).size!==fighters.length)throw Error('Identificadores duplicados.');
 return {version:1,sheets,fighters,encounterName:string(x.encounterName,100)};
}
const initial=()=>({version:1,sheets:[],fighters:[],encounterName:''});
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
 const actions=el('div','cb-actions');actions.append(button('+ Combate',()=>addFighter(s),'cb-primary'),button('Editar',()=>openSheet(s)),button('Excluir',()=>{if(confirm('Excluir a ficha de '+s.name+'? Participantes já adicionados ao encontro não serão alterados.'))save({...state,sheets:state.sheets.filter(x=>x.id!==s.id)},'Ficha excluída.')}));card.append(actions);host.append(card)}
}
function addFighter(s){
 if(state.fighters.length>=MAX_FIGHTERS){message('Limite de '+MAX_FIGHTERS+' participantes.',true);return}
 const names=new Set(state.fighters.map(f=>f.name));let name=s.name,n=2;while(names.has(name))name=s.name.slice(0,90)+' #'+n++;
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
 if(!state.fighters.length){const empty=el('div','cb-empty');empty.append(el('strong','','Nenhum participante'),el('span','','Adicione fichas da biblioteca para iniciar um encontro. Você pode incluir várias cópias da mesma criatura.'));host.append(empty);return}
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
 const foot=el('div','fighter-footer');foot.append(button('Restaurar HP',()=>changeHp(f.id,s.maxHp)),button('Remover',()=>{if(confirm('Remover '+f.name+' deste encontro?'))save({...state,fighters:state.fighters.filter(x=>x.id!==f.id)},'Participante removido.')}));card.append(foot);updateHp(card,f);host.append(card)}
}
function render(){renderLibrary();renderEncounter();$('encounter-name').value=state.encounterName}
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
$('clear-encounter').onclick=()=>{if(confirm('Encerrar o encontro e remover todos os participantes? As fichas da biblioteca serão preservadas.'))save({...state,fighters:[],encounterName:''},'Encontro encerrado.')};
$('export-data').onclick=()=>{const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=el('a');a.href=url;a.download='a-torre-combate-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('Backup solicitado.')};
$('import-data').onclick=()=>$('import-file').click();$('import-file').onchange=async()=>{const input=$('import-file');try{const f=input.files[0];if(!f)return;if(f.size>10000000)throw Error('Arquivo maior que 10 MB.');const next=cleanState(JSON.parse(await f.text()));if(confirm('Substituir as fichas e o encontro atuais pelo backup?')){if(save(next,'Backup importado.'))render()}}catch(e){message('Importação recusada: '+e.message,true)}finally{input.value=''}};
render();if(!storageOK)message('O armazenamento local está indisponível ou contém dados inválidos. Nenhum dado será sobrescrito.',true);
})();
