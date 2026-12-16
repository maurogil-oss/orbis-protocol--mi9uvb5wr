import pb from '../lib/pocketbase/client'

// Tipos das respostas do endpoint público do compartilhamento.
export interface IndicadorKgCo2e {
  valor: number
  rotulo_status: 'validado' | 'ESTIMATIVA (dMRV)'
  // Proveniência do valor derivado (lote de origem + data de apuração). O hook
  // público só a projeta quando o próprio indicador kg_co2e_por_kg é liberado.
  proveniencia?: { lote: string; apurado_em: string }
}

export interface IndicadorScoreEsg {
  valor: number
  rotulo_status: 'validado'
}

export interface IndicadorCurvaMac {
  iniciativas: Array<{
    iniciativa: string
    custo_reais_por_tco2e: number
    potencial_reducao_tco2e: number
    pay_back_meses: number
  }>
  rotulo_status: 'ESTIMATIVA (dMRV)'
}

export interface IndicadorDossieBrde {
  elegibilidade: Record<string, { atende: boolean; pontuacao: number; itens_atendidos: string[] }>
  rotulo_status: 'validado'
}

export interface RespostaPassaporteCompartilhado {
  fornecedor: { empresa_nome: string; empresa_cnpj: string }
  atestado: { rotulo: string; hash_integridade: string }
  indicadores: {
    kg_co2e_por_kg?: IndicadorKgCo2e
    score_esg?: IndicadorScoreEsg
    curva_mac?: IndicadorCurvaMac
    dossie_brde?: IndicadorDossieBrde
  }
}

// Chaves dos 4 indicadores técnicos compartilháveis. Qualquer outra chave
// (comercial) é ignorada e nunca renderizada.
export const CHAVES_INDICADORES = [
  'kg_co2e_por_kg',
  'score_esg',
  'curva_mac',
  'dossie_brde',
] as const

export type ChaveIndicador = (typeof CHAVES_INDICADORES)[number]

export interface IndicadorRotulo {
  key: ChaveIndicador
  rotulo: string
}

export const ROTULOS_INDICADORES: Record<ChaveIndicador, string> = {
  kg_co2e_por_kg: 'Pegada kg CO₂e por kg produzido',
  score_esg: 'Score ESG (0–100)',
  curva_mac: 'Curva MAC — Custo de Abatimento Marginal',
  dossie_brde: 'Dossiê de Elegibilidade BRDE / Fomento',
}

export interface CompartilhamentoPassaporte {
  id: string
  passaporte: string
  criado_por: string
  comprador_nome: string
  comprador_email: string
  token: string
  indicadores_json: Partial<Record<ChaveIndicador, boolean>>
  // Proveniência do indicador kg CO₂e/kg — derivada pelo hook servidor a partir
  // dos itens apurados do lote (emissões ÷ massa); nunca digitada a mão.
  kg_co2e_por_kg_lote: string
  kg_co2e_por_kg_apurado_em: string
  ativo: boolean
  created: string
  updated: string
}

export interface VersaoPassaporte {
  id: string
  passaporte: string
  usuario: string
  kg_co2e_por_kg: number | null
  kg_co2e_por_kg_lote: string
  kg_co2e_por_kg_apurado_em: string
  score_esg: number | null
  curva_mac_json: IndicadorCurvaMac['iniciativas'] | null
  dossie_elegibilidade_json: IndicadorDossieBrde['elegibilidade'] | null
  fonte_dados: 'lotes_plataforma' | 'manual_estimativa' | ''
  config_revelacao_json: Partial<Record<string, boolean>>
  snapshot_em: string
  created: string
}

export interface PassaporteFornecedor {
  id: string
  usuario: string
  empresa_nome: string
  empresa_cnpj: string
  token_consulta: string
  setor_atuacao: string
  kg_co2e_por_kg_produzido: number | null
  peso_produzido_kg_ano: number | null
  emissoes_totais_tco2e: number | null
  score_esg: number | null
  fonte_dados: 'lotes_plataforma' | 'manual_estimativa' | ''
  // Proveniência do indicador kg CO₂e/kg — derivada pelo hook servidor.
  kg_co2e_por_kg_lote: string
  kg_co2e_por_kg_apurado_em: string
  matriz_gri_json: unknown
  certidoes_json: unknown
  curva_mac_json: IndicadorCurvaMac['iniciativas'] | null
  dossie_elegibilidade_json: IndicadorDossieBrde['elegibilidade'] | null
  config_revelacao_json: Partial<Record<string, boolean>>
  hash_integridade: string
  data_inventario_origem: string
  ativo: boolean
}

// ---------- Fornecedor (autenticado) ----------

export async function obterPassaporteFornecedor(): Promise<PassaporteFornecedor | null> {
  if (!pb.authStore.isValid) return null
  try {
    const rec = await pb
      .collection('fornecedores_passaportes')
      .getFirstListItem(`usuario = "${pb.authStore.record.id}"`)
    return rec as unknown as PassaporteFornecedor
  } catch {
    return null
  }
}

export async function salvarPassaporteFornecedor(
  dados: Partial<PassaporteFornecedor>,
): Promise<PassaporteFornecedor> {
  const atual = await obterPassaporteFornecedor()
  if (atual) {
    return (await pb
      .collection('fornecedores_passaportes')
      .update(atual.id, dados)) as unknown as PassaporteFornecedor
  }
  const payload = {
    ...dados,
    usuario: pb.authStore.record.id,
    // token_consulta é GERADO NO SERVIDOR (hook passaporte_token_servidor.js) —
    // o navegador não participa da criação do segredo.
    ativo: true,
  }
  return (await pb
    .collection('fornecedores_passaportes')
    .create(payload)) as unknown as PassaporteFornecedor
}

// ---------- Compartilhamentos (revelação seletiva por comprador) ----------

export async function listarCompartilhamentos(
  passaporteId: string,
): Promise<CompartilhamentoPassaporte[]> {
  return (await pb.collection('compartilhamentos_passaportes').getFullList({
    filter: `passaporte = "${passaporteId}"`,
    sort: '-created',
  })) as unknown as CompartilhamentoPassaporte[]
}

// ---------- Histórico de versões (somente fornecedor, nunca público) ----------

export async function listarVersoesPassaporte(passaporteId: string): Promise<VersaoPassaporte[]> {
  try {
    return (await pb.collection('fornecedores_passaportes_versoes').getFullList({
      filter: `passaporte = "${passaporteId}"`,
      sort: '-created',
    })) as unknown as VersaoPassaporte[]
  } catch {
    // Falha ao ler o histórico não bloqueia a seção do passaporte.
    return []
  }
}

export async function criarCompartilhamento(params: {
  passaporteId: string
  compradorNome: string
  compradorEmail?: string
  liberados: Partial<Record<ChaveIndicador, boolean>>
}): Promise<CompartilhamentoPassaporte> {
  const payload = {
    passaporte: params.passaporteId,
    criado_por: pb.authStore.record.id,
    comprador_nome: params.compradorNome,
    comprador_email: params.compradorEmail || '',
    // token é GERADO NO SERVIDOR (hook passaporte_token_servidor.js) —
    // o navegador não participa da criação do segredo.
    indicadores_json: sanitizarIndicadores(params.liberados),
    ativo: true,
  }
  return (await pb
    .collection('compartilhamentos_passaportes')
    .create(payload)) as unknown as CompartilhamentoPassaporte
}

export async function atualizarCompartilhamento(params: {
  id: string
  compradorNome?: string
  compradorEmail?: string
  liberados?: Partial<Record<ChaveIndicador, boolean>>
  ativo?: boolean
}): Promise<CompartilhamentoPassaporte> {
  const payload: Record<string, unknown> = {}
  if (params.compradorNome !== undefined) payload.comprador_nome = params.compradorNome
  if (params.compradorEmail !== undefined) payload.comprador_email = params.compradorEmail
  if (params.liberados !== undefined)
    payload.indicadores_json = sanitizarIndicadores(params.liberados)
  if (params.ativo !== undefined) payload.ativo = params.ativo
  return (await pb
    .collection('compartilhamentos_passaportes')
    .update(params.id, payload)) as unknown as CompartilhamentoPassaporte
}

export async function revogarCompartilhamento(id: string): Promise<void> {
  await pb.collection('compartilhamentos_passaportes').delete(id)
}

/**
 * Remove qualquer chave fora dos 4 indicadores técnicos permitidos.
 * É a blindagem dura da revelação seletiva: preços, margens, faturamento,
 * lista de clientes e qualquer dado comercial nunca chegam ao payload.
 */
export function sanitizarIndicadores(
  liberados: Partial<Record<ChaveIndicador, boolean>>,
): Partial<Record<ChaveIndicador, boolean>> {
  const limpo: Partial<Record<ChaveIndicador, boolean>> = {}
  for (const chave of CHAVES_INDICADORES) {
    if (liberados[chave] === true) limpo[chave] = true
  }
  return limpo
}

// ---------- Comprador (público, via token) ----------

export async function consultarPassaporteCompartilhado(
  token: string,
): Promise<RespostaPassaporteCompartilhado> {
  return (await pb.send(`/backend/v1/passaporte-compartilhado/${encodeURIComponent(token)}`, {
    method: 'GET',
  })) as RespostaPassaporteCompartilhado
}

export function montarUrlCompartilhamento(token: string): string {
  return `${window.location.origin}/passaporte-fornecedor/${token}`
}
