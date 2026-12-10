import { describe, expect, it } from 'vitest'
import {
  CHAVES_INDICADORES,
  sanitizarIndicadores,
  type ChaveIndicador,
} from '@/services/passaporteFornecedorService'

describe('sanitizarIndicadores — revelação seletiva do Passaporte do Fornecedor', () => {
  it('mantém exatamente as 4 chaves técnicas permitidas quando todas liberadas', () => {
    const liberadas = Object.fromEntries(CHAVES_INDICADORES.map((k) => [k, true]))
    const resultado = sanitizarIndicadores(liberadas)
    expect(Object.keys(resultado).sort()).toEqual([...CHAVES_INDICADORES].sort())
    expect(Object.values(resultado).every((v) => v === true)).toBe(true)
  })

  it('mantém apenas as chaves marcadas como true entre as 4 permitidas', () => {
    const resultado = sanitizarIndicadores({
      kg_co2e_por_kg: true,
      score_esg: false,
      curva_mac: true,
      dossie_brde: false,
    })
    expect(resultado).toEqual({ kg_co2e_por_kg: true, curva_mac: true })
  })

  it('remove qualquer campo comercial (preço, margem, custo, faturamento, clientes)', () => {
    const comComercial = {
      kg_co2e_por_kg: true,
      preco_por_kg: true,
      margem_bruta: true,
      custo_unitario: true,
      faturamento_ano: true,
      lista_clientes: true,
      preco: true,
    } as unknown as Partial<Record<ChaveIndicador, boolean>>
    const resultado = sanitizarIndicadores(comComercial)
    expect(Object.keys(resultado)).toEqual(['kg_co2e_por_kg'])
  })

  it('ignora chaves desconhecidas mesmo com valor verdadeiro, inclusive tentativas de injeção', () => {
    const resultado = sanitizarIndicadores({
      __proto__: true,
      preco_revenda: true,
      hash_financeiro: true,
      score_esg: true,
    } as unknown as Partial<Record<ChaveIndicador, boolean>>)
    expect(resultado).toEqual({ score_esg: true })
  })

  it('retorna objeto vazio quando nada é liberado', () => {
    const resultado = sanitizarIndicadores({})
    expect(resultado).toEqual({})
  })
})
