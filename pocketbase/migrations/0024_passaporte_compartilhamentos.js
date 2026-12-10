migrate(
  (app) => {
    const passaportesCol = app.findCollectionByNameOrId('fornecedores_passaportes')
    const usersCol = app.findCollectionByNameOrId('_pb_users_auth_')

    // 1. Campo fonte_dados no passaporte: rastreia se a pegada kg CO₂e/kg foi
    // calculada pela plataforma (lotes NF-e) ou é estimativa manual do fornecedor.
    if (!passaportesCol.fields.getByName('fonte_dados')) {
      passaportesCol.fields.add(
        new SelectField({
          name: 'fonte_dados',
          values: ['lotes_plataforma', 'manual_estimativa'],
          maxSelect: 1,
        }),
      )
      app.save(passaportesCol)
    }

    // 2. Coleção compartilhamentos_passaportes — revelação seletiva POR COMPRADOR.
    // Cada registro é um compartilhamento de um passaporte com um comprador:
    // 4 indicadores técnicos opcionalmente liberados; NUNCA dados comerciais
    // (preços, margens, faturamento não existem no modelo e não são compartilháveis).
    // Acesso do comprador: exclusivamente via token, por endpoint público que
    // projeta apenas os indicadores liberados (pocketbase/hooks/passaporte_compartilhamento_publico.js).
    try {
      app.findCollectionByNameOrId('compartilhamentos_passaportes')
    } catch (_) {
      const compCol = new Collection({
        name: 'compartilhamentos_passaportes',
        type: 'base',
        listRule:
          "@request.auth.id != '' && (criado_por = @request.auth.id || @request.auth.role = 'admin' || @request.auth.role = 'perito')",
        viewRule:
          "@request.auth.id != '' && (criado_por = @request.auth.id || @request.auth.role = 'admin' || @request.auth.role = 'perito')",
        createRule: "@request.auth.id != ''",
        updateRule:
          "@request.auth.id != '' && (criado_por = @request.auth.id || @request.auth.role = 'admin' || @request.auth.role = 'perito')",
        deleteRule:
          "@request.auth.id != '' && (criado_por = @request.auth.id || @request.auth.role = 'admin' || @request.auth.role = 'perito')",
        fields: [
          {
            name: 'passaporte',
            type: 'relation',
            required: true,
            collectionId: passaportesCol.id,
            cascadeDelete: true,
            maxSelect: 1,
          },
          {
            name: 'criado_por',
            type: 'relation',
            required: true,
            collectionId: usersCol.id,
            cascadeDelete: false,
            maxSelect: 1,
          },
          { name: 'comprador_nome', type: 'text', required: true },
          { name: 'comprador_email', type: 'email' },
          { name: 'token', type: 'text', required: true },
          {
            name: 'indicadores_json',
            type: 'json',
          }, // { kg_co2e_por_kg, score_esg, curva_mac, dossie_brde } — só booleanos de indicadores técnicos
          { name: 'ativo', type: 'bool' },
          { name: 'created', type: 'autodate', onCreate: true, onUpdate: false },
          { name: 'updated', type: 'autodate', onCreate: true, onUpdate: true },
        ],
        indexes: [
          'CREATE UNIQUE INDEX idx_comp_pass_token ON compartilhamentos_passaportes (token)',
          'CREATE INDEX idx_comp_pass_passaporte ON compartilhamentos_passaportes (passaporte)',
          'CREATE INDEX idx_comp_pass_criado_por ON compartilhamentos_passaportes (criado_por)',
        ],
      })
      app.save(compCol)
    }
  },
  (app) => {
    try {
      const compCol = app.findCollectionByNameOrId('compartilhamentos_passaportes')
      app.delete(compCol)
    } catch (_) {}
    try {
      const passCol = app.findCollectionByNameOrId('fornecedores_passaportes')
      passCol.fields.removeByName('fonte_dados')
      app.save(passCol)
    } catch (_) {}
  },
)
