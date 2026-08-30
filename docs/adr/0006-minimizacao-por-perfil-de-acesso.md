# ADR 0006 — Minimização por perfil de acesso (a unidade não vê os itens da pontuação)

## Contexto

A régua de pontuação contém itens de dado pessoal sensível na acepção do art. 11 da LGPD: violência
doméstica (`perg_id 17`), uso abusivo de drogas/álcool (16), membro presidiário/ex-presidiário na família
(12), condição de refugiado (23) e deficiência (25/31). A justificativa de opção com motivo
`PERICULOSIDADE` é ainda mais sensível — texto livre que pode narrar violência, ameaça ou tráfico
(`docs/execucao/trilha-A.md`, A-08). Cinco perfis de acesso distintos (`SME_ADMIN`, `SRE_GESTOR`,
`SRE_TECNICO`, `UNIDADE_GESTOR`, `UNIDADE_SECRETARIA`) hoje leem o mesmo `Status do Processo`, mas não têm o
mesmo direito de ver o que está por trás do número.

## Decisão

**Minimização é regra de servidor, não de tela** (regra invíolável #10 do `docs/execucao/README.md`):
"Campo sensível que o perfil não pode ver **não entra no payload**. Filtrar no front-end não é minimizar: se
chegou no navegador, vazou."

Padrão provisório, deliberadamente restritivo, travado atrás da decisão aberta **D-4** (a mais urgente das
13 decisões pendentes, porque define o payload de todas as telas de unidade e envolve o jurídico):

- **A unidade** (`UNIDADE_GESTOR`, `UNIDADE_SECRETARIA`) vê `pontuacaoTotal`, posição na fila e faixa —
  **não** vê os itens individuais da régua que compõem esse total.
- **A SRE** (`SRE_GESTOR`, `SRE_TECNICO`) vê os itens da régua **com justificativa de acesso registrada e
  auditada** (D-15) — acesso a dado sensível deixa rastro de quem olhou, quando e por quê, não é leitura
  livre.
- O texto livre de justificativa `PERICULOSIDADE` segue a mesma régua: a **categoria** (que a opção foi
  justificada por risco) é visível à unidade; o **texto** só existe no nível SRE.
- O read model que a Trilha A publica para a Trilha D (`ItemFila`) já nasce sem os itens de pontuação — a
  minimização começa na fonte do dado, não é um filtro aplicado depois em cada consumidor.

## Alternativas descartadas

- **Um único payload rico, com o front-end de cada perfil escondendo os campos que não deveria mostrar.**
  É a alternativa mais simples de implementar e a mais perigosa: qualquer inspeção de rede, qualquer bug de
  renderização condicional, ou qualquer chamada de API feita fora do componente de tela esperado vaza dado
  de deficiência ou de violência doméstica para quem não tem direito a vê-lo. "Se chegou no navegador, vazou"
  não é uma frase retórica — é a razão pela qual isso foi rejeitado antes de qualquer linha de código.
- **Dar à unidade acesso total, confiando em treinamento/termo de uso.** Não resolve o requisito legal: a
  LGPD exige minimização técnica para dado sensível, não apenas política de uso. Também não sobrevive a uma
  auditoria: não há como provar que um dado sensível não foi visto se ele sempre esteve no payload.
- **Ocultar só o texto de `PERICULOSIDADE`, mas manter os itens numéricos da régua visíveis à unidade.**
  Rejeitada porque um item de régua sozinho (ex.: "vítima de violência doméstica: sim") já é, por si, o dado
  sensível — não é o texto livre que carrega o risco, é a informação categórica em si.

## Consequências

- Toda rota de API que devolve dado de inscrição/pontuação precisa declarar explicitamente o escopo de
  perfil que a chama, e o serializador correspondente — não existe uma rota "genérica" que devolve tudo e
  deixa o cliente decidir o que mostrar.
- `docs/papeis-e-acessos.md` é o documento vivo que registra, campo a campo, qual perfil vê o quê — toda
  tarefa que adiciona um campo sensível novo (D-09) precisa atualizar essa matriz antes de expor o campo em
  qualquer payload.
- Quando D-4 for respondida oficialmente pela SME, esta ADR precisa ser revisada — o padrão aqui é o piso de
  segurança até a decisão chegar, não a política final.
