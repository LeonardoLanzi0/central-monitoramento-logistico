const test=require('node:test');const assert=require('node:assert/strict');
const C=require('../js/core.js'), data=require('../js/demo-data.js');
const result=C.consolidate(data.snapshots), loads=result.loads;
const state={mode:'all',month:'2026-12',today:data.referenceDate,date:'',query:'',status:''};
test('consolidação: identifica 288 cargas e 5 pendências, sem duplicatas',()=>{
 assert.equal(loads.length,288);assert.equal(result.unresolved.length,5);assert.equal(new Set(loads.map(r=>r.id)).size,loads.length);
 assert.ok(data.snapshots.length>loads.length);
});
test('cada NF conserva o último acompanhamento, sem substituir um registro identificado por dado sem chave',()=>{
 for(const row of loads){const matches=data.snapshots.filter(r=>C.key(r)===row.id);if(matches.length)assert.equal(row.atualizacao,matches.map(x=>x.atualizacao).sort().at(-1));}
});
test('visão geral, hoje, andamento e consulta por data',()=>{
 assert.equal(C.filterLoads(loads,state).length,288);
 assert.ok(C.filterLoads(loads,{...state,mode:'month'}).every(r=>r.programacao.startsWith('2026-12')));
 assert.equal(C.filterLoads(loads,{...state,mode:'today'}).length,32);
 assert.ok(C.filterLoads(loads,{...state,mode:'active'}).every(r=>r.status!=='FINALIZADO'));
 assert.ok(C.filterLoads(loads,{...state,mode:'date',date:'2026-12-28'}).every(r=>r.programacao==='2026-12-28'));
});
test('combinação cliente + data e status sem distorcer indicadores',()=>{
 const target=loads.find(r=>r.programacao===data.referenceDate);
 const a=C.filterLoads(loads,{...state,mode:'client',query:target.cliente,date:data.referenceDate});
 assert.ok(a.length&&a.every(r=>r.cliente===target.cliente&&r.programacao===data.referenceDate));
 const m=C.metrics(a);assert.equal(m.total,C.statusList.reduce((sum,s)=>sum+m[s.id],0));
 assert.ok(C.filterLoads(a,{...state,status:target.status}).every(r=>r.status===target.status));
});
test('NF exata, notas agrupadas, placa e motorista',()=>{
 const grouped=loads.find(r=>r.nf.includes('/')), n=grouped.nf.split('/')[1];
 const exact=C.filterLoads(loads,{...state,mode:'nf',query:n});assert.equal(exact.length,1);assert.equal(exact[0].id,grouped.id);
 assert.equal(C.filterLoads(loads,{...state,mode:'nf',query:n.slice(0,-1)}).length,0);
 const p=loads[0].placa;assert.ok(C.filterLoads(loads,{...state,mode:'plate',query:p.replace('-','').toLowerCase()}).every(r=>r.placa===p));
 const driver=loads.find(r=>r.motorista).motorista;assert.ok(C.filterLoads(loads,{...state,mode:'driver',query:driver.toLowerCase()}).length);
});
test('preserva ausência de motorista e espera sem inventar números',()=>{
 assert.ok(loads.filter(r=>r.cliente.startsWith('Aurora')||r.cliente.startsWith('Horizonte')).every(r=>!r.motorista));
 assert.equal(C.minutes('',''),null);assert.equal(C.minutes('2026-12-01T08:00:00','2026-12-01T07:00:00'),null);
 assert.equal(C.minutes('2026-12-01T08:00:00','2026-12-01T10:05:00'),125);
 assert.ok(loads.every(r=>r.esperaTotal===null||r.esperaTotal>=0));
});
test('alerta de atraso: somente cargas abertas com previsão válida anterior à referência',()=>{
 const ref='2026-12-29',r={status:'EM TRANSITO',entregaPrevista:'2026-12-28'};
 assert.equal(C.isOverdue(r,ref),true);
 for(const entregaPrevista of ['', '2026-12-29','2026-12-30','2026-02-31','28/12/2026'])assert.equal(C.isOverdue({...r,entregaPrevista},ref),false);
 assert.equal(C.isOverdue({...r,status:'FINALIZADO'},ref),false);
 assert.equal(C.filterLoads(loads,{...state,overdue:true}).length,21);
});
test('pontualidade: chegada inclusiva no prazo, exclusivamente finalizadas avaliáveis',()=>{
 const ref='2026-12-29',r={status:'FINALIZADO',entregaPrevista:'2026-12-28',chegadaCliente:'2026-12-28T23:59:00'};
 assert.equal(C.deliveryOutcome(r),'ON_TIME');
 assert.equal(C.deliveryOutcome({...r,chegadaCliente:'2026-12-29T00:00:00'}),'LATE');
 assert.equal(C.deliveryOutcome({...r,chegadaCliente:''}),null);
 assert.equal(C.deliveryOutcome({...r,status:'AGUARDANDO DESCARGA'}),null);
 const a=C.analytics([r,{...r,chegadaCliente:'2026-12-29T00:00:00'},{...r,chegadaCliente:''}],ref);
 assert.deepEqual([a.onTime,a.late,a.eligible,a.missing,a.rate],[1,1,2,1,.5]);
 assert.equal(C.analytics([],ref).rate,null);
});
test('indicadores gerenciais de dezembro e conciliação por cliente',()=>{
 const month=C.filterLoads(loads,{...state,mode:'month'});
 const a=C.analytics(month,state.today);
 assert.deepEqual([a.total,a.completed,a.overdue,a.onTime,a.eligible],[152,109,14,99,109]);
 const byClient=[...new Set(month.map(r=>r.cliente))].map(c=>C.analytics(month.filter(r=>r.cliente===c),state.today));
 for(const k of ['total','completed','overdue','onTime','eligible'])assert.equal(byClient.reduce((sum,x)=>sum+x[k],0),a[k]);
});
test('série mensal: ordem cronológica, meses vazios e virada do ano',()=>{
 const s=C.monthSeries(loads,'2026-12');
 assert.equal(s.length,6);assert.equal(s.at(-1).month,'2026-12');assert.equal(s.at(-1).total,152);
 assert.equal(s[0].total,0);assert.equal(s.reduce((sum,x)=>sum+x.total,0),288);
 assert.deepEqual(C.monthSeries([],'2027-02',3).map(r=>r.month),['2026-12','2027-01','2027-02']);
});
test('linha do tempo mostra apenas eventos registrados e mantém etapas ausentes pendentes',()=>{
 const r={programacao:'2026-12-29',chegadaCarregamento:'2026-12-29T06:28:00',saidaCarregamento:'2026-12-29T08:19:00',chegadaCliente:'',saidaCliente:''};
 const t=C.timeline(r);
 assert.equal(t.length,5);assert.deepEqual(t.map(e=>e.recorded),[true,true,true,false,false]);
 assert.equal(t[0].dateOnly,true);
});
