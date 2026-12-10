// Peça A — proveniência do indicador kg CO₂e/kg no Passaporte do Fornecedor.
// Adiciona em fornecedores_passaportes e compartilhamentos_passaportes:
// - kg_co2e_por_kg_lote: id do lote de origem do qual o indicador foi derivado
// - kg_co2e_por_kg_apurado_em: data/hora da apuração (preenchida pelo hook servidor)
// Campos derivados pelo servidor (pocketbase/hooks/passaporte_fornecedor_derivacao.js);
// nunca editáveis a mão pelo fornecedor como fonte de verdade.
migrate(
  (app) => {
    const nomes = ['fornecedores_passaportes', 'compartilhamentos_passaportes']
    for (let i = 0; i < nomes.length; i++) {
      const col = app.findCollectionByNameOrId(nomes[i])
      if (!col.fields.getByName('kg_co2e_por_kg_lote')) {
        col.fields.add(new TextField({ name: 'kg_co2e_por_kg_lote', max: 64 }))
      }
      if (!col.fields.getByName('kg_co2e_por_kg_apurado_em')) {
        col.fields.add(new DateField({ name: 'kg_co2e_por_kg_apurado_em' }))
      }
      app.save(col)
    }
  },
  (app) => {
    const nomes = ['compartilhamentos_passaportes', 'fornecedores_passaportes']
    for (let i = 0; i < nomes.length; i++) {
      try {
        const col = app.findCollectionByNameOrId(nomes[i])
        col.fields.removeByName('kg_co2e_por_kg_lote')
        col.fields.removeByName('kg_co2e_por_kg_apurado_em')
        app.save(col)
      } catch (_) {}
    }
  },
)
