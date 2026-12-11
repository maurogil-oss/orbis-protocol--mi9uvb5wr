// Migração 0126 — Histórico de versões do Passaporte do Fornecedor.
// Cria a coleção fornecedores_passaportes_versoes: a cada alteração do passaporte,
// o hook servidor (passaporte_fornecedor_derivacao.js) grava ANTES de sobrescrever
// uma cópia imutável da versão anterior — valores dos 4 indicadores, proveniência
// do kg CO₂e/kg (lote + data de apuração) e data/hora do snapshot.
//
// Regras de API (blindagem):
//   - leitura apenas pelo próprio fornecedor, dono do passaporte (via relação usuario);
//   - createRule/updateRule/deleteRule null → ninguém pela API pública cria, edita
//     ou apaga: o snapshot só nasce dentro do hook servidor (superuser);
//   - nada de listagem anônima.
migrate(
  (app) => {
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')

    try {
      app.findCollectionByNameOrId('fornecedores_passaportes_versoes')
    } catch (_) {
      const versoesCol = new Collection({
        name: 'fornecedores_passaportes_versoes',
        type: 'base',
        listRule: "@request.auth.id != '' && usuario = @request.auth.id",
        viewRule: "@request.auth.id != '' && usuario = @request.auth.id",
        createRule: null,
        updateRule: null,
        deleteRule: null,
        fields: [
          {
            name: 'passaporte',
            type: 'relation',
            required: true,
            collectionId: app.findCollectionByNameOrId('fornecedores_passaportes').id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            // Dono do passaporte no momento do snapshot — usado na regra de leitura.
            name: 'usuario',
            type: 'relation',
            required: true,
            collectionId: usersCol.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          // Snapshot dos 4 indicadores da versão anterior.
          { name: 'kg_co2e_por_kg', type: 'number' },
          { name: 'score_esg', type: 'number' },
          { name: 'curva_mac_json', type: 'json' },
          { name: 'dossie_elegibilidade_json', type: 'json' },
          // Proveniência do kg CO₂e/kg da época.
          { name: 'kg_co2e_por_kg_lote', type: 'text' },
          { name: 'kg_co2e_por_kg_apurado_em', type: 'text' },
          // Rótulo da fonte de dados (validado vs ESTIMATIVA) da versão anterior.
          { name: 'fonte_dados', type: 'text' },
          // Estado de revelação (config_revelacao_json) da versão anterior.
          { name: 'config_revelacao_json', type: 'json' },
          // Data/hora do snapshot (momento da alteração que o antecedeu).
          { name: 'snapshot_em', type: 'text' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE INDEX idx_passaporte_versoes_passaporte ON fornecedores_passaportes_versoes (passaporte)',
          'CREATE INDEX idx_passaporte_versoes_usuario ON fornecedores_passaportes_versoes (usuario)',
        ],
      })
      app.save(versoesCol)
    }
  },
  (app) => {
    try {
      const col = app.findCollectionByNameOrId('fornecedores_passaportes_versoes')
      app.delete(col)
    } catch (_) {
      // Coleção inexistente: nada a reverter.
    }
  },
)
