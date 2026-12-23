"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useTransacoes } from "../../hooks/useTransacoes";
import { formatMoney } from "../../components/ui/indicator-chart-utils/chart-engine";
import GraficoCategorias from "../../components/GraficoCategorias";
import GraficoMedia from "../../components/GraficoMedia";
import GraficoGastosMeses from "../../components/GraficoGastosMeses";
import IndicatorChart from "../../components/ui/indicator-chart";
import { candlesDeGastos } from "@/lib/candles-gastos";

type Notice = {
  type: "info" | "warning" | "error";
  message: string;
} | null;

export default function GraficosPage() {
  const { dados, carregando, recarregar } = useTransacoes();
  const [notice, setNotice] = useState<Notice>(null);
  const [refreshing, setRefreshing] = useState(false);

  const candles = useMemo(() => candlesDeGastos(dados), [dados]);

  const totalSpent = useMemo(
    () => dados.reduce((acc, item) => acc + (item.valor ?? 0), 0),
    [dados]
  );

  const averageTicket = useMemo(
    () => (dados.length > 0 ? totalSpent / dados.length : 0),
    [dados.length, totalSpent]
  );

  const recentTransactions = useMemo(
    () =>
      [...dados]
        .sort(
          (a, b) => new Date(b.data).getTime() - new Date(a.data).getTime()
        )
        .slice(0, 4),
    [dados]
  );

  const handleRefresh = async () => {
    try {
      setRefreshing(true);
      setNotice(null);
      await recarregar();
      setNotice({
        type: "info",
        message: "Dashboard metrics and charts are up to date.",
      });
    } catch (error) {
      console.error(error);
      setNotice({
        type: "error",
        message: "Could not refresh transactions. Please try again.",
      });
    } finally {
      setRefreshing(false);
    }
  };

  if (carregando) {
    return (
      <main className="container ov-page">
        <div className="ov-header">
          <div>
            <h1>Dashboard & Charts</h1>
            <p className="ov-subtitle">
              Financial summary, indicators, and spending breakdown.
            </p>
          </div>
        </div>

        <div className="grid grid-3">
          <section className="card ov-skeleton" aria-busy="true" />
          <section className="card ov-skeleton" aria-busy="true" />
          <section className="card ov-skeleton" aria-busy="true" />
        </div>
        <section className="card ov-skeleton ov-skeleton--lg" aria-busy="true" />
      </main>
    );
  }

  return (
    <main className="container ov-page">
      <div className="ov-header">
        <div>
          <h1>Dashboard & Charts</h1>
          <p className="ov-subtitle">
            Financial summary, indicators, and spending breakdown.
          </p>
        </div>

        <div className="ov-header-actions">
          <button
            type="button"
            className="ov-btn-ghost"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing ? "Refreshing..." : "Refresh"}
          </button>
          <Link href="/dashboard/inserir" className="ov-btn-primary">
            + Add Transaction
          </Link>
        </div>
      </div>

      {notice && (
        <div
          role={notice.type === "error" ? "alert" : "status"}
          className={`ov-notice ov-notice--${notice.type}`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            className="ov-notice-close"
            onClick={() => setNotice(null)}
            aria-label="Dismiss notice"
          >
            ×
          </button>
        </div>
      )}

      {dados.length === 0 && (
        <div role="status" className="ov-notice ov-notice--warning">
          <span>
            No transactions found yet. Add your first expense to populate the charts.
          </span>
          <Link href="/dashboard/inserir" className="ov-notice-link">
            Go to Add Transaction
          </Link>
        </div>
      )}

      {/* KPI Summary */}
      <div className="grid grid-3 ov-kpis">
        <section className="card ov-kpi-card ov-kpi-card--forest">
          <span className="ov-kpi-label">Total Spent</span>
          <strong className="ov-kpi-value">{formatMoney(totalSpent)}</strong>
          <span className="ov-kpi-meta">Cumulative company outflow</span>
        </section>

        <section className="card ov-kpi-card ov-kpi-card--moss">
          <span className="ov-kpi-label">Registered Transactions</span>
          <strong className="ov-kpi-value">{dados.length}</strong>
          <span className="ov-kpi-meta">Active records in database</span>
        </section>

        <section className="card ov-kpi-card ov-kpi-card--espresso">
          <span className="ov-kpi-label">Average Ticket</span>
          <strong className="ov-kpi-value">{formatMoney(averageTicket)}</strong>
          <span className="ov-kpi-meta">Mean value per transaction</span>
        </section>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-2 ov-charts-grid">
        <section className="card ov-chart-card ov-palette-forest">
          <div className="ov-card-head">
            <div>
              <h2>Spending by Category</h2>
              <p>Total share across expense groups</p>
            </div>
            <span className="ov-tag ov-tag--sage">Breakdown</span>
          </div>
          <div className="ov-chart-body">
            <GraficoCategorias />
          </div>
        </section>

        <section className="card ov-chart-card ov-palette-umber">
          <div className="ov-card-head">
            <div>
              <h2>Average by Category</h2>
              <p>Typical spend per category entry</p>
            </div>
            <span className="ov-tag ov-tag--sand">Average</span>
          </div>
          <div className="ov-chart-body">
            <GraficoMedia />
          </div>
        </section>
      </div>

      <section className="card ov-chart-card ov-palette-earth">
        <div className="ov-card-head">
          <div>
            <h2>Monthly Spending Distribution</h2>
            <p>Month-over-month trajectory</p>
          </div>
          <span className="ov-tag ov-tag--pine">Timeline</span>
        </div>
        <div className="ov-chart-body ov-chart-body--wide">
          <GraficoGastosMeses />
        </div>
      </section>

      {/* Pace & Recent Activity */}
      <div className="ov-bottom-grid">
        <section className="card ov-chart-card ov-palette-pine">
          <div className="ov-card-head">
            <div>
              <h2>Spending Pace</h2>
              <p>Rolling 7-day indicator candles</p>
            </div>
            <span className="ov-tag ov-tag--bark">Indicator</span>
          </div>

          {candles.length < 26 && (
            <div role="status" className="ov-notice ov-notice--warning ov-notice--compact">
              <span>
                Limited candle history ({candles.length}/26 periods). Trend signals may be partial.
              </span>
            </div>
          )}

          <div className="ov-chart-body ov-chart-body--pace">
            <IndicatorChart
              className="ic-gastos"
              data={candles}
              symbol="SPENDING"
              name="Last 7 days sum"
              status={candles.length < 26 ? "empty" : "ready"}
              defaultRange="3M"
              height={390}
            />
          </div>
        </section>

        <section className="card ov-recent-card">
          <div className="ov-card-head">
            <div>
              <h2>Recent Activity</h2>
              <p>Latest entries</p>
            </div>
            <Link href="/dashboard/transacoes" className="ov-link-inline">
              All →
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <p className="ov-muted">No recent transactions.</p>
          ) : (
            <ul className="ov-recent-list">
              {recentTransactions.map((item) => (
                <li key={item.id} className="ov-recent-item">
                  <div>
                    <strong>{item.nome}</strong>
                    <span>
                      {item.categoria?.nome ?? "General"} ·{" "}
                      {new Date(item.data).toLocaleDateString("en-US", {
                        timeZone: "UTC",
                      })}
                    </span>
                  </div>
                  <strong className="ov-recent-amount">
                    {formatMoney(item.valor ?? 0)}
                  </strong>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
}
