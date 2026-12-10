// Endpoint público do comprador (rota: GET /backend/v1/passaporte-compartilhado/{token})
// Sem auth — a única credencial é o token do compartilhamento. Projeta APENAS os
// indicadores que o fornecedor liberou (indicadores_json). Dados comerciais (preços,
// margens, faturamento) não existem no modelo e, portanto, nunca podem ser projetados.
routerAdd(
  'GET',
  '/backend/v1/passaporte-compartilhado/{token}',
  (e) => {
    const token = e.request.pathValue('token')
    if (!token) {
      return e.json(400, { erro: 'Token ausente.' })
    }

    let compartilhamento
    try {
      compartilhamento = $app.findFirstRecordByFilter(
        'compartilhamentos_passaportes',
        'token = {:token} && ativo = true',
        { token },
      )
    } catch (_) {
      return e.json(404, { erro: 'Compartilhamento não encontrado ou inativo.' })
    }
    if (!compartilhamento) {
      return e.json(404, { erro: 'Compartilhamento não encontrado ou inativo.' })
    }

    let passaporte
    try {
      passaporte = $app.findRecordById(
        'fornecedores_passaportes',
        compartilhamento.getString('passaporte'),
      )
    } catch (_) {
      return e.json(404, { erro: 'Passaporte não encontrado.' })
    }
    if (!passaporte.getBool('ativo')) {
      return e.json(404, { erro: 'Passaporte inativo.' })
    }

    const raw = compartilhamento.get('indicadores_json')
    const liberados = typeof raw === 'string' ? JSON.parse(raw || '{}') : raw || {}

    const empresaNome = passaporte.getString('empresa_nome')
    const empresaCnpj = passaporte.getString('empresa_cnpj')
    const hashIntegridade = passaporte.getString('hash_integridade')

    const resposta = {
      fornecedor: { empresa_nome: empresaNome, empresa_cnpj: empresaCnpj },
      atestado: {
        rotulo: 'Atestado Orbis',
        hash_integridade: hashIntegridade,
      },
      indicadores: {},
    }

    const push = (chave, payload) => {
      if (liberados[chave] === true) {
        resposta.indicadores[chave] = payload
      }
    }

    const fonteDados = passaporte.getString('fonte_dados')

    // kg CO₂e/kg — pegada calculada pela plataforma a partir de lotes NF-e
    // (fonte_dados = 'lotes_plataforma'); estimativa manual quando não houver lote.
    // Proveniência (lote de origem + data de apuração) só acompanha o valor quando
    // o próprio indicador kg_co2e_por_kg foi revelado: nada vaza sem liberação.
    if (passaporte.get('kg_co2e_por_kg_produzido') !== null) {
      const kgPayload = {
        valor: passaporte.getFloat('kg_co2e_por_kg_produzido'),
        rotulo_status: fonteDados === 'lotes_plataforma' ? 'validado' : 'ESTIMATIVA (dMRV)',
      }
      const kgLote = passaporte.getString('kg_co2e_por_kg_lote')
      const kgApuradoEm = passaporte.get('kg_co2e_por_kg_apurado_em')
      if (kgLote && kgApuradoEm) {
        kgPayload.proveniencia = {
          lote: kgLote,
          apurado_em: new Date(kgApuradoEm).toISOString(),
        }
      }
      push('kg_co2e_por_kg', kgPayload)
    }

    if (passaporte.get('score_esg') !== null) {
      push('score_esg', {
        valor: passaporte.getInt('score_esg'),
        rotulo_status: 'validado',
      })
    }

    const curvaMacRaw = passaporte.get('curva_mac_json')
    if (
      curvaMacRaw &&
      JSON.stringify(curvaMacRaw) !== '[]' &&
      JSON.stringify(curvaMacRaw) !== '{}'
    ) {
      const curvaMac = typeof curvaMacRaw === 'string' ? JSON.parse(curvaMacRaw) : curvaMacRaw
      push('curva_mac', {
        iniciativas: curvaMac,
        rotulo_status: 'ESTIMATIVA (dMRV)',
      })
    }

    const dossieRaw = passaporte.get('dossie_elegibilidade_json')
    if (dossieRaw && JSON.stringify(dossieRaw) !== '[]' && JSON.stringify(dossieRaw) !== '{}') {
      const dossie = typeof dossieRaw === 'string' ? JSON.parse(dossieRaw) : dossieRaw
      push('dossie_brde', {
        elegibilidade: dossie,
        rotulo_status: 'validado',
      })
    }

    return e.json(200, resposta)
  },
  $requireGuestOnly(),
)
