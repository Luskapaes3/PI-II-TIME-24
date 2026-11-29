// Autor: Matheus Yudi Misumi
// Módulo: Detalhes da Demanda, Status, Histórico e Comentários

const TRANSICOES_FRONT = {
    "Aberta": ["Em andamento", "Cancelada"],
    "Em andamento": ["Em revisão", "Cancelada"],
    "Em revisão": ["Concluída", "Em andamento", "Cancelada"],
    "Concluída": [],
    "Cancelada": []
};

const DO_MEMBRO_FRONT = ["Aberta->Em andamento", "Em andamento->Em revisão"];

let demandaAtual = null;

function escaparHtml(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, function(caractere) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[caractere];
    });
}

function formatarData(valor) {
    if (!valor) return "-";
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return String(valor);
    return data.toLocaleDateString("pt-BR");
}

function formatarDataHora(valor) {
    if (!valor) return "-";
    const data = new Date(valor);
    if (Number.isNaN(data.getTime())) return String(valor);
    return data.toLocaleString("pt-BR");
}

function mostrarErro(mensagem) {
    const erroBox = document.getElementById("erro-box");
    if (!erroBox) return;
    erroBox.innerText = mensagem || "Ocorreu um erro na operação.";
    erroBox.style.display = "block";
}

function limparErro() {
    const erroBox = document.getElementById("erro-box");
    if (!erroBox) return;
    erroBox.innerText = "";
    erroBox.style.display = "none";
}

function obterUsuarioLogado() {
    if (typeof obterUsuario === "function") {
        return obterUsuario();
    }
    try {
        const bruto = localStorage.getItem("usuario");
        return bruto ? JSON.parse(bruto) : null;
    } catch {
        return null;
    }
}

async function requisitarApi(url, opcoes) {
    const opts = opcoes || {};
    const usuario = obterUsuarioLogado();
    const headers = Object.assign({}, opts.headers || {});

    if (usuario && usuario.id && !headers["x-usuario-id"]) {
        headers["x-usuario-id"] = String(usuario.id);
    }

    if (typeof chamarApi === "function") {
        const resultado = await chamarApi(url, Object.assign({}, opts, { headers }));
        if (!resultado || resultado.ok === false) {
            const msg = resultado && resultado.dados && resultado.dados.mensagem
                ? resultado.dados.mensagem
                : "Erro na requisição.";
            throw new Error(msg);
        }
        return resultado.dados;
    }

    const resposta = await fetch(url, Object.assign({}, opts, { headers }));
    const corpo = await resposta.json().catch(function() { return {}; });
    if (!resposta.ok) {
        throw new Error(corpo.mensagem || "Erro na requisição.");
    }
    return corpo;
}

function obterDemandaId() {
    const urlParams = new URLSearchParams(window.location.search);
    const id = Number(urlParams.get("id"));
    return Number.isInteger(id) && id > 0 ? id : 21;
}

function renderizarAcoes(demanda) {
    const container = document.getElementById("acoes-demanda");
    if (!container || !demanda) return;

    container.innerHTML = "";
    const usuario = obterUsuarioLogado();
    const perfil = usuario ? usuario.perfil : "";
    const usuarioId = usuario ? Number(usuario.id) : 0;

    const btnEditar = document.createElement("button");
    btnEditar.type = "button";
    btnEditar.className = "btn-secundario";
    btnEditar.innerText = "Editar Demanda";
    btnEditar.addEventListener("click", function() {
        window.location.href = "/pages/cadastro.html?id=" + demanda.id;
    });
    container.appendChild(btnEditar);

    const statusAtual = demanda.status;
    const candidatos = TRANSICOES_FRONT[statusAtual] || [];
    const ehGestor = perfil === "Administrador" || perfil === "Líder de Projeto";

    candidatos.forEach(function(proximoStatus) {
        if (proximoStatus === "Cancelada" && !ehGestor) {
            return;
        }

        if (perfil === "Membro da Equipe") {
            const chave = statusAtual + "->" + proximoStatus;
            const podeTransicao = DO_MEMBRO_FRONT.includes(chave);
            const ehResponsavel = Number(demanda.responsavelId) === usuarioId;
            if (!podeTransicao || !ehResponsavel) {
                return;
            }
        }

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = proximoStatus === "Cancelada" ? "btn-secundario" : "btn-principal";
        btn.innerText = proximoStatus === "Cancelada" ? "Cancelar Demanda" : "Mover para " + proximoStatus;
        btn.addEventListener("click", function() {
            alterarStatus(demanda.id, proximoStatus);
        });
        container.appendChild(btn);
    });
}

async function alterarStatus(id, novoStatus) {
    limparErro();
    const usuario = obterUsuarioLogado();

    try {
        await requisitarApi("/demandas/" + id + "/status", {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                status: novoStatus,
                usuarioId: usuario ? usuario.id : undefined,
                perfil: usuario ? usuario.perfil : undefined
            })
        });

        await carregarDetalhes(id);
        await carregarHistorico(id);
    } catch (erro) {
        mostrarErro(erro.message);
    }
}

window.addEventListener("DOMContentLoaded", function() {
    if (typeof exigirLogin === "function") {
        exigirLogin();
    }

    const demandaId = obterDemandaId();
    carregarDetalhes(demandaId);
    carregarHistorico(demandaId);
    carregarComentarios(demandaId);
});

async function carregarDetalhes(id) {
    try {
        const dados = await requisitarApi("/demandas/" + id);
        demandaAtual = dados;

        document.getElementById("titulo-demanda").innerText = "Detalhes da Demanda #" + dados.id;
        document.getElementById("titulo-card-demanda").innerText = dados.titulo ?? "";
        document.getElementById("descricao-demanda").innerText = dados.descricao ?? "";
        document.getElementById("status-demanda").innerText = dados.status ?? "-";
        document.getElementById("prioridade-demanda").innerText = dados.prioridade ?? "-";
        document.getElementById("tipo-demanda").innerText = dados.tipo ?? "-";
        document.getElementById("projeto-demanda").innerText = dados.projetoNome || ("Projeto #" + (dados.projetoId ?? "-"));
        document.getElementById("responsavel-demanda").innerText = dados.responsavelNome || (dados.responsavelId ? ("Usuário #" + dados.responsavelId) : "Não atribuído");
        document.getElementById("data-criacao-demanda").innerText = formatarData(dados.dataCriacao);
        document.getElementById("data-atualizacao-demanda").innerText = formatarData(dados.dataAtualizacao);
        document.getElementById("prazo-demanda").innerText = formatarData(dados.prazoFinal);

        renderizarAcoes(dados);
    } catch (erro) {
        console.error("Erro ao carregar detalhes:", erro);
        mostrarErro(erro.message);
    }
}

async function carregarHistorico(id) {
    try {
        const itens = await requisitarApi("/demandas/" + id + "/historico");
        const corpo = document.getElementById("corpo-historico");
        if (!corpo) return;

        corpo.innerHTML = "";

        if (!itens || itens.length === 0) {
            corpo.innerHTML = '<tr><td colspan="5">Nenhuma alteração registrada no histórico.</td></tr>';
            return;
        }

        itens.forEach(function(item) {
            const tr = document.createElement("tr");
            const autor = item.usuarioNome || ("Usuário #" + item.usuarioId);
            const dePara = (item.valorAnterior ?? "-") + " → " + (item.valorNovo ?? "-");

            tr.innerHTML =
                "<td>" + escaparHtml(formatarDataHora(item.dataHora)) + "</td>" +
                "<td>" + escaparHtml(autor) + "</td>" +
                "<td>" + escaparHtml(item.campoAlterado ?? "-") + "</td>" +
                "<td>" + escaparHtml(dePara) + "</td>" +
                "<td>" + escaparHtml(item.descricao ?? "-") + "</td>";

            corpo.appendChild(tr);
        });
    } catch (erro) {
        console.error("Erro ao carregar histórico:", erro);
        mostrarErro(erro.message);
    }
}

async function carregarComentarios(id) {
    try {
        const comentarios = await requisitarApi("/demandas/" + id + "/comentarios");
        const lista = document.getElementById("lista-comentarios");
        lista.innerHTML = "";

        for (let i = 0; i < comentarios.length; i++) {
            const autor = comentarios[i].autorNome || ("Usuário #" + comentarios[i].usuarioId);
            const item = document.createElement("li");
            item.innerHTML = "<strong>" + escaparHtml(autor) + ":</strong> " + escaparHtml(comentarios[i].texto);
            lista.appendChild(item);
        }
    } catch (erro) {
        console.error("Erro ao carregar comentários:", erro);
        mostrarErro(erro.message);
    }
}

const botaoEnviar = document.getElementById("btn-enviar-comentario");
if (botaoEnviar) {
    botaoEnviar.addEventListener("click", async function() {
        limparErro();
        const inputComentario = document.getElementById("input-comentario");
        const textoInput = inputComentario.value;
        const demandaId = obterDemandaId();
        const usuario = obterUsuarioLogado();

        if (!textoInput.trim()) {
            alert("O texto não pode ser vazio!");
            return;
        }

        const dadosEnvio = {
            usuarioId: usuario ? usuario.id : undefined,
            texto: textoInput.trim()
        };

        try {
            await requisitarApi("/demandas/" + demandaId + "/comentarios", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(dadosEnvio)
            });

            inputComentario.value = "";
            await carregarComentarios(demandaId);
        } catch (erro) {
            mostrarErro(erro.message);
        }
    });
}