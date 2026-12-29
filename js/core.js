/* Regras de negócio puras, compartilhadas pela interface e pelos testes. */
(function(root,factory){ const obj=factory(); if(typeof module==='object'&&module.exports) module.exports=obj; else root.Monitoramento=obj; })(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const statusList=[
    {id:'FINALIZADO',label:'Finalizadas',singular:'Finalizada',color:'green',icon:'✓'},
    {id:'EM TRANSITO',label:'Em trânsito',singular:'Em trânsito',color:'orange',icon:'→'},
    {id:'AGUARDANDO CARREGAMENTO',label:'Aguardando carregamento',singular:'Aguardando carregamento',color:'purple',icon:'⇧'},
    {id:'AGUARDANDO DESCARGA',label:'Aguardando descarga',singular:'Aguardando descarga',color:'yellow',icon:'⇩'},
    {id:'AGUARDANDO TROCA DE NOTA',label:'Aguardando troca de nota',singular:'Aguardando troca de nota',color:'blue',icon:'↻'}
  ];
  const norm=s=>String(s??'').trim().normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const plate=s=>norm(s).replace(/[^A-Z0-9]/g,'');
  const tokens=s=>String(s??'').split(/[\s\/;,|]+/).map(x=>x.trim()).filter(Boolean);
  function key(r){
    const client=norm(r.cliente), nf=tokens(r.nf).sort().join('/');
    if(client&&nf) return client+'|NF|'+nf;
    if(client&&plate(r.placa)&&r.programacao&&norm(r.destino))return client+'|PROG|'+plate(r.placa)+'|'+r.programacao+'|'+norm(r.destino);
    return '';
  }
  function fallbackKey(r){
    return norm(r.cliente)&&plate(r.placa)&&r.programacao&&norm(r.destino)?[norm(r.cliente),plate(r.placa),r.programacao,norm(r.destino)].join('|'):'';
  }
  function minutes(start,end){
    if(!start||!end)return null;
    const value=(new Date(end)-new Date(start))/60000;
    return Number.isFinite(value)&&value>=0?Math.round(value):null;
  }
  function consolidate(input){
    const byKey=new Map(), unresolved=[], nfByFallback=new Map();
    // Vincula registro sem NF a registro COM NF apenas quando a chave alternativa é inequívoca.
    for(const r of input){
      const alternative=fallbackKey(r);
      if(alternative&&tokens(r.nf).length){
        const ns=nfByFallback.get(alternative)||new Set(); ns.add(key(r)); nfByFallback.set(alternative,ns);
      }
    }
    for(const r of input){
      let k=key(r);
      const matches=nfByFallback.get(fallbackKey(r));
      if(!tokens(r.nf).length&&matches?.size===1) k=[...matches][0];
      if(!k){if(r.fonteAtual)unresolved.push(r);continue;}
      if(!tokens(r.nf).length&&matches?.size>1){if(r.fonteAtual)unresolved.push(r);continue;}
      const prev=byKey.get(k);
      if(!prev||r.atualizacao>prev.atualizacao||(r.atualizacao===prev.atualizacao&&r.snapshotId>prev.snapshotId))byKey.set(k,r);
    }
    const loads=[...byKey].map(([id,r])=>{
      const load=minutes(r.chegadaCarregamento,r.saidaCarregamento), unload=minutes(r.chegadaCliente,r.saidaCliente);
      return {...r,id,esperaCarregamento:load,esperaDescarga:unload,esperaTotal:load===null&&unload===null?null:(load??0)+(unload??0)};
    });
    return {loads,unresolved,sourceCount:input.length};
  }
  function filterLoads(rows,state){
    return rows.filter(r=>{
      if(state.mode==='month'&&(!r.programacao||!r.programacao.startsWith(state.month)))return false;
      if(state.mode==='today'&&r.programacao!==state.today)return false;
      if(state.mode==='active'&&r.status==='FINALIZADO')return false;
      if(state.mode==='date'&&state.date&&r.programacao!==state.date)return false;
      if(state.mode==='client'&&state.date&&r.programacao!==state.date)return false;
      const query=String(state.query??'').trim();
      if(query){
        if(state.mode==='client'&&norm(r.cliente)!==norm(query))return false;
        if(state.mode==='nf'&&!tokens(r.nf).includes(query)&&String(r.nf)!==query)return false;
        if(state.mode==='plate'&&plate(r.placa)!==plate(query))return false;
        if(state.mode==='driver'&&!norm(r.motorista).includes(norm(query)))return false;
      }
      if(state.overdue&&!isOverdue(r,state.today))return false;
      return !state.status||state.status===r.status;
    });
  }
  // A data de entrega é inclusiva: um prazo para hoje ainda não está vencido.
  function validDay(s){
    if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;
    const d=new Date(s+'T00:00:00Z');return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===s;
  }
  function isOverdue(r,today){return r.status!=='FINALIZADO'&&validDay(r.entregaPrevista)&&validDay(today)&&r.entregaPrevista<today;}
  function deliveryOutcome(r){
    // Pontualidade da chegada: não presume que uma data de descarga seja a chegada.
    if(r.status!=='FINALIZADO'||!validDay(r.entregaPrevista))return null;
    const arrival=String(r.chegadaCliente||'').slice(0,10);
    return validDay(arrival)?(arrival<=r.entregaPrevista?'ON_TIME':'LATE'):null;
  }
  function analytics(rows,today){
    const total=rows.length, completed=rows.filter(r=>r.status==='FINALIZADO').length;
    const overdue=rows.filter(r=>isOverdue(r,today)).length;
    const outcomes=rows.map(deliveryOutcome);
    const onTime=outcomes.filter(x=>x==='ON_TIME').length, late=outcomes.filter(x=>x==='LATE').length;
    const eligible=onTime+late;
    return {total,completed,overdue,onTime,late,eligible,missing:completed-eligible,rate:eligible?onTime/eligible:null};
  }
  function monthSeries(rows,endMonth,months=6){
    const [year,mo]=endMonth.split('-').map(Number);
    return Array.from({length:months},(_,i)=>{
      const d=new Date(Date.UTC(year,mo-1-(months-1-i),1));
      const month=d.toISOString().slice(0,7);
      const period=rows.filter(r=>r.programacao?.startsWith(month));
      return {month,total:period.length,completed:period.filter(r=>r.status==='FINALIZADO').length};
    });
  }
  function timeline(r){
    return [
      {label:'Programação',date:r.programacao||'',dateOnly:true},
      {label:'Chegada na origem',date:r.chegadaCarregamento||''},
      {label:'Saída da origem',date:r.saidaCarregamento||''},
      {label:'Chegada ao cliente',date:r.chegadaCliente||''},
      {label:'Saída do cliente',date:r.saidaCliente||''},
    ].map(e=>({...e,recorded:Boolean(e.date)}));
  }
  function metrics(rows){return {total:rows.length,...Object.fromEntries(statusList.map(s=>[s.id,rows.filter(r=>r.status===s.id).length]))};}
  function sortLoads(rows,key='programacao',desc=true){
    return [...rows].sort((a,b)=>{
      const av=a[key],bv=b[key];
      if(av==null||av==='')return bv==null||bv===''?String(a.id).localeCompare(String(b.id)):1;
      if(bv==null||bv==='')return -1;
      const result=typeof av==='number'&&typeof bv==='number'?av-bv:String(av).localeCompare(String(bv),'pt-BR',{numeric:true,sensitivity:'base'});
      return (desc?-1:1)*result||String(a.id).localeCompare(String(b.id));
    });
  }
  function day(s){return s?String(s).slice(0,10).split('-').reverse().join('/'):'—';}
  function dateTime(s){return s?day(s)+' · '+s.slice(11,16):'Não registrado';}
  function wait(v){return v==null?'—':v<60?v+' min':Math.floor(v/60)+'h '+String(v%60).padStart(2,'0')+'min';}
  return {statusList,norm,plate,tokens,key,minutes,consolidate,filterLoads,metrics,sortLoads,day,dateTime,wait,validDay,isOverdue,deliveryOutcome,analytics,monthSeries,timeline};
});
