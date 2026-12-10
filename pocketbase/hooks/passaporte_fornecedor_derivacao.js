// Peça A — motor de cálculo real do Passaporte do Fornecedor.
// Ao salvar (criar ou atualizar) um registro em fornecedores_passaportes ou em
// compartilhamentos_passaportes, o indicador kg_co2e_por_kg é DERIVADO dos itens
// apurados do lote de origem (cdv_pecas): soma(co2e_evitado_kg) ÷ soma(peso_kg).
// O valor digitado a mão pelo fornecedor NUNCA é aceito — o hook sobrescreve
// sempre. Se o lote não tiver itens apurados (sem emissões ou sem massa),
// o indicador fica indisponível (0, padrão já usado no código) e a
// proveniência fica vazia.
//
// Não altera Score ESG, Curva MAC, Dossiê BRDE, o endpoint público
// passaporte_compartilhamento_publico.js nem a sanitização existente; nenhum
// valor de fator de emissão é exposto em resposta pública (Opção B).
//
// NOTA DE CONVENÇÃO POCKETBASE: callbacks do JSVM rodam em pool separado —
// toda a lógica fica inline dentro do callback, sem funções top-level.

function registrarDerivacaoPassaporte(nomeColecao, campoValor, campoLote, campoApuradoEm, rotulo) {
  const derivarInline = function (app, rec) {
    let loteId = ''
    try {
      loteId = rec.getString(campoLote) || ''
    } catch (_) {
      loteId = ''
    }

    let apurado = null
    if (loteId) {
      let loteRec = null
      try {
        loteRec = app.findRecordById('cdv_lotes', loteId)
      } catch (_) {
        loteRec = null
      }
      if (loteRec && loteRec.getString('status') !== 'anulado') {
        let pecas = []
        try {
          // Somente itens apurados: com emissão e massa calculadas e peça ativa
          // (reutilizado/descartado/anulado não compõem a pegada).
          pecas = app.findRecordsByFilter(
            'cdv_pecas',
            "lote = '" + loteId + "' && status = 'ativo' && co2e_evitado_kg > 0 && peso_kg > 0",
            '',
            10000,
            0,
          )
        } catch (_) {
          pecas = []
        }
        if (pecas && pecas.length > 0) {
          let emissoesKg = 0
          let massaKg = 0
          for (let i = 0; i < pecas.length; i++) {
            emissoesKg += pecas[i].getFloat('co2e_evitado_kg')
            massaKg += pecas[i].getFloat('peso_kg')
          }
          if (massaKg > 0) {
            // kg CO₂e por kg produzido, com 4 casas para não perder precisão.
            apurado = {
              lote_id: loteId,
              kg_co2e_por_kg: Math.round((emissoesKg / massaKg) * 10000) / 10000,
            }
          }
        }
      }
    }

    if (apurado) {
      rec.set(campoValor, apurado.kg_co2e_por_kg)
      rec.set(campoLote, apurado.lote_id)
      rec.set(campoApuradoEm, new Date().toISOString())
    } else {
      // Lote ausente, inexistente ou sem itens apurados: indicador indisponível
      // (0 conforme padrão do código) e proveniência vazia.
      rec.set(campoValor, 0)
      rec.set(campoLote, '')
      rec.set(campoApuradoEm, null)
    }
  }

  const tratar = function (e) {
    try {
      derivarInline(e.app || $app, e.record)
      e.next()
    } catch (err) {
      console.warn('[passaporte_fornecedor_derivacao] Erro em ' + rotulo + ':', err && err.message)
      e.next()
    }
  }

  onRecordCreate(tratar, nomeColecao)
  onRecordUpdate(tratar, nomeColecao)
}

registrarDerivacaoPassaporte(
  'fornecedores_passaportes',
  'kg_co2e_por_kg_produzido',
  'kg_co2e_por_kg_lote',
  'kg_co2e_por_kg_apurado_em',
  'passaporte',
)

registrarDerivacaoPassaporte(
  'compartilhamentos_passaportes',
  'kg_co2e_por_kg',
  'kg_co2e_por_kg_lote',
  'kg_co2e_por_kg_apurado_em',
  'compartilhamento',
)
