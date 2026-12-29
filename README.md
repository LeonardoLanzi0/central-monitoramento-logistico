# Rota Clara — Central de Monitoramento Logístico

Dashboard operacional de logística para consulta de cargas, programação, notas fiscais, placas, clientes e status.  
**Projeto demonstrativo de portfólio de Leonardo Lanzi. Todos os dados, nomes, placas, notas fiscais e marcas do projeto são fictícios.** Não há integração com nenhuma empresa, serviço externo ou base de produção.

## Demonstração online

**[Acessar o painel interativo](https://leonardolanzi0.github.io/central-monitoramento-logistico/)** — sem login ou instalação.

## Objetivo

Em uma operação de follow-up, uma viagem pode aparecer mais de uma vez na atualização da manhã e da tarde. Somar as linhas do acompanhamento sem tratamento pode distorcer os indicadores. Esta demonstração transforma registros de acompanhamento em cargas identificadas, exibe o registro mais recente de cada viagem e permite investigar as entregas com uma interface operacional.

## Visão do projeto — versão 2.0

Abra `index.html` no navegador (não é necessária instalação). A demonstração usa data de referência fixa de **29/12/2026**, que mantém os recortes de dia e mês reproduzíveis em qualquer data de acesso.

O dashboard oferece:

- Visão geral do mês, cargas de hoje e cargas em andamento.
- Consulta Geral para todas as datas.
- Filtro por cliente com data de programação opcional; NF exata (inclusive se agrupada com outras NFs); placa do cavalo; motorista; e data.
- Seis indicadores operacionais interativos, com cores para cada status.
- Alertas de prazo vencido: cargas abertas cuja previsão é anterior à data de referência, com consulta rápida das atrasadas.
- Aba **Indicadores**: volume mensal, conclusão, pontualidade da chegada, atrasos em aberto, evolução dos últimos seis meses e comparação por cliente, com filtros de mês/ano e cliente.
- Galeria ordenável, paginação, estados vazios e menu recolhível.
- Modal HTML5 com linha do tempo das etapas registradas, NF, placa, cliente, local de carregamento, destino, produto, data de programação, previsão de entrega, chegadas, saídas e esperas no carregamento e na descarga.
- Relatório de impressão exclusivo da entrega selecionada.
- Recarregamento local da base fictícia e rodapé com informações de qualidade.

## Base de dados

| Elemento | Quantidade |
|---|---:|
| Registros brutos de acompanhamento | 526 |
| Cargas identificadas e consolidadas | 288 |
| Pendências atuais sem chave suficiente | 5 |
| Cargas no mês de referência | 152 |
| Cargas no dia de referência | 32 |
| Finalizadas no mês de referência | 109 |
| Pontualidade de chegada no mês | 90,8% (99 de 109 avaliáveis) |
| Cargas em atraso no mês de referência | 14 |

A base contém snapshots sintéticos dos quatro clientes demonstrativos. Dois não registram motorista, reproduzindo a necessidade de respeitar diferenças de layout e preenchimento das fontes. As placas usam o formato **DEMO-XXX**, sem corresponder a placas reais. Os nomes dos motoristas são identificadores genéricos.

A chave primária lógica utiliza cliente + NF; na falta de NF, cliente + placa + programação + destino. Se uma chave alternativa puder ser associada a uma única NF, a consolidação vincula os registros. Se for ambígua, a linha atual fica pendente. Para cada chave, a versão mais recente é mantida, com critério determinístico de desempate. A contagem exclui pendências não identificáveis. O tempo de espera corresponde ao intervalo entre chegada e saída quando ambos existem; informação ausente é representada por traço, não por zero. O tempo total soma os intervalos conhecidos e é identificado nos detalhes como tempo **registrado**, sem presumir intervalos ausentes.

## Regras dos indicadores gerenciais

- **Atraso em aberto:** carga não finalizada com data prevista válida estritamente anterior à data de referência do demo. Uma entrega prevista para hoje não é considerada atrasada.
- **Pontualidade de chegada:** chegadas ao cliente na data prevista ou antes, entre cargas finalizadas com previsão e chegada registradas. Nulos não entram no denominador; ausência de registros é exibida como “—”.
- **Cargas finalizadas:** status FINALIZADO no snapshot consolidado. Os gráficos usam a data de programação para definir a coorte mensal, não a data de finalização.
- **Evolução mensal:** seis meses até o mês escolhido, utilizando as cargas programadas em cada mês e o status consolidado na referência. Não representa uma série histórica de status observados em cada fechamento.
- **Linha do tempo:** programação e eventos reais registrados, com etapas não preenchidas marcadas como “Não registrado”. Não estima chegadas nem saídas.

## Tecnologias

- HTML5, CSS responsivo e JavaScript (sem dependências de execução)
- JavaScript modular: consolidação, filtros, indicadores e cálculos em `js/core.js`
- Python 3 para geração determinística da base sintética
- CSV/JSON como fontes demonstrativas
- Testes automatizados com Node.js e roteiro de teste de interface em Playwright

## Execução local

1. Clone este repositório ou baixe o arquivo em **Code → Download ZIP** e extraia-o.
2. Abra `index.html` em Chrome, Edge, Brave ou Firefox moderno, ou sirva a pasta com:
   ```bash
   python -m http.server 8000
   ```
3. Acesse `http://localhost:8000`.

A versão `index.html` é autônoma e pronta para publicação. Para modificar o projeto e utilizar os módulos e a base regenerada, abra `index-modular.html`.

### Reproduzir a base

```bash
python generate-data.py
```

### Testes

```bash
node --test tests/core.test.js
node --check js/app.js
```

Para executar os testes completos de interface em seu computador, instale Playwright e o Chromium localmente:

```bash
npm install --no-save playwright
npx playwright install chromium
node tests/ui.test.js
```

Os 11 testes de regras de negócio passaram. Os principais fluxos foram verificados interativamente no navegador: navegação, métricas, filtros, alertas, detalhes, paginação e atualização. O teste completo local de Playwright, incluindo emulação de impressão e viewport móvel, não foi executado neste ambiente. Consulte também o [roteiro de validação manual](docs/VALIDACAO.md).

## Como este projeto se relaciona com Power Platform

A demonstração reproduz a lógica de um sistema de consulta operacional inspirado em Power Apps, com separação entre fonte, consolidação e interface. Neste repositório, a apresentação é uma aplicação web estática, e **não** uma exportação real do Power Apps. Não contém fórmulas, credenciais, URLs internas, conexões ou planilhas de uma empresa. A atualização automática de fontes externas fica fora do escopo do demo: o botão Atualizar recalcula a base sintética local.

Consulte [docs/ARQUITETURA.md](docs/ARQUITETURA.md) para a arquitetura conceitual equivalente com Power Apps, Power Automate e SharePoint e para as decisões de modelagem de dados.

## Segurança e escopo

Esta base é inteiramente fictícia. Nenhuma informação, URL interna ou conexão corporativa está presente no projeto. A demonstração é uma aplicação web estática e não uma exportação do Power Apps.

## Autor

[Leonardo Lanzi](https://github.com/LeonardoLanzi0) — projeto de portfólio em logística, análise de dados e BI, desenvolvido com apoio de IA.
