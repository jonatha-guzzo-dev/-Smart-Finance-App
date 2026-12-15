import type { Candle } from "@/app/components/ui/indicator-chart"

const DAY_MS = 86_400_000

type TransacaoGasto = { valor: number | null; data: string | null }

/**
 * Transforma as transações da empresa numa série diária para o Indicator Chart: o "fechamento" de cada dia é o gasto
 * dos últimos `janela` dias (a soma móvel), então o RSI e o MACD mostram se o ritmo dos gastos está acelerando ou
 * esfriando. Dias sem transação contam como zero. Os primeiros `janela - 1` dias, com a janela incompleta, ficam fora.
 */
export function candlesDeGastos(transacoes: TransacaoGasto[], janela = 7): Candle[] {
  const porDia = new Map<number, number>()
  let primeiro = Infinity
  let ultimo = -Infinity

  for (const t of transacoes) {
    if (!t.data) continue
    const d = new Date(t.data)
    if (Number.isNaN(d.getTime())) continue
    const dia = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    porDia.set(dia, (porDia.get(dia) ?? 0) + (t.valor ?? 0))
    if (dia < primeiro) primeiro = dia
    if (dia > ultimo) ultimo = dia
  }
  if (porDia.size === 0) return []

  const agora = new Date()
  const hoje = Date.UTC(agora.getFullYear(), agora.getMonth(), agora.getDate())
  const fim = Math.max(ultimo, hoje)

  const out: Candle[] = []
  const fila: number[] = []
  let soma = 0
  for (let t = primeiro; t <= fim; t += DAY_MS) {
    const v = porDia.get(t) ?? 0
    fila.push(v)
    soma += v
    if (fila.length > janela) soma -= fila.shift() as number
    if (fila.length === janela) {
      const close = Math.round(soma * 100) / 100
      out.push({ t, open: close, high: close, low: close, close, volume: 0 })
    }
  }
  return out
}
