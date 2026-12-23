"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTransacoes } from "../../hooks/useTransacoes";
import UploadComprovante from "../../components/UploadComprovante";

type Feedback = {
  type: "success" | "error";
  message: string;
} | null;

export default function InserirPage() {
  const router = useRouter();
  const { adicionar } = useTransacoes();

  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState(1);
  const [valor, setValor] = useState<string>("");
  const [data, setData] = useState("");
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsedValue = Number(valor);

    if (!nome.trim() || !Number.isFinite(parsedValue) || parsedValue <= 0 || !data) {
      setFeedback({
        type: "error",
        message: "Please fill in all fields with valid values before saving.",
      });
      return;
    }

    try {
      setSaving(true);
      await adicionar(nome.trim(), categoriaId, parsedValue, data);

      setFeedback({
        type: "success",
        message: "Transaction added successfully! Redirecting...",
      });

      setNome("");
      setCategoriaId(1);
      setValor("");
      setData("");

      setTimeout(() => {
        router.push("/dashboard/transacoes");
      }, 1200);
    } catch (error) {
      console.error(error);
      setFeedback({
        type: "error",
        message: "Could not add the transaction. Please try again.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="container">
      <h1>Add Transaction</h1>
      <p>Enter an expense manually or upload a receipt.</p>

      <section className="card">
        <h2>New Transaction</h2>

        {feedback && (
          <div
            role={feedback.type === "error" ? "alert" : "status"}
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              padding: "12px 16px",
              marginBottom: "16px",
              borderRadius: "8px",
              fontSize: "0.95rem",
              fontWeight: 500,
              backgroundColor:
                feedback.type === "success" ? "#E8F5F1" : "#FDECEC",
              color: feedback.type === "success" ? "#1E604E" : "#A62626",
              border: `1px solid ${
                feedback.type === "success" ? "#A7DCCB" : "#F5BDBD"
              }`,
            }}
          >
            <span>{feedback.message}</span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss message"
              style={{
                background: "transparent",
                border: "none",
                color: "inherit",
                fontSize: "1.1rem",
                cursor: "pointer",
                padding: "0 4px",
              }}
            >
              ×
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-2">
            <input
              type="text"
              placeholder="Transaction name"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              required
            />

            <select
              value={categoriaId}
              onChange={(e) => setCategoriaId(Number(e.target.value))}
            >
              <option value="1">Food</option>
              <option value="2">Transport</option>
              <option value="3">Housing</option>
              <option value="4">Investments</option>
              <option value="5">Leisure</option>
            </select>

            <input
              type="number"
              step="0.01"
              min="0.01"
              placeholder="Amount"
              value={valor}
              onChange={(e) => setValor(e.target.value)}
              required
            />

            <input
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            style={{ marginTop: 20 }}
          >
            {saving ? "Saving..." : "Add Transaction"}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Upload Receipt</h2>
        <UploadComprovante />
      </section>
    </main>
  );
}
