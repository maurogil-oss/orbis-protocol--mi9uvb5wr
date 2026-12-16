/**
 * Serviço de Orbis Educação: MEI, Escolas e Atestado de Participação Orbis
 * Integrado com a infraestrutura de selos e hashes verificáveis da plataforma.
 */

import pb from '@/lib/pocketbase/client'

export interface DadosInscricaoMEI {
  nome: string
  cpf_ou_cnpj: string
  email: string
  whatsapp: string
  municipio: string
  uf: string
  patrocinador?: string
}

export interface RegistroAtestadoParticipacao {
  codigo_atestado: string
  hash_sha256: string
  nome_participante: string
  documento_identificador: string
  tipo_publico: 'mei' | 'escola_aluno' | 'escola_turma' | 'gestor_escolar'
  escola_nome?: string
  turma_grau?: string
  data_emissao: string
  status_verificacao: 'valido'
}

/**
 * Gera hash SHA-256 determinístico no navegador (Web Crypto API)
 */
export async function gerarHashSha256Texto(texto: string): Promise<string> {
  const enc = new TextEncoder()
  const data = enc.encode(texto)
  const hashBuffer = await crypto.subtle.digest('SHA-256', data)
  const hashArray = Array.from(new Uint8Array(hashBuffer))
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Cria ou atualiza participante da trilha Orbis Educação MEI.
 * A ingestão passa pelo hook servidor (/backend/v1/educacao/inscricao-mei),
 * que valida CPF/CNPJ, e-mail e limites de tamanho — o cliente não grava
 * diretamente em educacao_participantes (regras públicas removidas na 0128).
 */
export async function registrarInscricaoMEI(dados: DadosInscricaoMEI) {
  const res = await fetch(`${pb.baseUrl}/backend/v1/educacao/inscricao-mei`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      nome: dados.nome,
      cpf_ou_cnpj: dados.cpf_ou_cnpj,
      email: dados.email,
      whatsapp: dados.whatsapp,
      municipio: dados.municipio,
      uf: dados.uf,
      patrocinador: dados.patrocinador,
    }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error(err.erro || 'Não foi possível registrar a inscrição agora. Tente novamente.')
  }
  return res.json()
}

/**
 * Emite o Atestado de Participação Orbis ao concluir a trilha
 * Reutiliza a infraestrutura de selos verificáveis da plataforma (coleção selos + hash sha256)
 */
export async function emitirAtestadoParticipacaoOrbis(params: {
  nome: string
  documento: string
  tipoPublico: 'mei' | 'escola_aluno' | 'escola_turma' | 'gestor_escolar'
  escolaNome?: string
  turmaGrau?: string
  patrocinador?: string
}): Promise<RegistroAtestadoParticipacao> {
  const timestamp = new Date().toISOString()
  const randomSuffix = Math.random().toString(36).substring(2, 7).toUpperCase()
  const codigoAtestado = `AT-ORB-EDU-${new Date().getFullYear()}-${randomSuffix}`

  // Texto canônico de lastro para hash
  const canonicalString = [
    'ORBIS_EDUCACAO_ATESTADO_PARTICIPACAO',
    codigoAtestado,
    params.nome.toUpperCase(),
    params.documento,
    params.tipoPublico,
    params.escolaNome || 'AUTONOMO_MEI',
    params.turmaGrau || 'GERAL',
    timestamp,
    'VALIDADE_DOC_VERIFICAVEL_HASH_SHA256',
  ].join('|')

  const hashSha256 = await gerarHashSha256Texto(canonicalString)

  // 1. Grava na coleção 'selos' da plataforma para permitir busca no /verificador
  try {
    await pb.collection('selos').create({
      codigo_selo: codigoAtestado,
      tipo_documento: 'atestado_participacao',
      tipo: 'atestado_participacao',
      categoria: 'educacional',
      modelo: 'atestado_participacao_orbis',
      status: 'ativo',
      hash_sha256: hashSha256,
      entidade_nome: params.nome,
      documento_referencia: params.documento,
      metadados: {
        tipoPublico: params.tipoPublico,
        escolaNome: params.escolaNome,
        turmaGrau: params.turmaGrau,
        patrocinador: params.patrocinador,
        dataEmissao: timestamp,
        avisoLegal:
          'Atestado de Participação Orbis emitido sem promessa de crédito de carbono ou benefício fiscal.',
      },
    })
  } catch (errSelos) {
    console.warn('[Orbis Educacao] Aviso ao persistir em selos:', errSelos)
  }

  // 2. Conclusão de trilha também via hook servidor (mesma proteção da inscrição):
  // o cliente não grava diretamente em educacao_participantes (0128).
  try {
    await pb.send('/backend/v1/educacao/conclusao-trilha', {
      method: 'POST',
      body: {
        documento: params.documento,
        codigo_atestado: codigoAtestado,
        hash_sha256: hashSha256,
        data_conclusao: timestamp,
      },
    })
  } catch (_) {
    // Falha ao persistir a conclusão não bloqueia a emissão do atestado.
  }

  return {
    codigo_atestado: codigoAtestado,
    hash_sha256: hashSha256,
    nome_participante: params.nome,
    documento_identificador: params.documento,
    tipo_publico: params.tipoPublico,
    escola_nome: params.escolaNome,
    turma_grau: params.turmaGrau,
    data_emissao: timestamp,
    status_verificacao: 'valido',
  }
}
