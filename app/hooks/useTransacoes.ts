"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export type Transacao = {
  id: number;
  nome: string;
  valor: number;
  data: string;
  categoria: {
    id: number;
    nome: string;
  };
};

const categories: Record<number, string> = {
  1: "Food",
  2: "Transport",
  3: "Housing",
  4: "Investments",
  5: "Leisure",
};

export function useTransacoes() {
  const router = useRouter();

  const [dados, setDados] = useState<Transacao[]>([]);
  const [carregando, setCarregando] = useState(true);

  const carregar = useCallback(async () => {
    const token = localStorage.getItem("token");

    if (!token) {
      router.replace("/login");
      return;
    }

    try {
      const res = await fetch("/api/transacoes", {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (res.status === 401) {
        localStorage.removeItem("token");
        router.replace("/login");
        return;
      }

      if (!res.ok) {
        throw new Error("Failed to load transactions.");
      }

      const resultado = await res.json();
      setDados(resultado.transacoes ?? []);
    } catch (error) {
      console.error(error);
    } finally {
      setCarregando(false);
    }
  }, [router]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  const adicionar = async (
    nome: string,
    categoriaId: number,
    valor: number,
    data: string
  ) => {
    const token = localStorage.getItem("token");

    const res = await fetch("/api/transacoes", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        nome,
        categoriaId,
        valor,
        data,
      }),
    });

    if (!res.ok) {
      throw new Error(await res.text());
    }

    await carregar();
  };

  const deletar = async (id: number) => {
    const token = localStorage.getItem("token");

    const res = await fetch("/api/transacoes", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id }),
    });

    if (!res.ok) {
      throw new Error(await res.text());
    }

    setDados((atuais) => atuais.filter((item) => item.id !== id));
  };

  const editar = async (
    id: number,
    novoNome: string,
    novaCategoria: number,
    novaData: string,
    novoPreco: number
  ) => {
    const token = localStorage.getItem("token");

    const res = await fetch("/api/transacoes", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        id,
        novoNome,
        novaCategoria,
        novaData,
        novoPreco,
      }),
    });

    if (!res.ok) {
      throw new Error(await res.text());
    }

    setDados((atuais) =>
      atuais.map((item) =>
        item.id === id
          ? {
              ...item,
              nome: novoNome,
              valor: novoPreco,
              data: novaData,
              categoria: {
                id: novaCategoria,
                nome: categories[novaCategoria] ?? item.categoria.nome,
              },
            }
          : item
      )
    );
  };

  return {
    dados,
    carregando,
    adicionar,
    editar,
    deletar,
    recarregar: carregar,
  };
}