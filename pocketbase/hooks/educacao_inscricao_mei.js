// Hook de ingestão do Orbis Educação — trilha MEI (educacao_participantes).
// Migrado do create/update direto no cliente (regras públicas) para ingestão
// validada no servidor: formato de CPF/CNPJ, e-mail, limites de tamanho.
// As regras de API da coleção passam a ser vazias (migração 0128) — tudo passa
// por este endpoint, que é a fonte confiável.
//
// NOTA DE CONVENÇÃO POCKETBASE JSVM: toda a lógica fica inline no callback.
routerAdd('POST', '/backend/v1/educacao/inscricao-mei', (e) => {
  try {
    const body = e.requestInfo().body || {}

    const soDigitos = (v) => String(v || '').replace(/\D/g, '')

    const validarCpfCnpj = (valor) => {
      const dig = soDigitos(valor)
      if (dig.length !== 11 && dig.length !== 14) return false
      // Rejeita sequências repetidas (111.111.111-11 etc.)
      if (/^(\d)\1+$/.test(dig)) return false
      if (dig.length === 11) {
        let soma = 0
        for (let i = 0; i < 9; i++) soma += parseInt(dig.charAt(i), 10) * (10 - i)
        let resto = (soma * 10) % 11
        if (resto === 10) resto = 0
        if (resto !== parseInt(dig.charAt(9), 10)) return false
        soma = 0
        for (let i = 0; i < 10; i++) soma += parseInt(dig.charAt(i), 10) * (11 - i)
        resto = (soma * 10) % 11
        if (resto === 10) resto = 0
        if (resto !== parseInt(dig.charAt(10), 10)) return false
        return true
      }
      let soma = 0
      let peso = 5
      for (let i = 0; i < 12; i++) {
        soma += parseInt(dig.charAt(i), 10) * peso
        peso = peso === 9 ? 4 : peso - 1
      }
      let resultado = soma % 11
      const dv1 = resultado < 2 ? 0 : 11 - resultado
      if (dv1 !== parseInt(dig.charAt(12), 10)) return false
      soma = 0
      peso = 6
      for (let i = 0; i < 13; i++) {
        soma += parseInt(dig.charAt(i), 10) * peso
        peso = peso === 9 ? 4 : peso - 1
      }
      resultado = soma % 11
      const dv2 = resultado < 2 ? 0 : 11 - resultado
      return dv2 === parseInt(dig.charAt(13), 10)
    }

    const texto = (v, max) => {
      const t = String(v || '').trim()
      if (!t || t.length > max) return null
      return t
    }

    const nome = texto(body.nome, 150)
    const email = String(body.email || '')
      .trim()
      .toLowerCase()
    const whatsapp = String(body.whatsapp || '').trim()
    const municipio = texto(body.municipio, 120)
    const uf = String(body.uf || '')
      .trim()
      .toUpperCase()
    const docLimpo = soDigitos(body.cpf_ou_cnpj)
    const patrocinador =
      texto(body.patrocinador, 200) || 'Prefeitura / SEBRAE / Iniciativa Orbis B2B2C'

    const erroValidacao = (msg) => e.json(400, { sucesso: false, erro: msg })

    if (!nome) return erroValidacao('Informe o nome (até 150 caracteres).')
    if (!validarCpfCnpj(docLimpo))
      return erroValidacao('CPF ou CNPJ inválido — confira os dígitos.')
    if (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      return erroValidacao('E-mail inválido.')
    if (whatsapp.replace(/\D/g, '').length > 15) return erroValidacao('WhatsApp inválido.')
    if (!municipio) return erroValidacao('Informe o município (até 120 caracteres).')
    if (!/^[A-Z]{2}$/.test(uf)) return erroValidacao('UF inválida (ex.: PR).')

    // Upsert por documento (mesma semântica do serviço antigo no cliente).
    let existente = null
    try {
      existente = $app.findFirstRecordByData(
        'educacao_participantes',
        'documento_identificador',
        docLimpo,
      )
    } catch (_) {}

    const payload = {
      tipo_publico: 'mei',
      nome_participante: nome,
      documento_identificador: docLimpo,
      email: email,
      whatsapp: whatsapp,
      municipio: municipio,
      uf: uf,
      patrocinador_entidade: patrocinador,
    }

    let registroId = ''
    if (existente) {
      existente.set('nome_participante', payload.nome_participante)
      existente.set('email', payload.email)
      existente.set('whatsapp', payload.whatsapp)
      existente.set('municipio', payload.municipio)
      existente.set('uf', payload.uf)
      existente.set('patrocinador_entidade', payload.patrocinador_entidade)
      $app.save(existente)
      registroId = existente.id
    } else {
      const col = $app.findCollectionByNameOrId('educacao_participantes')
      const rec = new Record(col)
      rec.set('tipo_publico', 'mei')
      rec.set('nome_participante', payload.nome_participante)
      rec.set('documento_identificador', payload.documento_identificador)
      rec.set('email', payload.email)
      rec.set('whatsapp', payload.whatsapp)
      rec.set('municipio', payload.municipio)
      rec.set('uf', payload.uf)
      rec.set('patrocinador_entidade', payload.patrocinador_entidade)
      rec.set('progresso_licoes_concluidas', 0)
      rec.set('total_licoes', 7)
      rec.set('percentual_conclusao', 0)
      rec.set('status_trilha', 'inscrito')
      $app.save(rec)
      registroId = rec.id
    }

    return e.json(200, { sucesso: true, id: registroId, mensagem: 'Inscrição registrada.' })
  } catch (err) {
    console.warn('[educacao_inscricao_mei] erro:', err && err.message)
    return e.json(500, {
      sucesso: false,
      erro: 'Não foi possível registrar a inscrição agora. Tente novamente.',
    })
  }
})

// Conclusão da trilha: marca o participante como concluído com o código/hash do
// atestado. Mesma proteção da inscrição — nada de gravação direta pelo cliente.
routerAdd('POST', '/backend/v1/educacao/conclusao-trilha', (e) => {
  try {
    const body = e.requestInfo().body || {}
    const docLimpo = String(body.documento || '').replace(/\D/g, '')
    const codigoAtestado = String(body.codigo_atestado || '').trim()
    const hashSha256 = String(body.hash_sha256 || '')
      .trim()
      .toLowerCase()
    const dataConclusao = String(body.data_conclusao || '').trim()

    if (docLimpo.length !== 11 && docLimpo.length !== 14) {
      return e.json(400, { sucesso: false, erro: 'Documento inválido.' })
    }
    if (!/^AT-ORB-EDU-\d{4}-[A-Z0-9]{2,10}$/.test(codigoAtestado)) {
      return e.json(400, { sucesso: false, erro: 'Código de atestado inválido.' })
    }
    if (!/^[a-f0-9]{64}$/.test(hashSha256)) {
      return e.json(400, { sucesso: false, erro: 'Hash inválido.' })
    }

    let part = null
    try {
      part = $app.findFirstRecordByData(
        'educacao_participantes',
        'documento_identificador',
        docLimpo,
      )
    } catch (_) {}

    if (!part) {
      return e.json(404, { sucesso: false, erro: 'Participante não encontrado.' })
    }

    part.set('progresso_licoes_concluidas', 7)
    part.set('total_licoes', 7)
    part.set('percentual_conclusao', 100)
    part.set('status_trilha', 'concluido')
    part.set('codigo_atestado', codigoAtestado)
    part.set('hash_sha256', hashSha256)
    part.set('data_conclusao', dataConclusao.slice(0, 30))
    $app.save(part)

    return e.json(200, { sucesso: true })
  } catch (err) {
    console.warn('[educacao_conclusao_trilha] erro:', err && err.message)
    return e.json(500, {
      sucesso: false,
      erro: 'Não foi possível concluir agora. Tente novamente.',
    })
  }
})
