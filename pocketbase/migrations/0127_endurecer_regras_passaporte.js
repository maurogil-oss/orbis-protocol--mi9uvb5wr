/// <reference path="../pb_data/types.d.ts" />
// Auditoria de segurança (peça 1): a coleção fornecedores_passaportes tinha a regra
// "view" pública ("token_consulta != '' || ...") — qualquer pessoa que adivinhasse/obtivesse
// um ID de registro buscava TODOS os campos (preços, margens, config de revelação, certidões)
// direto pela API do PocketBase. O acesso público correto é EXCLUSIVAMENTE pelos endpoints
// customizados /backend/v1/* (bureau_public_passaporte.js e
// passaporte_compartilhamento_publico.js), que projetam só os campos liberados.
//
// Migração idempotente: regravar a mesma regra é no-op; a migração para baixo restaura
// o estado anterior apenas para reversão controlada.
migrate(
  (app) => {
    const regraCorreta =
      "@request.auth.id != '' && (usuario = @request.auth.id || @request.auth.role = 'admin')"

    let col = null
    try {
      col = app.findCollectionByNameOrId('fornecedores_passaportes')
    } catch (_) {
      // Coleção ainda não existe nesta cópia do projeto — nada a endurecer.
      return
    }
    if (col && col.viewRule !== regraCorreta) {
      col.viewRule = regraCorreta
      app.save(col)
    }

    // Defesa em profundidade: criar/alterar/excluir passaporte exige sessão (idempotente).
    if (col && (!col.createRule || col.createRule === '')) {
      col.createRule = "@request.auth.id != ''"
      app.save(col)
    }
    if (col && (!col.updateRule || col.updateRule === '')) {
      col.updateRule =
        "@request.auth.id != '' && (usuario = @request.auth.id || @request.auth.role = 'admin')"
      app.save(col)
    }
    if (col && (!col.deleteRule || col.deleteRule === '')) {
      col.deleteRule =
        "@request.auth.id != '' && (usuario = @request.auth.id || @request.auth.role = 'admin')"
      app.save(col)
    }
  },
  (app) => {
    let col = null
    try {
      col = app.findCollectionByNameOrId('fornecedores_passaportes')
    } catch (_) {
      return
    }
    if (col) {
      // Reversão: restaura a regra antiga (apenas para fins de rollback — NÃO é o estado seguro).
      col.viewRule =
        "token_consulta != '' || (@request.auth.id != '' && (usuario = @request.auth.id || @request.auth.role = 'admin'))"
      app.save(col)
    }
  },
)
