#!/usr/bin/env bash
# Roda um teste de SQL num Postgres do Supabase descartável: sobe o contêiner, monta o banco com o banco-inteiro.sql,
# roda o teste e apaga o contêiner, dê certo ou não. Nada fala com o banco de produção.
# Uso: ferramentas/testar-banco.sh testes/banco/046_separar_sozinho.sh
# O teste diz na linha "-- Migração: 0NN_nome.sql" (ou "# Migração:" no .sh) qual migração roda uma segunda vez.
set -euo pipefail
teste="$1"
raiz="$(cd "$(dirname "$0")/.." && pwd)"
nome="rota-teste-banco-$$"
imagem="public.ecr.aws/supabase/postgres:17.11.0.004"
log="${TMPDIR:-/tmp}/$nome.log"
echo "montagem do banco: $log"
trap 'docker rm -f "$nome" >/dev/null 2>&1 || true' EXIT
docker run -d --name "$nome" -e POSTGRES_PASSWORD=teste "$imagem" >/dev/null
for _ in $(seq 1 60); do
  docker exec "$nome" pg_isready -U postgres -h localhost >/dev/null 2>&1 && break
  sleep 2
done
# o pg_isready responde antes de a imagem terminar os scripts de início dela
sleep 5
psql() { docker exec -i "$nome" psql -v ON_ERROR_STOP=1 -q -U postgres -h localhost -d postgres "$@"; }
psql < "$raiz/supabase/banco-inteiro.sql" >> "$log" 2>&1 || { echo "o banco-inteiro.sql falhou: veja $log"; exit 1; }
# a migração do teste de novo, sozinha: ela pode rodar duas vezes (o banco-inteiro.sql inteiro de novo, não: a 004
# troca a forma da posicoes e a de depois recusa, defeito antigo anotado no ABERTO)
migracao="$(sed -n -E 's/^(--|#) Migração: //p' "$raiz/$teste")"
if [ -n "$migracao" ]; then
  psql < "$raiz/supabase/$migracao" >> "$log" 2>&1 || { echo "$migracao de novo falhou: veja $log"; exit 1; }
fi
# o .sh é o teste que precisa de mais de uma conexão; ele usa a função psql e a variável raiz daqui
case "$teste" in
  *.sh) source "$raiz/$teste" ;;
  *) psql < "$raiz/$teste" ;;
esac
