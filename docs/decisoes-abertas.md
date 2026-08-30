# Decisões abertas (🟡)

> As 13 decisões que nenhum agente pode tomar sozinho — são política pública, custo ou contrato
> institucional, não detalhe de implementação. Lista original em `docs/execucao/README.md`; aqui cada linha
> ganha dono e prazo. Nenhuma tarefa marcada 🟡 nos planos de trilha pode ser concluída sem a resposta
> correspondente — o agente implementa tudo ao redor, deixa a decisão atrás de uma interface configurável com
> padrão provisório explícito, e para.

| # | Pergunta em aberto | Trava (bloqueia) | Dono | Prazo | Status |
|---|---|---|---|---|---|
| **D-4** | A unidade pode ver os **itens** da pontuação e o texto de periculosidade (dado sensível)? | D-09, D-10 | SME + jurídico | **Urgente** — define o payload de todas as telas de unidade; refazer depois é caro | Aberta |
| **D-5** | Qual a semântica oficial dos 8 valores de `situacao` do histórico? | D-01, D-04 | SME (equipe de processo/dados) | **Urgente** — todo número histórico de painel depende disto | Aberta |
| C-1 | A Prefeitura já tem número e BSP (Business Solution Provider) de WhatsApp contratado? | C-05 | Prefeitura (contratação/TI) | Cedo — aprovação de template na Meta leva ~1 semana depois da resposta | Aberta |
| C-2 | Os 3 dias de prazo de matrícula são corridos ou úteis? | A-11, C-09 | SME / jurídico | Antes de A-11 travar em produção | Aberta |
| A-1 | Qual a ordem oficial de critérios de desempate? | A-05 | SME | Antes de A-05 | Aberta |
| A-2 | Quais os motivos de justificativa além de residência/trabalho/periculosidade? A justificativa pontua? | A-08 | SME | Antes de A-08 fechar nível A1 | Aberta |
| A-3 | Existe overbooking na alocação? Qual o teto (`fatorConvocacao`)? | D-07 | SME (gestão de vagas) | Antes de D-07 | Aberta |
| B-2 | Qual a fonte oficial de CEP → coordenada (geocodificação)? | B-06 | Trilha B / TI | Antes de B-06 | Aberta |
| B-3 | Como pesar proximidade contra probabilidade no ranking mostrado à família? | B-11 | SME + Trilha B | Antes de B-11 | Aberta |
| D-1 | Quais os pesos oficiais do score de casamento vaga↔candidato? | D-06 | SME | Antes de D-06 | Aberta |
| D-2 | O sistema pode alocar em unidade que a família **não** escolheu? | D-07, D-14 | SME | Antes de D-07 | Aberta |
| D-3 | Remanejamento pode mover quem já está **matriculado**? Sob qual consentimento? | D-14 | SME / jurídico | Antes de D-14 | Aberta |
| D-6 | A desistência total pode ser registrada pela unidade/SRE, ou é ato só do responsável? | D-05 | SME / jurídico | Antes de D-05 | Aberta |

## Como uma decisão sai desta lista

1. A resposta chega por escrito (e-mail, ata, ou documento formal da SME/Prefeitura) — não por mensagem
   informal repassada de agente para agente.
2. Quem conduz o marco de integração atualiza esta tabela: `Status` vira `Respondida — <data>`, com link ou
   referência para o registro da decisão.
3. O agente da trilha correspondente remove o marcador 🟡 da tarefa, substitui a interface configurável pelo
   valor oficial (mantendo a interface, para não travar num valor hardcoded de novo) e roda o gate completo
   de novo antes de marcar a tarefa concluída.
4. `docs/adr/` ganha uma entrada nova se a decisão mudar uma escolha já registrada em ADR (por exemplo, D-1
   mudando os pesos documentados na ADR 0005).
