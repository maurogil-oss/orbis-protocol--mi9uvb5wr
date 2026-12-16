// Audoria de segurança 0.0.309 — Peça 3: o token de compartilhamento do
// Passaporte do Fornecedor (compartilhamentos_passaportes.token) e o
// token_consulta de fornecedores_passaportes passam a ser GERADOS NO SERVIDOR
// (crypto/rand via $security), nunca no navegador. O frontend envia o payload
// sem token e o hook preenche — o link na UI continua igual.
//
// NOTA DE CONVENÇÃO POCKETBASE JSVM: lógica inline no callback; tokens com
// entropia criptográfica ($security.randomStringWithAlphabet) e não Math.random.
const ALFABETO_TOKEN = 'abcdefghijklmnopqrstuvwxyz0123456789'

const preencherToken = function (e) {
  try {
    const rec = e.record
    const col = rec.collection().name

    if (col === 'compartilhamentos_passaportes') {
      if (!rec.getString('token')) {
        rec.set('token', $security.randomStringWithAlphabet(48, ALFABETO_TOKEN))
      }
    } else if (col === 'fornecedores_passaportes') {
      if (!rec.getString('token_consulta')) {
        rec.set('token_consulta', $security.randomStringWithAlphabet(32, ALFABETO_TOKEN))
        // O hash de integridade canônico (cnpj|token|score) é recalculado no
        // servidor — no navegador o token ainda não existia.
        const canonical =
          rec.getString('empresa_cnpj') +
          '|' +
          rec.getString('token_consulta') +
          '|' +
          String(rec.getFloat('score_esg'))
        rec.set('hash_integridade', $security.sha256(canonical))
      }
    }
  } catch (err) {
    console.warn('[passaporte_token_servidor] erro:', err && err.message)
  }
  e.next()
}

onRecordCreate(preencherToken, 'compartilhamentos_passaportes')
onRecordCreate(preencherToken, 'fornecedores_passaportes')
