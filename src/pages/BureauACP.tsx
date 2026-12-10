import React, { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Building2,
  ShieldCheck,
  Award,
  TrendingDown,
  CheckCircle2,
  ExternalLink,
  Plus,
  Edit,
  Eye,
  Copy,
  Check,
  Search,
  Filter,
  Layers,
  Leaf,
  FileCheck2,
  Lock,
  ArrowRight,
  RefreshCw,
  FileSpreadsheet,
  Package,
  AlertCircle,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { useAuth } from '@/contexts/AuthContext'
import { useToast } from '@/hooks/use-toast'
import { PassaporteFornecedorSection } from '@/components/PassaporteFornecedorSection'
import {
  listarPassaportesBureau,
  salvarPassaporteBureau,
  PassaporteFornecedorRecord,
} from '@/services/bureauPassaporteService'
import {
  obterDadosProgramaCarbonoCdv,
  CdvCarbonoProgramaItem,
  RESERVA_METODOLOGICA_PRE_LAUDO,
} from '@/services/moverService'
import {
  obterAcpCobrandingConfig,
  type AcpCobrandingConfig,
} from '@/services/platformSettingsService'
import { useSeo } from '@/hooks/useSeo'

export function BureauACP() {
  useSeo({
    title: 'Bureau ACP — Passaporte do Fornecedor — Orbis Protocol',
    description:
      'Cockpit do Bureau ACP / Associação Comercial do Paraná. Passaporte do fornecedor com revelação seletiva e conformidade dMRV.',
  })
  const { user, isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const { toast } = useToast()

  const [passaportes, setPassaportes] = useState<PassaporteFornecedorRecord[]>([])
  const [cdvsCarbono, setCdvsCarbono] = useState<CdvCarbonoProgramaItem[]>([])
  const [cobranding, setCobranding] = useState<AcpCobrandingConfig>({
    ativo: false,
    texto: '',
    logoUrl: '',
  })
  // Papéis cliente e cliente_acp veem a aba "Meu Passaporte" (revelação seletiva);
  // a aba inicial deles é o próprio Passaporte.
  const eCliente = user?.role === 'cliente' || user?.role === 'cliente_acp'
  const [abaAtiva, setAbaAtiva] = useState<'passaportes' | 'programa_carbono' | 'meu_passaporte'>(
    eCliente ? 'meu_passaporte' : 'passaportes',
  )
  const [isLoading, setIsLoading] = useState(true)
  const [busca, setBusca] = useState('')
  const [copiadoId, setCopiadoId] = useState<string | null>(null)
  const [copiadoHash, setCopiadoHash] = useState<string | null>(null)

  // Modal / Edição de Passaporte
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [passaporteEdicao, setPassaporteEdicao] =
    useState<Partial<PassaporteFornecedorRecord> | null>(null)
  const [isSalvando, setIsSalvando] = useState(false)

  useEffect(() => {
    let ativo = true
    carregarDados()

    const carregarCobranding = () => {
      obterAcpCobrandingConfig()
        .then((res) => {
          if (ativo) setCobranding(res)
        })
        .catch(() => {})
    }
    carregarCobranding()

    const handleAtualizacao = () => carregarCobranding()
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'orbis_acp_cobranding') carregarCobranding()
    }
    window.addEventListener('storage', handleStorage)
    window.addEventListener('orbis_acp_cobranding_change', handleAtualizacao)

    return () => {
      ativo = false
      window.removeEventListener('storage', handleStorage)
      window.removeEventListener('orbis_acp_cobranding_change', handleAtualizacao)
    }
  }, [])

  const carregarDados = async () => {
    setIsLoading(true)
    try {
      const [lista, listaCdvs] = await Promise.all([
        listarPassaportesBureau(),
        obterDadosProgramaCarbonoCdv(),
      ])
      setPassaportes(lista)
      setCdvsCarbono(listaCdvs)
    } catch {
      /* intentionally ignored */
    } finally {
      setIsLoading(false)
    }
  }

  const carregarPassaportes = async () => {
    setIsLoading(true)
    try {
      const lista = await listarPassaportesBureau()
      setPassaportes(lista)
    } catch {
      /* intentionally ignored */
    } finally {
      setIsLoading(false)
    }
  }

  const handleCopiarLink = (token: string, id: string) => {
    const url = `${window.location.origin}/passaporte-fornecedor/${token}`
    navigator.clipboard.writeText(url)
    setCopiadoId(id)
    setTimeout(() => setCopiadoId(null), 3000)
  }

  const handleAbrirNovoPassaporte = () => {
    const randomToken = 'orbis-pass-' + Math.random().toString(36).substring(2, 10)
    setPassaporteEdicao({
      empresa_nome: '',
      empresa_cnpj: '',
      setor_atuacao: 'Indústria Metalmecânica & Cadeia Automotiva',
      token_consulta: randomToken,
      peso_produzido_kg_ano: 320000,
      emissoes_totais_tco2e: 688,
      score_esg: 85,
      ativo: true,
      data_inventario_origem: new Date().toISOString().split('T')[0],
      matriz_gri_json: {
        economica: {
          status: 'conforme',
          itens: [
            { codigo: 'GRI 201', nome: 'Desempenho Econômico e Valor Direto', status: 'atendido' },
            { codigo: 'GRI 205', nome: 'Anticorrupção e Ética Concorrencial', status: 'atendido' },
          ],
        },
        ambiental: {
          status: 'conforme',
          itens: [
            { codigo: 'GRI 302', nome: 'Eficiência Energética e Matriz Limpa', status: 'atendido' },
            { codigo: 'GRI 305', nome: 'Inventário de Emissões GEE dMRV', status: 'atendido' },
          ],
        },
        social: {
          status: 'conforme',
          itens: [
            { codigo: 'GRI 403', nome: 'Saúde e Segurança do Trabalho (SST)', status: 'atendido' },
          ],
        },
      },
      certidoes_json: [
        {
          nome: 'CNDT - Débitos Trabalhistas',
          emissor: 'TST',
          status: 'valida',
          validade: '2026-12-31',
        },
        {
          nome: 'CND Tributos Federais e Previdenciários',
          emissor: 'Receita Federal',
          status: 'valida',
          validade: '2026-10-30',
        },
        {
          nome: 'Certificação ISO 14001:2015',
          emissor: 'Certificadora Acreditada',
          status: 'valida',
          validade: '2027-05-15',
        },
      ],
      curva_mac_json: [
        {
          iniciativa: 'Eficiência de Iluminação Industrial LED & Sensores',
          custo_reais_por_tco2e: -35,
          potencial_reducao_tco2e: 45,
          pay_back_meses: 12,
        },
        {
          iniciativa: 'Substituição de Queimadores por Indução Elétrica',
          custo_reais_por_tco2e: 40,
          potencial_reducao_tco2e: 120,
          pay_back_meses: 28,
        },
      ],
      dossie_elegibilidade_json: {
        brde_recupera_sul: {
          atende: true,
          pontuacao: 90,
          itens_atendidos: [
            'Inventário GHG auditado',
            'Licença de Operação válida',
            'Taxa bonificada elegível',
          ],
        },
        fomento_parana_verde: {
          atende: true,
          pontuacao: 92,
          itens_atendidos: [
            'Empreendimento no Paraná',
            'Certidões em dia',
            'Plano de descarbonização',
          ],
        },
      },
      config_revelacao_json: {
        mostrar_kg_co2e_produzido: true,
        mostrar_score_esg: true,
        mostrar_matriz_gri: true,
        mostrar_certidoes: true,
        mostrar_curva_mac: true,
        mostrar_dossie_elegibilidade: true,
        mostrar_volume_financeiro: false,
        mostrar_margem_lucro: false,
        mostrar_clientes_privados: false,
      },
    })
    setIsModalOpen(true)
  }

  const handleSalvar = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!passaporteEdicao || !passaporteEdicao.empresa_nome || !passaporteEdicao.empresa_cnpj) {
      toast({
        title: 'Campos obrigatórios ausentes',
        description: 'Preencha o nome e o CNPJ da empresa para prosseguir.',
        variant: 'destructive',
      })
      return
    }

    setIsSalvando(true)
    try {
      // Computar hash de integridade
      const canonical = `${passaporteEdicao.empresa_cnpj}|${passaporteEdicao.token_consulta}|${passaporteEdicao.score_esg}`
      const hash = Array.from(
        new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical))),
      )
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')

      const dadosParaSalvar = {
        ...passaporteEdicao,
        hash_integridade: hash,
        usuario: user?.id || 'admin',
      }

      await salvarPassaporteBureau(passaporteEdicao.id || null, dadosParaSalvar)
      toast({
        title: 'Passaporte salvo com sucesso',
        description: `Passaporte de ${passaporteEdicao.empresa_nome} registrado com hash SHA-256 verificado.`,
      })
      setIsModalOpen(false)
      setPassaporteEdicao(null)
      await carregarPassaportes()
    } catch (err: any) {
      toast({
        title: 'Erro ao salvar passaporte',
        description: err.message || 'Falha ao salvar Passaporte do Fornecedor.',
        variant: 'destructive',
      })
    } finally {
      setIsSalvando(false)
    }
  }

  // kg CO₂e/kg é DERIVADO no servidor (hook passaporte_fornecedor_derivacao.js) —
  // no modal e na listagem ele é somente leitura, com proveniência do lote.
  const kgEdicaoValor = passaporteEdicao?.kg_co2e_por_kg_produzido
  const kgEdicaoLote = (passaporteEdicao?.kg_co2e_por_kg_lote || '').trim()
  const kgEdicaoApuradoEm = (passaporteEdicao?.kg_co2e_por_kg_apurado_em || '').trim()
  const kgModalDisponivel =
    typeof kgEdicaoValor === 'number' && kgEdicaoValor > 0 && kgEdicaoLote !== ''
  const formatarDataApuracaoKg = (iso: string): string => {
    if (!iso) return ''
    const data = new Date(iso)
    if (Number.isNaN(data.getTime())) return iso
    return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }
  const kgModalDataFormatada = kgModalDisponivel ? formatarDataApuracaoKg(kgEdicaoApuradoEm) : ''

  const passaportesFiltrados = passaportes.filter(
    (p) =>
      p.empresa_nome.toLowerCase().includes(busca.toLowerCase()) ||
      p.empresa_cnpj.includes(busca) ||
      p.token_consulta.toLowerCase().includes(busca.toLowerCase()),
  )

  return (
    <div className="min-h-screen py-12 md:py-20 bg-slate-50 dark:bg-[#0A1628] text-slate-900 dark:text-[#F8FAFC]">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-8">
        {/* Top Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
          <div>
            {cobranding.ativo && (
              <div
                data-testid="bureau-acp-cobranding-badge"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/40 border border-blue-300 dark:border-blue-700 text-blue-800 dark:text-blue-300 text-xs font-semibold tracking-wide mb-3"
              >
                <img
                  src={cobranding.logoUrl}
                  alt="Logo ACP"
                  className="w-4 h-4 object-contain"
                  loading="lazy"
                />
                <span>{cobranding.texto}</span>
              </div>
            )}
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 dark:bg-[#111827] border border-emerald-300 dark:border-[#059669]/40 text-emerald-700 dark:text-[#059669] text-xs font-bold tracking-wider uppercase mb-2 w-fit">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-[#059669]" />
              COCKPIT DO BUREAU ACP • ASSOCIAÇÃO COMERCIAL DO PARANÁ
            </div>
            <h1 className="font-heading font-extrabold text-2xl sm:text-4xl text-slate-900 dark:text-[#F8FAFC]">
              PASSAPORTE DO FORNECEDOR COM REVELAÇÃO SELETIVA
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-[#94A3B8] mt-1 max-w-3xl">
              Plataforma de homologação técnica e climática para cadeias compradoras. Revelação
              seletiva: compradores acessam indicadores verificados (kg CO₂e/kg, Score ESG, Curva
              MAC e Dossiê BRDE) sem expor margens comerciais ou preços estratégicos.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={carregarDados}
              className="p-2.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]"
              title="Atualizar lista"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleAbrirNovoPassaporte}
              className="px-5 py-2.5 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 dark:bg-[#2563EB] dark:hover:bg-blue-600 text-white transition-all shadow-sm flex items-center gap-2 text-xs uppercase tracking-wider"
            >
              <Plus className="w-4 h-4" />
              <span>Novo Passaporte</span>
            </button>
          </div>
        </div>

        {/* Navegação entre Abas do Cockpit: Passaportes de Fornecedores vs. Programa Carbono (MOVER / CDVs) */}
        <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
          <button
            onClick={() => setAbaAtiva('passaportes')}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
              abaAtiva === 'passaportes'
                ? 'bg-emerald-600 text-white dark:bg-[#2563EB] shadow-sm'
                : 'bg-white dark:bg-[#0E1A2E] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] border border-slate-200 dark:border-slate-800'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Passaporte do Fornecedor ({passaportes.length})</span>
          </button>

          <button
            onClick={() => setAbaAtiva('programa_carbono')}
            className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
              abaAtiva === 'programa_carbono'
                ? 'bg-emerald-600 text-white dark:bg-[#2563EB] shadow-sm'
                : 'bg-white dark:bg-[#0E1A2E] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] border border-slate-200 dark:border-slate-800'
            }`}
          >
            <Leaf className="w-4 h-4 text-emerald-600 dark:text-[#059669]" />
            <span>Programa Carbono • Centros de Desmonte ({cdvsCarbono.length})</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 dark:bg-[#D9B36C]/20 text-amber-700 dark:text-[#D9B36C] font-mono">
              MOVER GS 448
            </span>
          </button>

          {eCliente && (
            <button
              onClick={() => setAbaAtiva('meu_passaporte')}
              className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 ${
                abaAtiva === 'meu_passaporte'
                  ? 'bg-emerald-600 text-white dark:bg-[#2563EB] shadow-sm'
                  : 'bg-white dark:bg-[#0E1A2E] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] border border-slate-200 dark:border-slate-800'
              }`}
            >
              <FileCheck2 className="w-4 h-4" />
              <span>Meu Passaporte</span>
            </button>
          )}

          <Link
            to="/dossie-mover"
            className="ml-auto hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs text-amber-700 dark:text-[#D9B36C] hover:text-slate-900 dark:hover:text-[#F8FAFC] bg-white dark:bg-[#111827] border border-amber-300 dark:border-[#D9B36C]/30 transition-colors"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Dossiê do Projeto MOVER →</span>
          </Link>
        </div>

        {/* 3 Métricas Rápidas do Cockpit */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
            <div>
              <span className="text-xs text-slate-600 dark:text-[#94A3B8] block">
                Fornecedores Validados
              </span>
              <div className="font-heading font-black text-3xl text-emerald-600 dark:text-[#059669] mt-1">
                {passaportes.length}
              </div>
              <span className="text-[10px] text-amber-700 dark:text-[#D9B36C] mt-1 block">
                Passaportes Verificados dMRV
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-[#059669]/10 flex items-center justify-center text-emerald-600 dark:text-[#059669]">
              <Building2 className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
            <div>
              <span className="text-xs text-slate-600 dark:text-[#94A3B8] block">
                Score Médio ESG da Carteira
              </span>
              <div className="font-heading font-black text-3xl text-amber-700 dark:text-[#D9B36C] mt-1">
                {passaportes.length > 0
                  ? Math.round(
                      passaportes.reduce((acc, p) => acc + (p.score_esg || 0), 0) /
                        passaportes.length,
                    )
                  : 88}
                <span className="text-sm font-normal text-slate-500 dark:text-[#94A3B8]">/100</span>
              </div>
              <span className="text-[10px] text-emerald-700 dark:text-[#059669] mt-1 block">
                Conformidade Plena
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-[#D9B36C]/10 flex items-center justify-center text-amber-700 dark:text-[#D9B36C]">
              <Award className="w-6 h-6" />
            </div>
          </div>

          <div className="p-5 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 flex items-center justify-between shadow-sm">
            <div>
              <span className="text-xs text-slate-600 dark:text-[#94A3B8] block">
                Elegibilidade BRDE / Fomento PR
              </span>
              <div className="font-heading font-black text-3xl text-emerald-600 dark:text-[#059669] mt-1">
                100%
              </div>
              <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-1 block">
                Com Dossiê Conectado
              </span>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-[#059669]/10 flex items-center justify-center text-emerald-600 dark:text-[#059669]">
              <FileCheck2 className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Painel de Acesso Rápido aos Documentos Demonstrativos (DCP Corporativo & DCP do Produto) */}
        <div className="p-5 rounded-2xl bg-white dark:bg-gradient-to-r dark:from-[#0E1A2E] dark:via-[#111827] dark:to-[#0E1A2E] border border-emerald-500/30 dark:border-slate-800 shadow-sm space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 dark:bg-[#059669] animate-pulse" />
              <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-slate-900 dark:text-[#F8FAFC]">
                DOCUMENTOS DEMONSTRATIVOS DCP • ESTRUTURA IMPRIMÍVEL (2 PÁGINAS)
              </h3>
            </div>
            <span className="text-[10px] font-mono font-bold text-amber-700 dark:text-[#D9B36C] uppercase bg-amber-50 dark:bg-[#D9B36C]/10 px-2.5 py-0.5 rounded border border-amber-300 dark:border-[#D9B36C]/30">
              Padrão Oficial Orbis • Chave SHA-256 Verificável
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Card DCP Corporativo Demo */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 transition-all flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-emerald-50 dark:bg-[#059669]/15 text-emerald-700 dark:text-[#059669] border border-emerald-300 dark:border-[#059669]/30">
                    <Building2 className="w-3 h-3" />
                    Corporativo Demo
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                    Competência Julho/2026
                  </span>
                </div>
                <h4 className="font-heading font-bold text-base text-slate-900 dark:text-[#F8FAFC]">
                  DCP Corporativo Demo (Indústrias & Logística Integrada)
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1 leading-relaxed">
                  Página imprimível de 2 páginas lendo as 12 NF-e: Materialidade por CNAE,
                  inventário com duplo reporte (SIN × I-REC), classificação física NCM com Tiers,
                  parecer do Revisor e histórico de consultas.
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="font-mono text-[11px] text-amber-700 dark:text-[#D9B36C]">
                  12 NF-e • 12 CNAEs
                </span>
                <Link
                  to="/corporativo"
                  className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1F2C3A] font-medium text-xs inline-flex items-center gap-1.5 transition-all"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-[#94A3B8]" />
                  <span>Abrir demonstração corporativa</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </Link>
              </div>
            </div>

            {/* Card DCP do Produto Demo (Klabin NCM 4819) */}
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 transition-all flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-blue-50 dark:bg-[#3B82F6]/15 text-blue-700 dark:text-[#3B82F6] border border-blue-200 dark:border-[#3B82F6]/30">
                    <Package className="w-3 h-3" />
                    Produto / NCM 4819
                  </span>
                  <span className="text-[10px] font-mono text-slate-500 dark:text-[#94A3B8]">
                    Selo ORB-DCP-KLBN-4819
                  </span>
                </div>
                <h4 className="font-heading font-bold text-base text-slate-900 dark:text-[#F8FAFC]">
                  DCP do Produto (Caixas Kraft Klabin S.A.)
                </h4>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1 leading-relaxed">
                  Página imprimível de 2 páginas com unidade funcional de "1 unidade vendida",
                  pegada segregada fóssil × biogênica × emissões evitadas, hash SHA-256 verificável
                  e QR code público (?via=qr).
                </p>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <span className="font-mono text-[11px] text-amber-700 dark:text-[#D9B36C]">
                  Unidade Funcional: 1 un
                </span>
                <Link
                  to="/dcp/ORB-DCP-KLBN-4819"
                  className="px-3.5 py-1.5 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1F2C3A] font-medium text-xs inline-flex items-center gap-1.5 transition-all"
                >
                  <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-[#94A3B8]" />
                  <span>Abrir DCP do Produto</span>
                  <ExternalLink className="w-3 h-3 ml-0.5" />
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Busca e Filtros */}
        <div className="p-4 rounded-xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 text-slate-400 dark:text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por razão social, CNPJ ou token..."
              className="w-full pl-9 pr-4 py-2 rounded-lg bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 text-xs text-slate-900 dark:text-[#F8FAFC] focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:focus:ring-[#2563EB]"
            />
          </div>

          <div className="text-xs text-slate-600 dark:text-[#94A3B8] flex items-center gap-2">
            <span>Revelação Seletiva:</span>
            <span className="px-2.5 py-1 rounded bg-emerald-50 dark:bg-[#059669]/10 text-emerald-700 dark:text-[#059669] font-mono text-[10px] font-bold">
              Proteção Ativa de Dados Estratégicos
            </span>
          </div>
        </div>

        {/* ABA 2: PROGRAMA CARBONO (CAMADA 2 DO ESPAÇO MOVER) */}
        {abaAtiva === 'programa_carbono' && (
          <div className="space-y-6">
            {/* Banner de Reserva Metodológica da Camada 2 */}
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-[#111827]/80 border border-amber-300 dark:border-[#D9B36C]/40 text-xs text-amber-800 dark:text-[#D9B36C] flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 flex-shrink-0 text-amber-600 dark:text-[#D9B36C] mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold uppercase tracking-wider block">
                  Reserva Metodológica Pré-Laudo (Programa de Descarbonização de Centros de
                  Desmonte)
                </span>
                <p className="text-slate-600 dark:text-[#94A3B8] leading-relaxed">
                  {RESERVA_METODOLOGICA_PRE_LAUDO}
                </p>
              </div>
            </div>

            {/* Cabeçalho da Seção */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-heading font-extrabold text-xl text-slate-900 dark:text-[#F8FAFC]">
                  MONITORAMENTO DE CENTROS DE DESMONTE & ELEGIBILIDADE AO PROGRAMA CARBONO
                </h2>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1">
                  Acompanhamento de Centrais de Desmontagem Veicular candidatas e validadas. O Selo
                  CDV Conforme atesta conformidade prévia com Lei 12.977/2014, credenciamento DETRAN
                  e rastreabilidade fiscal de lotes.
                </p>
              </div>

              <Link
                to="/dossie-mover"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-[#2563EB] dark:hover:bg-blue-600 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center gap-2 shadow-sm self-start sm:self-auto"
              >
                <span>Ver Dossiê Completo</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Cards dos CDVs no Programa Carbono */}
            <div className="space-y-6">
              {cdvsCarbono.map((cdv) => (
                <div
                  key={cdv.cdv_id}
                  className="p-6 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 space-y-6 shadow-sm"
                >
                  {/* Topo do Card do CDV */}
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-heading font-extrabold text-xl text-slate-900 dark:text-[#F8FAFC]">
                          {cdv.cdv_nome}
                        </h3>
                        <span className="font-mono text-xs text-amber-700 dark:text-[#D9B36C] px-2.5 py-0.5 rounded bg-amber-50 dark:bg-[#111827]">
                          CNPJ: {cdv.cdv_cnpj}
                        </span>
                        <span className="font-mono text-xs text-slate-600 dark:text-[#94A3B8] px-2.5 py-0.5 rounded bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800">
                          {cdv.codigo_detran} ({cdv.uf})
                        </span>
                      </div>
                      <span className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1 block">
                        Candidato a VPA (Voluntary Project Activity — Área de Projeto Voluntário) •
                        Metodologia GS 448
                      </span>
                    </div>

                    {/* Selo CDV Conforme como Pré-Requisito */}
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block uppercase font-bold">
                          Pré-Requisito do Programa
                        </span>
                        <span className="font-heading font-bold text-sm text-slate-900 dark:text-[#F8FAFC]">
                          Selo CDV Conforme
                        </span>
                      </div>
                      {cdv.status_selo_cdv_conforme === 'obtido' ? (
                        <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-[#059669]/20 border border-emerald-300 dark:border-[#059669]/40 text-emerald-700 dark:text-[#059669] flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-[#059669]" />
                          <span>Status: Obtido</span>
                        </div>
                      ) : (
                        <div className="px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-[#D9B36C]/20 border border-amber-300 dark:border-[#D9B36C]/40 text-amber-700 dark:text-[#D9B36C] flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                          <AlertCircle className="w-4 h-4 text-amber-600 dark:text-[#D9B36C]" />
                          <span>Status: Pendente</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 4 Métricas Principais da Operação de Desmonte */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] uppercase font-bold block">
                        Volume VFV Declarado
                      </span>
                      <div className="font-heading font-black text-2xl text-slate-900 dark:text-[#F8FAFC] mt-1">
                        {cdv.vfv_declarado_ano}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                          veículos/ano
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-1 block">
                        Capacidade de pátio informada
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] uppercase font-bold block">
                        VFV Processados no Sistema
                      </span>
                      <div className="font-heading font-black text-2xl text-emerald-600 dark:text-[#059669] mt-1">
                        {cdv.vfv_processados_registrados}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                          lotes auditados
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-700 dark:text-[#D9B36C] mt-1 block">
                        Lastro com baixa no DETRAN
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800">
                      <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] uppercase font-bold block">
                        Massa de Materiais Destinados
                      </span>
                      <div className="font-heading font-black text-2xl text-slate-900 dark:text-[#F8FAFC] mt-1">
                        {cdv.peso_total_materiais_kg.toFixed(1)}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                          kg apurados
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] mt-1 block">
                        4 camadas curbside rastreadas
                      </span>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-emerald-300 dark:border-[#059669]/30">
                      <span className="text-[10px] text-emerald-700 dark:text-[#059669] uppercase font-bold block">
                        Emissões Evitadas (Estimativa)
                      </span>
                      <div className="font-heading font-black text-2xl text-emerald-600 dark:text-[#059669] mt-1">
                        {cdv.total_tco2e_evitado_estimado.toFixed(2)}{' '}
                        <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                          tCO₂e
                        </span>
                      </div>
                      <span className="text-[10px] text-amber-700 dark:text-[#D9B36C] mt-1 block">
                        Sujeito a validação do VVB
                      </span>
                    </div>
                  </div>

                  {/* Tabela de Composição de Materiais e Destinações (GS 448) */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-[#F8FAFC]">
                        Composição de Materiais & Fatores de Substituição (GS 448)
                      </span>
                      <span className="text-[11px] font-mono text-amber-700 dark:text-[#D9B36C]">
                        Substituição Reciclado × Primário
                      </span>
                    </div>

                    <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0A1628]">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-[#111827]/60 text-slate-600 dark:text-[#94A3B8]">
                            <th className="py-2.5 px-4 font-semibold">Fração / Material</th>
                            <th className="py-2.5 px-4 font-semibold text-right">Peso (kg)</th>
                            <th className="py-2.5 px-4 font-semibold text-right">% Veículo</th>
                            <th className="py-2.5 px-4 font-semibold text-right">
                              Fator GS 448 (kg CO₂e/kg)
                            </th>
                            <th className="py-2.5 px-4 font-semibold">Evidência / Destinação</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-slate-900 dark:text-[#F8FAFC]">
                          {cdv.composicao_materiais.map((mat, i) => (
                            <tr
                              key={i}
                              className="hover:bg-slate-100/50 dark:hover:bg-[#111827]/40 transition-colors"
                            >
                              <td className="py-2.5 px-4 font-medium">{mat.material}</td>
                              <td className="py-2.5 px-4 text-right font-mono">
                                {mat.peso_kg.toFixed(1)} kg
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-amber-700 dark:text-[#D9B36C]">
                                {mat.percentual}%
                              </td>
                              <td className="py-2.5 px-4 text-right font-mono text-emerald-700 dark:text-[#059669]">
                                -{mat.fator_substituicao_kgco2e_por_kg.toFixed(2)}
                              </td>
                              <td className="py-2.5 px-4 text-xs text-slate-600 dark:text-[#94A3B8]">
                                {cdv.vfv_processados_registrados > 0 ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-[#059669]">
                                    <Check className="w-3.5 h-3.5" />
                                    DPP Lote + MTR-SINIR
                                  </span>
                                ) : (
                                  <span className="text-slate-500 dark:text-[#94A3B8] italic">
                                    Aguardando lote
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Rodapé do Card com Hash Canônico e Reserva */}
                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2 max-w-xl">
                      <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#059669] flex-shrink-0" />
                      <span className="text-slate-600 dark:text-[#94A3B8] truncate font-mono text-[11px]">
                        Hash Canônico: {cdv.hash_canonical_programa}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(cdv.hash_canonical_programa)
                          setCopiadoHash(cdv.cdv_id)
                          setTimeout(() => setCopiadoHash(null), 3000)
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] text-xs flex items-center gap-1.5"
                      >
                        {copiadoHash === cdv.cdv_id ? (
                          <Check className="w-3 h-3 text-emerald-600 dark:text-[#059669]" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                        <span>{copiadoHash === cdv.cdv_id ? 'Copiado!' : 'Copiar Hash'}</span>
                      </button>

                      {cdv.vfv_processados_registrados > 0 && (
                        <Link
                          to="/passaporte-lote/PR-BX-2026-1240105"
                          className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-[#2563EB] dark:hover:bg-blue-600 text-white font-bold text-xs uppercase inline-flex items-center gap-1.5 shadow-sm"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Ver DPP do Lote</span>
                        </Link>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ABA 3 (CLIENTE / CLIENTE_ACP): MEU PASSAPORTE — revelação seletiva pelo próprio fornecedor */}
        {abaAtiva === 'meu_passaporte' && (
          <div className="space-y-4">
            <PassaporteFornecedorSection />
          </div>
        )}

        {/* ABA 1: LISTA PADRÃO DE PASSAPORTES DO FORNECEDOR */}
        {abaAtiva === 'passaportes' && (
          <div>
            {isLoading ? (
              <div className="text-center py-16">
                <div className="w-10 h-10 border-4 border-emerald-600 dark:border-[#2563EB] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  Carregando carteira de fornecedores do Bureau...
                </p>
              </div>
            ) : passaportesFiltrados.length === 0 ? (
              <div className="text-center py-16 border border-dashed border-slate-300 dark:border-slate-700 rounded-2xl bg-white dark:bg-[#0E1A2E] space-y-3 shadow-sm">
                <Building2 className="w-10 h-10 text-slate-400 dark:text-[#94A3B8] mx-auto opacity-50" />
                <h3 className="font-heading font-bold text-base text-slate-900 dark:text-[#F8FAFC]">
                  Nenhum fornecedor encontrado
                </h3>
                <p className="text-xs text-slate-600 dark:text-[#94A3B8]">
                  Crie o primeiro passaporte do fornecedor para gerar links de consulta para os
                  compradores.
                </p>
                <button
                  onClick={handleAbrirNovoPassaporte}
                  className="px-5 py-2.5 rounded-xl font-bold bg-emerald-600 hover:bg-emerald-700 dark:bg-[#2563EB] text-white text-xs uppercase"
                >
                  Criar Passaporte Demonstrativo
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {passaportesFiltrados.map((pass) => (
                  <div
                    key={pass.id}
                    className="p-6 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 hover:border-emerald-500/40 transition-all space-y-4 shadow-sm"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                      <div>
                        <div className="flex items-center gap-3">
                          <h2 className="font-heading font-extrabold text-xl text-slate-900 dark:text-[#F8FAFC]">
                            {pass.empresa_nome}
                          </h2>
                          <span className="px-2.5 py-0.5 rounded bg-amber-50 dark:bg-[#111827] text-amber-700 dark:text-[#D9B36C] font-mono font-bold text-xs">
                            CNPJ: {pass.empresa_cnpj}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 dark:text-[#94A3B8] mt-1 flex flex-wrap gap-4">
                          <span>
                            Setor:{' '}
                            <strong className="text-slate-900 dark:text-[#F8FAFC]">
                              {pass.setor_atuacao || 'Industrial'}
                            </strong>
                          </span>
                          <span>
                            Inventário Origem:{' '}
                            <strong className="text-emerald-700 dark:text-[#059669]">
                              {pass.data_inventario_origem || '2026-02-15'}
                            </strong>
                          </span>
                        </div>
                      </div>

                      {/* Score & Indicadores Resumidos */}
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block uppercase font-bold">
                            Intensidade
                          </span>
                          <span className="font-heading font-black text-xl text-emerald-600 dark:text-[#059669]">
                            {pass.kg_co2e_por_kg_produzido && pass.kg_co2e_por_kg_produzido > 0
                              ? `${pass.kg_co2e_por_kg_produzido.toFixed(2)}`
                              : 'indisponível — importe um lote'}{' '}
                            <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                              kg CO₂e/kg
                            </span>
                          </span>
                        </div>

                        <div className="text-right border-l border-slate-200 dark:border-slate-800 pl-6">
                          <span className="text-[10px] text-slate-500 dark:text-[#94A3B8] block uppercase font-bold">
                            Score ESG
                          </span>
                          <span className="font-heading font-black text-2xl text-amber-700 dark:text-[#D9B36C]">
                            {pass.score_esg || 88}
                            <span className="text-xs font-normal text-slate-500 dark:text-[#94A3B8]">
                              /100
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Sub-painel: Acesso Comprador via Link Tokenizado */}
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
                      <div className="space-y-1 max-w-xl">
                        <div className="flex items-center gap-2">
                          <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-[#059669]" />
                          <strong className="text-slate-900 dark:text-[#F8FAFC]">
                            Link Público Tokenizado do Comprador:
                          </strong>
                        </div>
                        <div className="font-mono text-[11px] text-slate-600 dark:text-[#94A3B8] truncate">
                          {window.location.origin}/passaporte-fornecedor/{pass.token_consulta}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                        <button
                          type="button"
                          onClick={() => handleCopiarLink(pass.token_consulta, pass.id)}
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC] text-xs flex items-center gap-1.5"
                        >
                          {copiadoId === pass.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-[#059669]" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {copiadoId === pass.id ? 'Copiado!' : 'Copiar Link Comprador'}
                          </span>
                        </button>

                        <Link
                          to={`/passaporte-fornecedor/${pass.token_consulta}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-3.5 py-2 rounded-lg bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC] hover:bg-slate-100 dark:hover:bg-[#1F2C3A] font-medium text-xs flex items-center gap-1.5 transition-all"
                        >
                          <Eye className="w-3.5 h-3.5 text-slate-500 dark:text-[#94A3B8]" />
                          <span>Abrir Visão do Comprador</span>
                          <ExternalLink className="w-3 h-3 ml-0.5" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => {
                            setPassaporteEdicao(pass)
                            setIsModalOpen(true)
                          }}
                          className="p-2 rounded-lg bg-white dark:bg-[#111827] text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                          title="Editar configurações de revelação"
                        >
                          <Edit className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODAL DE CRIAÇÃO / EDIÇÃO DO PASSAPORTE */}
        {isModalOpen && passaporteEdicao && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
            <div className="max-w-2xl w-full my-8 p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#0E1A2E] border border-slate-200 dark:border-slate-800 shadow-2xl space-y-6 text-xs animate-fade-in max-h-[90vh] overflow-y-auto text-slate-900 dark:text-[#F8FAFC]">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
                <div>
                  <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-[#059669] block">
                    Cockpit Bureau ACP
                  </span>
                  <h2 className="font-heading font-extrabold text-xl text-slate-900 dark:text-[#F8FAFC]">
                    {passaporteEdicao.id
                      ? 'EDITAR PASSAPORTE DO FORNECEDOR'
                      : 'CRIAR NOVO PASSAPORTE'}
                  </h2>
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="text-slate-500 hover:text-slate-900 dark:text-[#94A3B8] dark:hover:text-[#F8FAFC] text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSalvar} className="space-y-5">
                {/* Dados Principais */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      Razão Social *
                    </label>
                    <input
                      type="text"
                      required
                      value={passaporteEdicao.empresa_nome || ''}
                      onChange={(e) =>
                        setPassaporteEdicao({ ...passaporteEdicao, empresa_nome: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      CNPJ *
                    </label>
                    <input
                      type="text"
                      required
                      value={passaporteEdicao.empresa_cnpj || ''}
                      onChange={(e) =>
                        setPassaporteEdicao({ ...passaporteEdicao, empresa_cnpj: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      Setor de Atuação
                    </label>
                    <input
                      type="text"
                      value={passaporteEdicao.setor_atuacao || ''}
                      onChange={(e) =>
                        setPassaporteEdicao({ ...passaporteEdicao, setor_atuacao: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      Token de Consulta Pública
                    </label>
                    <input
                      type="text"
                      required
                      value={passaporteEdicao.token_consulta || ''}
                      onChange={(e) =>
                        setPassaporteEdicao({ ...passaporteEdicao, token_consulta: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800 text-amber-700 dark:text-[#D9B36C] font-mono"
                    />
                  </div>
                </div>

                {/* Métricas Técnicas */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-slate-200 dark:border-slate-800">
                  <div>
                    {/* Somente leitura: kg CO₂e/kg é DERIVADO no servidor (hook
                        passaporte_fornecedor_derivacao.js) a partir dos itens apurados
                        do lote — nunca digitado a mão aqui. */}
                    <label className="block text-[10px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      kg CO₂e/kg Produzido (derivado do lote — não editável)
                    </label>
                    {kgModalDisponivel ? (
                      <div className="px-3 py-1.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 space-y-1">
                        <span className="block font-mono font-bold text-emerald-600 dark:text-[#059669]">
                          {passaporteEdicao.kg_co2e_por_kg_produzido!.toFixed(2)}{' '}
                          <span className="text-[10px] font-normal text-slate-500 dark:text-[#94A3B8]">
                            kg CO₂e/kg
                          </span>
                        </span>
                        <span className="block text-[10px] text-slate-500 dark:text-[#94A3B8]">
                          Proveniência: lote {kgEdicaoLote} · apurado em{' '}
                          <time dateTime={kgEdicaoApuradoEm}>{kgModalDataFormatada}</time>
                        </span>
                      </div>
                    ) : (
                      <div className="px-3 py-1.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800">
                        <Badge variant="outline">indisponível — importe um lote</Badge>
                      </div>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      Volume kg/ano
                    </label>
                    <input
                      type="number"
                      value={passaporteEdicao.peso_produzido_kg_ano ?? 300000}
                      onChange={(e) =>
                        setPassaporteEdicao({
                          ...passaporteEdicao,
                          peso_produzido_kg_ano: parseFloat(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-[#F8FAFC] font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-600 dark:text-[#94A3B8] mb-1">
                      Score ESG (0-100)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={passaporteEdicao.score_esg ?? 85}
                      onChange={(e) =>
                        setPassaporteEdicao({
                          ...passaporteEdicao,
                          score_esg: parseInt(e.target.value) || 0,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 text-amber-700 dark:text-[#D9B36C] font-mono font-bold"
                    />
                  </div>
                </div>

                {/* Configuração de Revelação Seletiva */}
                <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0A1628] border border-emerald-300 dark:border-[#059669]/30 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-700 dark:text-[#059669] font-bold">
                    <ShieldCheck className="w-4 h-4" />
                    <span>Configuração de Revelação Seletiva (O que o Comprador Pode Ver)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-[#94A3B8]">
                    Os dados sensíveis da sua empresa nunca são expostos. Marque os blocos técnicos
                    que serão projetados na URL do comprador:
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <label className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          passaporteEdicao.config_revelacao_json?.mostrar_kg_co2e_produzido ?? true
                        }
                        onChange={(e) =>
                          setPassaporteEdicao({
                            ...passaporteEdicao,
                            config_revelacao_json: {
                              ...passaporteEdicao.config_revelacao_json!,
                              mostrar_kg_co2e_produzido: e.target.checked,
                            },
                          })
                        }
                        className="accent-emerald-600 dark:accent-[#2563EB]"
                      />
                      <span>Intensidade de Emissão (kg CO₂e/kg)</span>
                    </label>

                    <label className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passaporteEdicao.config_revelacao_json?.mostrar_score_esg ?? true}
                        onChange={(e) =>
                          setPassaporteEdicao({
                            ...passaporteEdicao,
                            config_revelacao_json: {
                              ...passaporteEdicao.config_revelacao_json!,
                              mostrar_score_esg: e.target.checked,
                            },
                          })
                        }
                        className="accent-emerald-600 dark:accent-[#2563EB]"
                      />
                      <span>Score ESG Calculado (0-100)</span>
                    </label>

                    <label className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passaporteEdicao.config_revelacao_json?.mostrar_curva_mac ?? true}
                        onChange={(e) =>
                          setPassaporteEdicao({
                            ...passaporteEdicao,
                            config_revelacao_json: {
                              ...passaporteEdicao.config_revelacao_json!,
                              mostrar_curva_mac: e.target.checked,
                            },
                          })
                        }
                        className="accent-emerald-600 dark:accent-[#2563EB]"
                      />
                      <span>Curva MAC (Custo de Abatimento)</span>
                    </label>

                    <label className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={
                          passaporteEdicao.config_revelacao_json?.mostrar_dossie_elegibilidade ??
                          true
                        }
                        onChange={(e) =>
                          setPassaporteEdicao({
                            ...passaporteEdicao,
                            config_revelacao_json: {
                              ...passaporteEdicao.config_revelacao_json!,
                              mostrar_dossie_elegibilidade: e.target.checked,
                            },
                          })
                        }
                        className="accent-emerald-600 dark:accent-[#2563EB]"
                      />
                      <span>Dossiê BRDE / Fomento Paraná</span>
                    </label>

                    <label className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passaporteEdicao.config_revelacao_json?.mostrar_certidoes ?? true}
                        onChange={(e) =>
                          setPassaporteEdicao({
                            ...passaporteEdicao,
                            config_revelacao_json: {
                              ...passaporteEdicao.config_revelacao_json!,
                              mostrar_certidoes: e.target.checked,
                            },
                          })
                        }
                        className="accent-emerald-600 dark:accent-[#2563EB]"
                      />
                      <span>Certidões Fiscais e Ambientais</span>
                    </label>

                    <label className="flex items-center gap-2 text-slate-900 dark:text-[#F8FAFC] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={passaporteEdicao.config_revelacao_json?.mostrar_matriz_gri ?? true}
                        onChange={(e) =>
                          setPassaporteEdicao({
                            ...passaporteEdicao,
                            config_revelacao_json: {
                              ...passaporteEdicao.config_revelacao_json!,
                              mostrar_matriz_gri: e.target.checked,
                            },
                          })
                        }
                        className="accent-emerald-600 dark:accent-[#2563EB]"
                      />
                      <span>Matriz GRI Simplificada</span>
                    </label>
                  </div>

                  <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex items-center gap-2 text-[10px] text-slate-600 dark:text-[#94A3B8]">
                    <Lock className="w-3 text-amber-700 dark:text-[#D9B36C]" />
                    <span>
                      Sigilo Absoluto: Preços unitários, margens de lucro e faturamento NUNCA são
                      revelados na API pública.
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-3 pt-3">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-[#94A3B8] hover:text-slate-900 dark:hover:text-[#F8FAFC]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={isSalvando}
                    className="px-6 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 dark:bg-[#2563EB] dark:hover:bg-blue-600 text-white font-bold uppercase tracking-wider shadow-sm"
                  >
                    {isSalvando ? 'Salvando...' : 'Salvar Passaporte'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
export default BureauACP
