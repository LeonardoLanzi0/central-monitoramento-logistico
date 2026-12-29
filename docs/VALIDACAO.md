# Validação

## Testes de regras de negócio (11 executados)

- [x] 526 snapshots, 288 cargas identificadas e 5 pendências, sem chaves duplicadas.
- [x] Seleção da última atualização e desempate consistente.
- [x] Recortes mensal, diário, geral, em andamento e data específica.
- [x] Combinação cliente/data e indicadores por status.
- [x] Pesquisa de NF exata, NF agrupada, placa e motorista.
- [x] Valores nulos e intervalos inválidos sem contagem inventada.
- [x] Atraso em aberto, data inclusiva e datas inválidas.
- [x] Pontualidade da chegada e exclusão de registros incompletos.
- [x] Conciliação dos indicadores por cliente/mês.
- [x] Série mensal com lacunas e virada de ano.
- [x] Linha do tempo com eventos ausentes sinalizados.

## Roteiro de conferência visual e funcional

A automação de interface está em `tests/ui.test.js`. Execute-a com Chromium/Playwright instalado. O roteiro completo local de Playwright (incluindo mídia de impressão e viewport móvel) não foi executado. Em sessão interativa no navegador, foram confirmados alertas, indicadores, navegação, filtros, linha do tempo, preparação do relatório, paginação, menu e atualização; as telas de operação, análise gerencial e detalhes foram conferidas visualmente.

1. Abra `index.html`. A visão geral do mês deve exibir **152 cargas** e 6 indicadores.
2. Clique em Cargas de hoje: **32 cargas** de 29/12/2026.
3. No filtro Geral: **288 cargas**, independentemente de data.
4. Clique em um card de status: os resultados devem corresponder àquele status, sem recalcular os outros cards a partir do filtro de status.
5. Selecione Nota fiscal e procure **900900037**: deve mostrar um registro com NF agrupada 900100037/900900037. Busque apenas os primeiros dígitos e confirme uma consulta vazia.
6. Selecione Cliente, escolha Aurora Química (demo) e 29/12/2026. Confira cliente e data. Nenhum motorista deve ser apresentado para o cliente.
7. Pesquise placa **DEMO-001** e depois nome **Motorista Demo 07**.
8. Selecione data de programação e escolha 28/12/2026. Os cards e a tabela devem mudar. Volte à data de referência.
9. Clique em Ver detalhes, confira os campos e use Imprimir relatório. A prévia de impressão deve mostrar somente os detalhes da carga, não o dashboard.
10. Recolha/expanda o menu, ordene colunas e navegue páginas.
11. Clique em Atualizar e confirme o feedback e contagens.
12. Teste em tela estreita: sem rolagem horizontal da página, tabela com rolagem própria.

## Conferência de indicadores (versão 2.0)

- [x] Visão geral de dezembro: 152 programadas; 14 com prazo vencido.
- [x] Botão Ver atrasadas apresenta 14 registros e marca as linhas; retornar remove o filtro.
- [x] Indicadores de dezembro: 109 finalizadas, 90,8% de pontualidade (99/109) e 14 em atraso aberto.
- [x] Filtro de cliente Aurora: 38 programadas; filtro de mês atualiza o recorte.
- [x] Linha do tempo: cinco etapas, diferenciando eventos ausentes.
- [x] Relatório preparado sem exibir o conteúdo de impressão na tela normal.
- [ ] Prévia de impressão física/PDF em cada navegador e viewport móvel: executar teste local e revisão manual.
