/// <reference path="../pb_data/types.d.ts" />
// Retomada de diagnóstico: busca de lead por CNPJ sem sessão.
// A listagem pública de leads_diagnostico foi fechada (regras null em 0.0.309);
// este endpoint responde apenas com o mínimo para a retomada — nunca o
// registro completo (sem telefone, consentimento, json do comparativo bruto etc.
// além do comparativo calculado que a própria tela já exibia).
routerAdd(
  'POST',
  '/backend/v1/lead-diagnostico-lookup',
  (e) => {
    e.response.header().set('Content-Type', 'application/json')

    let body = {}
    try {
      body = e.readBodyFromJson()
    } catch (_) {
      return e.json(400, { error: 'Requisição inválida.' })
    }

    let cnpj = String(body.cnpj || '')
    cnpj = cnpj.replace(/\D/g, '')
    if (!cnpj || cnpj.length > 18) {
      return e.json(400, { error: 'CNPJ inválido.' })
    }

    let lead = null
    try {
      lead = $app.findFirstRecordByFilter(
        'leads_diagnostico',
        'cnpj = {:cnpj} || cnpj ~ {:cnpj2}',
        { cnpj: cnpj, cnpj2: cnpj },
      )
    } catch (_) {
      lead = null
    }
    if (!lead) {
      try {
        lead = $app.findFirstRecordByFilter('leads_diagnostico', 'cnpj = {:cnpj}', { cnpj: cnpj })
      } catch (_) {
        lead = null
      }
    }
    if (!lead) {
      return e.json(404, { error: 'Nenhum diagnóstico encontrado para este CNPJ.' })
    }

    const comp = lead.get('comparativo_tributario_json')
    return e.json(200, {
      lead: {
        id: lead.id,
        cnpj: lead.get('cnpj'),
        razao_social: lead.get('razao_social'),
        // e-mail sem máscara: é necessário para a tentativa de login da retomada
        // (fluxo pré-existente; a regra de listagem anterior expunha o registro inteiro)
        email: lead.get('email') || '',
        regime_tributario: lead.get('regime_tributario'),
        categoria_profissional: lead.get('categoria_profissional'),
        vinculo_institucional: lead.get('vinculo_institucional'),
        faixa_emissoes: lead.get('faixa_emissoes'),
        exporta_ue_cbam: lead.get('exporta_ue_cbam'),
        cbam_bens: lead.get('cbam_bens'),
        comparativo_tributario_json: comp || null,
        status: lead.get('status'),
      },
    })
  },
  null, // público — retomada é um fluxo público pré-existente; a busca devolve o mínimo
)
