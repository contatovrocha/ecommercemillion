"""Lê as abas dos closers da planilha da Rota Brusca e imprime o JSON diário (closer, data, venda, leads, vl, conv, vc)."""
import sys, json, datetime, openpyxl
CLOSERS = {'Guilherme Barreto': 'guilherme', 'Jhony Fernandes': 'jhony'}
def num(v): return v if isinstance(v, (int, float)) else 0
wb = openpyxl.load_workbook(sys.argv[1], data_only=True)
out = []
for aba, cid in CLOSERS.items():
    rows = list(wb[aba].iter_rows(values_only=True))
    h = next(i for i, r in enumerate(rows) if r and r[0] == 'Data')
    nomes = [str(x or '').lower() for x in rows[h]]
    def col(*k): return next((i for i, x in enumerate(nomes) if all(t in x for t in k)), None)
    iv, il, ivl, ic, ivc = col('venda di'), col('leads novos'), col('vendas p/ lead'), col('conversas'), col('vendas', 'conv')
    if ivc == ic: ivc = None
    for r in rows[h + 1:]:
        d = r[0]
        if not isinstance(d, datetime.datetime): continue
        g = lambda i: num(r[i]) if i is not None and i < len(r) else 0
        it = dict(closer=cid, data=d.date().isoformat(), venda=round(g(iv), 2), leads=int(g(il)), vl=int(g(ivl)), conv=int(g(ic)), vc=int(g(ivc)))
        if any(it[k] for k in ('venda', 'leads', 'vl', 'conv', 'vc')): out.append(it)
print(json.dumps(out, ensure_ascii=False))
