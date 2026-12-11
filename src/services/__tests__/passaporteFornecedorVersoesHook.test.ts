// Peça única — teste unitário do histórico de versões do Passaporte do Fornecedor.
// Avalia o ARQUIVO REAL do hook (pocketbase/hooks/passaporte_fornecedor_versoes.js)
// numa sandbox node:vm, capturando o callback registrado via onRecordUpdate e
// executando-o contra mocks de app/record do PocketBase (mesmo padrão do teste
// passaporteFornecedorDerivacaoHook.test.ts). Nada é copiado: o teste quebra se a
// lógica do hook mudar de comportamento.
//
// Casos obrigatórios (pedido do usuário):
//   1. salvar com mudança grava snapshot com valores anteriores + proveniência;
//   2. salvar sem mudanças não grava duplicado;
//   3. salvar três vezes seguidas deixa três versões no histórico;
//   4. o endpoint público (passaporte_compartilhamento_publico.js) não inclui
//      histórico na resposta — avaliado com o próprio arquivo do hook público.

// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest'
import vm from 'node:vm'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirAtual = path.dirname(fileURLToPath(import.meta.url))
const CAMINHO_HOOK = path.resolve(
  dirAtual,
  '../../../pocketbase/hooks/passaporte_fornecedor_versoes.js',
)
const CAMINHO_HOOK_PUBLICO = path.resolve(
  dirAtual,
  '../../../pocketbase/hooks/passaporte_compartilhamento_publico.js',
)

type CallbackRegistrado = {
  tipo: 'update'
  colecao: string
  fn: (e: unknown) => void
}

const callbacks: CallbackRegistrado[] = []
const rotasPublicas: { metodo: string; caminho: string; fn: (e: unknown) => void }[] = []

beforeAll(() => {
  const codigo = fs.readFileSync(CAMINHO_HOOK, 'utf8')
  const sandbox = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    onRecordUpdate: (fn: CallbackRegistrado['fn'], colecao: string) => {
      callbacks.push({ tipo: 'update', colecao, fn })
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(codigo, sandbox, { filename: 'passaporte_fornecedor_versoes.js' })

  const codigoPublico = fs.readFileSync(CAMINHO_HOOK_PUBLICO, 'utf8')
  const sandboxPublico = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    routerAdd: (metodo: string, caminho: string, fn: (e: unknown) => void) => {
      rotasPublicas.push({ metodo, caminho, fn })
    },
    $requireGuestOnly: () => undefined,
  }
  vm.createContext(sandboxPublico)
  vm.runInContext(codigoPublico, sandboxPublico, {
    filename: 'passaporte_compartilhamento_publico.js',
  })
})

function callbackDe(colecao: string): CallbackRegistrado {
  const cb = callbacks.find((c) => c.colecao === colecao && c.tipo === 'update')
  if (!cb) throw new Error(`Hook não registrou callback update para ${colecao}`)
  return cb
}

type AppMock = {
  findCollectionByNameOrId: (nome: string) => { name: string }
  save: (rec: unknown) => void
  salvos: unknown[]
}

function criarApp(): AppMock {
  const app: AppMock = {
    findCollectionByNameOrId: (nome: string) => ({ name: nome }),
    save: (rec: unknown) => {
      app.salvos.push(rec)
    },
    salvos: [],
  }
  return app
}

type EstadoRecord = Record<string, unknown>

type RecordMock = {
  id: string
  original: () => RecordMock | null
  getString: (campo: string) => string
  getFloat: (campo: string) => number
  get: (campo: string) => unknown
  set: (campo: string, valor: unknown) => void
  estado: EstadoRecord
}

// Cria um record mock; quando `anteriorEstado` é passado, o mesmo mock expõe
// original() com um RecordMock irmão (espelhando e.record.original() do PocketBase).
function criarRecord(dados: EstadoRecord, anteriorEstado: EstadoRecord | null = null): RecordMock {
  const rec: RecordMock = {
    id: String(dados.id ?? 'PASSAPORTE-1'),
    original: () => null,
    getString: (campo: string) => {
      const v = rec.estado[campo]
      return v === undefined || v === null ? '' : String(v)
    },
    getFloat: (campo: string) => {
      const n = Number(rec.estado[campo])
      return isNaN(n) ? 0 : n
    },
    get: (campo: string) => rec.estado[campo],
    set: (campo: string, valor: unknown) => {
      rec.estado[campo] = valor
    },
    estado: { ...dados },
  }
  if (anteriorEstado) {
    const anterior = criarRecord(anteriorEstado)
    rec.original = () => anterior
  }
  return rec
}

const COLECAO = 'fornecedores_passaportes'

function executarHook(app: AppMock, record: RecordMock): void {
  const evento = { app, record, next: () => {} }
  callbackDe(COLECAO).fn(evento)
}

describe('passaporte_fornecedor_versoes hook — registro do callback', () => {
  it('registra update para fornecedores_passaportes', () => {
    expect(callbackDe(COLECAO)).toBeDefined()
    expect(callbacks).toHaveLength(1)
  })
})

describe('passaporte_fornecedor_versoes hook — snapshot ao salvar com mudança', () => {
  it('grava snapshot com valores ANTERIORES dos 4 indicadores + proveniência (lote, data, fonte, revelação)', () => {
    const app = criarApp()
    const versaoAnterior = {
      id: 'PASSAPORTE-1',
      usuario: 'USUARIO-1',
      kg_co2e_por_kg_produzido: 1.25,
      kg_co2e_por_kg_lote: 'LOTE-ORIGEM-9',
      kg_co2e_por_kg_apurado_em: '2026-12-01T10:30:00.000Z',
      score_esg: 82,
      curva_mac_json: [{ iniciativa: 'Troca de forno', custo_reais_por_tco2e: 90 }],
      dossie_elegibilidade_json: { energia: { atende: true, pontuacao: 10 } },
      fonte_dados: 'lotes_plataforma',
      config_revelacao_json: { kg_co2e_por_kg: true, score_esg: true },
    }
    const record = criarRecord(
      {
        ...versaoAnterior,
        score_esg: 88, // única mudança relevante
      },
      versaoAnterior,
    )

    executarHook(app, record)

    expect(app.salvos).toHaveLength(1)
    const snap = app.salvos[0] as Record<string, unknown>
    expect(snap.passaporte).toBe('PASSAPORTE-1')
    expect(snap.usuario).toBe('USUARIO-1')
    // Valores da versão ANTERIOR, não os novos.
    expect(snap.kg_co2e_por_kg).toBe(1.25)
    expect(snap.score_esg).toBe(82)
    expect(snap.kg_co2e_por_kg_lote).toBe('LOTE-ORIGEM-9')
    expect(snap.kg_co2e_por_kg_apurado_em).toBe('2026-12-01T10:30:00.000Z')
    expect(snap.fonte_dados).toBe('lotes_plataforma')
    expect(snap.config_revelacao_json).toEqual(versaoAnterior.config_revelacao_json)
    expect(snap.curva_mac_json).toEqual(versaoAnterior.curva_mac_json)
    expect(snap.dossie_elegibilidade_json).toEqual(versaoAnterior.dossie_elegibilidade_json)
    const snapshotEm = snap.snapshot_em as string
    expect(typeof snapshotEm).toBe('string')
    expect(isNaN(Date.parse(snapshotEm))).toBe(false)
  })

  it('roda mesmo sem valores preenchidos (campos vazios são capturados como estão)', () => {
    const app = criarApp()
    const versaoAnterior = {
      id: 'PASSAPORTE-2',
      usuario: 'USUARIO-2',
      kg_co2e_por_kg_produzido: 0,
      kg_co2e_por_kg_lote: '',
      kg_co2e_por_kg_apurado_em: null,
      score_esg: 0,
      curva_mac_json: [],
      dossie_elegibilidade_json: {},
      fonte_dados: '',
      config_revelacao_json: {},
    }
    const record = criarRecord(
      { ...versaoAnterior, fonte_dados: 'lotes_plataforma' },
      versaoAnterior,
    )

    executarHook(app, record)

    expect(app.salvos).toHaveLength(1)
    const snap = app.salvos[0] as Record<string, unknown>
    expect(snap.kg_co2e_por_kg).toBe(0)
    expect(snap.kg_co2e_por_kg_lote).toBe('')
    expect(snap.kg_co2e_por_kg_apurado_em).toBe('')
  })
})

describe('passaporte_fornecedor_versoes hook — salvar sem mudanças não grava duplicado', () => {
  it('nenhum snapshot quando nada dos 4 indicadores/proveniência mudou', () => {
    const app = criarApp()
    const versao = {
      id: 'PASSAPORTE-3',
      usuario: 'USUARIO-3',
      kg_co2e_por_kg_produzido: 1.5,
      kg_co2e_por_kg_lote: 'LOTE-APURADO-1',
      kg_co2e_por_kg_apurado_em: '2026-12-01T10:30:00.000Z',
      score_esg: 88,
      curva_mac_json: [{ iniciativa: 'A', custo_reais_por_tco2e: 10 }],
      dossie_elegibilidade_json: { energia: { atende: true, pontuacao: 10 } },
      fonte_dados: 'lotes_plataforma',
      config_revelacao_json: { kg_co2e_por_kg: true },
    }
    const record = criarRecord({ ...versao, empresa_nome: 'Mesma Empresa Ltda' }, versao)

    executarHook(app, record)

    expect(app.salvos).toHaveLength(0)
  })

  it('reordena chaves de JSON sem gerar falso "mudou"', () => {
    const app = criarApp()
    const versao = {
      id: 'PASSAPORTE-4',
      usuario: 'USUARIO-4',
      kg_co2e_por_kg_produzido: 2,
      kg_co2e_por_kg_lote: 'L',
      kg_co2e_por_kg_apurado_em: null,
      score_esg: 70,
      curva_mac_json: [{ iniciativa: 'A', custo: 1 }],
      dossie_elegibilidade_json: {},
      fonte_dados: 'lotes_plataforma',
      config_revelacao_json: { kg_co2e_por_kg: true, score_esg: true },
    }
    const record = criarRecord(
      { ...versao, config_revelacao_json: { score_esg: true, kg_co2e_por_kg: true } },
      versao,
    )

    executarHook(app, record)

    expect(app.salvos).toHaveLength(0)
  })
})

describe('passaporte_fornecedor_versoes hook — três salvamentos, três versões', () => {
  it('cada alteração grava sua própria versão; nenhuma apaga a anterior', () => {
    const app = criarApp()
    const v1 = {
      id: 'PASSAPORTE-5',
      usuario: 'USUARIO-5',
      kg_co2e_por_kg_produzido: 1.5,
      kg_co2e_por_kg_lote: 'LOTE-APURADO-1',
      kg_co2e_por_kg_apurado_em: '2026-12-01T10:30:00.000Z',
      score_esg: 80,
      curva_mac_json: [],
      dossie_elegibilidade_json: {},
      fonte_dados: 'lotes_plataforma',
      config_revelacao_json: {},
    }

    // 1º salvamento após a criação: muda score para 85 — grava versão com score 80.
    let atual = criarRecord({ ...v1, score_esg: 85 }, { ...v1 })
    executarHook(app, atual)

    // 2º salvamento: muda score para 90 — grava versão com score 85.
    const v2 = { ...v1, score_esg: 85 }
    atual = criarRecord({ ...v2, score_esg: 90 }, { ...v2 })
    executarHook(app, atual)

    // 3º salvamento: muda score para 95 — grava versão com score 90.
    const v3 = { ...v2, score_esg: 90 }
    atual = criarRecord({ ...v3, score_esg: 95 }, { ...v3 })
    executarHook(app, atual)

    expect(app.salvos).toHaveLength(3)
    const scores = app.salvos.map((s) => (s as Record<string, unknown>).score_esg)
    expect(scores).toEqual([80, 85, 90])
  })
})

describe('passaporte_fornecedor_versoes hook — falha não bloqueia o salvamento', () => {
  it('erro ao gravar snapshot é absorvido e e.next() é chamado mesmo assim', () => {
    const app = criarApp()
    app.findCollectionByNameOrId = () => {
      throw new Error('coleção indisponível')
    }
    const versaoAnterior = {
      id: 'PASSAPORTE-6',
      usuario: 'USUARIO-6',
      kg_co2e_por_kg_produzido: 1,
      kg_co2e_por_kg_lote: 'L',
      kg_co2e_por_kg_apurado_em: null,
      score_esg: 50,
      curva_mac_json: [],
      dossie_elegibilidade_json: {},
      fonte_dados: '',
      config_revelacao_json: {},
    }
    const record = criarRecord({ ...versaoAnterior, score_esg: 51 }, versaoAnterior)

    let proximoChamado = false
    const evento = {
      app,
      record,
      next: () => {
        proximoChamado = true
      },
    }
    expect(() => callbackDe(COLECAO).fn(evento)).not.toThrow()
    expect(proximoChamado).toBe(true)
  })
})

describe('endpoint público — histórico NÃO aparece na resposta do compartilhamento', () => {
  it('GET /backend/v1/passaporte-compartilhado/{token} não inclui histórico/versões', () => {
    expect(rotasPublicas).toHaveLength(1)
    expect(rotasPublicas[0].metodo).toBe('GET')
    expect(rotasPublicas[0].caminho).toBe('/backend/v1/passaporte-compartilhado/{token}')

    let resposta: { status: number; corpo: Record<string, unknown> } | null = null
    const evento = {
      request: { pathValue: (nome: string) => (nome === 'token' ? 'TOKEN-123' : '') },
      json: (status: number, corpo: Record<string, unknown>) => {
        resposta = { status, corpo }
      },
    }
    // Executa a rota real: sem compartilhamento cadastrado no sandbox, responde 404 —
    // e a resposta de erro também não carrega histórico.
    rotasPublicas[0].fn(evento)
    expect(resposta).not.toBeNull()
    const corpo = (resposta as { status: number; corpo: Record<string, unknown> }).corpo
    expect(corpo.historico).toBeUndefined()
    expect(corpo.versoes).toBeUndefined()

    // Garantia estrutural: o código do hook público NÃO consulta a coleção de
    // versões — o histórico vive apenas na área autenticada do fornecedor.
    const codigoPublico = fs.readFileSync(CAMINHO_HOOK_PUBLICO, 'utf8')
    expect(codigoPublico.includes('fornecedores_passaportes_versoes')).toBe(false)
    expect(codigoPublico.includes('historico')).toBe(false)
  })
})
