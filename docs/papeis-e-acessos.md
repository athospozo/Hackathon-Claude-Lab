# Matriz de papéis e acessos (esqueleto)

> Preenchida em D-09 (Trilha D), à medida que cada campo sensível é implementado. Este documento nasce em
> S0-05 como esqueleto porque a minimização é regra de servidor (ADR 0006): nenhum payload pode existir antes
> de sua linha nesta matriz estar decidida, mesmo que a decisão inicial seja "não sei ainda, bloqueado por
> D-4/D-5" e não um "sim" ou "não" definitivo.

## Perfis (`Perfil`, `packages/contracts`)

| Perfil | Escopo típico | Quem é |
|---|---|---|
| `SME_ADMIN` | `MUNICIPIO` | Gestão central da Secretaria Municipal de Educação |
| `SRE_GESTOR` | `CRE` | Gestor da Coordenadoria Regional de Educação (SRE = CRE, ver `glossario.md`) |
| `SRE_TECNICO` | `CRE` | Equipe técnica da CRE — apoio operacional ao gestor |
| `UNIDADE_GESTOR` | `UNIDADE` | Direção da unidade escolar/creche |
| `UNIDADE_SECRETARIA` | `UNIDADE` | Secretaria da unidade — quem de fato opera o dia a dia |

## Matriz campo × perfil (ver / não ver)

Convenção: ✅ vê · ❌ não vê (campo minimizado no servidor, nunca chega ao payload) · 🟡 travado em decisão
aberta (ver `decisoes-abertas.md`), padrão provisório entre parênteses.

| Campo | `SME_ADMIN` | `SRE_GESTOR` | `SRE_TECNICO` | `UNIDADE_GESTOR` | `UNIDADE_SECRETARIA` |
|---|---|---|---|---|---|
| `pontuacaoTotal`, posição na fila, faixa | ✅ | ✅ | ✅ | ✅ | ✅ |
| Itens individuais da régua (`ItemPontuado[]`) | ✅ | 🟡 D-4 (provisório: ✅, com acesso auditado — D-15) | 🟡 D-4 (idem) | 🟡 D-4 (provisório: ❌) | 🟡 D-4 (provisório: ❌) |
| Categoria da justificativa (`MotivoJustificativa`, ex. `PERICULOSIDADE`) | ✅ | ✅ | ✅ | ✅ | ✅ |
| Texto livre de justificativa (`JustificativaOpcao.texto`), em especial `PERICULOSIDADE` | ✅ | 🟡 D-4 (provisório: ✅, auditado) | 🟡 D-4 (provisório: ✅, auditado) | ❌ | ❌ |
| Contato (telefone, e-mail) do responsável, mascarado em log | ✅ | ✅ | ✅ | ✅ (da própria unidade) | ✅ (da própria unidade) |
| Contato de emergência (nome, parentesco, telefone) | ✅ | ✅ | ✅ | ✅ (da própria unidade) | ✅ (da própria unidade) |
| Endereço de referência completo (`EnderecoReferencia`) | ✅ | ✅ | ✅ | ❌ (só distância/proximidade agregada) | ❌ |
| Observação livre do histórico de contato (`RegistroContato.observacao`) | ✅ | ✅ | ✅ | ✅ (da própria unidade) | ✅ (da própria unidade) |
| `StatusDoProcesso` fora do próprio escopo (outra CRE/unidade) | ✅ | ❌ (só a própria CRE) | ❌ (só a própria CRE) | ❌ (só a própria unidade) | ❌ (só a própria unidade) |
| Dado individual de criança em dashboard agregado (C-11) | ❌ — ninguém vê; só agregado com supressão de célula < 5 | ❌ | ❌ | ❌ | ❌ |

## Regras que valem para toda linha desta matriz

- **Minimização é do servidor** (regra invíolável #10): um "❌" aqui significa que o campo não entra no
  payload da API para aquele perfil — não que o front-end esconde um campo que chegou.
- Toda linha marcada 🟡 vira ✅/❌ definitivo somente quando a decisão aberta correspondente for respondida
  por escrito (`decisoes-abertas.md`) — até lá, o padrão provisório vale e fica documentado no código com o
  comentário `// 🟡 D-4: padrão conservador até decisão da SME`.
- Acesso a qualquer campo marcado "auditado" gera evento de auditoria de leitura (D-15) — não é uma
  permissão de leitura livre, é uma permissão condicionada a deixar rastro.
- Esta matriz é o contrato entre D-09 (quem implementa a minimização) e todo o resto do sistema — mudar uma
  célula aqui sem atualizar o código correspondente é o tipo de divergência que só aparece numa auditoria.
