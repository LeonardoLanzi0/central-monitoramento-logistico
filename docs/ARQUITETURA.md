# Arquitetura e raciocínio de negócio

## Separação entre fontes, tratamento e interface

```text
Dados sintéticos (CSV/JSON)
    |
    v
Consolidação JavaScript — chave lógica e última atualização
    |                 |
    |                 +-- Pendências sem identificação
    v
Cargas identificadas
    |
    +-- Indicadores calculados no recorte
    +-- Pesquisa e galeria
    +-- Detalhes de uma carga e relatório
```

### Equivalente conceitual em um ambiente Power Platform

Em uma implantação real, uma arquitetura possível é:

1. **Excel Online / SharePoint:** arquivos de follow-up atualizados durante o dia.
2. **Power Automate:** leitura autorizada das fontes, tratamento de datas e status, normalização de colunas diferentes e sincronização de uma lista separada. A leitura das fontes deve ser somente leitura; o destino consolidado é independente.
3. **SharePoint List ou Dataverse:** armazenamento com chave de viagem, identificador da origem, última atualização, campos canônicos e flags de qualidade. Usar índices/paginação, controle de acesso e deduplicação.
4. **Power Apps:** consulta somente leitura, indicadores e filtros sobre o recorte, modal de detalhes e relatório. Validar limites de delegação, consistência dos totais, tempo de atualização e autorização.
5. **Controle operacional:** monitoramento de erros do fluxo, logs, horário da última sincronização e alertas sobre pendências. Testes com resultados esperados antes de publicar.

Esta é uma explicação de arquitetura, não uma integração implementada neste repositório. A demonstração deliberadamente não inclui serviços Microsoft conectados nem informações privadas.

## Modelo canônico

| Campo | Tipo | Significado |
|---|---|---|
| snapshotId | texto | Identificador sintético do acompanhamento |
| nf | texto | Nota fiscal, pode conter múltiplos números ou estar vazia |
| cliente | texto | Identificador demonstrativo do cliente |
| placa | texto | Identificador da placa do cavalo (DEMO-XXX) |
| motorista | texto opcional | Motorista genérico quando informado |
| destino, localCarregamento, produto | texto | Dados logísticos da carga |
| programacao | data ISO | Dia de programação da viagem |
| entregaPrevista | data ISO | Dia previsto de entrega |
| chegadaCarregamento, saidaCarregamento | data/hora ISO local | Eventos na origem |
| chegadaCliente, saidaCliente | data/hora ISO local | Eventos no destino |
| status | texto | Estado operacional |
| atualizacao | data/hora ISO local | Momento do acompanhamento |
| fonteAtual | booleano | Registro do acompanhamento atual |

Campos derivados: chave de carga, tempo de espera no carregamento, tempo de espera na descarga e soma dos intervalos registrados.

### Decisões de qualidade

- NF armazenada como texto para não remover zeros à esquerda.
- Unidade de tempo em minutos. Intervalos negativos, incompletos ou inválidos não são usados em cálculos.
- Nenhuma linha sem identificação confiável entra nos KPIs.
- A programação não é inferida a partir da data de atualização.
- Os filtros de NF distinguem números semelhantes. Em uma NF agrupada, a pesquisa encontra um número inteiro do conjunto.
- Status não reconhecidos podem ser exibidos como “Não classificado”; não são atribuídos silenciosamente a uma categoria.

## Limites do demonstrador

A chave de negócio é adequada para a base fictícia e precisa ser validada com os responsáveis da operação antes de uso real, principalmente em troca de NF, múltiplas viagens com mesma combinação cliente/placa/data/destino e alterações de notas agrupadas. Não há autenticação, sincronização remota, cache de produção nem integração empresarial. A base é fixa, não é um sistema de rastreamento GPS e não deve ser usada para tomada de decisões logísticas reais.

O botão Atualizar apenas consolida novamente a base local. O projeto pode ser hospedado estaticamente em GitHub Pages.

## Evolução 2.0

A área gerencial reutiliza as cargas consolidadas sem alterar a fonte. O recorte é feito por programação, mês e cliente; a série usa seis meses terminando no período selecionado. O cálculo de pontualidade usa chegada no cliente até a data prevista, exclusivamente para finalizadas com ambas as datas válidas. A regra de atraso em aberto independe do status logístico específico e compara a previsão com a referência do demo. A linha do tempo usa apenas eventos registrados. O relatório continua exibindo todos os campos originais.
