/// <reference path="../pb_data/types.d.ts" />
// Auditoria de segurança rodada 0.0.309 — Peças 4 e 5 (correção da 0128):
// em PocketBase, regra de API VAZIA ('') significa PÚBLICO. Para bloquear, a
// regra deve ser null (superuser/hooks apenas). A 0128 gravou '' e, portanto,
// não endureceu de fato — esta migração corrige para null:
//  - educacao_participantes: list/view/create/update → null (escrita só pelos
//    hooks /backend/v1/educacao/*, educacao_inscricao_mei.js); delete mantido
//    para master/admin.
//  - leads_diagnostico: create → null (ingestão pelo hook lead_submit.js; a 0003
//    gravou '' = público). list/view permanecem como estão nesta cópia.
// Idempotente: só grava quando a regra difere do alvo.
migrate(
  (app) => {
    const alvo = [
      {
        nome: 'educacao_participantes',
        listRule: null,
        viewRule: null,
        createRule: null,
        updateRule: null,
      },
      {
        nome: 'leads_diagnostico',
        createRule: null,
      },
    ]

    for (const item of alvo) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(item.nome)
      } catch (_) {
        continue
      }
      let alterou = false
      for (const campo of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) {
        if (item[campo] === undefined) continue
        if (col[campo] !== item[campo]) {
          col[campo] = item[campo]
          alterou = true
        }
      }
      if (alterou) app.save(col)
    }
  },
  (app) => {
    // Rollback: sem reversão de conteúdo (as regras anteriores eram públicas —
    // restaurá-las reabriria dados pessoais). Reversão controlada via 0128/0003.
  },
)
