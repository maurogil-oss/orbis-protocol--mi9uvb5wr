import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Badge } from '../components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card'
import {
  consultarPassaporteCompartilhado,
  type RespostaPassaporteCompartilhado,
} from '../services/passaporteFornecedorService'

export function PassaporteCompartilhadoView() {
  const { token } = useParams<{ token: string }>()
  const [estado, setEstado] = useState<
    | { tipo: 'carregando' }
    | { tipo: 'erro'; mensagem: string }
    | { tipo: 'ok'; dados: RespostaPassaporteCompartilhado }
  >({ tipo: 'carregando' })

  useEffect(() => {
    let vivo = true
    ;(async () => {
      if (!token) {
        setEstado({ tipo: 'erro', mensagem: 'Token ausente.' })
        return
      }
      try {
        const dados = await consultarPassaporteCompartilhado(token)
        if (vivo) setEstado({ tipo: 'ok', dados })
      } catch (e) {
        if (vivo)
          setEstado({
            tipo: 'erro',
            mensagem: e instanceof Error ? e.message : 'Erro ao carregar o Passaporte.',
          })
      }
    })()
    return () => {
      vivo = false
    }
  }, [token])

  if (estado.tipo === 'carregando') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <p className="text-sm text-muted-foreground">Carregando Passaporte…</p>
      </div>
    )
  }

  if (estado.tipo === 'erro') {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12">
        <Card>
          <CardHeader>
            <CardTitle>Passaporte indisponível</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">{estado.mensagem}</CardContent>
        </Card>
      </div>
    )
  }

  const { fornecedor, atestado, indicadores } = estado.dados
  const itens = Object.entries(indicadores).filter(([, v]) => v != null)

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Card aria-labelledby="passaporte-compartilhado-titulo">
        <CardHeader>
          <CardTitle id="passaporte-compartilhado-titulo">Passaporte do Fornecedor</CardTitle>
          <p className="text-sm text-muted-foreground">
            {fornecedor.empresa_nome} — CNPJ {fornecedor.empresa_cnpj}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <Badge>Atestado Orbis</Badge>
            <Badge variant="outline">validado</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-6">
          <p className="text-xs text-muted-foreground">
            Hash de integridade: <span className="font-mono">{atestado.hash_integridade}</span>
          </p>
          {itens.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum indicador foi liberado para visualização neste link.
            </p>
          ) : (
            <ul className="space-y-6">
              {itens.map(([chave, conteudo]) => (
                <li key={chave} className="space-y-1">
                  <IndicadorView chave={chave} conteudo={conteudo} />
                </li>
              ))}
            </ul>
          )}
          <p className="text-xs text-muted-foreground">
            Esta visualização mostra apenas os indicadores liberados pelo fornecedor para este
            acesso. Preços, margens e dados comerciais não fazem parte do Passaporte.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

function IndicadorView({ chave, conteudo }: { chave: string; conteudo: unknown }) {
  switch (chave) {
    case 'kg_co2e_por_kg': {
      const d = conteudo as { valor: number; rotulo_status: string }
      return (
        <>
          <p className="text-sm font-medium">Pegada kg CO₂e por kg produzido</p>
          <p className="text-sm">
            {d.valor.toFixed(2)} kg CO₂e/kg{' '}
            <Badge variant={d.rotulo_status === 'validado' ? 'default' : 'secondary'}>
              {d.rotulo_status}
            </Badge>
          </p>
        </>
      )
    }
    case 'score_esg': {
      const d = conteudo as { valor: number; rotulo_status: string }
      return (
        <>
          <p className="text-sm font-medium">Score ESG (0–100)</p>
          <p className="text-sm">
            {d.valor}/100 <Badge variant="default">{d.rotulo_status}</Badge>
          </p>
        </>
      )
    }
    case 'curva_mac': {
      const d = conteudo as {
        iniciativas: Array<{
          iniciativa: string
          custo_reais_por_tco2e: number
          potencial_reducao_tco2e: number
          pay_back_meses: number
        }>
        rotulo_status: string
      }
      return (
        <>
          <p className="text-sm font-medium">
            Curva MAC — Custo de Abatimento Marginal{' '}
            <Badge variant="secondary">{d.rotulo_status}</Badge>
          </p>
          <ul className="text-sm text-muted-foreground">
            {d.iniciativas.map((ini) => (
              <li key={ini.iniciativa}>
                {ini.iniciativa} — potencial de redução {ini.potencial_reducao_tco2e} tCO₂e/ano,
                pay-back {ini.pay_back_meses} meses
              </li>
            ))}
          </ul>
        </>
      )
    }
    case 'dossie_brde': {
      const d = conteudo as {
        elegibilidade: Record<
          string,
          { atende: boolean; pontuacao: number; itens_atendidos: string[] }
        >
        rotulo_status: string
      }
      return (
        <>
          <p className="text-sm font-medium">
            Dossiê de Elegibilidade BRDE / Fomento{' '}
            <Badge variant="default">{d.rotulo_status}</Badge>
          </p>
          <ul className="text-sm text-muted-foreground">
            {Object.entries(d.elegibilidade).map(([linha, info]) => (
              <li key={linha}>
                {linha}: {info.atende ? 'atende' : 'não atende'} — pontuação {info.pontuacao}
              </li>
            ))}
          </ul>
        </>
      )
    }
    default:
      return null
  }
}
