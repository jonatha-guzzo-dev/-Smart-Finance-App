"use client";

import { useRouter } from "next/navigation";

import { useEffect, useMemo, useState } from "react";
import GraficoCategorias from "../components/GraficoCategorias";
import GraficoMedia from "../components/GraficoMedia";
import GraficoGastosMeses from "../components/GraficoGastosMeses";
import UploadComprovante from "../components/UploadComprovante";
import IndicatorChart from "../components/ui/indicator-chart";
import { formatMoney } from "../components/ui/indicator-chart-utils/chart-engine";
import { candlesDeGastos } from "@/lib/candles-gastos";

type Transacao = {
  id: number;
  nome: string;
  valor: number;
  data: string;

  categoria: {
    id: number;
    nome: string;
  };
};

export default function Dashboard() {
  const router = useRouter();
  const [carregando, setCarregando] = useState(true);

  
  const [dados, setDados] = useState<Transacao[]>([]);
  const [nome, setNome] = useState("");
  const [categoriaId, setCategoriaId] = useState(1);
const [valor, setValor] = useState<number>(0);
const [data, setData] = useState("");

useEffect(() => {
  const token = localStorage.getItem("token");

  if (!token) {
    router.push("/login");
    return;
  }

  fetch("/api/transacoes", {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  })
    .then(async (res) => {
      if (res.status === 401) {
        localStorage.removeItem("token");
        router.push("/login");
        return null;
      }

      if (!res.ok) {
        throw new Error("Erro ao carregar transações");
      }

      return res.json();
    })
    .then((data) => {
      if (data) {
        setDados(data.transacoes);
      }

      setCarregando(false);
    })
    .catch((error) => {
      console.error("Erro ao carregar transações:", error);
      setCarregando(false);
    });
}, [router]);


  const adicionar = async () => {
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
        valor,//obs: incluir para na API post transacoes ele recebr a avriavel valor
        data
      }),
    });

    const novaTransacao = await res.json();

    setDados([...dados, novaTransacao]);

    setNome("");
    setData("");
  };

  const deletar = async (id: number) => {
    const token = localStorage.getItem("token");

    await fetch("/api/transacoes", {
      method: "DELETE",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ id }),
    });

    setDados(
      dados.filter((item) => item.id !== id)
    );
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
    console.error("Erro ao editar transação:", await res.text());
    alert("Não foi possível editar a transação.");
    return;
  }

  // Atualiza os dados na tela depois que a API confirmar
  setDados((dadosAtuais) =>
    dadosAtuais.map((item) =>
      item.id === id
        ? {
            ...item,
            nome: novoNome,
            categoria: {
              ...item.categoria,
              id: novaCategoria,
               nome: {
      1: "Alimentação",
      2: "Transporte",
      3: "Moradia",
      4: "Investimentos",
      5: "Lazer",
    }[novaCategoria] ?? item.categoria.nome,
            },
            data: novaData,
            valor: novoPreco,
          }
        : item
    )
  );
};

  const candles = useMemo(() => candlesDeGastos(dados), [dados]);

  if (carregando) {
  return <p>Carregando...</p>;
}

  return (
  <main className="container">
    <h1>💰 Controle Financeiro Inteligente</h1>

    <div className="card">
      <h2>Nova Transação</h2>

      <div className="grid grid-2">
        <input
          type="text"
          placeholder="Nome da transação"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
        />

        <select
          value={categoriaId}
          onChange={(e) =>
            setCategoriaId(Number(e.target.value))
          }
        >
          <option value="1">Alimentação</option>
          <option value="2">Transporte</option>
          <option value="3">Moradia</option>
          <option value="4">Investimentos</option>
          <option value="5">Lazer</option>
        </select>

        <input
          type="number"
          placeholder="Valor"
          value={valor}
          onChange={(e) =>
            setValor(Number(e.target.value))
          }
        />

        <input
          type="date"
          value={data}
          onChange={(e) =>
            setData(e.target.value)
          }
        />
      </div>

      <button
        style={{ marginTop: 20 }}
        onClick={adicionar}
      >
        Adicionar Transação
      </button>
    </div>

    <div className="card">
      <h2>Transações</h2>

      {dados.length === 0 && (
        <p>Nenhuma transação cadastrada.</p>
      )}

      {dados.map((item) => (
        <div
          key={item.id}
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "15px 0",
            borderBottom: "1px solid #ddd",
            flexWrap: "wrap",
            gap: "10px",
          }}
        >
          <div>
            <strong>{item.nome}</strong>

            <br />

            <span className="valor">
              {formatMoney(item.valor ?? 0)}
            </span>

            {" • "}

            {item.categoria?.nome}

            {" • "}

            {new Date(item.data).toLocaleDateString(
              "pt-BR",
              { timeZone: "UTC" }
            )}
          </div>

          <div
            style={{
              display: "flex",
              gap: "10px",
            }}
          >
           
<button
  className="editar"
  onClick={async () => {
    const novoNome = prompt("Novo nome:", item.nome);
    if (novoNome === null || !novoNome.trim()) return;

    const novoPrecoTexto = prompt(
      "Novo preço:",
      String(item.valor)
    );
    if (novoPrecoTexto === null) return;

    const novoPreco = Number(
      novoPrecoTexto.replace(",", ".")
    );

    if (!Number.isFinite(novoPreco) || novoPreco < 0) {
      alert("Digite um preço válido.");
      return;
    }

    const categorias: Record<number, string> = {
      1: "Alimentação",
      2: "Transporte",
      3: "Moradia",
      4: "Investimentos",
      5: "Lazer",
    };

    const categoriaAtual = item.categoria.id;
    const novaCategoriaTexto = prompt(
      "Digite o número da categoria:\n1 - Alimentação\n2 - Transporte\n3 - Moradia\n4 - Investimentos\n5 - Lazer",
      String(categoriaAtual)
    );

    if (novaCategoriaTexto === null) return;

    const novaCategoria = Number(novaCategoriaTexto);

    if (!categorias[novaCategoria]) {
      alert("Categoria inválida.");
      return;
    }

    const dataAtual = new Date(item.data)
      .toISOString()
      .slice(0, 10);

    const novaData = prompt(
      "Nova data (AAAA-MM-DD):",
      dataAtual
    );

    if (
      novaData === null ||
      !/^\d{4}-\d{2}-\d{2}$/.test(novaData)
    ) {
      alert("Digite uma data no formato AAAA-MM-DD.");
      return;
    }

    await editar(
      item.id,
      novoNome.trim(),
      novaCategoria,
      novaData,
      novoPreco
    );
  }}
>
  Editar
</button>

            <button
              className="excluir"
              onClick={() => deletar(item.id)}
            >
              Excluir
            </button>
          </div>
        </div>
      ))}
    </div>

    <div className="grid grid-2">

      <div className="card">
        <h2>Gastos por Categoria</h2>

        <GraficoCategorias />
      </div>

      <div className="card">
        <h2>Média por Categoria</h2>

        <GraficoMedia />
      </div>

    </div>

    <div className="card">
      <h2>Distribuição dos Gastos por Mês</h2>

      <GraficoGastosMeses />
    </div>

    <div className="card">
      <h2>Ritmo dos Gastos</h2>

      <IndicatorChart
        className="ic-gastos"
        data={candles}
        symbol="GASTOS"
        name="Soma dos últimos 7 dias"
        status={candles.length < 26 ? "empty" : "ready"}
        defaultRange="3M"
        height={420}
      />
    </div>

    <div className="card">
      <h2>
        Total Gasto
      </h2>

      <h1
        style={{
          color: "#2E7C68",
        }}
      >
        {formatMoney(
          dados.reduce(
            (acc, item) =>
              acc + (item.valor ?? 0),
            0
          )
        )}
      </h1>
    </div>

    <div className="card">
      <UploadComprovante />
    </div>
  </main>
);

}
