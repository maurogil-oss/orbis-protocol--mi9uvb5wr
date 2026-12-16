import pb from '@/lib/pocketbase/client'

// (Nota: verificação de duplicidade anterior removida nesta rodada de segurança)

/**
 * Consulta de lead para retomada de diagnóstico.
 * A listagem pública de leads_diagnostico foi fechada (regras = null desde a
 * rodada de segurança 0.0.309): a busca passa pelo endpoint server-side
 * /backend/v1/lead-diagnostico-lookup, que responde apenas com os campos
 * necessários para a retomada — nunca com o registro completo.
 */
export interface LeadRetomada {
  id: string
  cnpj: string
  razao_social: string
  email: string
  regime_tributario: string
  categoria_profissional: string
  vinculo_institucional: string
  faixa_emissoes: string
  exporta_ue_cbam: string
  cbam_bens: string
  comparativo_tributario_json: unknown
  status: string
}

export async function buscarLeadParaRetomada(
  cnpjFormatado: string,
  cnpjDigitos: string,
): Promise<LeadRetomada | null> {
  try {
    const res = await fetch(`${pb.baseUrl}/backend/v1/lead-diagnostico-lookup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ cnpj: cnpjFormatado || cnpjDigitos }),
    })
    if (!res.ok) return null
    const data = await res.json()
    return (data.lead as LeadRetomada) || null
  } catch {
    return null
  }
}
