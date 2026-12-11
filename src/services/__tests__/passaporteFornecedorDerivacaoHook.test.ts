// Peça C — teste unitário da derivação do kg CO₂e/kg do Passaporte do Fornecedor.
// Evalua o ARQUIVO REAL do hook (pocketbase/hooks/passaporte_fornecedor_derivacao.js)
// numa sandbox node:vm, capturando os callbacks registrados via onRecordCreate/onRecordUpdate
// e executando-os contra mocks de app/record do PocketBase. Nada é copiado: o teste
// quebra se a lógica do hook mudar de comportamento.
//
// Casos obrigatórios (pedido do usuário):
//   1. lote com itens apurados -> kg CO₂e/kg = emissões ÷ massa, com proveniência gravada;
//   2. lote sem itens apurados -> valor indisponível (0), sem proveniência;
//   3. valor digitado a mão no corpo da requisição é ignorado/sobrescrito.

// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest'
import vm from 'node:vm'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dirAtual = path.dirname(fileURLToPath(import.meta.url))
const CAMINHO_HOOK = path.resolve(
  dirAtual,
  '../../../pocketbase/hooks/passaporte_fornecedor_derivacao.js',
)

type CallbackRegistrado = {
  tipo: 'create' | 'update'
  colecao: string
  fn: (e: unknown) => void
}

type PecaFixture = {
  lote: string
  status: string
  co2e_evitado_kg: number
  peso_kg: number
}

const callbacks: CallbackRegistrado[] = []

beforeAll(() => {
  const codigo = fs.readFileSync(CAMINHO_HOOK, 'utf8')
  const sandbox = {
    console: { log: () => {}, warn: () => {}, error: () => {} },
    onRecordCreate: (fn: CallbackRegistrado['fn'], colecao: string) => {
      callbacks.push({ tipo: 'create', colecao, fn })
    },
    onRecordUpdate: (fn: CallbackRegistrado['fn'], colecao: string) => {
      callbacks.push({ tipo: 'update', colecao, fn })
    },
  }
  vm.createContext(sandbox)
  vm.runInContext(codigo, sandbox, { filename: 'passaporte_fornecedor_derivacao.js' })
})

function callbackDe(colecao: string, tipo: 'create' | 'update'): CallbackRegistrado {
  const cb = callbacks.find((c) => c.colecao === colecao && c.tipo === tipo)
  if (!cb) {
    throw new Error(`Hook não registrou callback ${tipo} para ${colecao}`)
  }
  return cb
}

// Avaliador mínimo do filtro do PocketBase (só o que o hook usa: =, >, >=, <, <=, != com &&).
// Permite ao mock respeitar a seleção "somente itens apurados" feita pelo hook.
function avaliarFiltro(filtro: string, item: Record<string, unknown>): boolean {
  return filtro.split('&&').every((trecho) => {
    const m = trecho.trim().match(/^(\w+)\s*(>=|<=|!=|=|>|<)\s*(.+)$/)
    if (!m) return false
    const [, campo, op, bruto] = m
    const valorItem = item[campo]
    let esperado: unknown = bruto.trim()
    if (typeof esperado === 'string' && /^'.*'$/.test(esperado)) {
      esperado = esperado.slice(1, -1)
    } else if (esperado === 'null') {
      esperado = null
    } else if (!isNaN(Number(esperado))) {
      esperado = Number(esperado)
    }
    switch (op) {
      case '=':
        return valorItem == esperado // eslint-disable-line eqeqeq
      case '!=':
        return valorItem != esperado // eslint-disable-line eqeqeq
      case '>':
        return Number(valorItem) > Number(esperado)
      case '>=':
        return Number(valorItem) >= Number(esperado)
      case '<':
        return Number(valorItem) < Number(esperado)
      case '<=':
        return Number(valorItem) <= Number(esperado)
      default:
        return false
    }
  })
}

type AppMock = {
  findRecordById: (colecao: string, id: string) => unknown
  findRecordsByFilter: (colecao: string, filtro: string) => unknown[]
}

function criarApp(opcoes: {
  lote?: { id: string; status: string } | null
  pecas?: PecaFixture[]
}): AppMock {
  const pecas = opcoes.pecas ?? []
  return {
    findRecordById: (colecao: string, id: string) => {
      if (colecao === 'cdv_lotes' && opcoes.lote && opcoes.lote.id === id) {
        const lote = opcoes.lote
        return {
          getString: (campo: string) => String((lote as Record<string, unknown>)[campo] ?? ''),
        }
      }
      throw new Error(`registro não encontrado: ${colecao}/${id}`)
    },
    findRecordsByFilter: (colecao: string, filtro: string) => {
      if (colecao !== 'cdv_pecas') throw new Error(`coleção inesperada: ${colecao}`)
      return pecas
        .filter((p) => avaliarFiltro(filtro, p as unknown as Record<string, unknown>))
        .map((p) => ({
          getFloat: (campo: string) => {
            const n = Number((p as unknown as Record<string, unknown>)[campo])
            return isNaN(n) ? 0 : n
          },
        }))
    },
  }
}

type RecordMock = {
  getString: (campo: string) => string
  set: (campo: string, valor: unknown) => void
  estado: Record<string, unknown>
}

function criarRecord(dados: Record<string, unknown>): RecordMock {
  const estado: Record<string, unknown> = { ...dados }
  return {
    getString: (campo: string) => {
      const v = estado[campo]
      return v === undefined || v === null ? '' : String(v)
    },
    set: (campo: string, valor: unknown) => {
      estado[campo] = valor
    },
    estado,
  }
}

function executarDerivacao(
  colecao: string,
  tipo: 'create' | 'update',
  app: AppMock,
  record: RecordMock,
): Record<string, unknown> {
  const evento = { app, record, next: () => {} }
  callbackDe(colecao, tipo).fn(evento)
  return record.estado
}

const COLECAO_PASSAPORTE = 'fornecedores_passaportes'
const COLECAO_COMPARTILHAMENTO = 'compartilhamentos_passaportes'

describe('passaporte_fornecedor_derivacao hook — registro dos callbacks', () => {
  it('registra create+update para o passaporte e para o compartilhamento', () => {
    expect(callbackDe(COLECAO_PASSAPORTE, 'create')).toBeDefined()
    expect(callbackDe(COLECAO_PASSAPORTE, 'update')).toBeDefined()
    expect(callbackDe(COLECAO_COMPARTILHAMENTO, 'create')).toBeDefined()
    expect(callbackDe(COLECAO_COMPARTILHAMENTO, 'update')).toBeDefined()
    expect(callbacks).toHaveLength(4)
  })
})

describe('passaporte_fornecedor_derivacao hook — lote com itens apurados (fornecedores_passaportes)', () => {
  it('deriva kg CO₂e/kg = emissões ÷ massa e grava proveniência com id do lote e data (create)', () => {
    const app = criarApp({
      lote: { id: 'LOTE-APURADO-1', status: 'apurado' },
      pecas: [
        { lote: 'LOTE-APURADO-1', status: 'ativo', co2e_evitado_kg: 100, peso_kg: 40 },
        { lote: 'LOTE-APURADO-1', status: 'ativo', co2e_evitado_kg: 50, peso_kg: 60 },
      ],
    })
    // O record referencia o lote no próprio campo kg_co2e_por_kg_lote — é dele que
    // o hook parte para somar as peças apuradas.
    const record = criarRecord({
      kg_co2e_por_kg_produzido: 0,
      kg_co2e_por_kg_lote: 'LOTE-APURADO-1',
      kg_co2e_por_kg_apurado_em: null,
    })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'create', app, record)

    // (100 + 50) kg CO₂e ÷ (40 + 60) kg = 1,5 kg CO₂e/kg
    expect(estado.kg_co2e_por_kg_produzido).toBe(1.5)
    expect(estado.kg_co2e_por_kg_lote).toBe('LOTE-APURADO-1')
    const apuradoEm = estado.kg_co2e_por_kg_apurado_em
    expect(typeof apuradoEm).toBe('string')
    expect(apuradoEm).not.toBe('')
    expect(isNaN(Date.parse(String(apuradoEm)))).toBe(false)
  })

  it('arredonda para 4 casas e roda igual no update', () => {
    const app = criarApp({
      lote: { id: 'LOTE-APURADO-2', status: 'apurado' },
      pecas: [{ lote: 'LOTE-APURADO-2', status: 'ativo', co2e_evitado_kg: 1, peso_kg: 3 }],
    })
    const record = criarRecord({ kg_co2e_por_kg_lote: 'LOTE-APURADO-2' })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'update', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(0.3333)
    expect(estado.kg_co2e_por_kg_lote).toBe('LOTE-APURADO-2')
    expect(isNaN(Date.parse(String(estado.kg_co2e_por_kg_apurado_em)))).toBe(false)
  })

  it('consome apenas peças ativas com emissão e massa positivas (itens apurados)', () => {
    const app = criarApp({
      lote: { id: 'LOTE-APURADO-3', status: 'apurado' },
      pecas: [
        { lote: 'LOTE-APURADO-3', status: 'ativo', co2e_evitado_kg: 200, peso_kg: 100 },
        // fora do filtro do hook: não pode compor a pegada
        { lote: 'LOTE-APURADO-3', status: 'reutilizado', co2e_evitado_kg: 999, peso_kg: 999 },
        { lote: 'LOTE-APURADO-3', status: 'ativo', co2e_evitado_kg: 0, peso_kg: 50 },
        { lote: 'LOTE-APURADO-3', status: 'ativo', co2e_evitado_kg: 10, peso_kg: 0 },
      ],
    })
    const record = criarRecord({ kg_co2e_por_kg_lote: 'LOTE-APURADO-3' })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'create', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(2) // 200 ÷ 100, sem as peças filtradas
    expect(estado.kg_co2e_por_kg_lote).toBe('LOTE-APURADO-3')
  })

  it('aplica a mesma derivação no compartilhamento público (campo kg_co2e_por_kg)', () => {
    const app = criarApp({
      lote: { id: 'LOTE-APURADO-4', status: 'apurado' },
      pecas: [{ lote: 'LOTE-APURADO-4', status: 'ativo', co2e_evitado_kg: 80, peso_kg: 40 }],
    })
    const record = criarRecord({ kg_co2e_por_kg: 0, kg_co2e_por_kg_lote: 'LOTE-APURADO-4' })

    const estado = executarDerivacao(COLECAO_COMPARTILHAMENTO, 'create', app, record)

    expect(estado.kg_co2e_por_kg).toBe(2)
    expect(estado.kg_co2e_por_kg_lote).toBe('LOTE-APURADO-4')
    expect(isNaN(Date.parse(String(estado.kg_co2e_por_kg_apurado_em)))).toBe(false)
  })
})

describe('passaporte_fornecedor_derivacao hook — lote sem itens apurados (indisponível)', () => {
  it('lote existente sem peças apuradas -> 0 e proveniência vazia', () => {
    const app = criarApp({
      lote: { id: 'LOTE-VAZIO', status: 'apurado' },
      pecas: [],
    })
    const record = criarRecord({ kg_co2e_por_kg_lote: 'LOTE-VAZIO' })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'create', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(0)
    expect(estado.kg_co2e_por_kg_lote).toBe('')
    expect(estado.kg_co2e_por_kg_apurado_em).toBeNull()
  })

  it('lote inexistente -> 0 e proveniência vazia', () => {
    const app = criarApp({ lote: null, pecas: [] })
    const record = criarRecord({ kg_co2e_por_kg_lote: 'LOTE-FANTASMA' })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'update', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(0)
    expect(estado.kg_co2e_por_kg_lote).toBe('')
    expect(estado.kg_co2e_por_kg_apurado_em).toBeNull()
  })

  it('lote anulado -> 0 e proveniência vazia, mesmo com peças apuradas', () => {
    const app = criarApp({
      lote: { id: 'LOTE-ANULADO', status: 'anulado' },
      pecas: [{ lote: 'LOTE-ANULADO', status: 'ativo', co2e_evitado_kg: 500, peso_kg: 100 }],
    })
    const record = criarRecord({ kg_co2e_por_kg_lote: 'LOTE-ANULADO' })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'create', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(0)
    expect(estado.kg_co2e_por_kg_lote).toBe('')
    expect(estado.kg_co2e_por_kg_apurado_em).toBeNull()
  })

  it('sem lote informado -> 0 e proveniência vazia', () => {
    const app = criarApp({ lote: { id: 'LOTE-X', status: 'apurado' }, pecas: [] })
    const record = criarRecord({ kg_co2e_por_kg_lote: '' })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'create', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(0)
    expect(estado.kg_co2e_por_kg_lote).toBe('')
    expect(estado.kg_co2e_por_kg_apurado_em).toBeNull()
  })
})

describe('passaporte_fornecedor_derivacao hook — campo digitado a mão é ignorado', () => {
  it('valor digitado a mão é sobrescrito pelo derivado, com proveniência regravada', () => {
    const app = criarApp({
      lote: { id: 'LOTE-APURADO-5', status: 'apurado' },
      pecas: [{ lote: 'LOTE-APURADO-5', status: 'ativo', co2e_evitado_kg: 150, peso_kg: 100 }],
    })
    const record = criarRecord({
      kg_co2e_por_kg_produzido: 9.99, // digitado a mão no corpo da requisição
      kg_co2e_por_kg_lote: 'LOTE-APURADO-5',
      kg_co2e_por_kg_apurado_em: '2020-01-01T00:00:00.000Z',
    })

    const estado = executarDerivacao(COLECAO_PASSAPORTE, 'update', app, record)

    expect(estado.kg_co2e_por_kg_produzido).toBe(1.5)
    expect(estado.kg_co2e_por_kg_produzido).not.toBe(9.99)
    expect(estado.kg_co2e_por_kg_lote).toBe('LOTE-APURADO-5')
    expect(String(estado.kg_co2e_por_kg_apurado_em)).not.toBe('2020-01-01T00:00:00.000Z')
  })

  it('valor digitado a mão também é zerado quando o lote não tem itens apurados', () => {
    const app = criarApp({ lote: { id: 'LOTE-VAZIO-2', status: 'apurado' }, pecas: [] })
    const record = criarRecord({
      kg_co2e_por_kg: 7.77, // campo do compartilhamento, digitado a mão
      kg_co2e_por_kg_lote: 'LOTE-VAZIO-2',
      kg_co2e_por_kg_apurado_em: '2019-06-01T00:00:00.000Z',
    })

    const estado = executarDerivacao(COLECAO_COMPARTILHAMENTO, 'update', app, record)

    expect(estado.kg_co2e_por_kg).toBe(0)
    expect(estado.kg_co2e_por_kg_lote).toBe('')
    expect(estado.kg_co2e_por_kg_apurado_em).toBeNull()
  })
})
