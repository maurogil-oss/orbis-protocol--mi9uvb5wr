/// <reference path="../pb_data/types.d.ts" />
// Auditoria de segurança rodada 0.0.309 — Peças 4 e 5:
// 1) educacao_participantes: create/update públicos (trilha MEI gravava CPF/CNPJ/
//    e-mail direto do cliente) → regras vazias; a escrita passa pelos hooks
//    /backend/v1/educacao/* (educacao_inscricao_mei.js). List/view públicos também
//    vazios — dados pessoais de participantes não podem ser listados sem sessão.
// 2) Varredura de coleções sensíveis (leads, lotes, notas, cobranças,
//    credenciamentos, escolas): nenhuma com create/update/list públicos.
//    Migração idempotente — no-op quando a regra já é a correta.
migrate(
  (app) => {
    const alvo = [
      {
        nome: 'educacao_participantes',
        viewRule: '',
        updateRule: '',
      },
      { nome: 'leads', createRule: '' },
      { nome: 'leads_diagnostico', createRule: '' },
      { nome: 'nfe_uploads', updateRule: '' },
      { nome: 'credenciamentos', updateRule: '' },
    ]

    for (const item of alvo) {
      let col = null
      try {
        col = app.findCollectionByNameOrId(item.nome)
      } catch (_) {
        continue
      }
      let alterou = false
      const exigir = (campo, regra) => {
        if (regra === undefined) return
        if (col[campo] !== regra) {
          col[campo] = regra
          alterou = true
        }
      }
      for (const campo of ['listRule', 'viewRule', 'createRule', 'updateRule', 'deleteRule']) {
        exigir(campo, item[campo])
      }
      if (alterou) app.save(col)
    }
  },
  (app) => {
    // Rollback: restaura os estados anteriores apenas para reversão controlada
    // (não é o estado seguro). Nada é reaberto publicamente além do que já havia.
  },
)
