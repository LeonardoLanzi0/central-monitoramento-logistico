'use strict';
const C=window.Monitoramento, data=window.DEMO_DATA, $=id=>document.getElementById(id);
const reference=data.referenceDate, monthNames=['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'];
let base=C.consolidate(data.snapshots), selected=null, toastTimer;
const state={mode:'month',month:reference.slice(0,7),today:reference,date:'',query:'',status:'',overdue:false,analyticsClient:'',page:1,size:10,sort:'programacao',desc:true};
const modes={
  analytics:['Indicadores gerenciais','Analise volume, conclusão e pontualidade das cargas programadas no período.'],
  month:['Visão geral','Acompanhe as cargas programadas no mês selecionado.'],
  today:['Cargas de hoje','Todas as cargas da data de referência, independentemente do status.'],
  active:['Em andamento','Cargas ainda não finalizadas em todas as datas.'],
  all:['Consulta geral','Todas as cargas consolidadas, independentemente da programação.'],
  client:['Consulta por cliente','Selecione um cliente e, se desejar, uma data de programação.'],
  nf:['Consulta por nota fiscal','Pesquise o número completo da NF, inclusive notas agrupadas.'],
  plate:['Consulta por placa','Pesquise a placa identificadora do cavalo do veículo.'],
  driver:['Consulta por motorista','Pesquise pelo nome do motorista, quando informado.'],
  date:['Consulta por data','Selecione uma data para consultar as cargas programadas.']
};
const safe=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const statusMap=Object.fromEntries(C.statusList.map(s=>[s.id,s]));
const statusHTML=id=>{const s=statusMap[id]||{singular:'Não classificado',color:'gray'};return '<span class="status '+s.color+'"><i aria-hidden="true"></i>'+safe(s.singular)+'</span>'};
const fmtNumber=n=>n.toLocaleString('pt-BR');
const fullMonth=ym=>monthNames[Number(ym.slice(5,7))-1]+' / '+ym.slice(0,4);
const timestamp=()=>new Intl.DateTimeFormat('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'}).format(new Date());
const contextRows=()=>C.filterLoads(base.loads,{...state,status:'',overdue:false});
const activeBase=()=>C.filterLoads(base.loads,{...state,status:''});
const activeRows=()=>C.sortLoads(C.filterLoads(base.loads,state),state.sort,state.desc);
function toast(message){clearTimeout(toastTimer);$('toast').textContent=message;$('toast').hidden=false;toastTimer=setTimeout(()=>{$('toast').hidden=true;},3300);}
function setMode(mode){
  state.mode=mode; state.query=''; state.overdue=false; state.analyticsClient='';$('analyticsClient').value=''; state.date=mode==='date'?reference:''; state.status='';state.page=1;
  $('searchInput').value='';$('clientSelect').value='';$('dateInput').value=state.date;
  render();
}
function resetFilters(){state.month=reference.slice(0,7); $('monthSelect').value=state.month.slice(5);$('yearSelect').value=state.month.slice(0,4);setMode('month');}
function renderContext(){
  $('viewTitle').textContent=modes[state.mode][0]; $('viewDescription').textContent=modes[state.mode][1];
  let ctx=['month','analytics'].includes(state.mode)?fullMonth(state.month):state.mode==='today'?C.day(reference):state.mode==='date'||(state.mode==='client'&&state.date)?C.day(state.date):'Todas as datas';
  $('contextLine').textContent=modes[state.mode][0]+' · '+ctx+(state.query?' · '+state.query:'')+(state.mode==='analytics'&&state.analyticsClient?' · '+state.analyticsClient:'');
  document.querySelectorAll('.nav-item').forEach(b=>{const active=b.dataset.mode===state.mode;b.classList.toggle('active',active);if(active)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  $('modeSelect').value=['all','client','nf','plate','driver','date'].includes(state.mode)?state.mode:'';
  $('monthFields').hidden=!['month','analytics'].includes(state.mode);
  $('analyticsClientFields').hidden=state.mode!=='analytics';
  $('operationalView').hidden=state.mode==='analytics';
  $('analyticsView').hidden=state.mode!=='analytics';
  $('clientFilter').hidden=state.mode!=='client';
  $('searchForm').hidden=!['nf','plate','driver'].includes(state.mode);
  $('dateFilter').hidden=!['date','client'].includes(state.mode);
  $('clearDate').textContent=state.mode==='date'?'Voltar à data de referência':'Todas as datas';
  $('dateLabel').textContent=state.mode==='client'?'Programação (opcional)':'Data de programação';
  $('dateInput').value=state.date;
  const labels={nf:['Número da NF','Ex.: 900100037'],plate:['Placa do cavalo','Ex.: DEMO-001'],driver:['Nome do motorista','Ex.: Motorista Demo 07']};
  if(labels[state.mode]){$('searchLabel').textContent=labels[state.mode][0];$('searchInput').placeholder=labels[state.mode][1];}
  $('clearFilters').hidden=state.mode==='month'&&state.month===reference.slice(0,7)&&!state.status&&!state.overdue;
  $('clearStatus').hidden=!state.status;
  $('clearStatus').textContent=state.status?(statusMap[state.status]?.label||'Status')+' ×':'Limpar status ×';
}
function renderAlerts(){
  const count=contextRows().filter(r=>C.isOverdue(r,reference)).length;
  $('alertBanner').hidden=count===0&&!state.overdue;
  $('alertBanner').classList.toggle('alert-active',state.overdue);
  $('alertTitle').textContent=fmtNumber(count)+(count===1?' carga com prazo vencido':' cargas com prazo vencido');
  $('alertToggle').textContent=state.overdue?'Mostrar todas as cargas':'Ver atrasadas';
  $('alertToggle').setAttribute('aria-pressed',String(state.overdue));
}
function renderCards(){
  const m=C.metrics(activeBase());
  const items=[{id:'',label:'Total de entregas',color:'total',icon:'▤'},...C.statusList];
  $('cards').innerHTML=items.map(s=>{
    const n=s.id?m[s.id]:m.total;
    const percent=s.id&&m.total?Math.round(n/m.total*100):0;
    return '<button type="button" class="metric '+s.color+(state.status===s.id?' selected':'')+'" data-status="'+safe(s.id)+'" aria-pressed="'+(state.status===s.id)+'"><div class="metric-top"><span class="metric-label">'+safe(s.label)+'</span><span class="metric-icon" aria-hidden="true">'+s.icon+'</span></div><span class="metric-number">'+fmtNumber(n)+'</span><span class="metric-share">'+(s.id?percent+'% da consulta':'Cargas no período')+'</span></button>';
  }).join('');
}
function renderRows(){
  const rows=activeRows(), total=rows.length,totalPages=Math.max(1,Math.ceil(total/state.size));
  state.page=Math.min(Math.max(1,state.page),totalPages);
  const start=(state.page-1)*state.size, list=rows.slice(start,start+state.size);
  $('resultCount').textContent=fmtNumber(total)+(total===1?' carga encontrada':' cargas encontradas')+(state.status?' · '+(statusMap[state.status]?.label||state.status):'')+(state.overdue?' · Prazo vencido':'');
  $('empty').hidden=total!==0;
  $('loadRows').innerHTML=list.map(r=>'<tr'+(C.isOverdue(r,reference)?' class="overdue-row"':'')+'><td><span class="nf">'+(r.nf?safe(r.nf):'<span class="missing">NF pendente</span>')+'</span><span class="prog">'+C.day(r.programacao)+'</span></td><td><span class="plate">'+safe(r.placa||'—')+'</span></td><td>'+safe(r.cliente)+'</td><td>'+statusHTML(r.status)+(C.isOverdue(r,reference)?'<span class="late-label">! Prazo vencido</span>':'')+'</td><td>'+safe(r.motorista||'—')+'</td><td>'+safe(C.wait(r.esperaTotal))+'</td><td><button type="button" class="detail-button" data-id="'+safe(r.id)+'" aria-label="Detalhes da carga '+safe(r.nf||r.placa)+'">Ver detalhes</button></td></tr>').join('');
  $('pageInfo').textContent=total?fmtNumber(start+1)+'–'+fmtNumber(Math.min(start+state.size,total))+' de '+fmtNumber(total)+' registros':'0 registros';
  $('prevPage').disabled=state.page===1;$('nextPage').disabled=state.page===totalPages;
  let pages=[...new Set([1,...Array.from({length:3},(_,i)=>state.page+i-1).filter(p=>p>1&&p<totalPages),totalPages])].sort((a,b)=>a-b);
  $('pageNumbers').innerHTML=pages.map((n,i)=>(i&&n>pages[i-1]+1?'<span class="ellipsis">…</span>':'')+'<button type="button" data-page="'+n+'" '+(n===state.page?'class="active" aria-current="page"':'')+' aria-label="Página '+n+'">'+n+'</button>').join('');
  document.querySelectorAll('[data-sort]').forEach(b=>{b.querySelector('span').textContent=b.dataset.sort===state.sort?(state.desc?'▼':'▲'):'';b.closest('th').setAttribute('aria-sort',b.dataset.sort===state.sort?(state.desc?'descending':'ascending'):'none')});
}
function renderQuality(){
  $('quality').textContent=fmtNumber(base.sourceCount)+' registros lidos · '+fmtNumber(base.loads.length)+' cargas consolidadas · '+base.unresolved.length+' pendências';
}
const percent=v=>v==null?'—':new Intl.NumberFormat('pt-BR',{style:'percent',maximumFractionDigits:1}).format(v);
function analyticsCard(title,value,sub,color='total'){
  return '<div class="analytic-metric '+color+'"><span>'+safe(title)+'</span><strong>'+safe(value)+'</strong><small>'+safe(sub)+'</small></div>';
}
function renderAnalytics(){
  const all=base.loads.filter(r=>!state.analyticsClient||r.cliente===state.analyticsClient);
  const scoped=all.filter(r=>r.programacao?.startsWith(state.month));
  const a=C.analytics(scoped,reference);
  $('analyticsCards').innerHTML=[
    analyticsCard('Cargas programadas',fmtNumber(a.total),fullMonth(state.month)),
    analyticsCard('Finalizadas',fmtNumber(a.completed),percent(a.total?a.completed/a.total:null)+' do total','green'),
    analyticsCard('Pontualidade da chegada',percent(a.rate),a.eligible?fmtNumber(a.onTime)+' de '+fmtNumber(a.eligible)+' avaliáveis':'Sem entregas avaliáveis','blue'),
    analyticsCard('Atrasos em aberto',fmtNumber(a.overdue),'Prazo anterior a '+C.day(reference),'red')
  ].join('');
  const series=C.monthSeries(all,state.month,6);
  const max=Math.max(1,...series.map(r=>r.total));
  $('trendChart').innerHTML=series.map(r=>{
    const label=monthNames[Number(r.month.slice(5,7))-1].slice(0,3)+'/'+r.month.slice(2,4);
    const width=100*r.total/max,completed=100*r.completed/max;
    return '<div class="trend-row"><span class="trend-month">'+safe(label)+'</span><div class="trend-track" role="img" aria-label="'+safe(fullMonth(r.month)+': '+r.total+' programadas, '+r.completed+' finalizadas')+'"><div class="trend-total" style="width:'+width+'%"></div><div class="trend-done" style="width:'+completed+'%"></div></div><span class="trend-number">'+fmtNumber(r.completed)+' / '+fmtNumber(r.total)+'</span></div>';
  }).join('');
  const clients=[...new Set(all.map(r=>r.cliente))].map(client=>({client,...C.analytics(scoped.filter(r=>r.cliente===client),reference)})).sort((a,b)=>b.total-a.total||a.client.localeCompare(b.client,'pt-BR'));
  const clientMax=Math.max(1,...clients.map(c=>c.total));
  $('clientChart').innerHTML=clients.map(c=>'<div class="client-chart-row"><div class="client-chart-label"><strong>'+safe(c.client)+'</strong><span>'+fmtNumber(c.total)+' cargas</span></div><div class="client-track" role="img" aria-label="'+safe(c.client+': '+c.completed+' de '+c.total+' finalizadas')+'"><div class="trend-total" style="width:'+100*c.total/clientMax+'%"></div><div class="trend-done" style="width:'+100*c.completed/clientMax+'%"></div></div><small>'+fmtNumber(c.completed)+' finalizadas · '+percent(c.total?c.completed/c.total:null)+'</small></div>').join('');
  $('performanceRows').innerHTML=clients.map(c=>'<tr><td><strong>'+safe(c.client)+'</strong></td><td>'+fmtNumber(c.total)+'</td><td>'+fmtNumber(c.completed)+'</td><td>'+fmtNumber(c.total-c.completed)+'</td><td><span class="'+(c.overdue?'late-count':'')+'">'+fmtNumber(c.overdue)+'</span></td><td>'+fmtNumber(c.onTime)+' / '+fmtNumber(c.eligible)+'</td><td>'+percent(c.rate)+'</td></tr>').join('');
  $('analyticsNote').textContent='Pontualidade = chegada ao cliente até a data prevista (inclusive) ÷ finalizadas avaliáveis. '+(a.missing?a.missing+' finalizada(s) sem dados suficientes excluída(s) do cálculo. ':'')+'Atrasos abertos consideram a data de referência simulada, não a hora atual.';
}
function render(){renderContext();if(state.mode==='analytics')renderAnalytics();else{renderAlerts();renderCards();renderRows();}renderQuality();}
function field(label,value){return '<div class="detail-item"><small>'+safe(label)+'</small><strong>'+safe(value||'Não informado')+'</strong></div>';}
function waitDetail(v){return v===null?'Não registrado':C.wait(v);}
function timelineHTML(r){
  const events=C.timeline(r);
  return '<section class="timeline-section" aria-label="Linha do tempo da carga"><h3>Linha do tempo</h3><ol class="timeline">'+events.map(e=>'<li class="'+(e.recorded?'recorded':'pending')+'"><span class="timeline-dot" aria-hidden="true">'+(e.recorded?'✓':'·')+'</span><strong>'+safe(e.label)+'</strong><small>'+safe(e.recorded?(e.dateOnly?C.day(e.date):C.dateTime(e.date)):'Não registrado')+'</small></li>').join('')+'</ol></section>';
}
function detailBody(r){
  const showDriver=Boolean(r.motorista);
  const fields=[['Nota fiscal',r.nf],['Placa do cavalo',r.placa],['Cliente',r.cliente],['Local de carregamento',r.localCarregamento],['Destino',r.destino],['Produto',r.produto]];
  if(showDriver)fields.push(['Motorista',r.motorista]);
  return '<div class="modal-summary">'+statusHTML(r.status)+(C.isOverdue(r,reference)?'<span class="late-label">! Prazo vencido</span>':'')+'<span class="summary-text">PROG: '+C.day(r.programacao)+' &nbsp;·&nbsp; Entrega prevista: '+C.day(r.entregaPrevista)+'</span></div>'+timelineHTML(r)+'<div class="detail-grid">'+fields.map(x=>field(...x)).join('')+'</div><section class="modal-stage"><h3>Carregamento <span>· Origem</span></h3><div class="stage-grid">'+field('Data e hora de chegada',C.dateTime(r.chegadaCarregamento))+field('Data e hora de saída',C.dateTime(r.saidaCarregamento))+field('Tempo de espera',waitDetail(r.esperaCarregamento))+'</div></section><section class="modal-stage"><h3>Descarga no cliente <span>· Destino</span></h3><div class="stage-grid">'+field('Data e hora de chegada',C.dateTime(r.chegadaCliente))+field('Data e hora de saída',C.dateTime(r.saidaCliente))+field('Tempo de espera',waitDetail(r.esperaDescarga))+'</div></section><div class="modal-total">Tempo total de espera registrado: '+safe(waitDetail(r.esperaTotal))+'</div>';
}
function showDetails(id){
  selected=base.loads.find(r=>r.id===id);
  if(!selected)return;
  $('detailContent').innerHTML=detailBody(selected);
  $('printArea').innerHTML='<header class="report-heading"><p>ROTA CLARA · CENTRAL DE MONITORAMENTO · AMBIENTE FICTÍCIO</p><h1>Relatório de detalhes da entrega</h1><p>Dados exclusivamente demonstrativos. Consulta '+safe(timestamp())+'</p></header>'+detailBody(selected)+'<p class="report-footer">Último registro da carga: '+safe(C.dateTime(selected.atualizacao))+' · Projeto de portfólio de Leonardo Lanzi</p>';
  $('detailDialog').showModal();$('closeModal').focus();
}
$('referenceDate').textContent=C.day(reference);
$('lastUpdate').textContent='Base sintética carregada · '+timestamp();
$('monthSelect').innerHTML=monthNames.map((m,i)=>'<option value="'+String(i+1).padStart(2,'0')+'">'+m+'</option>').join('');
const years=[...new Set([reference.slice(0,4),...base.loads.map(r=>r.programacao.slice(0,4)).filter(Boolean)])].sort().reverse();
$('yearSelect').innerHTML=years.map(y=>'<option>'+safe(y)+'</option>').join('');
$('monthSelect').value=state.month.slice(5);$('yearSelect').value=state.month.slice(0,4);
const clientOptions=[...new Set(base.loads.map(r=>r.cliente))].sort().map(c=>'<option value="'+safe(c)+'">'+safe(c)+'</option>').join('');
$('clientSelect').innerHTML+=clientOptions;
$('analyticsClient').innerHTML+=clientOptions;
$('analyticsClient').addEventListener('change',e=>{state.analyticsClient=e.target.value;render();});
$('alertToggle').addEventListener('click',()=>{state.overdue=!state.overdue;state.status='';state.page=1;render();});
document.querySelectorAll('.nav-item').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
$('modeSelect').addEventListener('change',e=>setMode(e.target.value||'month'));
$('clientSelect').addEventListener('change',e=>{state.query=e.target.value;state.overdue=false;state.page=1;render();});
$('searchForm').addEventListener('submit',e=>{e.preventDefault();state.query=$('searchInput').value.trim();state.overdue=false;state.page=1;render();});
$('searchInput').addEventListener('search',()=>{if(!$('searchInput').value){state.query='';state.overdue=false;state.page=1;render();}});
$('dateInput').addEventListener('change',e=>{state.date=e.target.value|| (state.mode==='date'?reference:'');state.overdue=false;state.page=1;render();});
$('clearDate').addEventListener('click',()=>{state.date=state.mode==='date'?reference:'';state.overdue=false;state.page=1;render();});
$('clearFilters').addEventListener('click',resetFilters);$('emptyClear').addEventListener('click',resetFilters);
$('clearStatus').addEventListener('click',()=>{state.status='';state.page=1;render();});
$('monthSelect').addEventListener('change',changeMonth);$('yearSelect').addEventListener('change',changeMonth);
function changeMonth(){state.month=$('yearSelect').value+'-'+$('monthSelect').value;state.status='';state.overdue=false;state.page=1;render();}
$('cards').addEventListener('click',e=>{const b=e.target.closest('[data-status]');if(!b)return;state.status=state.status===b.dataset.status?'':b.dataset.status;state.page=1;render();});
$('loadRows').addEventListener('click',e=>{const b=e.target.closest('[data-id]');if(b)showDetails(b.dataset.id);});
document.querySelectorAll('[data-sort]').forEach(b=>b.addEventListener('click',()=>{if(state.sort===b.dataset.sort)state.desc=!state.desc;else{state.sort=b.dataset.sort;state.desc=false;}state.page=1;renderRows();}));
$('pageSize').addEventListener('change',e=>{state.size=Number(e.target.value);state.page=1;renderRows();});
$('prevPage').addEventListener('click',()=>{state.page--;renderRows();});
$('nextPage').addEventListener('click',()=>{state.page++;renderRows();});
$('pageNumbers').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b){state.page=Number(b.dataset.page);renderRows();}});
$('closeModal').addEventListener('click',()=>$('detailDialog').close());$('closeModal2').addEventListener('click',()=>$('detailDialog').close());
$('detailDialog').addEventListener('click',e=>{if(e.target===$('detailDialog')){const r=$('detailDialog').getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)$('detailDialog').close();}});
$('printBtn').addEventListener('click',()=>{if(selected)window.print();});
$('refreshBtn').addEventListener('click',()=>{
  const updated=C.consolidate(data.snapshots);
  if(!updated.loads.length){toast('Falha ao consultar a base. Dados anteriores preservados.');return;}
  base=updated;render();$('lastUpdate').textContent='Base sintética recarregada · '+timestamp();toast('Demonstração atualizada · '+fmtNumber(base.loads.length)+' cargas consolidadas');
});
const mobile=window.matchMedia('(max-width:760px)');
function updateMenu(collapsed){$('shell').classList.toggle('collapsed',collapsed);$('toggleMenu').setAttribute('aria-expanded',String(!collapsed));$('toggleMenu').setAttribute('aria-label',collapsed?'Expandir menu':'Recolher menu');$('toggleMenu').title=collapsed?'Expandir menu':'Recolher menu';}
$('toggleMenu').addEventListener('click',()=>updateMenu(!$('shell').classList.contains('collapsed')));
mobile.addEventListener('change',e=>updateMenu(e.matches));
updateMenu(mobile.matches);render();
