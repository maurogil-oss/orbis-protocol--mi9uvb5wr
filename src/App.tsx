/* Main App Component - Handles routing (using react-router-dom), query client and other providers */
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import RevisorExternoF6Page from '@/pages/RevisorExternoF6Page'
import { Toaster } from '@/components/ui/toaster'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/contexts/AuthContext'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import Layout from './components/Layout'

// Pages
import Index from './pages/Index'
import Diagnostico from './pages/Diagnostico'
import TrilhasIndex from './pages/TrilhasIndex'
import TrilhaDetail from './pages/TrilhaDetail'
import SolucoesIndex from './pages/SolucoesIndex'
import ProtocoloIndexPage from './pages/ProtocoloIndexPage'
import BureauACP from './pages/BureauACP'
import PortalCorporativo from './pages/PortalCorporativo'
import ModoCorporativoDemoPage from './pages/ModoCorporativoDemoPage'
import ModoDemonstracaoOrientadaPage from './pages/ModoDemonstracaoOrientadaPage'
import FatoresComparativoDemoPage from './pages/FatoresComparativoDemoPage'
import LaudoIntegridadeDemoPage from './pages/LaudoIntegridadeDemoPage'
import CaseCDVerde from './pages/CaseCDVerde'
import CadeiasProdutivasPage from './pages/CadeiasProdutivasPage'
import ProtocoloDetailPage from './pages/ProtocoloDetailPage'
import CredenciamentoPage from './pages/CredenciamentoPage'
import Verificador from './pages/Verificador'
import Login from './pages/Login'
import RegistroPage from './pages/RegistroPage'
import RecuperarSenhaPage from './pages/RecuperarSenhaPage'
import RedefinirSenhaPage from './pages/RedefinirSenhaPage'
import ConfirmarEmailPage from './pages/ConfirmarEmailPage'
import PreferenciasEmailPage from './pages/PreferenciasEmailPage'
import PainelCliente from './pages/PainelCliente'
import PainelResultadosPage from './pages/PainelResultadosPage'
import ConsoleAuditor from './pages/ConsoleAuditor'
import MeuConsentimentoPeritoLgpdPage from './pages/MeuConsentimentoPeritoLgpdPage'
import AdminConsolePage from './pages/AdminConsolePage'
import AreaParceiroPage from './pages/AreaParceiroPage'
import TestCatalog from './pages/TestCatalog'
import Privacidade from './pages/Privacidade'
import TermosUsoPage from './pages/TermosUsoPage'
import Planos from './pages/Planos'
import EducacaoPublicPage from './pages/EducacaoPublicPage'
import CadastroEscolasPage from './pages/CadastroEscolasPage'
import PainelEducacionalPage from './pages/PainelEducacionalPage'
import Capital from './pages/Capital'
import RadarRegulatorio from './pages/RadarRegulatorio'
import RadarSemanalPublicPage from './pages/RadarSemanalPublicPage'
import CentralRadarPage from './pages/CentralRadarPage'
import PassaportePublicoPage from './pages/PassaportePublicoPage'
import PassaporteLotePublicoPage from './pages/PassaporteLotePublicoPage'
import PassaporteFornecedorPublicoPage from './pages/PassaporteFornecedorPublicoPage'
import { PassaporteCompartilhadoPage } from './pages/PassaporteCompartilhadoPage'
import { ConferenciaLastroPublicaPage } from './pages/ConferenciaLastroPublicaPage'
import { DcpDemonstracaoPublicaPage } from './pages/DcpDemonstracaoPublicaPage'
import DcpCorporativoDemoPage from './pages/DcpCorporativoDemoPage'
import DcpProdutoPublicoPage from './pages/DcpProdutoPublicoPage'
import CanalTitularPage from './pages/CanalTitularPage'
import CheckoutPage from './pages/CheckoutPage'
import ApiDocsCdvPage from './pages/ApiDocsCdvPage'
import { ApiDocsNfsPage } from './pages/ApiDocsNfsPage'
import FatoresEmissaoPublicoPage from './pages/FatoresEmissaoPublicoPage'
import MoverPublicPage from './pages/MoverPublicPage'
import DossieMoverPage from './pages/DossieMoverPage'
import MateriaisCriticosPublicPage from './pages/MateriaisCriticosPublicPage'
import PropostaRemineraPage from './pages/PropostaRemineraPage'
import ModeloAcpPage from './pages/ModeloAcpPage'
import EquipePage from './pages/EquipePage'
import PosicaoCreditoCarbonoPage from './pages/PosicaoCreditoCarbonoPage'
import PosicaoEscopo3Page from './pages/PosicaoEscopo3Page'
import NormaDmOrb001Page from './pages/NormaDmOrb001Page'
import PainelAcpPage from './pages/PainelAcpPage'
import ConviteAcpPage from './pages/ConviteAcpPage'
import NotFound from './pages/NotFound'

/**
 * Redireciona preservando parâmetros de consulta (query string) e hash.
 * Substitui aliases legados por rotas canônicas de forma imediata (replace).
 */
export const RedirectPreserveQuery = ({ to }: { to: string }) => {
  const location = useLocation()
  return <Navigate to={`${to}${location.search}${location.hash}`} replace />
}

const App = () => (
  <BrowserRouter>
    <ScrollToTop />
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <Routes>
          <Route element={<Layout />}>
            {/* Public Routes */}
            <Route path="/" element={<Index />} />
            {/* Rodada 6 — Aliases legados com redirects que preservam query string */}
            <Route path="/demo" element={<RedirectPreserveQuery to="/demo/orientada" />} />
            <Route path="/demo/orientada" element={<ModoDemonstracaoOrientadaPage />} />
            <Route
              path="/demo/fatores-comparativo"
              element={
                <ProtectedRoute>
                  <FatoresComparativoDemoPage />
                </ProtectedRoute>
              }
            />
            <Route path="/demo/laudo-integridade" element={<LaudoIntegridadeDemoPage />} />
            <Route path="/radar-regulatorio" element={<RadarRegulatorio />} />{' '}
            <Route path="/radar-semanal" element={<RadarSemanalPublicPage />} />
            <Route path="/central-radar" element={<CentralRadarPage />} />
            <Route path="/diagnostico" element={<Diagnostico />} />
            <Route path="/trilhas" element={<TrilhasIndex />} />
            <Route path="/trilhas/:slug" element={<TrilhaDetail />} />
            <Route path="/solucoes" element={<SolucoesIndex />} />
            <Route path="/protocolo" element={<ProtocoloIndexPage />} />
            <Route path="/solucoes/bureau-acp" element={<BureauACP />} />
            <Route path="/bureau" element={<RedirectPreserveQuery to="/solucoes/bureau-acp" />} />
            <Route
              path="/corporativo"
              element={
                <ProtectedRoute>
                  <ModoCorporativoDemoPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/corporativo/dcp"
              element={
                <ProtectedRoute>
                  <DcpCorporativoDemoPage />
                </ProtectedRoute>
              }
            />
            <Route path="/dcp/:selo" element={<DcpProdutoPublicoPage />} />
            <Route path="/dcp" element={<DcpProdutoPublicoPage />} />
            <Route path="/solucoes/portal-corporativo" element={<PortalCorporativo />} />
            <Route path="/solucoes/case-cdverde" element={<CaseCDVerde />} />
            <Route path="/case-cdverde" element={<CaseCDVerde />} />
            <Route path="/solucoes/cadeias-produtivas" element={<CadeiasProdutivasPage />} />
            <Route path="/cadeias-produtivas" element={<CadeiasProdutivasPage />} />
            <Route path="/protocolos/:slug" element={<ProtocoloDetailPage />} />
            <Route path="/credenciamento" element={<CredenciamentoPage />} />
            <Route path="/verificador" element={<Verificador />} />
            <Route path="/passaporte/:selo" element={<PassaportePublicoPage />} />
            <Route path="/passaporte-lote/:lote" element={<PassaporteLotePublicoPage />} />
            <Route
              path="/passaporte-fornecedor/:token"
              element={<PassaporteFornecedorPublicoPage />}
            />
            {/* Visão do comprador com revelação seletiva (apenas os 4 indicadores liberados) */}
            <Route
              path="/passaporte-compartilhado/:token"
              element={<PassaporteCompartilhadoPage />}
            />
            {/* Página pública de conferência de Lastro de Circularidade (Decreto 11.413/2023) */}
            <Route
              path="/conferencia-lastro/:codigoOuId"
              element={<ConferenciaLastroPublicaPage />}
            />
            <Route path="/lastro/:codigoOuId" element={<ConferenciaLastroPublicaPage />} />
            {/* Rota pública do Espelho do DCP de Demonstração (Simulação Dinâmica Materiais Críticos) */}
            <Route path="/conferencia-lastro-demo" element={<DcpDemonstracaoPublicaPage />} />
            <Route
              path="/conferencia-lastro-demo/:codigoLote"
              element={<DcpDemonstracaoPublicaPage />}
            />
            <Route path="/titular-dados" element={<CanalTitularPage />} />
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/checkout/:cobrancaId" element={<CheckoutPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/recuperar-senha" element={<RecuperarSenhaPage />} />
            <Route path="/redefinir-senha" element={<RedefinirSenhaPage />} />
            <Route path="/redefinir-senha/:token" element={<RedefinirSenhaPage />} />
            <Route path="/confirmar-email" element={<ConfirmarEmailPage />} />
            <Route path="/preferencias" element={<PreferenciasEmailPage />} />{' '}
            <Route path="/reativacao/opt-out" element={<PreferenciasEmailPage />} />
            <Route path="/registro" element={<RegistroPage />} />
            <Route path="/cadastro" element={<RedirectPreserveQuery to="/registro" />} />
            <Route
              path="/teste"
              element={
                <ProtectedRoute>
                  <TestCatalog />
                </ProtectedRoute>
              }
            />
            <Route path="/privacidade" element={<Privacidade />} />
            <Route path="/politica-privacidade" element={<Privacidade />} />
            <Route path="/termos" element={<TermosUsoPage />} />
            <Route path="/termos-de-uso" element={<TermosUsoPage />} />
            <Route path="/planos" element={<Planos />} />
            <Route path="/financeiro" element={<RedirectPreserveQuery to="/planos" />} />
            <Route path="/api-docs-cdv" element={<ApiDocsCdvPage />} />
            <Route path="/api-docs-nfs" element={<ApiDocsNfsPage />} />
            <Route path="/fatores" element={<FatoresEmissaoPublicoPage />} />
            <Route path="/posicao-credito-carbono" element={<PosicaoCreditoCarbonoPage />} />
            <Route path="/posicao-escopo-3" element={<PosicaoEscopo3Page />} />
            <Route path="/mover" element={<MoverPublicPage />} />{' '}
            <Route path="/materiais-criticos" element={<MateriaisCriticosPublicPage />} />
            <Route path="/equipe" element={<EquipePage />} />
            {/* Orbis Educação & Cadastro/Painel de Escolas */}
            <Route path="/educacao" element={<EducacaoPublicPage />} />
            <Route path="/orbis-educacao" element={<RedirectPreserveQuery to="/educacao" />} />
            <Route path="/escolas/cadastro" element={<CadastroEscolasPage />} />
            <Route
              path="/escolas/painel"
              element={
                <ProtectedRoute>
                  <PainelEducacionalPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/educacao/painel"
              element={<RedirectPreserveQuery to="/escolas/painel" />}
            />
            {/* Protected Routes (Require Authentication) */}
            <Route
              path="/norma-dm-orb-001"
              element={
                <ProtectedRoute>
                  <NormaDmOrb001Page />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dossie-mover"
              element={
                <ProtectedRoute>
                  <DossieMoverPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/capital"
              element={
                <ProtectedRoute>
                  <Capital />
                </ProtectedRoute>
              }
            />
            <Route
              path="/painel"
              element={
                <ProtectedRoute>
                  <PainelCliente />
                </ProtectedRoute>
              }
            />
            <Route
              path="/painel-resultados"
              element={
                <ProtectedRoute>
                  <PainelResultadosPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/painel/resultados"
              element={<RedirectPreserveQuery to="/painel-resultados" />}
            />
            <Route
              path="/console-do-auditor"
              element={
                <ProtectedRoute requireRole="adminOrPerito">
                  <ConsoleAuditor />
                </ProtectedRoute>
              }
            />
            <Route
              path="/meu-consentimento-lgpd"
              element={
                <ProtectedRoute requireRole="perito">
                  <MeuConsentimentoPeritoLgpdPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute requireRole="admin">
                  <AdminConsolePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/parceiro"
              element={
                <ProtectedRoute requireRole="parceiroOrAdmin">
                  <AreaParceiroPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/parceiro-painel"
              element={
                <ProtectedRoute requireRole="parceiroOrAdmin">
                  <AreaParceiroPage />
                </ProtectedRoute>
              }
            />
            {/* Fluxo de Adesão de Empresa Associada ACP via Link de Convite */}
            <Route path="/convite/:token" element={<ConviteAcpPage />} />
            <Route path="/convite" element={<ConviteAcpPage />} />
            {/* Painel do Administrador ACP (só admin_acp ou gestor master) */}
            <Route
              path="/painel-acp"
              element={
                <ProtectedRoute requireRole="adminAcpOrAdmin">
                  <PainelAcpPage />
                </ProtectedRoute>
              }
            />
            <Route path="/acp" element={<RedirectPreserveQuery to="/painel-acp" />} />
          </Route>
          {/* Pacote do Revisor Externo F6 — Acessível por link direto fora da navegação pública */}
          <Route path="/auditoria-f6" element={<RevisorExternoF6Page />} />
          <Route path="/revisor-f6" element={<RevisorExternoF6Page />} />
          {/* Proposta Comercial Reminera — Rota dedicada independente de Layout/Menu/Rodapé */}
          <Route path="/proposta-reminera" element={<PropostaRemineraPage />} />
          {/* Documento Estratégico Modelo Comercial ACP — fora da navegação pública, só por link direto */}
          <Route path="/modelo-acp" element={<ModeloAcpPage />} />
          {/* Rota 404 envolvida pelo Layout global */}
          <Route element={<Layout />}>
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>{' '}
      </TooltipProvider>
    </AuthProvider>
  </BrowserRouter>
)

export default App
