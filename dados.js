'use strict';
(()=>{
const SIDES=[2,3,4,6,8,10,12,20,100],MAX_LINES=20,MAX_DICE=100,MAX_MOD=9999,KEY='a-torre-dados-v1';
const $=id=>document.getElementById(id);
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const button=(t,fn,cls='',title='')=>{const n=el('button','cb-button '+cls,t);n.type='button';if(title){n.title=title;n.setAttribute('aria-label',title)}n.onclick=fn;return n};
const integer=(x,min,max)=>typeof x==='number'&&Number.isInteger(x)&&x>=min&&x<=max;
function validLine(l){return l&&SIDES.includes(l.sides)&&integer(l.count,1,MAX_DICE)&&integer(l.mod,-MAX_MOD,MAX_MOD)}
function randomDie(sides,source=globalThis.crypto){
 if(!source?.getRandomValues)throw Error('Gerador aleatório do navegador indisponível.');
 const cap=4294967296-(4294967296%sides),v=new Uint32Array(1);
 do{source.getRandomValues(v)}while(v[0]>=cap);
 return (v[0]%sides)+1;
}
const sum=a=>a.reduce((n,v)=>n+v,0);
function rollGroup(lines,die=randomDie){
 if(!Array.isArray(lines)||!lines.length||lines.length>MAX_LINES||!lines.every(validLine))throw Error('Confira a quantidade, o tipo e o modificador dos dados.');
 const groups=lines.map(l=>{const values=Array.from({length:l.count},()=>die(l.sides));if(!values.every(v=>integer(v,1,l.sides)))throw Error('Resultado inválido.');return {...l,values,subtotal:sum(values)+l.mod}});
 return {groups,total:sum(groups.map(g=>g.subtotal)),time:new Date().toISOString()};
}
const expr=l=>l.count+'d'+l.sides+(l.mod>0?' + '+l.mod:l.mod<0?' − '+Math.abs(l.mod):'');
let lines=[{count:1,sides:20,mod:0}],history=[],last=null;
let persistent=true;try{const raw=localStorage.getItem(KEY);if(raw){const saved=JSON.parse(raw);if(Array.isArray(saved)&&saved.length&&saved.length<=MAX_LINES&&saved.every(validLine))lines=saved;}}catch{persistent=false}
function status(t,error=false){$('dice-status').textContent=t;$('dice-status').classList.toggle('error',error)}
function persist(){try{localStorage.setItem(KEY,JSON.stringify(lines));persistent=true}catch{persistent=false;status('As configurações não puderam ser salvas neste navegador.',true)}}
function field(name,input){const l=el('label','',name);l.append(input);return l}
function numeric(value,min,max){const n=el('input');n.type='number';n.min=String(min);n.max=String(max);n.step='1';n.required=true;n.value=String(value);return n}
function readRows(){
 const rows=[...$('dice-lines').children];const next=rows.map(row=>{const count=row.querySelector('.dice-count'),sides=row.querySelector('.dice-sides'),mod=row.querySelector('.dice-mod');for(const input of [count,sides,mod])if(!input.checkValidity()||input.value===''){input.reportValidity();throw Error('Preencha todos os campos com valores válidos.')}return {count:Number(count.value),sides:Number(sides.value),mod:Number(mod.value)}});
 if(!next.every(validLine))throw Error('Confira os valores das linhas.');
 return next;
}
function sync(){lines=readRows();persist();return lines}
function renderLines(){
 const host=$('dice-lines');host.replaceChildren();lines.forEach((l,i)=>{
 const row=el('div','dice-line'),icon=el('span','dice-icon','⬡');icon.setAttribute('aria-hidden','true');
 const count=numeric(l.count,1,MAX_DICE),mod=numeric(l.mod,-MAX_MOD,MAX_MOD),sides=el('select');count.className='dice-count';mod.className='dice-mod';sides.className='dice-sides';
 for(const s of SIDES){const o=el('option','','d'+s);o.value=String(s);sides.append(o)}sides.value=String(l.sides);
 const single=button('Rolar',()=>run(i),'cb-primary','Rolar somente a linha '+(i+1));
 const remove=button('×',()=>{try{sync();if(lines.length===1)return;lines.splice(i,1);persist();renderLines()}catch(e){status(e.message,true)}},'dice-remove','Remover linha '+(i+1));remove.disabled=lines.length===1;
 for(const n of [count,mod,sides])n.addEventListener('change',()=>{try{sync();if(persistent)status('')}catch(e){status(e.message,true)}});
 row.append(icon,field('Qtd.',count),field('Dado',sides),field('Mod. (+/−)',mod),single,remove);host.append(row);
 });$('dice-add').disabled=lines.length>=MAX_LINES;
}
function renderResult(r){
 const host=$('dice-result');host.replaceChildren();
 const header=el('div','dice-result-top'),copy=el('div');copy.append(el('span','eyebrow','TOTAL DA ROLAGEM'),el('div','dice-expression',r.groups.map(expr).join(' + ')));header.append(copy,el('strong','dice-grand',String(r.total)));host.append(header);
 for(const g of r.groups){const section=el('div','dice-result-line'),head=el('div','dice-result-header');head.append(el('span','',expr(g)+(g.mod?' · dados: '+sum(g.values):'')),el('strong','',String(g.subtotal)));const faces=el('div','dice-faces');for(const v of g.values)faces.append(el('span','dice-face'+(v===g.sides?' max':v===1?' min':''),String(v)));section.append(head,faces);host.append(section)}
}
function renderHistory(){
 $('dice-history-count').textContent='('+history.length+')';$('dice-clear').disabled=!history.length;
 const host=$('dice-history-list');host.replaceChildren();if(!history.length){host.append(el('p','dice-hint','Nenhuma rolagem nesta sessão.'));return}
 for(const r of history){const a=el('article','dice-history-entry'),time=el('time','',new Date(r.time).toLocaleTimeString('pt-BR'));time.dateTime=r.time;
 const label=el('span','',r.groups.map(expr).join(' + ')+' = ');label.append(el('strong','',String(r.total)));a.append(time,label);
 a.append(button('Ver dados',()=>{last=r;renderResult(r);status('Resultado do histórico.')},'', 'Ver valores individuais desta rolagem'));host.append(a)}
}
function run(index=null){try{const current=sync(),selected=index===null?current:[current[index]],result=rollGroup(selected);last=result;history.unshift(result);history=history.slice(0,30);renderResult(result);renderHistory();if(persistent)status(index===null?'Todas as linhas foram roladas.':'Linha '+(index+1)+' rolada.')}catch(e){status(e.message,true)}}
$('dice-add').onclick=()=>{try{sync();if(lines.length>=MAX_LINES)return;lines.push({count:1,sides:6,mod:0});persist();renderLines()}catch(e){status(e.message,true)}};
$('dice-all').onclick=()=>run();
$('dice-clear').onclick=()=>{history=[];renderHistory();status('Histórico limpo. O último resultado permanece visível.')};
$('dice-toggle').onclick=()=>{const content=$('dice-content');content.hidden=!content.hidden;$('dice-toggle').setAttribute('aria-expanded',String(!content.hidden));$('dice-toggle').textContent=content.hidden?'Expandir':'Recolher'};
renderLines();renderHistory();if(!persistent)status('O armazenamento local não está disponível.',true);
})();
