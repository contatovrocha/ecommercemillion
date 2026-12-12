#!/bin/bash
# Espelho diário da planilha da Rota Brusca. Uso: rota_espelhar.sh <link OneDrive> [pasta]
# Baixa a planilha, lê as abas dos closers e gera "select rb_espelhar(...)" para rodar no Supabase.
set -e
L="$1"; D=${2:-/tmp/rota}; mkdir -p "$D"; cd "$(dirname "$0")"
node rota_baixar.js "$L" "$D/rota.xlsx"
python3 -I rota_ler.py "$D/rota.xlsx" > "$D/rota.json"
python3 -I -c "import json,sys,datetime;d=json.load(open(sys.argv[1]));h=datetime.date.today();ini=(h.replace(day=1)-datetime.timedelta(days=1)).replace(day=1).isoformat();d=[x for x in d if x['data']>=ini];print(\"select rb_espelhar('\"+json.dumps(d,separators=(',',':')).replace(\"'\",\"''\")+\"'::jsonb);\")" "$D/rota.json" > "$D/rota.sql"
echo "SQL pronto em $D/rota.sql"
