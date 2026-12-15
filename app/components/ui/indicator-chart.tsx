"use client"

import * as React from "react"
import {
  type Candle,
  type ChartStatus,
  type ChartTheme,
  type MarketRange,
  ChartDataTable,
  ChartState,
  ChartStyles,
  DOWN,
  EASE,
  MACD_COLOR,
  MARKET_RANGES,
  ORB_MARKET,
  RSI_COLOR,
  RangeSelector,
  SIGNAL_COLOR,
  SURFACE,
  UP,
  VRTC_MARKET,
  classNames,
  formatAxisPrice,
  formatDay,
  formatDecimal,
  formatMoney,
  formatSignedPct,
  monotonePath,
  niceTicks,
  useElementWidth,
  useHoverIndexKeys,
  usePrefersReducedMotion,
  useTween,
} from "./indicator-chart-utils/chart-engine"

/**
 * Indicator Chart — o gráfico de um ativo em três painéis num eixo de tempo só: o preço de fechamento (a curva com a
 * área embaixo e a etiqueta do último preço), o RSI de 14 dias (com as linhas de 30 e 70) e o MACD 12 · 26 · 9 (a
 * linha, o sinal tracejado e o histograma). Com o mouse em cima, uma linha marca o dia nos três painéis e o cabeçalho
 * mostra o preço, a variação desde o começo do período, o RSI, o MACD e o sinal daquele dia.
 *
 * - O período (1S, 1M, 3M, 6M, 1A, MÁX) troca os candles mostrados: a escala do preço anda até a nova e as linhas se
 *   desenham de novo.
 * - Pelo teclado, Tab chega ao gráfico, as setas andam um dia, Home e End vão às pontas e o Esc solta. No toque, arrastar
 *   na horizontal percorre os dias e na vertical rola a página.
 * - Verde quando o período fecha em alta, vermelho em baixa. As cores saem de variáveis CSS (--ic-up, --ic-down,
 *   --ic-rsi…), com um tema claro e um escuro (theme, ou a classe dark do projeto).
 * - status troca os painéis pelo carregando, pelo vazio ou pelo erro; o leitor de tela lê os números numa tabela.
 *
 * O gráfico é um <svg> desenhado aqui, sem biblioteca de gráficos; os dados de exemplo, os formatos e as peças em volta
 * ficam em ./indicator-chart-utils/chart-engine. O React é o único import. Sem Tailwind, sem arquivo CSS.
 */

export type { Candle, ChartStatus, ChartTheme, MarketRange }

/** O RSI de Wilder: a média das altas sobre a das baixas em period dias, de 0 a 100. null nos primeiros period dias. */
export function rsi(closes: number[], period = 14): (number | null)[] {
  const out: (number | null)[] = new Array(closes.length).fill(null)
  if (closes.length <= period) return out

  let gain = 0
  let loss = 0
  for (let i = 1; i <= period; i += 1) {
    const change = closes[i] - closes[i - 1]
    if (change >= 0) gain += change
    else loss -= change
  }
  gain /= period
  loss /= period
  out[period] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)

  for (let i = period + 1; i < closes.length; i += 1) {
    const change = closes[i] - closes[i - 1]
    gain = (gain * (period - 1) + Math.max(0, change)) / period
    loss = (loss * (period - 1) + Math.max(0, -change)) / period
    out[i] = loss === 0 ? 100 : 100 - 100 / (1 + gain / loss)
  }
  return out
}

function ema(values: number[], period: number): number[] {
  const k = 2 / (period + 1)
  const out: number[] = []
  let prev = values[0] ?? 0
  for (let i = 0; i < values.length; i += 1) {
    prev = i === 0 ? values[0] : values[i] * k + prev * (1 - k)
    out.push(prev)
  }
  return out
}

/** O MACD: a média exponencial de fast dias menos a de slow, o sinal (a média de signalPeriod dias dela) e a diferença
 *  das duas, que é o histograma. */
export function macd(closes: number[], fast = 12, slow = 26, signalPeriod = 9) {
  const fastEma = ema(closes, fast)
  const slowEma = ema(closes, slow)
  const line = closes.map((_, i) => fastEma[i] - slowEma[i])
  const signal = ema(line, signalPeriod)
  return { line, signal, histogram: line.map((v, i) => v - signal[i]) }
}

const PAD = { top: 12, right: 58, bottom: 22, left: 12 }
const GAP = 14
const PANE_SHARE = { price: 0.54, rsi: 0.22, macd: 0.24 }
// a etiqueta do dia, embaixo da linha do cursor, tem 54 px; as datas do eixo que ela cobriria somem enquanto ela está ali
const PILL_HALF = 27
const TICK_CLEARANCE = 50

export interface IndicatorChartProps {
  className?: string
  /** Os candles do ativo, um por dia, do mais antigo ao mais novo. O MACD pede pelo menos 26. */
  data?: Candle[]
  /** O código do ativo (ORB, PETR4…). */
  symbol?: string
  /** O nome do ativo, ao lado do código. */
  name?: string
  /** Os botões de período. */
  ranges?: MarketRange[]
  /** O label do período que abre escolhido ("3M"); sem ele, o último. */
  defaultRange?: string
  /** A altura dos três painéis juntos, em px (o cabeçalho fica fora dela). */
  height?: number
  /** "loading", "empty" ou "error" mostram o estado no lugar dos painéis. */
  status?: ChartStatus
  /** O botão "Tentar de novo" do erro; sem ele, o erro não tem botão. */
  onRetry?: () => void
  /** O tema das cores. Sem ele, o claro, ou o escuro dentro de um elemento com a classe dark. */
  theme?: ChartTheme
}

export function IndicatorChart({
  className,
  data = ORB_MARKET,
  symbol = "ORB",
  name = "Órbita",
  ranges = MARKET_RANGES,
  defaultRange = "3M",
  height = 460,
  status = "ready",
  onRetry,
  theme,
}: IndicatorChartProps) {
  const reduce = usePrefersReducedMotion()
  const [wrapRef, width] = useElementWidth<HTMLDivElement>()
  const svgRef = React.useRef<SVGSVGElement | null>(null)
  const [rangeLabel, setRangeLabel] = React.useState(
    () => ranges.find((r) => r.label === defaultRange)?.label ?? ranges[ranges.length - 1].label,
  )
  const [hoverIndex, setHoverIndex] = React.useState<number | null>(null)

  const range = ranges.find((r) => r.label === rangeLabel) ?? ranges[ranges.length - 1]

  const closesAll = React.useMemo(() => data.map((c) => c.close), [data])
  const rsiAll = React.useMemo(() => rsi(closesAll), [closesAll])
  const macdAll = React.useMemo(() => macd(closesAll), [closesAll])

  const start = React.useMemo(() => {
    const bars = range.bars
    if (bars == null || bars >= data.length) return 0
    return data.length - bars
  }, [data.length, range.bars])

  const view = React.useMemo(() => data.slice(start), [data, start])
  const rsiView = React.useMemo(() => rsiAll.slice(start), [rsiAll, start])
  const macdView = React.useMemo(
    () => ({
      line: macdAll.line.slice(start),
      signal: macdAll.signal.slice(start),
      histogram: macdAll.histogram.slice(start),
    }),
    [macdAll, start],
  )

  const n = view.length

  const w = Math.max(width, 260)
  const h = height
  const x0 = PAD.left
  const x1 = w - PAD.right
  const plotW = Math.max(1, x1 - x0)
  const innerTop = PAD.top
  const innerBottom = h - PAD.bottom
  const usable = innerBottom - innerTop - GAP * 2

  const priceTop = innerTop
  const priceBottom = priceTop + usable * PANE_SHARE.price
  const rsiTop = priceBottom + GAP
  const rsiBottom = rsiTop + usable * PANE_SHARE.rsi
  const macdTop = rsiBottom + GAP
  const macdBottom = macdTop + usable * PANE_SHARE.macd

  const step = plotW / Math.max(n, 1)
  const cx = React.useCallback((i: number) => x0 + step * (i + 0.5), [x0, step])
  const barW = Math.max(1, Math.min(step * 0.62, 12))

  const rawPriceDomain = React.useMemo(() => {
    if (!n) return [0, 1] as const
    let lo = Infinity
    let hi = -Infinity
    for (const c of view) {
      if (c.low < lo) lo = c.low
      if (c.high > hi) hi = c.high
    }
    const pad = (hi - lo) * 0.1 || 1
    return [lo - pad, hi + pad] as const
  }, [view, n])

  const [pLo, pHi] = useTween([rawPriceDomain[0], rawPriceDomain[1]], {
    duration: 520,
    enabled: !reduce,
  })
  const priceY = React.useCallback(
    (v: number) => priceBottom - ((v - pLo) / (pHi - pLo || 1)) * (priceBottom - priceTop),
    [pLo, pHi, priceBottom, priceTop],
  )

  const rsiY = React.useCallback((v: number) => rsiBottom - (v / 100) * (rsiBottom - rsiTop), [rsiBottom, rsiTop])

  const macdMax = React.useMemo(() => {
    let max = 1e-6
    for (let i = 0; i < macdView.line.length; i += 1) {
      max = Math.max(max, Math.abs(macdView.line[i]), Math.abs(macdView.signal[i]), Math.abs(macdView.histogram[i]))
    }
    return max * 1.15
  }, [macdView])

  const macdZero = (macdTop + macdBottom) / 2
  const macdY = React.useCallback(
    (v: number) => macdZero - (v / macdMax) * ((macdBottom - macdTop) / 2),
    [macdZero, macdMax, macdBottom, macdTop],
  )

  const closeLine = React.useMemo(
    () => monotonePath(view.map((c, i) => ({ x: cx(i), y: priceY(c.close) }))),
    [view, cx, priceY],
  )
  const rsiLine = React.useMemo(() => {
    const points = rsiView
      .map((v, i) => (v == null ? null : { x: cx(i), y: rsiY(v) }))
      .filter((p): p is { x: number; y: number } => p != null)
    return monotonePath(points)
  }, [rsiView, cx, rsiY])
  const macdLine = React.useMemo(
    () => monotonePath(macdView.line.map((v, i) => ({ x: cx(i), y: macdY(v) }))),
    [macdView.line, cx, macdY],
  )
  const signalLine = React.useMemo(
    () => monotonePath(macdView.signal.map((v, i) => ({ x: cx(i), y: macdY(v) }))),
    [macdView.signal, cx, macdY],
  )

  const priceTicks = React.useMemo(() => niceTicks(pLo, pHi, 4), [pLo, pHi])
  const timeTicks = React.useMemo(() => {
    if (!n) return []
    const want = Math.max(2, Math.min(6, Math.floor(plotW / 96)))
    const gap = Math.max(1, Math.floor((n - 1) / (want - 1 || 1)))
    const out: number[] = []
    for (let i = 0; i < n; i += gap) out.push(i)
    const minGap = 62
    if (out[out.length - 1] !== n - 1) {
      while (out.length && cx(n - 1) - cx(out[out.length - 1]) < minGap) out.pop()
      out.push(n - 1)
    }
    return out
  }, [n, plotW, cx])


  // o x do ponteiro no espaço do desenho: a caixa na tela pode estar encolhida por um transform em volta
  const onMove = (clientX: number) => {
    const svg = svgRef.current
    if (!svg) return
    const box = svg.getBoundingClientRect()
    const x = ((clientX - box.left) / box.width) * w
    setHoverIndex(Math.max(0, Math.min(n - 1, Math.floor((x - x0) / step))))
  }

  const last = view[n - 1]
  const hovered = hoverIndex != null && hoverIndex < n ? hoverIndex : null
  const activeIndex = hovered ?? n - 1
  const active = view[activeIndex]
  const activeRsi = rsiView[activeIndex]
  const activeMacd = macdView.line[activeIndex]
  const activeSignal = macdView.signal[activeIndex]
  const base = view[0]?.close ?? 0
  const delta = base ? (((active?.close ?? 0) - base) / base) * 100 : 0
  const rangeDelta = base ? (((last?.close ?? 0) - base) / base) * 100 : 0
  const readoutColor = delta >= 0 ? UP : DOWN
  const dirColor = rangeDelta >= 0 ? UP : DOWN
  const onKeyDown = useHoverIndexKeys({ count: n, index: hovered, setIndex: setHoverIndex })
  const pillX = hovered == null ? null : Math.max(x0 + PILL_HALF + 1, Math.min(x1 - PILL_HALF - 1, cx(hovered)))

  const uid = React.useId().replace(/:/g, "")
  const ready = width > 0
  const introKey = rangeLabel

  const paneLabel = (text: string, y: number) => (
    <text x={x0 + 2} y={y + 10} fontSize={9.5} fontWeight={600} fill="currentColor" opacity={0.55} className="ic-mono ic-pane-label">
      {text}
    </text>
  )

  return (
    <div ref={wrapRef} className={classNames("ic-root", className)} data-ic-theme={theme}>
      <ChartStyles />

      <div className="ic-head">
        <div>
          <div className="ic-title">
            <span className="ic-symbol ic-mono">{symbol}</span>
            <span className="ic-name">{name}</span>
          </div>
          <div className="ic-quote">
            <span className="ic-price ic-mono ic-num">{formatMoney(active?.close ?? 0)}</span>
            <span className="ic-change ic-mono ic-num" style={{ color: readoutColor }}>
              {formatSignedPct(delta)}
            </span>
          </div>
          <div className="ic-stats ic-mono ic-num">
            <span>{active ? formatDay(active.t) : ""}</span>
            <span className="ic-stat">
              RSI{" "}
              <span
                className="ic-stat__value"
                style={{
                  color: activeRsi == null ? undefined : activeRsi >= 70 ? DOWN : activeRsi <= 30 ? UP : undefined,
                }}
              >
                {activeRsi == null ? "—" : formatDecimal(activeRsi, 1)}
              </span>
            </span>
            <span className="ic-stat">
              MACD <span className="ic-stat__value">{activeMacd == null ? "—" : formatDecimal(activeMacd, 2)}</span>
            </span>
            <span className="ic-stat">
              Sinal <span className="ic-stat__value">{activeSignal == null ? "—" : formatDecimal(activeSignal, 2)}</span>
            </span>
          </div>
        </div>

        <RangeSelector ranges={ranges} value={rangeLabel} onChange={setRangeLabel} reduce={reduce} />
      </div>

      <ChartState
        status={status}
        height={height}
        empty={{
          title: "Sem dados de preço",
          description: "Os indicadores precisam de pelo menos 26 candles para calcular o MACD.",
        }}
        onRetry={onRetry}
      >
        <div className="ic-chart" style={{ height }}>
          {!ready ? null : (
            <svg
              ref={svgRef}
              width={w}
              height={h}
              viewBox={`0 0 ${w} ${h}`}
              className="ic-svg"
              role="img"
              aria-label={`${symbol} ${name} com RSI e MACD, período de ${rangeLabel}. ${formatMoney(last?.close ?? 0)}, ${formatSignedPct(rangeDelta)}.`}
              tabIndex={0}
              onKeyDown={onKeyDown}
              onBlur={() => setHoverIndex(null)}
              onPointerMove={(e) => onMove(e.clientX)}
              onPointerDown={(e) => onMove(e.clientX)}
              onPointerLeave={() => setHoverIndex(null)}
            >
              <defs>
                <linearGradient id={`${uid}-price`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={dirColor} stopOpacity={0.24} />
                  <stop offset="100%" stopColor={dirColor} stopOpacity={0} />
                </linearGradient>
                <clipPath id={`${uid}-rsi`}>
                  <rect x={x0} y={rsiTop} width={plotW} height={Math.max(0, rsiBottom - rsiTop)} />
                </clipPath>
              </defs>

              <g shapeRendering="crispEdges">
                {priceTicks.map((tick) => {
                  const y = priceY(tick)
                  if (y < priceTop - 1 || y > priceBottom + 1) return null
                  if (last && Math.abs(y - priceY(last.close)) < 13) return null
                  return (
                    <line
                      key={tick}
                      x1={x0}
                      x2={x1}
                      y1={y}
                      y2={y}
                      stroke="currentColor"
                      strokeOpacity={0.12}
                      strokeDasharray="2 4"
                    />
                  )
                })}
              </g>
              <g className="ic-mono">
                {priceTicks.map((tick) => {
                  const y = priceY(tick)
                  if (y < priceTop - 1 || y > priceBottom + 1) return null
                  if (last && Math.abs(y - priceY(last.close)) < 13) return null
                  return (
                    <text key={tick} x={x1 + 8} y={y} dominantBaseline="middle" fontSize={10.5} fill="currentColor" className="ic-num">
                      {formatAxisPrice(tick)}
                    </text>
                  )
                })}
              </g>

              <g key={`${introKey}-price`}>
                <path
                  d={`${closeLine}L${cx(n - 1)},${priceBottom}L${cx(0)},${priceBottom}Z`}
                  fill={`url(#${uid}-price)`}
                  style={reduce ? undefined : { animation: "ic-fade 560ms ease-out both" }}
                />
                <path
                  d={closeLine}
                  fill="none"
                  stroke={dirColor}
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  pathLength={1}
                  style={reduce ? undefined : { strokeDasharray: 1, animation: `ic-draw 880ms ${EASE} both` }}
                />
              </g>
              {paneLabel(`${symbol} · fechamento`, priceTop - 10)}

              {last ? (
                <g>
                  <line
                    x1={x0}
                    x2={x1}
                    y1={priceY(last.close)}
                    y2={priceY(last.close)}
                    stroke={dirColor}
                    strokeOpacity={0.5}
                    strokeDasharray="4 4"
                  />
                  <rect x={x1 + 3} y={priceY(last.close) - 9} width={PAD.right - 8} height={18} rx={4} fill={dirColor} />
                  <text
                    x={x1 + 3 + (PAD.right - 8) / 2}
                    y={priceY(last.close)}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fontSize={10.5}
                    fontWeight={600}
                    fill={SURFACE}
                    className="ic-mono ic-num"
                  >
                    {formatAxisPrice(last.close)}
                  </text>
                </g>
              ) : null}

              <g clipPath={`url(#${uid}-rsi)`}>
                <rect
                  x={x0}
                  y={rsiY(70)}
                  width={plotW}
                  height={Math.max(0, rsiY(30) - rsiY(70))}
                  fill="currentColor"
                  opacity={0.05}
                />
                {[30, 70].map((level) => (
                  <line
                    key={level}
                    x1={x0}
                    x2={x1}
                    y1={rsiY(level)}
                    y2={rsiY(level)}
                    stroke={level === 70 ? DOWN : UP}
                    strokeOpacity={0.45}
                    strokeDasharray="3 3"
                  />
                ))}
                <path
                  key={`${introKey}-rsi`}
                  d={rsiLine}
                  fill="none"
                  stroke={RSI_COLOR}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  pathLength={1}
                  style={reduce ? undefined : { strokeDasharray: 1, animation: `ic-draw 880ms ${EASE} 120ms both` }}
                />
              </g>
              <g className="ic-mono">
                {[30, 70].map((level) => (
                  <text key={level} x={x1 + 8} y={rsiY(level)} dominantBaseline="middle" fontSize={9.5} fill="currentColor" className="ic-num">
                    {level}
                  </text>
                ))}
              </g>
              {paneLabel("RSI 14", rsiTop - 10)}

              <g key={`${introKey}-macd`}>
                <line
                  x1={x0}
                  x2={x1}
                  y1={macdZero}
                  y2={macdZero}
                  stroke="currentColor"
                  strokeOpacity={0.2}
                  shapeRendering="crispEdges"
                />
                {macdView.histogram.map((v, i) => {
                  const y = macdY(v)
                  const positive = v >= 0
                  return (
                    <rect
                      key={i}
                      x={cx(i) - barW / 2}
                      y={positive ? y : macdZero}
                      width={barW}
                      height={Math.max(0.75, Math.abs(macdZero - y))}
                      rx={1}
                      fill={positive ? UP : DOWN}
                      opacity={hovered != null && hovered !== i ? 0.22 : 0.5}
                      style={{
                        transition: reduce ? undefined : "opacity 160ms ease-out",
                        transformBox: "fill-box",
                        transformOrigin: positive ? "bottom center" : "top center",
                        animation: reduce ? undefined : `ic-rise 420ms ${EASE} ${n <= 1 ? 0 : (i / (n - 1)) * 300}ms both`,
                      }}
                    />
                  )
                })}
                <path d={macdLine} fill="none" stroke={MACD_COLOR} strokeWidth={1.5} />
                <path d={signalLine} fill="none" stroke={SIGNAL_COLOR} strokeWidth={1.5} strokeDasharray="4 3" />
              </g>
              {paneLabel("MACD 12 · 26 · 9", macdTop - 10)}

              <g className="ic-mono">
                {timeTicks.map((i) => {
                  const candle = view[i]
                  if (!candle) return null
                  const x = Math.max(x0 + 14, Math.min(x1 - 14, cx(i)))
                  if (pillX != null && Math.abs(x - pillX) < TICK_CLEARANCE) return null
                  return (
                    <text key={i} x={x} y={innerBottom + 14} textAnchor="middle" fontSize={10.5} fill="currentColor" className="ic-num">
                      {formatDay(candle.t)}
                    </text>
                  )
                })}
              </g>

              {hovered != null && pillX != null ? (
                <g>
                  <line
                    x1={cx(hovered)}
                    x2={cx(hovered)}
                    y1={priceTop}
                    y2={macdBottom}
                    stroke="currentColor"
                    strokeOpacity={0.42}
                    strokeDasharray="3 3"
                  />
                  <circle cx={cx(hovered)} cy={priceY(view[hovered].close)} r={4} fill={SURFACE} stroke={dirColor} strokeWidth={2} />
                  {rsiView[hovered] != null ? (
                    <circle
                      cx={cx(hovered)}
                      cy={rsiY(rsiView[hovered] as number)}
                      r={3}
                      fill={SURFACE}
                      stroke={RSI_COLOR}
                      strokeWidth={1.75}
                    />
                  ) : null}
                  <circle
                    cx={cx(hovered)}
                    cy={macdY(macdView.line[hovered])}
                    r={3}
                    fill={SURFACE}
                    stroke={MACD_COLOR}
                    strokeWidth={1.75}
                  />
                  <g transform={`translate(${pillX}, ${innerBottom + 4})`}>
                    <rect x={-PILL_HALF} y={0} width={PILL_HALF * 2} height={16} rx={4} className="ic-pill" />
                    <text
                      x={0}
                      y={8.5}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fontSize={10}
                      fontWeight={600}
                      className="ic-pill__text ic-mono ic-num"
                    >
                      {formatDay(view[hovered].t)}
                    </text>
                  </g>
                </g>
              ) : null}
            </svg>
          )}
        </div>
      </ChartState>
      <ChartDataTable
        caption={`${symbol} ${name}: fechamento, RSI e MACD por dia`}
        columns={["Dia", "Fechamento", "RSI", "MACD"]}
        rows={view.map((c, i) => [
          formatDay(c.t),
          formatMoney(c.close),
          rsiView[i] == null ? "—" : formatDecimal(rsiView[i] as number, 1),
          formatDecimal(macdView.line[i], 2),
        ])}
      />
    </div>
  )
}

/** O mesmo gráfico com a VRTC3, a ação de exemplo, mais calma que a ORB. */
export function StockIndicatorChart(props: IndicatorChartProps) {
  return <IndicatorChart data={VRTC_MARKET} symbol="VRTC3" name="Vértice S.A." {...props} />
}

export default IndicatorChart
