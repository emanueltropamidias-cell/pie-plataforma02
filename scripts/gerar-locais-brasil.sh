#!/usr/bin/env bash
# Gera e sobe os locais de votação de todos os estados, nos três anos.
# Apaga o zip de seção de cada estado depois de usado (são ~5 GB por ano).
#   bash scripts/gerar-locais-brasil.sh [UF ...]
cd "$(dirname "$0")/.."
UFS=${*:-"AC AL AM AP CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO"}
for uf in $UFS; do
  for ano in 2022 2024 2026; do
    [ "$uf" = DF ] && [ "$ano" = 2024 ] && continue   # o DF não tem eleição municipal
    echo "== $uf $ano $(date +%H:%M)"
    node --max-old-space-size=12288 scripts/gerar-eleicao-locais.mjs --ano=$ano --uf=$uf 2>&1 | grep -v "%" | tail -3 || { echo "FALHOU $uf $ano"; continue; }
    node scripts/subir-eleicao-arquivos.mjs --ano=$ano --apenas="^locais/$uf/" --confirmo 2>&1 | tail -1
    rm -f ".cache/tse/votacao_secao_${ano}_${uf}.zip"
  done
done
echo "FIM $(date +%H:%M)"
