import { useEffect, useState } from 'react'
import { useToast } from '@/hooks/use-toast'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  criarCompartilhamento,
  listarCompartilhamentos,
  listarVersoesPassaporte,
  montarUrlCompartilhamento,
  obterPassaporteFornecedor,
  atualizarCompartilhamento,
  revogarCompartilhamento,
  sanitizarIndicadores,
  CHAVES_INDICADORES,
  ROTULOS_INDICADORES,
  type ChaveIndicador,
  type CompartilhamentoPassaporte,
  type PassaporteFornecedor,
  type VersaoPassaporte,
} from '@/services/passaporteFornecedorService'
import { HistoricoVersoesPassaporte } from '@/components/HistoricoVersoesPassaporte'

const VAZIO: Record<ChaveIndicador, boolean> = {
  kg_co2e_por_kg: false,
  score_esg: false,
  curva_mac: false,
  dossie_brde: false,
}

export function PassaporteFornecedorSection() {
  const { toast } = useToast()
  const [carregando, setCarregando] = useState(true)
  const [passaporte, setPassaporte] = useState<PassaporteFornecedor | null>(null)
  const [compartilhamentos, setCompartilhamentos] = useState<CompartilhamentoPassaporte[]>([])
  const [versoes, setVersoes] = useState<VersaoPassaporte[]>([])
  const [novoCompradorNome, setNovoCompradorNome] = useState('')
  const [novoCompradorEmail, setNovoCompradorEmail] = useState('')
  const [novoLiberados, setNovoLiberados] = useState<Record<ChaveIndicador, boolean>>(VAZIO)

  useEffect(() => {
    let vivol = true
    ;(async () => {
      try {
        const p = await obterPassaporteFornecedor()
        if (!vivol) return
        setPassaporte(p)
        if (p) {
          const lista = await listarCompartilhamentos(p.id)
          if (!vivol) return
          setCompartilhamentos(lista)
          // Histórico de versões: linha do tempo só do fornecedor — se falhar,
          // não bloqueia a seção (aparece como "nenhuma versão").
          const v = await listarVersoesPassaporte(p.id)
          if (!vivol) return
          setVersoes(v)
        }
      } finally {
        if (vivol) setCarregando(false)
      }
    })()
    return () => {
      vivol = false
    }
  }, [])

  const recarregar = async () => {
    if (!passaporte) return
    const lista = await listarCompartilhamentos(passaporte.id)
    setCompartilhamentos(lista)
    const v = await listarVersoesPassaporte(passaporte.id)
    setVersoes(v)
  }

  const criar = async () => {
    if (!passaporte || !novoCompradorNome.trim()) return
    const algumLiberado = CHAVES_INDICADORES.some((k) => novoLiberados[k])
    if (!algumLiberado) {
      toast({
        title: 'Nenhum indicador selecionado',
        description: 'Selecione ao menos um indicador para compartilhar.',
        variant: 'destructive',
      })
      return
    }
    try {
      const novo = await criarCompartilhamento({
        passaporteId: passaporte.id,
        compradorNome: novoCompradorNome.trim(),
        compradorEmail: novoCompradorEmail.trim() || undefined,
        liberados: sanitizarIndicadores(novoLiberados),
      })
      setNovoCompradorNome('')
      setNovoCompradorEmail('')
      setNovoLiberados(VAZIO)
      await recarregar()
      toast({
        title: 'Compartilhamento criado',
        description: 'Envie o link de acesso ao comprador autorizado.',
      })
      void novo
    } catch {
      toast({
        title: 'Erro ao criar compartilhamento',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    }
  }

  const alternarIndicador = (key: ChaveIndicador) => {
    setNovoLiberados((atual) => ({ ...atual, [key]: !atual[key] }))
  }

  const alternarExistente = async (comp: CompartilhamentoPassaporte, key: ChaveIndicador) => {
    const atual = comp.indicadores_json ?? {}
    const novoValor = !atual[key]
    const novos = { ...atual, [key]: novoValor }
    if (!novoValor) delete novos[key]
    setCompartilhamentos((lista) =>
      lista.map((c) => (c.id === comp.id ? { ...c, indicadores_json: novos } : c)),
    )
    try {
      await atualizarCompartilhamento({ id: comp.id, liberados: sanitizarIndicadores(novos) })
    } catch {
      setCompartilhamentos((lista) =>
        lista.map((c) => (c.id === comp.id ? { ...c, indicadores_json: atual } : c)),
      )
      toast({
        title: 'Erro ao atualizar',
        description: 'A alteração não foi salva. Tente novamente.',
        variant: 'destructive',
      })
    }
  }

  const revogar = async (comp: CompartilhamentoPassaporte) => {
    try {
      await revogarCompartilhamento(comp.id)
      await recarregar()
      toast({ title: 'Compartilhamento revogado' })
    } catch {
      toast({
        title: 'Erro ao revogar',
        description: 'Tente novamente em instantes.',
        variant: 'destructive',
      })
    }
  }

  if (carregando) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Passaporte do Fornecedor</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">Carregando…</CardContent>
      </Card>
    )
  }

  if (!passaporte) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Passaporte do Fornecedor</CardTitle>
          <CardDescription>
            Nenhum Passaporte encontrado para a sua empresa. Ele é gerado a partir dos seus lotes
            validados (Atestado Orbis) e libera apenas os 4 indicadores técnicos abaixo, nunca dados
            comerciais.
          </CardDescription>
        </CardHeader>
      </Card>
    )
  }

  const semDados = (v: unknown) => v === null || v === undefined || v === ''

  // kg CO₂e/kg é DERIVADO no servidor (hook passaporte_fornecedor_derivacao.js)
  // a partir dos itens apurados do lote — o fornecedor nunca digita esse valor.
  const formatarDataApuracao = (iso: string): string => {
    if (!iso) return ''
    const data = new Date(iso)
    if (Number.isNaN(data.getTime())) return iso
    return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }

  const kgValor = passaporte.kg_co2e_por_kg_produzido
  const kgLote = (passaporte.kg_co2e_por_kg_lote || '').trim()
  const kgApuradoEm = (passaporte.kg_co2e_por_kg_apurado_em || '').trim()
  const kgDisponivel = typeof kgValor === 'number' && kgValor > 0 && kgLote !== ''
  const kgDataFormatada = kgDisponivel ? formatarDataApuracao(kgApuradoEm) : ''

  return (
    <Card aria-labelledby="passaporte-fornecedor-titulo">
      <CardHeader>
        <CardTitle id="passaporte-fornecedor-titulo">Passaporte do Fornecedor</CardTitle>
        <CardDescription>
          Indicadores verificados derivados dos seus lotes dMRV (Atestado Orbis). Compartilhe o que
          quiser com cada comprador — preços, margens e dados comerciais não fazem parte do
          Passaporte e não podem ser compartilhados.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section aria-labelledby="passaporte-indicadores-titulo" className="space-y-3">
          <h3 id="passaporte-indicadores-titulo" className="text-sm font-semibold">
            Seus indicadores verificados
          </h3>
          <ul className="space-y-2 text-sm">
            <li className="flex flex-wrap items-center gap-2">
              {/* Somente leitura: derivado no servidor, nunca digitado a mão. */}
              <span className="font-medium">Pegada kg CO₂e por kg produzido:</span>
              {kgDisponivel ? (
                <>
                  <span className="font-mono">{kgValor!.toFixed(2)} kg CO₂e/kg</span>
                  <Badge
                    variant={
                      passaporte.fonte_dados === 'lotes_plataforma' ? 'default' : 'secondary'
                    }
                  >
                    {passaporte.fonte_dados === 'lotes_plataforma'
                      ? 'validado'
                      : 'ESTIMATIVA (dMRV)'}
                  </Badge>
                  <span className="basis-full text-xs text-muted-foreground">
                    Proveniência: lote {kgLote} · apurado em{' '}
                    <time dateTime={kgApuradoEm}>{kgDataFormatada}</time> (derivado automaticamente
                    dos itens apurados do lote — não editável)
                  </span>
                </>
              ) : (
                <>
                  <Badge variant="outline">indisponível — importe um lote</Badge>
                  <span className="basis-full text-xs text-muted-foreground">
                    Valor derivado automaticamente dos itens apurados do lote importado — não
                    editável.
                  </span>
                </>
              )}
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <span className="font-medium">Score ESG:</span>
              {semDados(passaporte.score_esg) ? (
                <Badge variant="outline">indisponível</Badge>
              ) : (
                <>
                  <span>{passaporte.score_esg}/100</span>
                  <Badge>validado</Badge>
                </>
              )}
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <span className="font-medium">Curva MAC:</span>
              {!Array.isArray(passaporte.curva_mac_json) ||
              passaporte.curva_mac_json.length === 0 ? (
                <Badge variant="outline">indisponível</Badge>
              ) : (
                <>
                  <span>{passaporte.curva_mac_json.length} iniciativas mapeadas</span>
                  <Badge variant="secondary">ESTIMATIVA (dMRV)</Badge>
                </>
              )}
            </li>
            <li className="flex flex-wrap items-center gap-2">
              <span className="font-medium">Dossiê BRDE:</span>
              {semDados(passaporte.dossie_elegibilidade_json) ? (
                <Badge variant="outline">indisponível</Badge>
              ) : (
                <Badge>validado</Badge>
              )}
            </li>
          </ul>
        </section>

        <section aria-labelledby="passaporte-novo-titulo" className="space-y-3 border-t pt-6">
          <h3 id="passaporte-novo-titulo" className="text-sm font-semibold">
            Compartilhar com um comprador
          </h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="comp-nome">Nome do comprador</Label>
              <Input
                id="comp-nome"
                value={novoCompradorNome}
                onChange={(e) => setNovoCompradorNome(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="comp-email">E-mail do comprador (opcional)</Label>
              <Input
                id="comp-email"
                type="email"
                value={novoCompradorEmail}
                onChange={(e) => setNovoCompradorEmail(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Indicadores liberados</legend>
            {CHAVES_INDICADORES.map((key) => (
              <div key={key} className="flex items-center gap-2">
                <Checkbox
                  id={`comp-${key}`}
                  checked={novoLiberados[key]}
                  onCheckedChange={() => alternarIndicador(key)}
                />
                <Label htmlFor={`comp-${key}`} className="text-sm font-normal">
                  {ROTULOS_INDICADORES[key]}
                </Label>
              </div>
            ))}
          </fieldset>
          <Button onClick={criar} disabled={!novoCompradorNome.trim()}>
            Criar compartilhamento
          </Button>
        </section>

        <section aria-labelledby="passaporte-lista-titulo" className="space-y-3 border-t pt-6">
          <h3 id="passaporte-lista-titulo" className="text-sm font-semibold">
            Compartilhamentos ativos
          </h3>
          {compartilhamentos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum compartilhamento criado ainda.</p>
          ) : (
            <ul className="space-y-4">
              {compartilhamentos.map((comp) => (
                <li key={comp.id} className="rounded-md border p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-sm">{comp.comprador_nome}</p>
                      {comp.comprador_email ? (
                        <p className="text-xs text-muted-foreground">{comp.comprador_email}</p>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={comp.ativo ? 'default' : 'secondary'}>
                        {comp.ativo ? 'ativo' : 'revogado'}
                      </Badge>
                      {comp.ativo ? (
                        <Button variant="outline" size="sm" onClick={() => revogar(comp)}>
                          Revogar
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {CHAVES_INDICADORES.map((key) => (
                      <div key={key} className="flex items-center gap-2">
                        <Checkbox
                          id={`edit-${comp.id}-${key}`}
                          checked={comp.indicadores_json?.[key] === true}
                          onCheckedChange={() => alternarExistente(comp, key)}
                        />
                        <Label htmlFor={`edit-${comp.id}-${key}`} className="text-sm font-normal">
                          {ROTULOS_INDICADORES[key]}
                        </Label>
                      </div>
                    ))}
                  </div>
                  {comp.ativo ? (
                    <p className="break-all text-xs text-muted-foreground">
                      Link do comprador:{' '}
                      <a
                        href={montarUrlCompartilhamento(comp.token)}
                        className="underline"
                        target="_blank"
                        rel="noreferrer"
                      >
                        {montarUrlCompartilhamento(comp.token)}
                      </a>
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="passaporte-historico-titulo" className="border-t pt-6">
          <h3 id="passaporte-historico-titulo" className="text-sm font-semibold sr-only">
            Histórico de versões
          </h3>
          <HistoricoVersoesPassaporte versoes={versoes} />
        </section>
      </CardContent>
    </Card>
  )
}
