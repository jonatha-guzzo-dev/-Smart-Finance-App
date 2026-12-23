"use client";

import { useMemo, useState } from "react";
import { useTransacoes } from "../../hooks/useTransacoes";
import { formatMoney } from "../../components/ui/indicator-chart-utils/chart-engine";

const categories: Record<number, string> = {
  1: "Food",
  2: "Transport",
  3: "Housing",
  4: "Investments",
  5: "Leisure",
};

type Feedback = {
  type: "success" | "error";
  message: string;
} | null;

type TransactionItem = ReturnType<typeof useTransacoes>["dados"][number];

export default function TransacoesPage() {
  const { dados, carregando, editar, deletar } = useTransacoes();

  const [feedback, setFeedback] = useState<Feedback>(null);

  // Edit modal state
  const [editingItem, setEditingItem] = useState<TransactionItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editCategoryId, setEditCategoryId] = useState(1);
  const [editDate, setEditDate] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete confirmation modal state
  const [deletingItem, setDeletingItem] = useState<TransactionItem | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const totalAmount = useMemo(
    () => dados.reduce((acc, item) => acc + (item.valor ?? 0), 0),
    [dados]
  );

  const openEditModal = (item: TransactionItem) => {
    setFeedback(null);
    setEditingItem(item);
    setEditName(item.nome);
    setEditAmount(String(item.valor ?? 0));
    setEditCategoryId(item.categoria?.id ?? 1);
    setEditDate(new Date(item.data).toISOString().slice(0, 10));
  };

  const closeEditModal = () => {
    if (savingEdit) return;
    setEditingItem(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;

    const parsedAmount = Number(editAmount.replace(",", "."));
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(editDate);

    if (!editName.trim() || !Number.isFinite(parsedAmount) || parsedAmount < 0 || !validDate) {
      setFeedback({
        type: "error",
        message: "Please check the name, amount, category, and date (YYYY-MM-DD).",
      });
      return;
    }

    try {
      setSavingEdit(true);
      await editar(
        editingItem.id,
        editName.trim(),
        editCategoryId,
        editDate,
        parsedAmount
      );
      setEditingItem(null);
      setFeedback({
        type: "success",
        message: "Transaction updated successfully.",
      });
    } catch (error) {
      console.error(error);
      setFeedback({
        type: "error",
        message: "Could not update transaction. Please try again.",
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingItem) return;

    try {
      setDeletingId(deletingItem.id);
      await deletar(deletingItem.id);
      setDeletingItem(null);
      setFeedback({
        type: "success",
        message: "Transaction deleted.",
      });
    } catch (error) {
      console.error(error);
      setFeedback({
        type: "error",
        message: "Could not delete transaction. Please try again.",
      });
    } finally {
      setDeletingId(null);
    }
  };

  if (carregando) {
    return (
      <main className="container">
        <div className="card">
          <p>Loading transactions...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="container">
      <div className="tx-header">
        <div>
          <h1>Transactions</h1>
          <p className="tx-subtitle">
            View, edit, and delete your registered transactions.
          </p>
        </div>

        <div className="tx-summary-pill">
          <span>{dados.length} items</span>
          <strong>{formatMoney(totalAmount)}</strong>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === "error" ? "alert" : "status"}
          className={`tx-feedback tx-feedback--${feedback.type}`}
        >
          <span>{feedback.message}</span>
          <button
            type="button"
            className="tx-feedback-close"
            onClick={() => setFeedback(null)}
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}

      <section className="card tx-board">
        {dados.length === 0 ? (
          <p className="tx-empty">No transactions registered yet.</p>
        ) : (
          <div className="grid grid-3 tx-grid">
            {dados.map((item) => {
              const categoryLabel =
                categories[item.categoria?.id] ?? item.categoria?.nome ?? "General";

              return (
                <article key={item.id} className="tx-card">
                  <div className="tx-card-top">
                    <span className="tx-badge">{categoryLabel}</span>
                    <span className="tx-date">
                      {new Date(item.data).toLocaleDateString("en-US", {
                        timeZone: "UTC",
                      })}
                    </span>
                  </div>

                  <h3 className="tx-title">{item.nome}</h3>
                  <p className="tx-amount valor">{formatMoney(item.valor ?? 0)}</p>

                  <div className="tx-actions">
                    <button
                      type="button"
                      className="editar tx-btn"
                      onClick={() => openEditModal(item)}
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      className="excluir tx-btn"
                      disabled={deletingId === item.id}
                      onClick={() => {
                        setFeedback(null);
                        setDeletingItem(item);
                      }}
                    >
                      {deletingId === item.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Edit Modal */}
      {editingItem && (
        <div
          className="tx-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
          onClick={closeEditModal}
        >
          <div className="tx-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="edit-modal-title">Edit Transaction</h2>
            <p className="tx-subtitle">Update the transaction details below.</p>

            <form onSubmit={handleSaveEdit}>
              <label className="tx-label">
                Name
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                />
              </label>

              <label className="tx-label">
                Amount
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  required
                />
              </label>

              <label className="tx-label">
                Category
                <select
                  value={editCategoryId}
                  onChange={(e) => setEditCategoryId(Number(e.target.value))}
                >
                  <option value="1">Food</option>
                  <option value="2">Transport</option>
                  <option value="3">Housing</option>
                  <option value="4">Investments</option>
                  <option value="5">Leisure</option>
                </select>
              </label>

              <label className="tx-label">
                Date
                <input
                  type="date"
                  value={editDate}
                  onChange={(e) => setEditDate(e.target.value)}
                  required
                />
              </label>

              <div className="tx-modal-actions">
                <button
                  type="button"
                  className="tx-btn-secondary"
                  onClick={closeEditModal}
                  disabled={savingEdit}
                >
                  Cancel
                </button>
                <button type="submit" className="editar" disabled={savingEdit}>
                  {savingEdit ? "Saving..." : "Save changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deletingItem && (
        <div
          className="tx-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
          onClick={() => !deletingId && setDeletingItem(null)}
        >
          <div className="tx-modal" onClick={(e) => e.stopPropagation()}>
            <h2 id="delete-modal-title">Delete Transaction</h2>
            <p className="tx-subtitle">
              Are you sure you want to delete <strong>{deletingItem.nome}</strong> (
              {formatMoney(deletingItem.valor ?? 0)})? This action cannot be undone.
            </p>

            <div className="tx-modal-actions">
              <button
                type="button"
                className="tx-btn-secondary"
                onClick={() => setDeletingItem(null)}
                disabled={deletingId !== null}
              >
                Cancel
              </button>
              <button
                type="button"
                className="excluir"
                onClick={handleConfirmDelete}
                disabled={deletingId !== null}
              >
                {deletingId !== null ? "Deleting..." : "Confirm delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
