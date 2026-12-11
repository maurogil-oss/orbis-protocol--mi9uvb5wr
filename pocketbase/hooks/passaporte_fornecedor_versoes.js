// Histórico de versões do Passaporte do Fornecedor.
// A cada UPDATE de fornecedores_passaportes, grava ANTES de sobrescrever um
// snapshot imutável da versão anterior na coleção fornecedores_passaportes_versoes
// (criada na migração 0126): valores dos 4 indicadores, proveniência do kg CO₂e/kg
// (lote + data de apuração), fonte de dados e estado de revelação.
//
// Blindagens:
//   - a versão anterior é lida de e.record.original() — o snapshot não depende da
//     ordem em que os hooks do passaporte rodam (o hook de derivação sobrescreve
//     o kg antes ou depois, a versão antiga continua intacta);
//   - salvar sem nenhuma mudança relevante NÃO grava snapshot duplicado;
//   - falha ao gravar snapshot não bloqueia o salvamento do passaporte (log e segue,
//     mesmo padrão da derivação);
//   - roda mesmo sem valores preenchidos (campos vazios são capturados como estão);
//   - nada aqui é exposto no endpoint público passaporte_compartilhamento_publico.js.
//
// NOTA DE CONVENÇÃO POCKETBASE: callbacks do JSVM rodam em pool separado —
// toda a lógica fica inline dentro do callback, sem funções top-level.

onRecordUpdate(function (e) {
  try {
    const rec = e.record
    const anterior = rec.original()

    // Sem registro anterior (defensivo: update sempre tem original válido).
    if (!anterior || !anterior.id) {
      e.next()
      return
    }

    // Igualdade estável de JSON (ordem de chaves não gera falso "mudou").
    const canonico = function (valor) {
      if (valor === null || valor === undefined) return 'null'
      if (typeof valor !== 'object') return JSON.stringify(valor)
      if (Array.isArray(valor)) {
        const itens = []
        for (let i = 0; i < valor.length; i++) itens.push(canonico(valor[i]))
        return '[' + itens.join(',') + ']'
      }
      const chaves = Object.keys(valor).sort()
      const pares = []
      for (let i = 0; i < chaves.length; i++) {
        pares.push(JSON.stringify(chaves[i]) + ':' + canonico(valor[chaves[i]]))
      }
      return '{' + pares.join(',') + '}'
    }

    const campos = [
      'kg_co2e_por_kg_produzido',
      'kg_co2e_por_kg_lote',
      'kg_co2e_por_kg_apurado_em',
      'score_esg',
      'curva_mac_json',
      'dossie_elegibilidade_json',
      'fonte_dados',
      'config_revelacao_json',
    ]

    let mudou = false
    for (let i = 0; i < campos.length; i++) {
      const campo = campos[i]
      const brutoAntes = anterior.get(campo)
      const brutoDepois = rec.get(campo)
      const antes = canonico(
        brutoAntes instanceof Date
          ? brutoAntes.toISOString()
          : typeof brutoAntes === 'object' && brutoAntes !== null
            ? brutoAntes
            : brutoAntes,
      )
      const depois = canonico(
        brutoDepois instanceof Date
          ? brutoDepois.toISOString()
          : typeof brutoDepois === 'object' && brutoDepois !== null
            ? brutoDepois
            : brutoDepois,
      )
      if (antes !== depois) {
        mudou = true
        break
      }
    }

    // Salvar sem mudanças não grava duplicado.
    if (!mudou) {
      e.next()
      return
    }

    const col = $app.findCollectionByNameOrId('fornecedores_passaportes_versoes')
    const snapshot = new Record(col)
    snapshot.set('passaporte', anterior.id)
    snapshot.set('usuario', anterior.getString('usuario'))
    snapshot.set('kg_co2e_por_kg', anterior.getFloat('kg_co2e_por_kg_produzido'))
    snapshot.set('score_esg', anterior.getFloat('score_esg'))
    snapshot.set('curva_mac_json', anterior.get('curva_mac_json'))
    snapshot.set('dossie_elegibilidade_json', anterior.get('dossie_elegibilidade_json'))
    snapshot.set('kg_co2e_por_kg_lote', anterior.getString('kg_co2e_por_kg_lote'))
    const apuradoAntes = anterior.get('kg_co2e_por_kg_apurado_em')
    snapshot.set(
      'kg_co2e_por_kg_apurado_em',
      apuradoAntes && apuradoAntes.string ? apuradoAntes.string() : apuradoAntes || '',
    )
    snapshot.set('fonte_dados', anterior.getString('fonte_dados'))
    snapshot.set('config_revelacao_json', anterior.get('config_revelacao_json'))
    snapshot.set('snapshot_em', new Date().toISOString())

    $app.save(snapshot)
    e.next()
  } catch (err) {
    // Falha ao gravar snapshot não bloqueia o salvamento do passaporte.
    console.warn(
      '[passaporte_fornecedor_versoes] Falha ao gravar snapshot da versão anterior:',
      err && err.message,
    )
    e.next()
  }
}, 'fornecedores_passaportes')
