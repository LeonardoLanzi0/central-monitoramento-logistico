"""Gera somente dados sintéticos, determinísticos e sem fonte externa."""
import csv, json, random
from datetime import date, datetime, timedelta, time
from pathlib import Path
ROOT = Path(__file__).resolve().parent
random.seed(20261229)
REF = date(2026,12,29)
CLIENTES = [
    ("Aurora Química (demo)", "Campinas", ["Solução industrial A", "Aditivo técnico B"], False),
    ("Horizonte Tratamentos (demo)", "Sorocaba", ["Composto técnico C", "Insumo industrial D"], False),
    ("Prisma Insumos (demo)", "Jundiaí", ["Matéria-prima E", "Solução técnica F"], True),
    ("Vértice Industrial (demo)", "Itu", ["Composto industrial G", "Produto técnico H"], True),
]
DESTINOS = ["Cajamar / SP","Limeira / SP","São José dos Campos / SP","Atibaia / SP","Pouso Alegre / MG","Resende / RJ","Piracicaba / SP","Extrema / MG"]
NOMES = ["Motorista Demo %02d" % i for i in range(1,37)]
STATUS = ["FINALIZADO","EM TRANSITO","AGUARDANDO CARREGAMENTO","AGUARDANDO DESCARGA","AGUARDANDO TROCA DE NOTA"]
rows = []
def iso(dt):
    return dt.strftime("%Y-%m-%dT%H:%M:%S") if dt else ""
def timestamp(d,h,m):
    return datetime.combine(d,time(h,m))
def load(i, prog, status, nf="", resolved=True):
    client,origin,products,driver_ok=CLIENTES[i%len(CLIENTES)]
    dest=DESTINOS[(i*3+i//7)%len(DESTINOS)]
    plate=f"DEMO-{(i%68)+1:03d}"
    if not resolved:
        prog=None
        nf=""
    elif not nf and i%11!=0:
        nf=str(900100000+i)
        if i%37==0: nf += "/" + str(900900000+i)
    arrival=timestamp(prog,6+i%4,(i*7)%60) if prog and status!="AGUARDANDO CARREGAMENTO" else (timestamp(prog,7,i%60) if prog and i%2==0 else None)
    departure=arrival+timedelta(minutes=35+(i*19)%235) if arrival and status not in ["AGUARDANDO CARREGAMENTO"] else None
    delivery_prog=prog+timedelta(days=1+i%3) if prog else None
    client_arr=departure+timedelta(hours=3+i%15) if departure and status in ["FINALIZADO","AGUARDANDO DESCARGA","AGUARDANDO TROCA DE NOTA"] else None
    # Alguns casos históricos chegam depois do prazo, para demonstrar pontualidade.
    if client_arr and status=="FINALIZADO" and i%9==0 and prog<=REF-timedelta(days=6):
        client_arr=timestamp(delivery_prog+timedelta(days=1+i%2),10,(i*7)%60)
    client_dep=client_arr+timedelta(minutes=25+(i*13)%245) if client_arr and status=="FINALIZADO" else None
    # Nenhum evento realizado pode ultrapassar o fim do dia de referência.
    if client_arr and client_arr.date()>REF:
        client_arr=None
        client_dep=None
        status="EM TRANSITO"
    elif client_dep and client_dep.date()>REF:
        client_dep=None
        status="AGUARDANDO DESCARGA"
    # A data da atualização não precisa coincidir com a programação.
    last=timestamp(min(REF,prog+timedelta(days=3)) if prog else REF,8+i%9,(i*7)%60)
    if client_dep and client_dep>last: last=client_dep+timedelta(minutes=15)
    elif client_arr and client_arr>last: last=client_arr+timedelta(minutes=15)
    elif departure and departure>last: last=departure+timedelta(minutes=15)
    if last.date()>REF: last=timestamp(REF,23,59)
    rec={
       "snapshotId": f"S{i:04d}-3","nf":nf,"cliente":client,"placa":plate,
       "motorista":NOMES[(i*7)%len(NOMES)] if driver_ok else "",
       "destino":dest if resolved else "", "localCarregamento":origin+" / SP",
       "produto":products[i%2],"programacao":prog.isoformat() if prog else "",
       "entregaPrevista":delivery_prog.isoformat() if delivery_prog else "",
       "chegadaCarregamento":iso(arrival),"saidaCarregamento":iso(departure),
       "chegadaCliente":iso(client_arr),"saidaCliente":iso(client_dep),
       "status":status, "atualizacao":iso(last),"fonteAtual":True
    }
    # Simula registros da manhã/tarde com o mesmo identificador.
    if resolved and i%3!=0:
        prev=rec.copy()
        prev["snapshotId"]=f"S{i:04d}-1"
        prev["atualizacao"]=iso(last-timedelta(hours=4))
        prev["fonteAtual"]=False
        if status=="FINALIZADO":
            prev["status"]="AGUARDANDO DESCARGA"; prev["saidaCliente"]=""
        elif status=="EM TRANSITO":
            prev["status"]="AGUARDANDO CARREGAMENTO"; prev["saidaCarregamento"]=""
        rows.append(prev)
    rows.append(rec)
    if resolved and i%7==0:
        duplicate=rec.copy(); duplicate["snapshotId"]=f"S{i:04d}-4"; rows.append(duplicate)
# Uma distribuição realista: meses anteriores finalizados, em andamento no período recente.
for i in range(1,289):
    if i<=32: prog=REF
    elif i<=152: prog=REF-timedelta(days=1+(i*11)%28)
    else: prog=REF-timedelta(days=29+(i*13)%68)
    if i<=32: status=random.choices(STATUS,[7,8,9,5,3])[0]
    elif prog>=REF-timedelta(days=12): status=random.choices(STATUS,[72,10,7,7,4])[0]
    else: status=random.choices(STATUS,[96,1,0,2,1])[0]
    load(i,prog,status)
# Linhas com identificação insuficiente: separadas do KPI por design, nunca inventa dados.
for i in range(289,294): load(i,None,"AGUARDANDO CARREGAMENTO",resolved=False)
rows.sort(key=lambda r:(r["atualizacao"],r["snapshotId"]))
(ROOT/"data"/"snapshots.json").write_text(json.dumps({"referenceDate":REF.isoformat(),"snapshots":rows},ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
with (ROOT/"data"/"snapshots.csv").open("w",encoding="utf-8-sig",newline="") as f:
    writer=csv.DictWriter(f,fieldnames=list(rows[0]),lineterminator="\n"); writer.writeheader(); writer.writerows(rows)
(ROOT/"js"/"demo-data.js").write_text("/* Dados 100% sintéticos. Gerado por generate-data.py. */\n(function(root){ const data="+json.dumps({"referenceDate":REF.isoformat(),"snapshots":rows},ensure_ascii=False,separators=(",",":"))+"; if(typeof module==='object'&&module.exports) module.exports=data; else root.DEMO_DATA=data; })(typeof globalThis!=='undefined'?globalThis:this);\n",encoding="utf-8")
print(f"{len(rows)} snapshots gerados; 288 viagens de origem e 5 pendências")
