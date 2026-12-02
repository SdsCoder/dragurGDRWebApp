const {chromium}=require('playwright');
/* Batteria di test della scheda Dralgûr. Si lancia con: sh tests/run.sh
   Apre l'app in un browser automatico, la usa come un giocatore e controlla valori, impaginazione ed errori. */
const path=require('path'),fs=require('fs');
const OUT=process.argv[2]||path.join(__dirname,'out');fs.mkdirSync(OUT,{recursive:true});
const BASE=process.env.BASE||'http://localhost:8765';
const R=[];let cur='';
const ok=(c,msg,extra)=>{R.push({t:cur,ok:!!c,msg,extra});};
(async()=>{
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:800}});
const p=await ctx.newPage();
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error')errs.push('console: '+m.text())});
const E=(f,a)=>p.evaluate(f,a);
const inv=async(label)=>{const r=await E(()=>{const bad=[];
  if(!(S.vig>=0&&S.vig<=MAX.vig))bad.push(`vig ${S.vig}/${MAX.vig}`);
  if(!(S.spi>=0&&S.spi<=MAX.spi))bad.push(`spi ${S.spi}/${MAX.spi}`);
  STATN.forEach(n=>{const l=lvlOf(n),m=modOf(n);if(!(l>=0&&l<=18)||!Number.isFinite(m))bad.push(`${n} lvl ${l} mod ${m}`)});
  if(!(corpoE()>=0&&menteE()>=0))bad.push('difesa negativa');
  const t=document.body.innerText;if(/\bNaN\b|undefined|\[object/.test(t))bad.push('testo: '+(t.match(/.{0,30}(NaN|undefined|\[object).{0,30}/)||[''])[0]);
  if(document.documentElement.scrollWidth>innerWidth+1)bad.push('scroll orizzontale '+document.documentElement.scrollWidth);
  const n=actSrc().length;if(n&&$('cdbar').hidden)bad.push('barra effetti nascosta con '+n+' effetti');
  return bad});ok(!r.length&&!errs.length,`[${label}] invarianti`,[...r,...errs.splice(0)]);};
const click=sel=>E(s=>{const e=document.querySelector(s);if(!e)throw new Error('manca '+s);e.click()},sel);
const load=async name=>{await p.goto(BASE+'/index.html');await E(()=>localStorage.clear());await p.goto(BASE+'/index.html');await p.waitForTimeout(400);await p.click(`text=${name}`);await p.waitForTimeout(300);};

// 1. carica ogni personaggio e apri tutte le sezioni
for(const ch of ['Nefastor','Dûrgrim','Morkalia','Xylïa']){cur='Personaggio '+ch;await load(ch);
  for(const sec of ['sec-spells','sec-stats','sec-def','inv-sec','pp-sec']){await E(s=>{const sct=document.getElementById(s);sct.hidden=false},sec)}
  await inv(ch+' sezioni aperte');
  const info=await E(()=>({vig:S.vig,mv:MAX.vig,spi:S.spi,ms:MAX.spi,cls:S.cfg.cls,race:S.cfg.race,items:S.items.length,spells:S.cfg.spells.length}));ok(info.mv>0,`${ch}: ${JSON.stringify(info)}`);
}

// 2. Dûrgrim (non anziano): combinazioni effetti
cur='Combinazioni effetti';await load('Dûrgrim');
const base=await E(()=>({F:lvlOf('Forza'),T:lvlOf('Tenacia'),corpo:corpoE(),arm:armE('torso'),mv:MAX.vig,ms:MAX.spi}));
await E(()=>{S.items.push(
 {id:'pF',name:'Pozione di forza',kind:'pot',bon:[{t:'lvl:Forza',v:2}],dur:2,w:0.5},
 {id:'pM',name:'Pozione maledetta',kind:'pot',bon:[{t:'corpo',v:-1},{t:'hv',v:3}],dur:null,w:0.5},
 {id:'pV',name:'Elisir fiacco',kind:'pot',bon:[{t:'vig',v:-3}],dur:null,w:0.5},
 {id:'aR',name:'Anello maledetto',kind:'equip',worn:false,bon:[{t:'lvl:Forza',v:-1},{t:'arm:torso',v:1}],w:0});
 S.items.forEach(normItem);render()});
// condizione via UI
await click('#cd-add');await p.fill('#cd-name','Febbre');await E(()=>{$('cd-addeff').click();const r=$('cd-eff').firstElementChild;r.querySelector('select').value='Tenacia';r.dataset.v=-2;r.querySelector('output').textContent='−2'});
await E(()=>$('condform').requestSubmit());await p.waitForTimeout(100);
ok(await E(()=>S.cond.length===1&&S.cond[0].eff[0].n==='Tenacia'&&S.cond[0].eff[0].v===-2),'condizione creata da dialogo');
await inv('dopo condizione');
for(const id of ['pF','pM','pV']){await click(`[data-id="${id}"]`);await click('#ia-use');}
await click('[data-id="aR"]');await click('#ia-wear');await E(()=>closeDlg($('itemact')));
const st=await E(()=>({F:lvlOf('Forza'),T:lvlOf('Tenacia'),corpo:corpoE(),arm:armE('torso'),mv:MAX.vig,vig:S.vig,fx:S.fx.map(f=>[f.name,f.r]),src:actSrc().length,grp:cdStats().map(g=>g.n)}));
ok(st.F===base.F+2-1,`Forza ${base.F} +2 pozione −1 anello = ${st.F}`);
ok(st.T===Math.max(0,base.T-2),`Tenacia ${base.T} −2 febbre = ${st.T}`);
ok(st.arm===base.arm+1,`Armatura torso ${base.arm} +1 = ${st.arm}`);
ok(st.mv===base.mv-3,`Vigore max ${base.mv} −3 = ${st.mv}, Vigore attuale ${st.vig}`);
ok(st.src===5,`fonti nella barra: ${st.src} (attese 5) gruppi ${st.grp}`);
ok(JSON.stringify(st.fx)==JSON.stringify([['Pozione di forza',2],['Pozione maledetta',null],['Elisir fiacco',null]]),'effetti attivi '+JSON.stringify(st.fx));
await inv('tutti attivi');
// danni sul torso: verifica calcolo
const dm=await E(()=>{const v0=S.vig,exp=Math.max(0,10-armE('torso')-corpoE()-(S.stone.v||0));tapZone(document.querySelector('.zp[data-k="torso"]'));setZp(10);$('zp-go').click();return {v0,v1:S.vig,exp}});
ok(dm.v0-dm.v1===dm.exp,`danno 10 al torso: tolti ${dm.v0-dm.v1}, attesi ${dm.exp}`);
await inv('dopo danno');
// fine round x2 → scade pozione forza
await click('#hud-fx-r');ok(await E(()=>S.fx.find(f=>f.name==='Pozione di forza').r===1),'fine round: 2→1');
await click('#hud-fx-r');ok(await E(()=>!S.fx.some(f=>f.name==='Pozione di forza')&&S.fx.length===2),'fine round: pozione forza scaduta, scena intatte');
ok(await E(()=>lvlOf('Forza'))===base.F-1,'Forza torna a base −1 (anello)');
await inv('dopo fine round');
// fine scena dalla barra
await E(()=>{ui.cdMore=true;ui.cdTip=null;renderConds()});
const hasScene=await E(()=>!!document.querySelector('[data-cdscene]'));ok(hasScene,'pulsante Fine scena presente');
await click('[data-cdscene]');
const af=await E(()=>({fx:S.fx.length,corpo:corpoE(),mv:MAX.vig,vig:S.vig}));
ok(af.fx===0&&af.mv===base.mv,`fine scena: effetti ${af.fx}, Vigore max ${af.mv}`);
ok(true,`NOTA Vigore attuale dopo fine Elisir fiacco: ${af.vig}/${af.mv} (resta abbassato, non torna su da solo)`);
await inv('dopo fine scena');
// undo x3 ripristina effetti scena
await click('#undo');ok(await E(()=>S.fx.length===2),'annulla Fine scena: effetti tornano');
await click('#redo');ok(await E(()=>S.fx.length===0),'ripeti Fine scena');
// togli anello dalla barra
await E(()=>{ui.cdMore=true;renderConds()});await click('[data-cdoff="aR"]');
ok(await E(()=>!S.items.find(i=>i.id==='aR').worn&&lvlOf('Forza')===lvlBase('Forza')),'Togli anello dalla barra');
// modifica condizione dalla barra → dialogo
await E(()=>{ui.cdMore=true;renderConds()});await click('[data-cded]');ok(await E(()=>$('conddlg').open),'Modifica condizione apre il dialogo');
await click('#cd-del');await click('#cd-del');ok(await E(()=>S.cond.length===0),'condizione rimossa (doppio tocco)');
await inv('pulito');
ok(await E(()=>$('cdbar').hidden),'barra vuota nascosta');

// 3. ricarica: persistenza + migrazione r:0
cur='Persistenza';
await E(()=>{act(()=>{S.fx.push({id:'x1',name:'Vecchia pozione',bon:[{t:'mente',v:-1}],r:0});S.items.find(i=>i.id==='aR').worn=true})});
await p.reload();await p.waitForTimeout(400);
const pr=await E(()=>({fx:S.fx.map(f=>[f.name,f.r]),worn:S.items.find(i=>i.id==='aR').worn,bar:!$('cdbar').hidden}));
ok(pr.fx.length===1&&pr.fx[0][1]===null,'migrazione r:0 → fine scena '+JSON.stringify(pr.fx));
ok(pr.worn&&pr.bar,'dopo ricarica: anello indossato e barra visibile');
await inv('dopo ricarica');

// 4. oggetti: rimuovere oggetto indossato, modificare bonus da indossato
cur='Oggetti';
await click('[data-id="aR"]');await click('#ia-del');await click('#ia-del');ok(await E(()=>!S.items.some(i=>i.id==='aR')&&!actSrc().some(s=>s.id==='aR')),'× su oggetto indossato: effetti spariscono');
await click('#undo');
// modifica via dialogo: cambia bonus
await E(()=>openItem('aR'));await E(()=>{$('ie-bon').innerHTML='';addBonRow('mente',2)});await E(()=>$('itemedit').requestSubmit());
ok(await E(()=>S.items.find(i=>i.id==='aR').bon[0].t==='mente'&&cdStats().some(g=>g.n==='Difesa')),'modifica bonus di oggetto indossato aggiorna la barra');
// creazione nuova pozione da dialogo
await click('#it-full');await p.fill('#ie-name','Pozione test');await E(()=>{setKind('pot');$('ie-bon').innerHTML='';addBonRow('lvl:Agilità',1);setDur(3)});await E(()=>$('itemedit').requestSubmit());
const np=await E(()=>S.items.find(i=>i.name==='Pozione test'));ok(np&&np.kind==='pot'&&np.dur===3,'pozione creata da dialogo '+JSON.stringify(np&&{k:np.kind,d:np.dur}));
await E(()=>{setKind?0:0});
// pozione nuova "fine scena" creata da dialogo
await click('#it-full');await p.fill('#ie-name','Pozione scena');await E(()=>{setKind('pot');$('ie-bon').innerHTML='';addBonRow('corpo',-1);setDur(0)});await E(()=>$('itemedit').requestSubmit());
const id2=await E(()=>S.items.find(i=>i.name==='Pozione scena').id);await click(`[data-id="${id2}"]`);await click('#ia-use');
ok(await E(()=>S.fx.find(f=>f.name==='Pozione scena').r===null),'pozione fine scena creata da dialogo → r null');
// peso
const w=await E(()=>{const w0=weight();act(()=>S.items.push(normItem({id:'heavy',name:'Incudine',w:99})));return {w0,w1:weight(),over:!$('w-over').hidden}});
ok(w.w1===w.w0+99&&w.over,'sovraccarico mostrato');
await inv('oggetti');

// 5. Nefastor (anziano): blocco caratteristiche fisiche
cur='Anziano';await load('Nefastor');
const n0=await E(()=>lvlOf('Forza'));
await E(()=>{act(()=>S.fx.push({id:'f1',name:'Pozione di forza',bon:[{t:'lvl:Forza',v:2}],r:3}))});
const n1=await E(()=>({F:lvlOf('Forza'),bar:cdStats().map(g=>g.n+cdArr(g)).join(',')}));
ok(n1.F===n0+2,`anziano: la pozione (oggetto) alza la Forza ${n0} → ${n1.F} (regola del master)`);
{const r=await E(()=>{const a=lvlOf('Forza');act(()=>S.cond.push({id:'ben',name:'Benedizione',eff:[{n:'Forza',v:3}],note:''}));const b=lvlOf('Forza');act(()=>S.cond.push({id:'fer',name:'Ferita',eff:[{n:'Forza',v:-1}],note:''}));const c=lvlOf('Forza');act(()=>{S.cond=S.cond.filter(x=>x.id!=='ben'&&x.id!=='fer')});return [a,b,c]});
 ok(r[1]===r[0]&&r[2]===r[0]-1,`anziano: condizione +3 senza effetto, malus −1 conta comunque ${JSON.stringify(r)}`)}
// spirito max scende con malus INT (Mago)
const sp=await E(()=>{const m0=MAX.spi;act(()=>S.cond.push({id:'c',name:'Nebbia',eff:[{n:'Intelletto',v:-6}],note:''}));return {m0,m1:MAX.spi,spi:S.spi}});
ok(sp.m1<sp.m0&&sp.spi<=sp.m1,`Spirito max ${sp.m0}→${sp.m1}, attuale ${sp.spi} riallineato`);
ok(await E(()=>!isArea(spellsOf().find(s=>s.name==='Sfinimento'))&&isArea(spellsOf().find(s=>s.name==='Palla di Fuoco'))),'Potenziamento: Area +2 m solo per incantesimi ad area');
await E(()=>{act(()=>{S.cfg.potExt=true;S.spi=MAX.spi});const sp=spellsOf().find(s=>s.name==='Sfinimento');ui.open=sp.id;ui.sel[sp.id]=0;ui.ext=[0,0,0,2];render()});
ok(await E(()=>ui.ext[3]===0&&document.querySelector('#ext [data-i="3"][data-d="1"]').disabled),'Sfinimento (bersaglio singolo): Area +2 m azzerata e bloccata');
await E(()=>{ui.open=null;render()});
await inv('anziano');
// lancio incantesimo
cur='Incantesimi';
const cast=await E(()=>{const sp=spellsOf().find(s=>s.levels.length&&s.levels[0].ps<=S.spi);if(!sp)return null;ui.open=sp.id;ui.sel[sp.id]=0;render();const b=S.spi;$('cast').click();if($('rolldlg').open)$('rl-ok').click();return {name:sp.name,b,a:S.spi,ps:sp.levels[0].ps}});
ok(cast&&cast.b-cast.a===cast.ps,'lancio: '+JSON.stringify(cast));
// Pelle di Pietra + fine round
const pp=await E(()=>{act(()=>{S.spi=MAX.spi});const sp=spellsOf().find(s=>/pelle di pietra/i.test(s.name));if(!sp)return 'assente';ui.open=sp.id;ui.sel[sp.id]=0;render();$('cast').click();return 'ok'});
if(pp==='ok'){ok(await E(()=>$('stonedlg').open&&S.spi===MAX.spi),'Pelle di Pietra: lo Spirito non si spende finché non scegli');await click('#st-me');await click('[data-r="2"]');await p.waitForTimeout(1100);const s1=await E(()=>({...S.stone,corpo:corpoE()}));ok(s1.v===1&&s1.r===2,'Pelle di Pietra +1 per 2 round '+JSON.stringify(s1));
 await click('#hud-fx-r');await click('#hud-fx-r');{const z=await E(()=>({st:S.stone,fx:S.fx.map(f=>[f.name,f.r])}));ok(z.st.v===0&&z.fx.length===1&&z.fx[0][1]===1,'dopo 2 Fine round: Pelle di Pietra finita, pozione 3→1 '+JSON.stringify(z));}}
else ok(false,'Pelle di Pietra non trovata');
await inv('incantesimi');
// riposo e dormire
cur='Riposo e Dormi';
await E(()=>act(()=>{S.vig=1;S.spi=0;S.fx.push({id:'z',name:'Scena',bon:[{t:'mente',v:1}],r:null})}));
await click('#rest');const r1=await E(()=>({vig:S.vig,spi:S.spi}));ok(r1.vig>=1,'riposo '+JSON.stringify(r1));
await click('#sleep');const r2=await E(()=>({vig:S.vig,spi:S.spi}));ok(r2.spi>=r1.spi,'dormito '+JSON.stringify(r2));
ok(await E(()=>{act(()=>{S.vig=3;S.spi=2;S.dtmv={Volontà:2}});$('rest').click();return S.vig===4&&S.spi===3&&S.dtmv.Volontà===2}),'riposo breve: +1 Vigore, +1 Spirito, DTM invariati (regolamento)');
ok(await E(()=>{$('sleep').click();return $('sleepdlg').open&&$('zz-ok').disabled}),'Dormi con DTM spesi: chiede il d4, Fatto attivo solo dopo il tiro');
await click('#zz-dice [data-z="1"]');await click('#zz-ok');await p.waitForTimeout(100);
ok(await E(()=>S.dtmv.Volontà===1&&/1d4 \(1\)/.test(S.log[0].t)&&!$('sleepdlg').open),'Dormi: d4 = 1, recuperato 1 DTM su Volontà');
ok(await p.evaluate(async()=>{act(()=>{S.dtmv={Volontà:2};S.vig=3});const v=S.vig;$('sleep').click();$('sleepdlg').close();await new Promise(r=>setTimeout(r,60));return S.vig===v&&S.dtmv.Volontà===2}),'Dormi chiuso senza Fatto: nulla cambia');
await E(()=>act(()=>{S.dtmv={}}));
ok(await E(()=>!$('reset')),'il vecchio Reset completo non esiste più');
await inv('riposo');
// borsa
cur='Borsa';const cu=await E(()=>{const c0=S.cu;document.querySelector('[data-coin="100"]').click();document.querySelector('[data-coin="-1"]').click();return [c0,S.cu]});ok(cu[1]===cu[0]+99,'borsa +1 oro −1 rame '+cu);
// backup export/import
cur='Backup';
await E(()=>$('bk-exp-no').click());await p.waitForTimeout(300);
const txt=await E(()=>$('bk-out').value);ok(txt&&txt.length>100,'export backup '+(txt||'').length+' caratteri');
const snap=await E(()=>JSON.stringify({c:S.cond,i:S.items.map(i=>i.name),cu:S.cu}));
await E(()=>act(()=>{S.cond=[];S.items=[];S.cu=0}));
await E(t=>{$('bk-in').value=t},txt);await E(()=>$('bk-imp').click());await E(()=>$('bk-imp').click());await p.waitForTimeout(300);
ok(await E(()=>JSON.stringify({c:S.cond,i:S.items.map(i=>i.name),cu:S.cu}))===snap,'import ripristina condizioni, oggetti, borsa');
await inv('backup');
// schermo stretto 320
cur='Schermo stretto';await p.setViewportSize({width:320,height:640});
await E(()=>{act(()=>{S.cond.push({id:'w',name:'Maledizione lunghissima del sangue nero',eff:STATN.map(n=>({n,v:-1})),note:''});S.items.push(normItem({id:'wl',name:'Amuleto dal nome molto lungo',kind:'equip',worn:true,bon:[{t:'arm:torso',v:-2},{t:'arm:bs',v:3},{t:'corpo',v:1}],w:0}))});ui.cdMore=true;renderConds()});
await p.waitForTimeout(100);
const tipBox=await E(()=>{const r=$('cdtip').getBoundingClientRect();return {l:r.left,r:r.right,w:innerWidth,h:r.height}});
ok(tipBox.l>=0&&tipBox.r<=tipBox.w,'dettaglio effetti dentro lo schermo a 320px '+JSON.stringify(tipBox));
await p.screenshot({path:OUT+'/narrow.png'});
await inv('320px');

// 10. inventario: gruppi, quantità, scheda azioni
cur='Inventario';await p.setViewportSize({width:390,height:844});await load('Nefastor');
const g0=await E(()=>({rows:S.items.map(i=>i.name+'×'+i.qty),grp:[...document.querySelectorAll('#items .it-g span')].map(x=>x.textContent)}));
ok(g0.rows.filter(r=>/Razione/.test(r)).length===1,'razioni uguali unite in una riga: '+g0.rows.join(', '));
const w0=await E(()=>weight());
await E(()=>act(()=>S.items.push(normItem({id:'q1',name:'Freccia',w:0.1,qty:1}),normItem({id:'q2',name:'freccia',w:0.1}))));await E(()=>act(()=>mergeItems()));
ok(await E(()=>S.items.filter(i=>/freccia/i.test(i.name)).length===1&&S.items.find(i=>/freccia/i.test(i.name)).qty===2),'nuovo oggetto identico si somma alla quantità');
const rz=await E(()=>S.items.find(i=>/Razione/.test(i.name)).id);
await click(`[data-id="${rz}"]`);ok(await E(()=>$('itemact').open),'tocco su oggetto apre la scheda azioni');
const q0=await E(()=>iaIt().qty);await click('#ia-qp');ok(await E(()=>iaIt().qty)===q0+1,'+ quantità');await click('#ia-qm');ok(await E(()=>iaIt().qty)===q0,'− quantità');
const wq=await E(()=>{const i=iaIt();return [weight(),i.w,i.qty]});ok(Math.abs(wq[0]-w0-0.2)<1e-9,'peso conta la quantità: '+JSON.stringify(wq));
await click('#ia-use');ok(await E(()=>iaIt()&&iaIt().qty)===q0-1,'Usa scala di 1 e la scheda resta aperta');
await click('#ia-eq');ok(await E(()=>iaIt().eq&&itGrp(iaIt())==='on'),'Metti addosso: passa nel gruppo Addosso');await click('#ia-eq');
ok(await E(()=>itGrp(iaIt())==='cons'),'Riponi: torna nei Consumabili');
await click('#ia-edit');ok(await E(()=>$('itemdlg').open&&!$('itemact').open),'Modifica apre il dialogo oggetto');await E(()=>closeDlg($('itemdlg')));
await click(`[data-id="${rz}"]`);await click('#ia-del');ok(await p.evaluate(rz=>S.items.some(i=>i.id===rz),rz),'Elimina al primo tocco non elimina');await click('#ia-del');
ok(await p.evaluate(rz=>!S.items.some(i=>i.id===rz)&&!$('itemact').open,rz),'Elimina al secondo tocco elimina tutta la riga');
await click('#undo');ok(await p.evaluate(rz=>S.items.some(i=>i.id===rz),rz),'Annulla ripristina');
// ultimo consumabile: scheda si chiude
await E(()=>act(()=>S.items.push(normItem({id:'one',name:'Pozione unica',kind:'pot',bon:[{t:'hv',v:2}],w:0.5}))));await click('[data-id="one"]');await click('#ia-use');
ok(await E(()=>!S.items.some(i=>i.id==='one')&&!$('itemact').open),"Usa sull'ultimo pezzo: oggetto rimosso e scheda chiusa");
const grp=await E(()=>[...document.querySelectorAll('#items .it-g span')].map(x=>x.textContent).join(','));ok(/Zaino/.test(grp),'gruppi visibili: '+grp);
await inv('inventario');

// 11. tiro dei dadi: sagome arcane, effetto per tipo d'incantesimo, solo il totale
cur='Tiro dei dadi';await p.setViewportSize({width:390,height:844});await load('Nefastor');
await E(()=>{const sp=spellsOf().find(s=>s.name==='Palla di Fuoco');ui.open=sp.id;ui.sel[sp.id]=1;render();$('cast').click()});await p.waitForTimeout(200);
ok(await E(()=>$('rolldlg').open&&document.querySelectorAll('#rl-dice .rdie').length===12),'2d6: due gruppi da 6 facce');
ok(await E(()=>rl.fx==='off'&&$('rl-tabs').hidden),'Palla di Fuoco → effetto Attacco, niente "Solo il totale" con 2 dadi');
await click('.rdie[data-d="0"][data-f="4"]');await click('.rdie[data-d="1"][data-f="6"]');await p.waitForTimeout(150);
ok(await E(()=>DFX.live.length===2&&document.querySelectorAll('#rl-dice canvas').length===4),'effetto acceso solo sui 2 dadi scelti');
ok(await E(()=>$('rl-tot').textContent.replace(/\s/g,'')==='4+6+2=12'&&!$('rl-ok').disabled),'totale 4 + 6 + 2 = 12');
await click('.rdie[data-d="1"][data-f="6"]');ok(await E(()=>DFX.live.length===1&&!$('rl-ok').disabled&&$('rl-ok').textContent==='Fatto'),'deselezione spegne l\'effetto; Fatto resta attivo ma non registra');
await click('.rdie[data-d="1"][data-f="2"]');await click('#rl-ok');await p.waitForTimeout(100);ok(await E(()=>/tiro 2d6 \+2 → 4 \+ 2 \+ 2 = <b>8<\/b>/.test(S.log[0].t)&&!$('rolldlg').open&&DFX.live.length===0),'Registra scrive nel registro e ferma gli effetti');
await E(()=>{act(()=>{S.spi=MAX.spi});const sp=spellsOf().find(s=>s.name==='Palla di Fuoco');ui.open=sp.id;ui.sel[sp.id]=2;render();$('cast').click()});await p.waitForTimeout(200);
ok(await E(()=>!$('rl-tabs').hidden),'3d6: compare "Solo il totale"');
await click('#rl-tabs [data-m="1"]');await click('#rl-totg [data-t="14"]');await click('#rl-ok');
ok(await E(()=>/totale 14 \+ 3 = <b>17<\/b>/.test(S.log[0].t)),'solo il totale: 14 + 3 = 17 nel registro');
ok(await E(()=>{const k=n=>fxKind(spellsOf().find(s=>s.name===n));return k('Pelle di Pietra')==='dif'&&k('Sfinimento')==='mal'&&k('Rivelare')==='uti'}),'tipi: Pelle di Pietra difesa, Sfinimento maledizione, Rivelare utilità');
ok(await E(()=>{openRoll({name:'D',tipo:'Difensivo'},{ps:1,text:'1d8'},'1d8');document.querySelector('.rdie[data-f="6"]').click();const pg=document.querySelector('.rdie[data-f="6"] svg.ring polygon');const r=pg&&pg.getAttribute('points')===dsh(8).o;closeDlg($('rolldlg'));return r}),'effetto con la forma del dado (d8), non del numero della faccia');
ok(await E(()=>{openRoll({name:'x',tipo:'Offensivo'},{ps:1,text:'1d8'},'1d8');const b=document.querySelector('.rdie'),r=b.getBoundingClientRect(),v=b.querySelector('svg.dface').getBoundingClientRect();const k=Math.abs(r.width-v.width)<1&&Math.abs(r.height-v.height)<1;closeDlg($('rolldlg'));return k}),'il disegno del dado coincide con la sua casella (nessuno stile esterno lo sposta)');
ok(await E(()=>{openRoll({name:'M',tipo:'Maledizione'},{ps:1,text:'1d20'},'1d20');const b=document.querySelector('.rdie[data-f="17"]');b.click();const L=DFX.live.find(x=>x.el===b);const r=L&&L.f===20;closeDlg($('rolldlg'));return r}),'maledizione sul 17 del d20 usa la sagoma del d20');
await p.waitForTimeout(100);
ok(await E(()=>{const sp=spellsOf().find(s=>s.name==='Palla di Fuoco');act(()=>{S.spi=MAX.spi});ui.open=sp.id;ui.sel[sp.id]=0;render();const s0=S.spi,n=S.log.length;$('cast').click();$('rolldlg').dispatchEvent(new Event('cancel',{cancelable:true}));const still=$('rolldlg').open&&S.spi===s0;$('rl-ok').click();return still&&!$('rolldlg').open&&S.spi===s0-1&&S.log.length===n+1}),'il lancio diventa definitivo solo con Fatto (senza dadi: solo la riga del lancio)');
await E(()=>{act(()=>{S.spi=MAX.spi})});
ok(await p.evaluate(async()=>{const sp=spellsOf().find(s=>s.name==='Palla di Fuoco');ui.open=sp.id;ui.sel[sp.id]=0;render();const s0=S.spi,n=S.log.length;$('cast').click();$('rolldlg').close();await new Promise(r=>setTimeout(r,60));return S.spi===s0&&S.log.length===n&&!rl}),'chiuso col gesto indietro: lancio annullato, nessuno Spirito speso');
ok(await E(()=>{const sp=spellsOf().find(s=>s.name==='Palla di Fuoco');act(()=>{S.spi=MAX.spi});ui.open=sp.id;ui.sel[sp.id]=0;render();$('cast').click();$('rl-hide').checked=true;$('rl-ok').click();ui.sel[sp.id]=0;render();$('cast').click();const hidden=!$('rolldlg').open;rollOn(true);return hidden}),'"Non mostrare più" nasconde la scelta dei dadi; si riattiva');
await inv('tiro dei dadi');

// 12. barra dei comandi: ogni comando mostra il riepilogo e si applica solo con Conferma
cur='Barra comandi';await p.setViewportSize({width:390,height:844});await load('Nefastor');
await E(()=>act(()=>{S.fx.push({id:'a',name:'Pozione A',bon:[{t:'mente',v:1}],r:2},{id:'b',name:'Pozione B',bon:[{t:'corpo',v:-1}],r:null});S.stone={v:1,r:1};S.vig=5;S.spi=4;S.versa=true}));
ok(await E(()=>!$('cmdbar').hidden&&getComputedStyle($('cmdbar')).display!=='none'&&$('cmdbar').querySelectorAll('[data-cmd]').length===5),'5 comandi visibili sopra la barra di Vigore e Spirito');
await click('[data-cmd="turn"]');ok(await E(()=>$('cmddlg').open&&S.fx[0].r===2),'Fine turno: apre il riepilogo e non cambia nulla');await click('#cmd-no');
await click('[data-cmd="turn"]');await click('#cmd-ok');ok(await E(()=>S.fx.find(f=>f.id==='a').r===1&&S.stone.v===0),'Fine turno confermato: round −1, protezione finita');
await click('[data-cmd="scene"]');await click('#cmd-ok');ok(await E(()=>S.fx.length===0),'Fine scena confermato: effetti terminati');
await click('[data-cmd="rest"]');await click('#cmd-ok');ok(await E(()=>S.vig===6&&S.spi===5),'Riposo confermato: +1 Vigore, +1 Spirito');
await click('[data-cmd="session"]');await click('#cmd-ok');ok(await E(()=>S.versa===false),'Nuova sessione: tratto di nuovo disponibile');
ok(await E(()=>{const b=$('cmdbar').getBoundingClientRect(),c=$('gm-btn').getBoundingClientRect();return [...$('cmdbar').querySelectorAll('button span')].every(sp=>{const r=sp.getBoundingClientRect();return r.bottom<=c.top||r.right<=c.left||r.left>=c.right})}),'il pulsante rotondo non copre le scritte della barra');
await E(()=>act(()=>{S.versa=false}));
ok(await E(()=>!$('trait-use').hidden&&$('versa').hidden),'tratto disponibile: pulsante Usa visibile, nessuna casella da spuntare');
await click('#trait-use');ok(await E(()=>$('cmddlg').open&&S.versa===false),'Usa tratto: chiede conferma');await click('#cmd-ok');
ok(await E(()=>S.versa===true&&$('trait-use').hidden),'tratto usato: il pulsante sparisce');
await click('[data-cmd="session"]');await click('#cmd-ok');ok(await E(()=>S.versa===false&&!$('trait-use').hidden),'solo Nuova sessione ricarica il tratto');
await inv('barra comandi');

// 13. Upgrade: ogni spesa di PE si conferma; tipi del catalogo
cur='Upgrade';await load('Nefastor');await E(()=>act(()=>{S.pe=600}));
await E(()=>{$('upg-b').click();ui.upgTab='inc';renderUpg()});
const nmU=await E(()=>document.querySelector('[data-learns]').dataset.learns);
await p.evaluate(n=>document.querySelector(`[data-learns="${n}"]`).click(),nmU);
ok(await E(()=>$('cmddlg').open&&S.pe===600),'Impara: chiede conferma e non spende ancora');await click('#cmd-no');
ok(await p.evaluate(n=>S.pe===600&&!spellsOf().some(s=>s.name===n),nmU),'Annulla: nessun PE speso');
await p.evaluate(n=>document.querySelector(`[data-learns="${n}"]`).click(),nmU);await click('#cmd-ok');
ok(await p.evaluate(n=>S.pe===450&&spellsOf().some(s=>s.name===n),nmU),'Conferma: imparato per 150 PE');
await E(()=>{ui.upgTab='stat';renderUpg()});await click('[data-buy="Intelletto"]');ok(await E(()=>$('cmddlg').open&&S.pe===450),'Livello caratteristica: chiede conferma');await click('#cmd-ok');
ok(await E(()=>S.pe<450),'Livello confermato: PE spesi');
ok(await E(()=>{const k=n=>spKind(SPELLCAT.find(x=>x.name===n));return k('Passo del Vento')==='uti'&&k('Sguardo Profondo')==='per'&&k('Cerchio di Protezione')==='dif'&&k('Palla di Fuoco')==='off'&&k('Sfinimento')==='mal'}),'catalogo: tipi riconosciuti correttamente');
await E(()=>closeDlg($('upgdlg')||upg));
await inv('upgrade');

// 14. schermata di lancio
cur='Schermata di lancio';await load('Nefastor');await E(()=>document.querySelector('.dk[data-sec="sec-spells"]').click());
await E(()=>document.querySelectorAll('.sp-h')[2].click());
ok(await E(()=>$('castdlg').open&&$('cs-n').textContent==='Rivelare'&&document.querySelectorAll('#cs-sel [data-cs]').length===5),'tocco su una voce: schermata aperta su quella voce, selettore con tutte');
await click('#cs-sel [data-cs]');ok(await E(()=>$('cs-n').textContent==='Palla di Fuoco'),'selettore: cambia voce e dettagli');
await click('#cs-ps [data-o="1"]');ok(await E(()=>/2d6/.test($('cs-eff').textContent)),'selettore PS: cambia l\'effetto mostrato');
await E(()=>document.querySelectorAll('#cs-sel [data-cs]')[2].click());const sv=await E(()=>S.spi);
await click('#cast');ok(await E(()=>$('cast').classList.contains('arm')&&S.spi===MAX.spi),'senza dadi: primo tocco = Conferma, nulla speso');
await click('#cast');await p.waitForTimeout(100);ok(await E(()=>S.spi===MAX.spi-1&&!$('castdlg').open),'secondo tocco: lanciato e schermata chiusa');
await E(()=>document.querySelectorAll('.sp-h')[2].click());await click('#cast');await click('#cs-x');await p.waitForTimeout(80);
ok(await E(()=>S.spi===MAX.spi-1),'uscire dopo il primo tocco non lancia nulla');
await E(()=>{closeDlg(castdlg);openCast(spellsOf().find(s=>s.name==='Occhio della Strega').id)});await p.waitForTimeout(150);
ok(await E(()=>!$('cs-desc').classList.contains('clip')&&$('cs-more').hidden),'descrizione corta: nessuna sfumatura, niente Leggi tutto');
await E(()=>{act(()=>{spellsOf().find(s=>s.name==='Occhio della Strega').desc='Parola lunga '.repeat(60)});});await E(()=>{closeDlg(castdlg);openCast(spellsOf().find(s=>s.name==='Occhio della Strega').id)});await p.waitForTimeout(150);
ok(await E(()=>$('cs-desc').classList.contains('clip')&&!$('cs-more').hidden),'descrizione lunga: sfumatura e Leggi tutto');
await click('#cs-more');ok(await E(()=>$('cs-desc').classList.contains('full')),'Leggi tutto mostra il testo intero');await E(()=>closeDlg(castdlg));
await inv('schermata di lancio');
// 15. emersi dalle sessioni simulate
cur='Sessioni simulate';
ok(await E(()=>noEx('Quando un incantesimo infligge danni... Esempio: Incantesimo base: 2d8.')&&!DICE.exec(noEx('Esempio: base 2d8'))&&!DICE.exec(noEx('tira due volte i dadi (es. 2d8: 7 e 5 → 10)'))&&!!DICE.exec(noEx('1d6 +1 danni'))),'i dadi negli esempi non aprono il tiro');
await load('Dûrgrim');
await E(()=>act(()=>{S.versa=true}));await click('[data-cmd="scene"]');await click('#cmd-ok');
ok(await E(()=>S.versa===false&&/Tratto «Tenacia delle Montagne» di nuovo disponibile/.test(S.log[0].t)),'tratto «1 per scena»: Fine scena lo ricarica');
await load('Nefastor');await E(()=>act(()=>{S.versa=true}));await click('[data-cmd="scene"]');await click('#cmd-ok');
ok(await E(()=>S.versa===true),'tratto «1 per sessione»: Fine scena non lo ricarica');
await load('Morkalia');
{const r=await E(()=>{const f=()=>[pipsOf('Volontà')-dtmOf('Volontà'),dtmOf('Volontà')];act(()=>{S.dtmv={Volontà:2}});const a=f();
  act(()=>S.cond.push({id:'m1',name:'Maledizione',eff:[{n:'Volontà',v:-2}],note:''}));const b=f();
  act(()=>{S.cond[0].eff[0].v=-4});const c=f();act(()=>{S.cond=[]});const d=f();return [a,b,c,d]});
 ok(JSON.stringify(r)==='[[1,2],[1,1],[1,0],[1,2]]','DTM: il malus toglie prima gli slot spesi, poi tornano spesi [liberi,spesi] '+JSON.stringify(r));}
ok(await E(()=>{act(()=>{S.dtmv={Volontà:2};S.cond=[{id:'m2',name:'Malus',eff:[{n:'Volontà',v:-2}],note:''}]});document.querySelector('#stats .pip[data-n="Volontà"][data-a="to"]').click();const sp=dtmOf('Volontà');act(()=>{S.cond=[]});return sp===2&&dtmOf('Volontà')===3}),'DTM: si spende lo slot libero durante il malus e alla fine risultano 3 spesi');
cur='Testi uniformi';
ok(await E(()=>{const all=[...SPELLCAT,...CATALOG,...spellsOf()].map(x=>JSON.stringify(x)).join();return !/[’❖➢➔●]|Modicatore|identicare|\binigge|apropriati|Personagio|fare fare|in addormentato|\d metri|\dPS\b|\dm\b/i.test(all)}),'testi: niente simboli misti, refusi del PDF o unità diverse');
ok(await E(()=>{const r=rich('Intro:\n• uno\n• due\nFine');return /<ul class="bl"><li>uno<\/li><li>due<\/li><\/ul>/.test(r)&&/<b>Intro:<\/b>/.test(r)}),'testi: elenchi puntati e etichette in grassetto');
ok(await E(()=>{const s0={id:'q',cat:'inc',name:'X',tipo:'a/b',note:'Nota: ➔ prova',desc:'Testo:',levels:[{ps:1,text:'Malus -2 per 1 Round, 6 metri'}]};normSp(s0);return s0.note==='• prova'&&s0.desc==='Testo.'&&s0.levels[0].text==='Malus −2 per 1 round, 6 m'&&s0.tipo==='a / b'}),'testi: normalizzazione di note, meno, unità, round');
ok(await E(()=>{const pe0=S.pe;$('pe-n').value='50000';$('pe-n').dispatchEvent(new Event('input'));const cut=$('pe-n').value==='10000';$('pe-n').value='10001';$('pe-form').requestSubmit();const no=S.pe===pe0;$('pe-n').value='10000';$('pe-form').requestSubmit();return cut&&no&&S.pe===pe0+10000}),'PE: massimo 10.000 per volta');
await load('Nefastor');
await E(()=>act(()=>{S.spi=MAX.spi;S.cfg.spells.push(normSp({id:'am',cat:'inc',name:'Armatura Mentale',tipo:'Incantesimo Difensivo — Protezione personale',gittata:'Personale',bersagli:'Sé stesso',durata:'',attivazione:'',frequenza:'',exp:'150',desc:'Un velo psichico.',note:'',self:true,locked:false,levels:[{ps:1,label:'',text:'+1 Resistenza Mentale per 1d6 round'},{ps:2,label:'',text:'+2 Resistenza Mentale per 1d4 round'}]}))}));
{const m0=await E(()=>menteE());await E(()=>{openCast('am');document.querySelector('#cs-ps [data-o="1"]').click()});await click('#cast');
 ok(await E(()=>$('stonedlg').open&&!!document.querySelector('#stone-c [data-s="4"]')&&S.spi===MAX.spi),'Armatura Mentale: su di sé, chiede subito il d4, nulla speso');
 await click('#stone-c [data-r="3"]');await p.waitForTimeout(1100);
 const a=await E(()=>({m:menteE(),fx:S.fx.map(f=>[f.name,f.r]),spi:MAX.spi-S.spi,cast:castdlg.open}));ok(a.m===m0+2&&JSON.stringify(a.fx)==='[["Armatura Mentale",3]]'&&a.spi===2&&!a.cast,'Armatura Mentale 2 PS, d4=3: Mente +2 per 3 round '+JSON.stringify(a));
 for(let i=0;i<3;i++){await click('[data-cmd="turn"]');await click('#cmd-ok');}
 ok(await E(()=>menteE())===m0&&await E(()=>!S.fx.length),'dopo 3 Fine turno: Armatura Mentale finita, Mente torna '+m0);}
ok(await E(()=>{const im=document.createElement('img');document.body.appendChild(im);const ev=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});im.dispatchEvent(ev);im.remove();const ta=document.createElement('textarea');document.body.appendChild(ta);const ev2=new MouseEvent('contextmenu',{bubbles:true,cancelable:true});ta.dispatchEvent(ev2);ta.remove();return ev.defaultPrevented&&!ev2.defaultPrevented}),'tenere premuto un\'immagine non apre il menu del browser (nei campi di testo sì)');
cur='Libri e tomi';await load('Nefastor');
await E(()=>act(()=>S.items.push(normItem({id:'tm',name:'Tomo di Myrkhall',w:1}),normItem({id:'nb',name:'Torcia nuova',w:0.5}))));
await click('[data-id="nb"]');ok(await E(()=>!$('ia-book')),'oggetto normale: niente pagine');await E(()=>closeDlg(iadlg));
await click('[data-id="tm"]');ok(await E(()=>$('ia-book')&&/Aggiungi pagine/.test($('ia-book').textContent)),'«Tomo» nel nome: compare Aggiungi pagine');
await click('#ia-book');ok(await E(()=>$('bookdlg').open&&!$('itemact').open&&!!document.querySelector('.bk-empty')),'libro vuoto aperto');
await click('#lb-add');await p.fill('#lb-ti','Runa di Myrkhall');await p.fill('#lb-tx','La runa appare incisa sul frammento.\n• Sussurro dei morti\n• Brivido nella carne');
await click('#lb-x');ok(await E(()=>!(S.items.find(i=>i.id==='tm').pages||[]).length),'uscire dalla modifica senza Salva non aggiunge nulla');
await click('#lb-add');await p.fill('#lb-ti','Runa di Myrkhall');await p.fill('#lb-tx','La runa appare incisa.\n• Sussurro dei morti');await click('#lb-save');
ok(await E(()=>{const g=S.items.find(i=>i.id==='tm').pages;return g.length===1&&g[0].title==='Runa di Myrkhall'&&document.querySelector('.bk-pg ul.bl li')&&$('lb-n').textContent==='1 / 1'}),'pagina salvata e mostrata in lettura, con elenco');
await click('#lb-x');await click('#lb-add');await p.fill('#lb-tx','Seconda pagina');await click('#lb-save');
await click('#lb-prev');ok(await E(()=>$('lb-n').textContent==='1 / 2'),'sfoglia alla pagina precedente');
await click('#lb-del');ok(await E(()=>S.items.find(i=>i.id==='tm').pages.length===2),'Elimina: primo tocco non elimina');await click('#lb-del');
ok(await E(()=>S.items.find(i=>i.id==='tm').pages.length===1&&S.items.find(i=>i.id==='tm').pages[0].text==='Seconda pagina'),'Elimina: secondo tocco elimina');
await E(()=>closeDlg($('bookdlg')));await E(()=>act(()=>S.items.push(normItem({id:'tm2',name:'Tomo di Myrkhall',w:1}))));await E(()=>act(()=>mergeItems()));
ok(await E(()=>S.items.filter(i=>/Myrkhall/.test(i.name)).length===2),'un libro con pagine non si fonde con una copia vuota');
ok(await E(()=>isBook({name:'Libro delle ombre'})&&isBook({name:'antico TOMO'})&&!isBook({name:'Libretto'})&&!isBook({name:'Tomba'})),'riconosce Tomo/Libro nel nome');
await p.reload();await p.waitForTimeout(400);ok(await E(()=>S.items.find(i=>i.id==='tm').pages.length===1),'pagine conservate dopo la ricarica');
await inv('libri');
ok(await E(()=>{hist.length=0;fut.length=0;updUndo();const e=$('log-n').textContent==='';act(()=>{S.cu++});act(()=>{S.cu++});const two=$('log-n').textContent==='2';$('undo').click();return e&&two&&$('log-n').textContent==='1'}),'icona registro: numero di azioni annullabili');
{await load('Dûrgrim');await E(()=>{act(()=>{S.cu=5});act(()=>{S.cu=7});act(()=>{S.cu=9})});await E(()=>$('undo').click());await p.waitForTimeout(900);
 await p.reload();await p.waitForTimeout(700);
 const r=await E(()=>({h:hist.length,f:fut.length,n:$('log-n').textContent,cu:S.cu}));
 ok(r.cu===7&&r.h>=2&&r.f===1&&r.n===String(r.h),'dopo la ricarica si può ancora annullare e ripetere '+JSON.stringify(r));
 await E(()=>$('undo').click());ok(await E(()=>S.cu===5),'annulla dopo la ricarica torna allo stato precedente');
 await E(()=>$('redo').click());await E(()=>$('redo').click());ok(await E(()=>S.cu===9),'ripeti dopo la ricarica');
 await p.waitForTimeout(900);await E(()=>{localStorage.setItem(KEY,JSON.stringify(Object.assign(JSON.parse(localStorage.getItem(KEY)),{cu:1234})))});await p.reload();await p.waitForTimeout(700);
 ok(await E(()=>S.cu===1234&&hist.length===0),'scheda cambiata altrove: la vecchia cronologia non si applica');}
ok(await E(()=>{openPerson();$('pe-name').value='';$('personform').requestSubmit();const e=$('pp-err');const r=e.textContent==='Scrivi almeno il nome.'&&!!e.closest('dialog[open]');document.querySelectorAll('dialog[open]').forEach(d=>d.close());return r&&document.querySelectorAll('[id="pe-err"]').length===1}),'personaggi incontrati: l\'errore compare nel loro modulo (id non più doppio)');
await load('Nefastor');
ok(await E(()=>{const sb=$('ch-sub');return sb.textContent==='Umano anziano · Mago'&&!/Livello/.test(sb.textContent)&&!$('race-i')&&sb.classList.contains('tap')}),'intestazione: razza e classe, senza Livello e senza la i');
ok(await E(()=>{$('ch-sub').click();const o=!$('race-tip').hidden&&/Movimento base/.test($('race-tip').textContent);document.body.click();return o&&$('race-tip').hidden}),'tocco sulla riga: compare la descrizione, un altro tocco altrove la chiude');
ok(await E(()=>{act(()=>{S.spi=0;S.spiOut=true});document.querySelector('[data-cmd="sleep"]').click();const t=$('cmd-l').textContent;$('cmd-no').click();return /Spirito esaurito: recuperi solo la MOD più alta/.test(t)&&!$('rest-slow')}),'Spirito esaurito: avviso nell\'anteprima di Dormi, non più nelle caratteristiche');
await load('Morkalia');
for(const W of [360,390]){await p.setViewportSize({width:W,height:844});const r=await E(()=>{const w0=$('upg-b').getBoundingClientRect().width;act(()=>{S.pe=10000});const w1=$('upg-b').getBoundingClientRect().width,h=$('ch-name').getBoundingClientRect().height,lh=parseFloat(getComputedStyle($('ch-name')).fontSize)*1.3,sub=$('ch-sub').getBoundingClientRect().height;return {w0,w1,one:h<lh,sub,badge:$('upg-pe').textContent,sw:document.documentElement.scrollWidth}});
 ok(Math.abs(r.w0-r.w1)<1&&r.one&&r.sub<40&&r.badge==='10000'&&r.sw<=W,`${W}px, 10000 PE: pulsante della stessa larghezza, nome e razza su una riga `+JSON.stringify(r));await E(()=>act(()=>{S.pe=0}))}
await p.setViewportSize({width:390,height:844});
cur='Difesa';await load('Dûrgrim');await E(()=>document.querySelector('.dk[data-sec="sec-def"]').click());
{const r=await E(()=>{const z=document.querySelector('.zp[data-k="bs"]');tapZone(z);const o=$('zpdlg').open,t=$('zp-t').textContent,pp=$('zp-p').textContent;
  setZp(8);const pv=$('zp-pv').textContent,go=$('zp-go').textContent,v0=S.vig;return {o,t,pp,pv,go,v0,vig:S.vig,exp:Math.max(0,8-armE('bs')-corpoE())}});
 ok(r.o&&r.t==='Braccio sinistro'&&/^Protezione \d+: armatura \d+ \+ Corpo \d+/.test(r.pp),'tocco su una zona: si apre il pannello con nome e protezione '+JSON.stringify([r.t,r.pp]));
 ok(r.vig===r.v0&&new RegExp('= '+r.exp+' dann').test(r.pv)&&r.go===`Subisci ${r.exp} ${r.exp===1?'danno':'danni'}`,'anteprima del conto prima della conferma: '+r.pv+' / '+r.go);
 await click('#zp-go');ok(await E(e=>!$('zpdlg').open&&S.vig===Math.max(0,13-e)&&S.hits.length===1&&S.hits[0].zone==='bs',r.exp),'Subisci: Vigore scalato, pannello chiuso, colpo negli ultimi colpi');
 ok(await E(()=>{tapZone(document.querySelector('.zp[data-k="bs"]'));const d=$('zp-n').textContent;closeZp();return d==='8'}),'ritoccando la stessa zona il danno precedente è già impostato');
 ok(await E(()=>{tapZone(document.querySelector('.zp[data-k="torso"]'));const a=$('zp-pv').textContent;$('zp-ign').click();setZp(6);const b=$('zp-pv').textContent;closeZp();return /armatura e scudo ignorati/.test(b)&&!/armatura −|\d armatura/.test(b.split('=')[0])}),'Ignora armatura e scudo: resta solo il Corpo');
 ok(await E(()=>{tapZone(document.querySelector('.zp[data-k="torso"]'));const v=S.vig;closeZp();return !$('zpdlg').open&&S.vig===v}),'chiudere il pannello non registra nulla');}
{const r=await E(()=>{act(()=>{S.vig=10});document.querySelector('#dm-mode [data-m="men"]').click();setDmg(5);const pv=$('dm-pv').textContent;$('dm-go').click();return {pv,vig:S.vig,m:menteE(),h:S.hits[0]}});
 ok(r.vig===10-Math.max(0,5-r.m)&&/Mente/.test(r.pv)&&!/Corpo|armatura/.test(r.pv)&&r.h.k==='men','danno mentale: si sottrae solo la Mente '+r.pv);}
ok(await E(()=>{act(()=>{S.vig=5});document.querySelector('#dm-mode [data-m="cur"]').click();setDmg(12);const g=$('dm-go').textContent;$('dm-go').click();return S.vig===MAX.vig&&/^Cura \d+ Vigore$/.test(g)&&/Cura: Vigore 5 →/.test(S.log[0].t)}),'cura: Vigore fino al massimo');
ok(await E(()=>{document.querySelector('#dm-mode [data-m="fis"]').click();return !$('dm-sh-l').hidden&&/−2/.test($('dm-sh-t').textContent)}),'scudo: interruttore visibile solo a chi ha lo scudo (Dûrgrim −2)');
ok(await E(()=>{const n=S.hits.length;document.querySelector('[data-rh]').click();return n===3&&document.querySelectorAll('#hits-l li').length===3&&$('dm-l').textContent==='Cura'&&$('dm-n').textContent==='12'}),'ultimi colpi: massimo 3, ↻ riapre il colpo da confermare');
await E(()=>setDmg(0));
ok(await E(()=>!$('stone-box').classList.contains('edit')&&$('stone-n').textContent==='non attiva'&&$('mg-ed').hidden),'Magia: sola lettura, controlli nascosti');
{await E(()=>$('stone-box').scrollIntoView({block:'center'}));const bb=await E(()=>{const r=$('stone-box').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}});
 await p.mouse.move(bb.x,bb.y);await p.mouse.down();await p.waitForTimeout(650);await p.mouse.up();
 ok(await E(()=>$('stone-box').classList.contains('edit')&&!$('mg-ed').hidden),'Magia: tenendo premuto compare la riga di regolazione');
 ok(await E(()=>{const r=$('stone-box').getBoundingClientRect(),c=document.querySelector('.def-top .dv').getBoundingClientRect();return Math.abs(r.height-c.height)<2}),'il riquadro Magia non cambia forma durante la regolazione');
 await click('#mg-p');ok(await E(()=>S.stone.v===1&&S.stone.r===1&&S.stone.n==='a mano'),'regolazione manuale: +1 per 1 round');
 ok(await E(()=>{const B=$('mg-ed').getBoundingClientRect();return [...$('mg-ed').querySelectorAll('button')].every(x=>{const r=x.getBoundingClientRect();return r.left>=B.left&&r.right<=B.right&&r.height>=38})}),'regolazione Magia: pulsanti dentro la riga, alti come gli altri contatori');
 await click('#mg-ok');ok(await E(()=>!$('stone-box').classList.contains('edit')&&$('mg-ed').hidden&&$('stone-ro').textContent==='+1'&&/1 round · a mano/.test($('stone-n').textContent)),'Fine: torna in sola lettura e mostra +1 · 1 round');}
await inv('difesa');
cur='Numeri';await load('Dûrgrim');
ok(await E(()=>roman(1)==='I'&&roman(4)==='IV'&&roman(9)==='IX'&&roman(14)==='XIV'&&roman(19)==='XIX'&&roman(20)==='XX'),'numeri romani 1–20');
ok(await E(()=>{setNum('rom');const r=$('t-vig').querySelector('b').textContent==='XIII'&&$('corpo-v').textContent==='II'&&numH(0)==='0'&&numH(-1)==='-1'&&numH(25)==='25'&&[...document.querySelectorAll('#schema .cv')].some(x=>x.textContent==='V');return r}),'Romani: Vigore XIII, Corpo II, figura; zero, negativi e oltre 20 normali');
ok(await E(()=>{setNum('gdr');const v=$('t-vig').querySelector('b .ndie'),p6=numH(5),p13=numH(13);const r=!!v&&/class="pip"/.test(p6)&&!/class="n"/.test(p6)&&/>13</.test(p13)&&document.querySelectorAll('#schema svg.ndie').length>=6;return r}),'GDR: fino a 6 puntini del d6, oltre il numero dentro il dado; figura con i dadi');
ok(await E(()=>{$('setbtn').click();const ok1=document.querySelector('#set-num [data-nm="gdr"]').getAttribute('aria-pressed')==='true';document.querySelector('#set-num [data-nm="std"]').click();const r=ok1&&numMode==='std'&&$('t-vig').querySelector('b').textContent==='13'&&localStorage.getItem('dragur-num')==='std';closeDlg(setdlg);return r}),'Impostazioni: la scelta si salva e Standard torna ai numeri normali');
await inv('numeri');
cur='Condizioni';await load('Morkalia');
ok(await E(()=>{openCond(null);const q=[...document.querySelectorAll('#cd-quick [data-cq]')].map(b=>b.textContent);const r=q.includes('Spaventato')&&q.includes('Prono')&&!$('cd-eff').children.length;closeDlg(cndlg);return r}),'nuova condizione: scorciatoie dal regolamento, nessun effetto preimpostato');
ok(await E(()=>{openCond(null);document.querySelector('#cd-quick [data-cq="p0"]').click();const r=$('cd-name').value==='Spaventato'&&/Malus −2/.test($('cd-note').value)&&/promemoria/.test($('cd-pv').textContent);$('condform').requestSubmit();return r&&S.cond.length===1&&!S.cond[0].eff.length}),'condizione pronta: un tocco compila, Salva la aggiunge come promemoria');
ok(await E(()=>!$('cdbar').hidden&&!!document.querySelector('[data-cds="Promemoria"]')),'un promemoria compare nella barra degli effetti');
{const r=await E(()=>{openCond(null);$('cd-name').value='Nemico al fianco';$('cd-addeff').click();const row=$('cd-eff').firstElementChild;row.querySelector('select').value='Agilità';row.querySelector('select').dispatchEvent(new Event('change',{bubbles:true}));drawCdPv();const pv=$('cd-pv').textContent;const a0=lvlOf('Agilità');$('condform').requestSubmit();return {pv,a0,a1:lvlOf('Agilità')}});
 ok(r.a1===r.a0-1&&new RegExp('Agilità '+r.a0+' → '+(r.a0-1)).test(r.pv),'anteprima prima di salvare: '+r.pv);}
ok(await E(()=>{ui.cdMore=true;ui.cdTip=null;renderConds();const id=S.cond.find(c=>c.name==='Nemico al fianco').id;document.querySelector(`[data-cdrc="${id}"]`).click();return !S.cond.some(c=>c.name==='Nemico al fianco')}),'Togli dalla barra degli effetti: un tocco');
ok(await E(()=>{openCond(null);const b=[...document.querySelectorAll('#cd-quick [data-cq^="l"]')].find(x=>/Nemico al fianco/.test(x.textContent));b.click();const ok1=$('cd-eff').children.length===1&&$('cd-eff').firstElementChild.querySelector('select').value==='Agilità';$('condform').requestSubmit();return ok1&&S.cond.some(c=>c.name==='Nemico al fianco')}),'«Le tue»: la condizione tolta si rimette con due tocchi, stessi effetti');
ok(await E(()=>{openCond(null);$('cd-name').value='Nemico al fianco';$('cd-addeff').click();$('condform').requestSubmit();const e=$('cd-err').textContent;closeDlg(cndlg);return /già attiva/.test(e)}),'niente doppioni della stessa condizione attiva');
{const r=await p.evaluate(async()=>{act(()=>{S.spi=MAX.spi});const sp=spellsOf().find(s=>/Tocco degli Antenati/.test(s.name));openCast(sp.id);rollOn(false);document.querySelector('#cs-ps [data-o="0"]').click();$('cast').click();$('cast').click();await new Promise(r=>setTimeout(r,600));
  const o=$('rmdlg').open,n=document.querySelectorAll('#rm-l [data-rmc]').length;document.querySelector('#rm-l [data-rmc]').click();rollOn(true);return {o,n,left:S.cond.length,log:S.log[0].t}});
 ok(r.o&&r.n===2&&r.left===1&&/Tocco degli Antenati/.test(r.log),'cura che rimuove una condizione: chiede quale togliere e la toglie '+JSON.stringify(r));}
ok(await E(()=>{const n=S.condLib.length;openCond(null);document.querySelector('#cd-quick [data-cqx]').click();const r=S.condLib.length===n-1;closeDlg(cndlg);return r}),'× su «Le tue»: la condizione si dimentica');
await inv('condizioni');
cur='Vigore e Spirito';await load('Dûrgrim');
ok(await E(()=>{act(()=>{S.vig=13});const t=$('t-vig').textContent;return t==='13Vigore'&&!$('gauge-vig').classList.contains('lo')&&!$('gauge-vig').classList.contains('cr')&&/13 su 13/.test($('gauge-vig').getAttribute('aria-label'))}),'Vigore pieno: solo il numero (il massimo resta per lo screen reader)');
ok(await E(()=>{act(()=>{S.vig=6});return $('gauge-vig').classList.contains('lo')&&!$('gauge-vig').classList.contains('cr')}),'sotto la metà: tonalità più scura');
ok(await E(()=>{act(()=>{S.vig=3});return $('gauge-vig').classList.contains('cr')&&!$('gauge-vig').classList.contains('lo')}),'sotto un quarto: tonalità critica');
cur='Caratteristiche';await load('Nefastor');await E(()=>document.querySelector('.dk[data-sec="sec-stats"]').click());
ok(await E(()=>{const b=[...document.querySelectorAll('#stats .st-band .st-n .t')].map(x=>x.textContent);return b.join()==='Intelletto,Volontà'&&document.querySelectorAll('#stats>.st').length===5}),'fascia in cima con le caratteristiche chiave (Mago: Intelletto, Volontà), le altre 5 sotto');
ok(await E(()=>['Forza','Agilità','Tenacia'].every(n=>[...document.querySelectorAll('#stats .st')].find(x=>x.querySelector('.st-n .t').textContent===n).querySelector('.lk'))&&!document.querySelector('#stats .st-band .lk')),'lucchetto dell\'età avanzata su FOR, AGI, TEN');
ok(await E(()=>{const v=[...document.querySelectorAll('#stats .st')].find(x=>x.querySelector('.st-n .t').textContent==='Volontà');const n0=v.querySelectorAll('.pip:not(.dtm)').length;v.querySelector('.pip[data-a="to"]').click();const v2=[...document.querySelectorAll('#stats .st')].find(x=>x.querySelector('.st-n .t').textContent==='Volontà');return n0===5&&v2.querySelectorAll('.pip.dtm').length===1&&/Determinazione spesa: 1/.test($('st-sum').textContent)&&/speso 1 punto Determinazione/.test(S.log[0].t)}),'tocco su un d10 pieno: speso, riepilogo e registro aggiornati');
ok(await E(()=>{document.querySelector('#stats .pip.dtm').click();return dtmOf('Volontà')===0&&/Nessuna/.test($('st-sum').textContent)}),'tocco su un d10 tratteggiato: ripreso');
ok(await E(()=>{act(()=>S.cond.push({id:'fb',name:'Febbre',eff:[{n:'Tenacia',v:-2}],note:''}));const t=[...document.querySelectorAll('#stats .st')].find(x=>x.querySelector('.st-n .t').textContent==='Tenacia');return /7 → 5 · Febbre -2/.test(t.querySelector('.st-e').textContent)&&t.querySelector('.st-lv').classList.contains('ma')}),'effetto mostrato come «7 → 5 · Febbre −2», LVL in rosso');
ok(await E(()=>{$('st-i').click();const o=!$('st-tip').hidden;document.body.click();return o&&$('st-tip').hidden}),'la «i» apre e chiude la spiegazione');
ok(await E(()=>{ui.editLvl=true;renderStats();const n=document.querySelectorAll('#stats [data-a="lv+"]').length;ui.editLvl=false;renderStats();return n===7}),'Modifica livelli: i comandi + e − ci sono ancora');
await inv('caratteristiche');
cur='Pannello del danno';await load('Xylïa');await p.setViewportSize({width:390,height:640});
{await E(()=>{document.querySelector('.dk[data-sec="sec-stats"]').click();scrollTo(0,120)});await p.waitForTimeout(300);
 const y0=await E(()=>scrollY);
 const r=await p.evaluate(async()=>{tapZone(document.querySelector('.zp[data-k="gd"]'));await new Promise(r=>setTimeout(r,400));const c=document.querySelector('.call[data-k="gd"] .bub').getBoundingClientRect(),z=$('zpdlg').getBoundingClientRect(),f=$('fig-sec').getBoundingClientRect();
  return {focus:document.documentElement.classList.contains('zp-focus'),hud:getComputedStyle(document.querySelector('.hud')).display,cmd:getComputedStyle($('cmdbar')).display,secs:getComputedStyle(document.querySelector('.secs')).display,cb:c.bottom,zt:z.top,ft:f.top,mini:$('fig-sec').classList.contains('mini')}});
 ok(r.focus&&r.hud==='none'&&r.cmd==='none'&&r.secs==='none','pannello del danno aperto: resta solo la figura, il resto della scheda è nascosto');
 ok(r.cb<=r.zt&&r.ft>=0&&!r.mini,'la zona toccata (gamba destra) è visibile sopra il pannello '+JSON.stringify(r));
 await click('#zp-x');await p.waitForTimeout(300);
 ok(await E(y=>!document.documentElement.classList.contains('zp-focus')&&getComputedStyle(document.querySelector('.hud')).display!=='none'&&Math.abs(scrollY-y)<2,y0),'× chiude: la scheda ricompare e la pagina torna dov\'era');
 await E(()=>tapZone(document.querySelector('.zp[data-k="torso"]')));await p.waitForTimeout(200);await p.goBack();await p.waitForTimeout(400);
 ok(await E(()=>!$('zpdlg').open&&!document.documentElement.classList.contains('zp-focus')),'il gesto indietro chiude il pannello senza registrare nulla');}
await p.setViewportSize({width:390,height:844});
await load('Xylïa');
ok(await p.evaluate(async()=>{const d=()=>Math.abs($('fig-sec').getBoundingClientRect().top-$('fig-space').getBoundingClientRect().top);$('ch-sub').click();await new Promise(r=>setTimeout(r,300));const a=d();$('trait-i').click();await new Promise(r=>setTimeout(r,300));const b=d();document.body.click();await new Promise(r=>setTimeout(r,300));return a<2&&b<2&&d()<2}),'aprendo la descrizione della razza o del tratto la figura scende insieme al resto');
await load('Dûrgrim');
ok(await p.evaluate(async()=>{const vis=()=>[...document.querySelectorAll('#schema .call:not(.hid)')].map(g=>g.dataset.k);tapZone(document.querySelector('.zp[data-k="bs"]'));await new Promise(r=>setTimeout(r,200));const a=vis();tapZone(document.querySelector('.zp[data-k="gd"]'));await new Promise(r=>setTimeout(r,200));const b=vis();closeZp();await new Promise(r=>setTimeout(r,200));showAllZones();await new Promise(r=>setTimeout(r,900));const c=vis();return a.join()==='bs'&&b.join()==='gd'&&c.length>=6}),'una zona alla volta; la pressione lunga sul torso mostra ancora tutte');
await load('Morkalia');
ok(await E(()=>{const cap=spellsOf().find(s=>s.cat==='cap'),inc=spellsOf().find(s=>s.cat!=='cap');openCast(cap.id);const a=[...document.querySelectorAll('#cs-sel [data-cs]')].map(b=>spellsOf().find(s=>s.id===b.dataset.cs).cat);closeDlg(castdlg);openCast(inc.id);const b=[...document.querySelectorAll('#cs-sel [data-cs]')].map(b=>spellsOf().find(s=>s.id===b.dataset.cs).cat);closeDlg(castdlg);return a.length&&a.every(c=>c==='cap')&&b.length&&b.every(c=>c!=='cap')}),'schermata di lancio: le capacità scorrono tra capacità, gli incantesimi tra incantesimi');
await load('Morkalia');ok(await E(()=>$('sec-spells').querySelector('h2').textContent.trim()==='Incantesimi e capacità'),'titolo della sezione con incantesimi e capacità: «Incantesimi e capacità»');
await load('Dûrgrim');ok(await E(()=>$('sec-spells').querySelector('h2').textContent.trim()==='Capacità'),'solo capacità: «Capacità»');
ok(await E(()=>{$('setbtn').click();const g=[...document.querySelectorAll('#setdlg .sg-h')].map(x=>x.textContent).join();document.querySelector('#th-seg [data-th="dark"]').click();const d=document.documentElement.getAttribute('data-theme')==='dark'&&document.querySelector('#th-seg [data-th="dark"]').getAttribute('aria-pressed')==='true';document.querySelector('#th-seg [data-th="light"]').click();const l=document.documentElement.getAttribute('data-theme')==='light';
  $('set-roll').click();const off=rollOn()===false&&$('set-roll').getAttribute('aria-checked')==='false';$('set-roll').click();const on=rollOn()===true;closeDlg(setdlg);return g==='Aspetto,Tiri,Dati'&&d&&l&&off&&on}),'Impostazioni: gruppi Aspetto, Tiri, Dati; tema Chiaro/Scuro; interruttore dei dadi');
await inv('sessioni simulate');

// 9. testi lunghi senza spazi: nulla deve uscire dallo schermo (390 e 320 px)
for(const W of [390,320]){cur='Testi lunghi '+W+'px';await p.setViewportSize({width:W,height:844});await load('Nefastor');
 const L='Rfgjgdeugddsusrutsuttudutssutustustutsxyzqwertyuioplkjhgfdsa';
 await E(L=>{act(()=>{S.cfg.name=L;S.cfg.race='Umano anziano '+L;S.cfg.trait=L;S.cfg.traitdesc=L;S.cfg.info=L;
  S.items.push(normItem({id:'L1',name:L,w:1,dmg:L,note:L}),normItem({id:'L2',name:L,kind:'equip',worn:true,bon:[{t:'lvl:Forza',v:-1},{t:'arm:torso',v:1}],w:0}),normItem({id:'L3',name:L,kind:'pot',bon:[{t:'corpo',v:-1}],dur:3,w:0}));
  S.cond.push({id:'LC',name:L,eff:[{n:'Agilità',v:-1}],note:L});S.fx.push({id:'LF',name:L,bon:[{t:'mente',v:1}],r:3});S.stone={v:1,r:2};
  S.people.push({id:'LP',name:L,tags:[L,'corto'],notes:L+'\n'+L,hasImg:false});S.cronaca=L;S.inv=L;
  const sp=S.cfg.spells[0];Object.assign(sp,{name:L,tipo:L,gittata:L,bersagli:L,durata:L,desc:L,note:L});sp.levels[0].label=L;sp.levels[0].text=L;log(L)})},L);
 const over=()=>E(()=>{const vw=document.documentElement.clientWidth,out=new Set();
  const vis=e=>{const s=getComputedStyle(e);return s.display!=='none'&&s.visibility!=='hidden'&&e.getClientRects().length};
  document.querySelectorAll('body *').forEach(e=>{if(!vis(e)||e.closest('[hidden]'))return;const dl=e.closest('dialog');if(dl&&!dl.open)return;
   if(e.closest('svg,.arc,.arc-bg,.gbar,#hud-fx-t'))return;const r=e.getBoundingClientRect();if(!r.width)return;
   if(r.right>vw+1||r.left<-1){const h=e.closest('[id]');out.add((h?'#'+h.id+' ':'')+e.tagName.toLowerCase()+` ${Math.round(r.left)}..${Math.round(r.right)}/${vw}`)}});
  if(document.documentElement.scrollWidth>vw)out.add('pagina larga '+document.documentElement.scrollWidth);return [...out].slice(0,6)});
 const steps=[['tutte le sezioni',()=>{['sec-spells','sec-stats','sec-def','inv-sec','pp-sec'].forEach(id=>{if(!openSecs.includes(id))document.querySelector(`.dk[data-sec="${id}"]`).click()});$('ch-sub').click()}],
  ['incantesimo aperto',()=>{ui.open=S.cfg.spells[0].id;render()}],
  ['effetti: elenco',()=>{ui.cdMore=true;ui.cdTip=null;renderConds()}],['effetti: Difesa',()=>{ui.cdMore=false;ui.cdTip='Difesa';renderConds()}],
  ['dialogo oggetto',()=>{ui.cdTip=null;renderConds();openItem('L1')}],['dialogo condizione',()=>openCond('LC')],
  ['anteprima personaggio',()=>openPd('LP')],['modulo personaggio',()=>openPerson('LP')],['registro',()=>$('logbtn').click()],
  ['configurazione',()=>openCfg()],['modifica incantesimo',()=>openSp(0)],['upgrade',()=>$('upg-b').click()],['impostazioni',()=>$('setbtn').click()]];
 for(const [n,f] of steps){await E(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await p.evaluate(f);await p.waitForTimeout(150);const o=await over();ok(!o.length,`${n}: nulla fuori schermo`,o)}
 await E(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));ok(!errs.length,'nessun errore JS',errs.splice(0));
}
await b.close();
const fails=R.filter(x=>!x.ok);
R.forEach(x=>console.log((x.ok?'OK  ':'FAIL')+' '+x.t+' :: '+x.msg+(x.extra&&x.extra.length?' '+JSON.stringify(x.extra):'')));
console.log(`\n${R.length-fails.length}/${R.length} OK`);
})().catch(e=>{console.log('CRASH '+cur+': '+e.message);R.forEach(x=>console.log((x.ok?'OK  ':'FAIL')+' '+x.t+' :: '+x.msg+(x.extra&&x.extra.length?' '+JSON.stringify(x.extra):'')));process.exit(1)});
process.on('exit',()=>{if(R.some(x=>!x.ok))process.exitCode=1});
