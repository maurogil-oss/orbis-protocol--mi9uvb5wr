// Linha do tempo do histórico de versões do Passaporte do Fornecedor — área
// EXCLUSIVA do fornecedor (aba Meu Passaporte em /solucoes/bureau-acp).
// Nunca é projetada no endpoint público de compartilhamento: a revelação seletiva
// e a sanitização dos 4 indicadores permanecem intocadas.
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import type { VersaoPassaporte } from '@/services/passaporteFornecedorService'

function formatarData(iso: string): string {
  if (!iso) return ''
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function formatarDataCurta(iso: string): string {
  if (!iso) return ''
  const data = new Date(iso)
  if (Number.isNaN(data.getTime())) return iso
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

function indicadorTexto(valor: number | null | undefined): string {
  return typeof valor === 'number' && valor > 0 ? valor.toFixed(2) : ''
}

export function HistoricoVersoesPassaporte({ versoes }: { versoes: VersaoPassaporte[] }) {
  // Passaporte nunca editado = nenhuma entrada exibida (nada inventado).
  if (versoes.length === 0) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle id="passaporte-historico-titulo" className="text-base">
          Histórico de versões
        </CardTitle>
        <CardDescription>
          Versões anteriores dos seus indicadores, registradas automaticamente a cada alteração do
          Passaporte. Cada entrada preserva o valor da época e sua proveniência.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ol
          aria-labelledby="passaporte-historico-titulo"
          className="relative space-y-4 border-l border-border pl-4"
        >
          {versoes.map((versao) => {
            const kg = indicadorTexto(versao.kg_co2e_por_kg)
            const lote = (versao.kg_co2e_por_kg_lote || '').trim()
            const apuradoEm = (versao.kg_co2e_por_kg_apurado_em || '').trim()
            const curvaMac = Array.isArray(versao.curva_mac_json) ? versao.curva_mac_json.length : 0
            const temDossie =
              versao.dossie_elegibilidade_json &&
              Object.keys(versao.dossie_elegibilidade_json).length > 0

            return (
              <li key={versao.id} className="relative space-y-1">
                <span
                  aria-hidden="true"
                  className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border border-border bg-background"
                />
                <p className="text-sm font-medium">
                  Versão de{' '}
                  <time dateTime={versao.snapshot_em}>{formatarData(versao.snapshot_em)}</time>
                </p>
                <p className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-medium">Pegada kg CO₂e por kg produzido:</span>
                  {kg ? (
                    <>
                      <span className="font-mono">{kg} kg CO₂e/kg</span>
                      <Badge
                        variant={
                          versao.fonte_dados === 'lotes_plataforma' ? 'default' : 'secondary'
                        }
                      >
                        {versao.fonte_dados === 'lotes_plataforma'
                          ? 'validado'
                          : 'ESTIMATIVA (dMRV)'}
                      </Badge>
                      {lote ? (
                        <span className="basis-full text-xs text-muted-foreground">
                          Proveniência: lote {lote} · apurado em{' '}
                          <time dateTime={apuradoEm}>{formatarDataCurta(apuradoEm)}</time>
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <Badge variant="outline">indisponível na época</Badge>
                  )}
                </p>
                <p className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>Score ESG: {indicadorTexto(versao.score_esg) || 'indisponível'}</span>
                  <span>
                    Curva MAC: {curvaMac > 0 ? `${curvaMac} iniciativas mapeadas` : 'indisponível'}
                  </span>
                  <span>Dossiê BRDE: {temDossie ? 'disponível' : 'indisponível'}</span>
                </p>
              </li>
            )
          })}
        </ol>
      </CardContent>
    </Card>
  )
}
