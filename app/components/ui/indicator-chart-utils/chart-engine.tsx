"use client"

import * as React from "react"

/**
 * O motor do Indicator Chart: os dados de exemplo, os formatos em PT-BR (reais, datas, porcentagens), as contas da
 * escala e da curva, os ganchos (largura, transição, teclado) e as peças em volta do gráfico (o seletor de período, os
 * estados de carregando, vazio e erro, e a tabela para o leitor de tela). O CSS de tudo mora no fim deste arquivo.
 */

export const UP = "var(--ic-up)"
export const DOWN = "var(--ic-down)"
export const SURFACE = "var(--ic-surface)"
export const RSI_COLOR = "var(--ic-rsi)"
export const MACD_COLOR = "var(--ic-macd)"
export const SIGNAL_COLOR = "var(--ic-signal)"
export const EASE = "cubic-bezier(0.22, 1, 0.36, 1)"

export type ChartTheme = "light" | "dark"

export type Candle = {
  /** O dia do candle, em milissegundos (meia-noite UTC). */
  t: number
  open: number
  high: number
  low: number
  close: number
  volume: number
}

export type MarketRange = {
  /** O texto do botão, que também é o valor de defaultRange. */
  label: string
  /** Quantos candles do fim entram; null para todos. */
  bars: number | null
}

export type ChartStatus = "ready" | "loading" | "empty" | "error"

export const MARKET_RANGES: MarketRange[] = [
  { label: "1S", bars: 7 },
  { label: "1M", bars: 30 },
  { label: "3M", bars: 90 },
  { label: "6M", bars: 180 },
  { label: "1A", bars: 365 },
  { label: "MÁX", bars: null },
]

export const classNames = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(" ")

/* ---------- os dados de exemplo: um passeio aleatório com semente, igual em toda carga ---------- */

export function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const DAY_MS = 86_400_000

export function round2(v: number) {
  return Math.round(v * 100) / 100
}

export function generateCandles({
  seed,
  count,
  start,
  drift,
  vol,
  startedAt,
}: {
  seed: number
  count: number
  start: number
  drift: number
  vol: number
  startedAt: number
}): Candle[] {
  const rand = mulberry32(seed)
  const out: Candle[] = []
  let price = start
  let volatility = vol

  for (let i = 0; i < count; i += 1) {
    volatility += (vol - volatility) * 0.05 + (rand() - 0.5) * vol * 0.35
    volatility = Math.max(vol * 0.35, Math.min(vol * 2.6, volatility))

    const open = price
    const shock = (rand() - 0.5) * 2 * volatility + drift
    const close = Math.max(0.01, open * (1 + shock))
    const wick = Math.abs(shock) * 0.9 + volatility * 0.55
    const high = Math.max(open, close) * (1 + rand() * wick)
    const low = Math.min(open, close) * (1 - rand() * wick)
    const range = Math.abs(close - open) / Math.max(open, 1e-6)
    const volume = Math.round((0.55 + rand() * 0.7 + range * 26) * 1_000_000)

    out.push({
      t: startedAt + i * DAY_MS,
      open: round2(open),
      high: round2(high),
      low: round2(low),
      close: round2(close),
      volume,
    })
    price = close
  }
  return out
}

const SERIES_END = Date.UTC(2026, 7, 21)
const SERIES_LEN = 420
const SERIES_START = SERIES_END - (SERIES_LEN - 1) * DAY_MS

/** ORB, a Órbita: uma cripto fictícia, cotada em reais (420 dias, até 21 de agosto de 2026). */
export const ORB_MARKET = generateCandles({
  seed: 20_260_823,
  count: SERIES_LEN,
  start: 96.4,
  drift: 0.0021,
  vol: 0.031,
  startedAt: SERIES_START,
})

/** VRTC3, a Vértice S.A.: uma ação fictícia, mais calma que a ORB, nos mesmos dias. */
export const VRTC_MARKET = generateCandles({
  seed: 7_431_902,
  count: SERIES_LEN,
  start: 189.2,
  drift: 0.0009,
  vol: 0.013,
  startedAt: SERIES_START,
})

/* ---------- os formatos ---------- */

const MONEY = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 2, maximumFractionDigits: 2 })
const MONEY_SMALL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", minimumFractionDigits: 4, maximumFractionDigits: 4 })
const AXIS = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const AXIS_COMPACT = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 })
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]

/** O preço em reais: R$ 245,85 (abaixo de R$ 1, com quatro casas). */
export function formatMoney(value: number) {
  return (Math.abs(value) >= 1 || value === 0 ? MONEY : MONEY_SMALL).format(value)
}

/** O preço no eixo e na etiqueta do último, sem o R$ para caber: 245,85, ou 61,4 mil a partir de 10 mil. */
export function formatAxisPrice(value: number) {
  return (Math.abs(value) >= 10_000 ? AXIS_COMPACT : AXIS).format(value)
}

/** A variação com sinal: +2,27%, −7,74% (o menos tipográfico, da largura do mais). */
export function formatSignedPct(value: number) {
  const sign = value > 0 ? "+" : value < 0 ? "−" : ""
  return `${sign}${Math.abs(value).toFixed(2).replace(".", ",")}%`
}

/** Um número com vírgula e, se for negativo, o menos tipográfico: 54,5, −1,91. */
export function formatDecimal(value: number, digits: number) {
  const text = Math.abs(value).toFixed(digits)
  return `${value < 0 && Number(text) !== 0 ? "−" : ""}${text.replace(".", ",")}`
}

/** O dia, curto: 21 ago. */
export function formatDay(t: number) {
  const d = new Date(t)
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`
}

/* ---------- a escala e a curva ---------- */

/** Até target marcas redondas (1, 2, 2,5 ou 5 vezes uma potência de 10) entre lo e hi. */
export function niceTicks(lo: number, hi: number, target = 5): number[] {
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) return [lo]
  const raw = (hi - lo) / target
  const mag = Math.pow(10, Math.floor(Math.log10(raw)))
  const norm = raw / mag
  const step = (norm >= 7.5 ? 10 : norm >= 3.5 ? 5 : norm >= 2.25 ? 2.5 : norm >= 1.5 ? 2 : 1) * mag
  const first = Math.ceil(lo / step) * step
  const out: number[] = []
  for (let v = first; v <= hi + step * 0.001; v += step) {
    out.push(Math.round(v / step) * step)
  }
  return out
}

/** A curva suave que passa pelos pontos sem inventar picos entre eles (cúbica monotônica, a monotoneX do d3). */
export function monotonePath(points: { x: number; y: number }[]): string {
  const n = points.length
  if (n === 0) return ""
  if (n === 1) return `M${points[0].x},${points[0].y}`

  const dx: number[] = []
  const slope: number[] = []
  for (let i = 0; i < n - 1; i += 1) {
    dx[i] = points[i + 1].x - points[i].x
    slope[i] = dx[i] === 0 ? 0 : (points[i + 1].y - points[i].y) / dx[i]
  }

  const tangent = new Array<number>(n)
  tangent[0] = slope[0]
  tangent[n - 1] = slope[n - 2]
  for (let i = 1; i < n - 1; i += 1) {
    if (slope[i - 1] * slope[i] <= 0) {
      tangent[i] = 0
    } else {
      const w1 = 2 * dx[i] + dx[i - 1]
      const w2 = dx[i] + 2 * dx[i - 1]
      tangent[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i])
    }
  }

  let d = `M${points[0].x},${points[0].y}`
  for (let i = 0; i < n - 1; i += 1) {
    const c1x = points[i].x + dx[i] / 3
    const c1y = points[i].y + (tangent[i] * dx[i]) / 3
    const c2x = points[i + 1].x - dx[i] / 3
    const c2y = points[i + 1].y - (tangent[i + 1] * dx[i]) / 3
    d += `C${c1x.toFixed(2)},${c1y.toFixed(2)} ${c2x.toFixed(2)},${c2y.toFixed(2)} ${points[i + 1].x.toFixed(2)},${points[i + 1].y.toFixed(2)}`
  }
  return d
}

/* ---------- os ganchos ---------- */

const REDUCE = "(prefers-reduced-motion: reduce)"
const onReduceChange = (cb: () => void) => {
  const mq = window.matchMedia(REDUCE)
  mq.addEventListener("change", cb)
  return () => mq.removeEventListener("change", cb)
}

/** O reduzir movimento do sistema (no servidor, desligado). */
export function usePrefersReducedMotion() {
  return React.useSyncExternalStore(
    onReduceChange,
    () => window.matchMedia(REDUCE).matches,
    () => false,
  )
}

/** A largura do elemento, que acompanha o redimensionar. É a do layout, sem os transforms em volta (um zoom, uma
 *  prévia encolhida com scale): o gráfico se desenha nela. 0 até a primeira medida. */
export function useElementWidth<T extends HTMLElement>() {
  const ref = React.useRef<T | null>(null)
  const [width, setWidth] = React.useState(0)
  React.useEffect(() => {
    const node = ref.current
    if (!node) return
    const ro = new ResizeObserver(([entry]) => {
      setWidth(entry.contentRect.width)
    })
    ro.observe(node)
    setWidth(node.clientWidth)
    return () => ro.disconnect()
  }, [])
  return [ref, width] as const
}

export const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3)

/** Os números de target, que andam até o valor novo em duration ms quando ele muda (a escala do preço, ao trocar o
 *  período). Com enabled false, pulam direto. */
export function useTween(target: number[], { duration = 520, enabled = true } = {}) {
  const [value, setValue] = React.useState(target)
  const currentRef = React.useRef(target)
  const fromRef = React.useRef(target)
  const toRef = React.useRef(target)
  const startRef = React.useRef(0)
  const rafRef = React.useRef(0)

  React.useEffect(() => {
    if (!enabled) return
    const to = toRef.current
    const changed = to.length !== target.length || target.some((v, i) => v !== to[i])
    if (!changed) return

    toRef.current = target

    if (currentRef.current.length !== target.length) {
      currentRef.current = target
      fromRef.current = target
      cancelAnimationFrame(rafRef.current)
      rafRef.current = requestAnimationFrame(() => setValue(target))
      return
    }

    fromRef.current = currentRef.current
    startRef.current = performance.now()
    cancelAnimationFrame(rafRef.current)

    const tick = (now: number) => {
      const p = Math.min(1, (now - startRef.current) / duration)
      const e = easeOutCubic(p)
      const from = fromRef.current
      const dest = toRef.current
      const next = dest.map((v, i) => from[i] + (v - from[i]) * e)
      currentRef.current = next
      setValue(next)
      if (p < 1) rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  })

  React.useEffect(() => () => cancelAnimationFrame(rafRef.current), [])

  if (!enabled || value.length !== target.length) return target
  return value
}

/** O teclado no gráfico: as setas andam um candle (a partir do último), Home e End vão às pontas e o Esc solta o dia
 *  marcado. Sem dia marcado, o Esc segue para a página (e fecha o modal em volta, se houver um). */
export function useHoverIndexKeys({
  count,
  index,
  setIndex,
}: {
  count: number
  index: number | null
  setIndex: React.Dispatch<React.SetStateAction<number | null>>
}) {
  return React.useCallback(
    (event: React.KeyboardEvent) => {
      const { key } = event
      if (key === "Escape") {
        if (index == null) return
        event.preventDefault()
        setIndex(null)
        return
      }
      if (key === "Home" || key === "End") {
        event.preventDefault()
        setIndex(key === "Home" ? 0 : count - 1)
        return
      }
      if (key !== "ArrowLeft" && key !== "ArrowRight") return
      event.preventDefault()
      const step = key === "ArrowRight" ? 1 : -1
      setIndex((current) => {
        const next = (current ?? count - 1) + step
        return Math.max(0, Math.min(count - 1, next))
      })
    },
    [count, index, setIndex],
  )
}

/* ---------- as peças ---------- */

// O React 19 sobe uma <style> com href e precedence para o <head>, uma vez só para todos os gráficos. O React 18 não
// conhece isso: lá ela vai dentro do gráfico, escondida e com o CSS cru, porque como filho de texto o SSR do 18
// escaparia as aspas e quebraria os seletores.
const HOISTS_STYLES = Number(React.version.split(".")[0]) >= 19

export function ChartStyles() {
  if (HOISTS_STYLES) {
    const hoist = { href: "indicator-chart", precedence: "default" } as React.StyleHTMLAttributes<HTMLStyleElement>
    return <style {...hoist}>{IC_CSS}</style>
  }
  return <style hidden dangerouslySetInnerHTML={{ __html: IC_CSS }} />
}

/** Os botões de período numa pílula, com o fundo branco que desliza até o escolhido. As setas andam entre eles. */
export function RangeSelector({
  ranges,
  value,
  onChange,
  reduce,
  label = "Período",
}: {
  ranges: MarketRange[]
  value: string
  onChange: (label: string) => void
  reduce: boolean
  label?: string
}) {
  const index = Math.max(0, ranges.findIndex((r) => r.label === value))
  const width = 100 / ranges.length
  const list = React.useRef<HTMLDivElement>(null)

  const onKeyDown = (event: React.KeyboardEvent) => {
    const keys: Record<string, number> = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: ranges.length - 1 }
    if (!(event.key in keys)) return
    event.preventDefault()
    const next = (keys[event.key] + ranges.length) % ranges.length
    onChange(ranges[next].label)
    list.current?.querySelectorAll<HTMLButtonElement>("[role=tab]")[next]?.focus()
  }

  return (
    <div ref={list} role="tablist" aria-label={label} className="ic-range" onKeyDown={onKeyDown}>
      <span
        aria-hidden="true"
        className="ic-range__thumb"
        style={{
          width: `calc(${width}% - 4px)`,
          transform: `translateX(calc(${index * 100}% + ${index * 4}px))`,
          transition: reduce ? undefined : `transform 380ms ${EASE}`,
        }}
      />
      {ranges.map((range) => {
        const active = range.label === value
        return (
          <button
            key={range.label}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(range.label)}
            className="ic-range__tab"
            style={{ flex: `0 0 ${width}%` }}
          >
            {range.label}
          </button>
        )
      })}
    </div>
  )
}

/** status "ready" mostra o gráfico; os outros, a caixa do estado na altura dele. */
export function ChartState({
  status = "ready",
  height = 300,
  empty,
  error,
  onRetry,
  children,
}: {
  status?: ChartStatus
  height?: number
  empty?: { title?: string; description?: string; action?: React.ReactNode }
  error?: { title?: string; description?: string; retryLabel?: string }
  onRetry?: () => void
  children: React.ReactNode
}) {
  const reduce = usePrefersReducedMotion()
  if (status === "loading") {
    return (
      <div aria-busy="true" aria-live="polite">
        <div className="ic-skeleton" style={{ height }} aria-hidden="true">
          <SkeletonLine pulse={!reduce} />
        </div>
        <span className="ic-sr-only">Carregando o gráfico</span>
      </div>
    )
  }
  if (status === "empty") {
    const { title = "Sem dados ainda", description = "Assim que os dados chegarem, o gráfico se preenche sozinho.", action } = empty ?? {}
    return <StateShell height={height} reduce={reduce} icon={<EmptyIcon />} title={title} description={description} action={action} />
  }
  if (status === "error") {
    const {
      title = "Não deu para carregar o gráfico",
      description = "A requisição falhou. Confira a conexão e tente de novo.",
      retryLabel = "Tentar de novo",
    } = error ?? {}
    return (
      <StateShell
        height={height}
        reduce={reduce}
        tone="error"
        icon={<ErrorIcon />}
        title={title}
        description={description}
        action={
          onRetry ? (
            <button type="button" onClick={onRetry} className="ic-state__action">
              <RetryIcon />
              {retryLabel}
            </button>
          ) : null
        }
      />
    )
  }
  return <>{children}</>
}

/** O esqueleto de um gráfico de linha: quatro linhas de grade e uma curva. pulse faz ele respirar (o carregando). */
function SkeletonLine({ pulse }: { pulse: boolean }) {
  return (
    <div className="ic-skeleton__line">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="ic-skeleton__grid" />
      ))}
      <svg className="ic-skeleton__curve" preserveAspectRatio="none" viewBox="0 0 100 40" aria-hidden="true">
        <path
          d="M0,30 C12,10 22,34 34,22 C46,10 54,28 66,16 C78,6 88,20 100,8"
          fill="none"
          strokeWidth={2}
          vectorEffect="non-scaling-stroke"
          style={pulse ? { animation: "ic-pulse 1.5s ease-in-out 120ms infinite alternate" } : undefined}
        />
      </svg>
    </div>
  )
}

/** A caixa de vazio e de erro: o esqueleto apagado no fundo, sumindo no meio, e o ícone, o título e o texto por cima. */
function StateShell({
  height,
  reduce,
  tone,
  icon,
  title,
  description,
  action,
}: {
  height: number
  reduce: boolean
  tone?: "error"
  icon: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="ic-state" style={{ height }} role="status">
      <div aria-hidden="true" className="ic-state__ghost">
        <SkeletonLine pulse={false} />
      </div>
      <div className="ic-state__body" style={reduce ? undefined : { animation: `ic-enter 480ms ${EASE} both` }}>
        <span className="ic-state__icon" data-tone={tone}>
          {icon}
        </span>
        <p className="ic-state__title">{title}</p>
        {description ? <p className="ic-state__text">{description}</p> : null}
        {action ? <div className="ic-state__actions">{action}</div> : null}
      </div>
    </div>
  )
}

function EmptyIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4 19h16M7 16V9m5 7V5m5 11v-4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
    </svg>
  )
}

function ErrorIcon() {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 8v5m0 3.5v.5M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.7L13.7 3.9a2 2 0 0 0-3.4 0Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function RetryIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20 11A8 8 0 1 0 18 16M20 5v6h-6" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** Os mesmos números numa tabela que só o leitor de tela vê. */
export function ChartDataTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: (string | number)[][] }) {
  // o sr-only vai num div, não na tabela: width: 1px numa <table> é um mínimo, e ela continuaria com a largura do
  // conteúdo, alargando a página no celular
  return (
    <div className="ic-sr-only">
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column} scope="col">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr key={index}>
              {row.map((cell, cellIndex) =>
                cellIndex === 0 ? (
                  <th key={cellIndex} scope="row">
                    {cell}
                  </th>
                ) : (
                  <td key={cellIndex}>{cell}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const IC_CSS = `
/* o que o projeto pode trocar com uma classe (largura, margem): na camada base, que vem antes das classes de
   componente e dos utilitários (Tailwind v4) e perde para o CSS fora de camada (Tailwind v3, CSS Modules, CSS comum) */
@layer base {
  .ic-root { width: 100%; margin: 0; }
}

/* as cores: claro de fábrica; escuro com theme="dark" ou, sem theme, dentro da classe dark do projeto (a do shadcn e
   do next-themes). Dá para trocar qualquer uma no CSS do projeto */
.ic-root {
  --ic-up: #059669;
  --ic-down: #e11d48;
  --ic-surface: #fff;
  --ic-rsi: #7c3aed;
  --ic-macd: #2563eb;
  --ic-signal: #f59e0b;
  --ic-axis: oklch(70.8% 0 0);
  --ic-muted: oklch(55.6% 0 0);
  --ic-strong: oklch(14.5% 0 0);
  --ic-pill: oklch(20.5% 0 0);
  --ic-pill-text: #fff;
  --ic-track: rgb(0 0 0 / 0.045);
  --ic-thumb: #fff;
  --ic-thumb-ring: rgb(0 0 0 / 0.06);
  --ic-tab: oklch(55.6% 0 0);
  --ic-tab-hover: oklch(26.9% 0 0);
  --ic-ring: rgb(0 0 0 / 0.2);
  --ic-faint: rgb(0 0 0 / 0.05);
  --ic-ghost: rgb(0 0 0 / 0.1);
  --ic-box: rgb(0 0 0 / 0.015);
  --ic-box-border: rgb(0 0 0 / 0.06);
  --ic-icon-bg: #fff;
  --ic-icon-border: rgb(0 0 0 / 0.07);
  --ic-error: color-mix(in oklab, oklch(64.5% 0.246 16.439) 90%, transparent);
  --ic-title: oklch(20.5% 0 0);
  --ic-button: #fff;
  --ic-button-text: oklch(20.5% 0 0);
  --ic-button-hover: rgb(0 0 0 / 0.03);
  --ic-button-border: rgb(0 0 0 / 0.1);
}
.dark .ic-root:not([data-ic-theme="light"]), .ic-root[data-ic-theme="dark"] {
  --ic-up: #34d399;
  --ic-down: #fb7185;
  --ic-surface: #0a0a0a;
  --ic-axis: oklch(55.6% 0 0);
  --ic-muted: oklch(70.8% 0 0);
  --ic-strong: #fff;
  --ic-pill: #fff;
  --ic-pill-text: oklch(14.5% 0 0);
  --ic-track: rgb(255 255 255 / 0.07);
  --ic-thumb: rgb(255 255 255 / 0.12);
  --ic-thumb-ring: rgb(255 255 255 / 0.1);
  --ic-tab: oklch(70.8% 0 0);
  --ic-tab-hover: oklch(92.2% 0 0);
  --ic-ring: rgb(255 255 255 / 0.25);
  --ic-faint: rgb(255 255 255 / 0.06);
  --ic-ghost: rgb(255 255 255 / 0.12);
  --ic-box: rgb(255 255 255 / 0.02);
  --ic-box-border: rgb(255 255 255 / 0.08);
  --ic-icon-bg: oklch(20.5% 0 0);
  --ic-icon-border: rgb(255 255 255 / 0.1);
  --ic-error: color-mix(in oklab, oklch(71.2% 0.194 13.428) 90%, transparent);
  --ic-title: oklch(97% 0 0);
  --ic-button: rgb(255 255 255 / 0.06);
  --ic-button-text: #fff;
  --ic-button-hover: rgb(255 255 255 / 0.1);
  --ic-button-border: rgb(255 255 255 / 0.12);
}

/* nada de texto herdado da página: o gráfico fica igual em qualquer projeto */
.ic-root {
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  color: var(--ic-axis);
  font-family: ui-sans-serif, system-ui, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
  font-size: 16px;
  font-style: normal;
  font-weight: 400;
  line-height: 1.5;
  letter-spacing: normal;
  text-align: left;
  text-transform: none;
  text-shadow: none;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
.ic-root *, .ic-root *::before, .ic-root *::after { box-sizing: border-box; }
.ic-root p { margin: 0; }
.ic-mono { font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace; }
.ic-num { font-variant-numeric: tabular-nums; }

/* o cabeçalho: o ativo, o preço com a variação e a linha dos indicadores; o período à direita */
.ic-head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 16px;
  margin-bottom: 12px;
}
.ic-title { display: flex; align-items: baseline; gap: 8px; }
.ic-symbol { color: var(--ic-strong); font-size: 12px; font-weight: 500; letter-spacing: 0.025em; }
.ic-name { color: var(--ic-muted); font-size: 12px; }
.ic-quote { display: flex; align-items: flex-end; gap: 10px; margin-top: 4px; }
.ic-price { color: var(--ic-strong); font-size: 24px; font-weight: 500; line-height: 1; }
.ic-change { margin-bottom: 2px; font-size: 12px; }
.ic-stats { display: flex; flex-wrap: wrap; align-items: center; column-gap: 12px; margin-top: 6px; font-size: 10.5px; }
.ic-stat { color: var(--ic-muted); }
.ic-stat__value { color: var(--ic-strong); }

/* o período: a pílula, o fundo que desliza e os botões */
.ic-range {
  position: relative;
  display: inline-flex;
  align-items: center;
  padding: 2px;
  border-radius: 9999px;
  background: var(--ic-track);
}
.ic-range__thumb {
  position: absolute;
  top: 2px;
  bottom: 2px;
  left: 2px;
  border-radius: 9999px;
  background: var(--ic-thumb);
  box-shadow: 0 0 0 1px var(--ic-thumb-ring), 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1);
}
.ic-range__tab {
  position: relative;
  z-index: 10;
  margin: 0;
  padding: 4px 10px;
  border: 0;
  border-radius: 9999px;
  background: none;
  color: var(--ic-tab);
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace;
  font-size: 11px;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.025em;
  text-transform: none;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
  -webkit-tap-highlight-color: transparent;
  transition: color 200ms cubic-bezier(0.4, 0, 0.2, 1);
}
.ic-range__tab[aria-selected="true"] { color: var(--ic-strong); }
@media (hover: hover) {
  .ic-range__tab[aria-selected="false"]:hover { color: var(--ic-tab-hover); }
}
.ic-range__tab:focus-visible { outline: 2px solid transparent; box-shadow: 0 0 0 2px var(--ic-ring); }

/* o gráfico */
.ic-chart { position: relative; width: 100%; }
.ic-svg {
  display: block;
  width: 100%;
  overflow: visible;
  touch-action: pan-y;
  -webkit-user-select: none;
  user-select: none;
  border-radius: 6px;
}
.ic-svg:focus { outline: none; }
.ic-svg:focus-visible { outline: 2px solid var(--ic-ring); outline-offset: 4px; }
.ic-pane-label { text-transform: uppercase; letter-spacing: 0.05em; }
.ic-pill { fill: var(--ic-pill); }
.ic-pill__text { fill: var(--ic-pill-text); }

/* carregando, vazio e erro */
.ic-skeleton { position: relative; width: 100%; overflow: hidden; }
.ic-skeleton__line { position: relative; display: flex; flex-direction: column; justify-content: space-between; height: 100%; padding: 16px 0; }
.ic-skeleton__grid { width: 100%; height: 1px; background: var(--ic-faint); }
.ic-skeleton__curve { position: absolute; left: 0; right: 0; top: 25%; width: 100%; height: 50%; overflow: visible; }
.ic-skeleton__curve path { stroke: var(--ic-ghost); }
.ic-state {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  overflow: hidden;
  border: 1px solid var(--ic-box-border);
  border-radius: 12px;
  background: var(--ic-box);
}
.ic-state__ghost {
  position: absolute;
  inset: 16px 20px;
  opacity: 0.6;
  pointer-events: none;
  -webkit-mask-image: radial-gradient(ellipse 62% 58% at 50% 50%, transparent 34%, black 78%);
  mask-image: radial-gradient(ellipse 62% 58% at 50% 50%, transparent 34%, black 78%);
}
.dark .ic-root:not([data-ic-theme="light"]) .ic-state__ghost, .ic-root[data-ic-theme="dark"] .ic-state__ghost { opacity: 0.5; }
.ic-state__body {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  max-width: 38ch;
  padding: 0 24px;
  text-align: center;
}
.ic-state__icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 40px;
  height: 40px;
  margin-bottom: 8px;
  border: 1px solid var(--ic-icon-border);
  border-radius: 12px;
  background: var(--ic-icon-bg);
  color: var(--ic-muted);
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
}
.ic-state__icon[data-tone="error"] { color: var(--ic-error); }
.ic-state__title { color: var(--ic-title); font-size: 13px; font-weight: 500; }
.ic-state__text { color: var(--ic-muted); font-size: 12px; line-height: 1.625; }
.ic-state__actions { margin-top: 12px; }
.ic-state__action {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  padding: 6px 12px;
  border: 1px solid var(--ic-button-border);
  border-radius: 9999px;
  background: var(--ic-button);
  color: var(--ic-button-text);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 1px 2px 0 rgb(0 0 0 / 0.05);
  transition: background-color 150ms cubic-bezier(0.4, 0, 0.2, 1);
}
.ic-state__action:hover { background: var(--ic-button-hover); }
.ic-state__action:focus-visible { outline: 2px solid transparent; box-shadow: 0 0 0 2px var(--ic-ring); }

.ic-sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border-width: 0;
}

@keyframes ic-rise { from { transform: scaleY(0); opacity: 0; } to { transform: scaleY(1); opacity: 1; } }
@keyframes ic-draw { from { stroke-dashoffset: 1; } to { stroke-dashoffset: 0; } }
@keyframes ic-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes ic-pulse { from { opacity: 1; } to { opacity: 0.4; } }
@keyframes ic-enter { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
`
