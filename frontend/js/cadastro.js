// Autor: Henrique Kenji Tutiya
if (typeof exigirLogin === "function") {
    exigirLogin();
}

const form = document.getElementById("formDemanda");

const titulo = document.getElementById("titulo");
const descricao = document.getElementById("descricao");
const tipo = document.getElementById("tipo");
const prioridade = document.getElementById("prioridade");
const projeto = document.getElementById("projeto");
const responsavel = document.getElementById("responsavel");
const dataLimite = document.getElementById("dataLimite");

const tituloPagina = document.querySelector("h1");
const subtituloPagina = document.querySelector(".titulo-introducao p");
const botaoSubmit = form ? form.querySelector('button[type="submit"]') : null;

const painelResultado = document.getElementById("painelResultado");
const tituloResultado = painelResultado ? painelResultado.querySelector("h2") : null;
const resultado = document.getElementById("resultado");
const btnCancelar = document.getElementById("btnCancelar");

const params = new URLSearchParams(window.location.search);
const demandaId = params.get("id");
const modoEdicao = Boolean(demandaId);

// ===============================
// FUNÇÕES AUXILIARES
// ===============================

function mostrarErro(idErro, mensagem, campoElemento = null) {
    const elementoErro = document.getElementById(idErro);
    if (elementoErro) {
        elementoErro.textContent = mensagem;
    }

    if (campoElemento) {
        campoElemento.classList.toggle("campo-invalido", Boolean(mensagem));
    }
}

function mostrarErroApi(mensagem) {
    mostrarErro("erroApi", mensagem);
}

function limparErros() {
    document.querySelectorAll(".erro").forEach(function (erro) {
        erro.textContent = "";
    });

    document.querySelectorAll(".campo-invalido").forEach(function (campo) {
        campo.classList.remove("campo-invalido");
    });
}

async function requisitarApi(url, opcoes = {}) {
    if (typeof chamarApi === "function") {
        // chamarApi devolve { ok, status, dados }; aqui adaptamos para o formato
        // do fetch (resposta.json()) que o resto deste arquivo usa
        const r = await chamarApi(url, opcoes);
        return { ok: r.ok, status: r.status, json: async function () { return r.dados; } };
    }

    const usuario = typeof obterUsuario === "function" ? obterUsuario() : null;
    const headers = Object.assign({}, opcoes.headers || {});
    if (usuario && usuario.id !== undefined) {
        headers["x-usuario-id"] = String(usuario.id);
    }

    return fetch(url, Object.assign({}, opcoes, { headers }));
}

function extrairMensagemErro(dados, fallback) {
    if (dados && typeof dados === "object") {
        return dados.mensagem || dados.erro || fallback;
    }
    return fallback;
}

// ===============================
// CARREGAMENTO DE DADOS (PROJETOS, RESPONSÁVEIS E EDIÇÃO)
// ===============================

async function carregarProjetos() {
    try {
        const resposta = await requisitarApi("/projetos");
        const dados = await resposta.json().catch(function () {
            return null;
        });

        if (!resposta.ok) {
            const msg = extrairMensagemErro(dados, "Erro ao carregar projetos.");
            mostrarErro("erroProjeto", msg, projeto);
            mostrarErroApi(msg);
            return;
        }

        const listaProjetos = Array.isArray(dados)
            ? dados
            : Array.isArray(dados?.projetos)
                ? dados.projetos
                : null;

        if (!listaProjetos || listaProjetos.length === 0) {
            return;
        }

        const valorAnterior = projeto.value;
        projeto.innerHTML = '<option value="">Selecione</option>';

        listaProjetos.forEach(function (item) {
            if (item && item.id !== undefined && item.nome) {
                const option = document.createElement("option");
                option.value = String(item.id);
                option.textContent = item.nome;
                projeto.appendChild(option);
            }
        });

        if (valorAnterior) {
            projeto.value = valorAnterior;
        }
    } catch (erro) {
        console.warn("Não foi possível carregar projetos de /projetos:", erro);
        mostrarErro("erroProjeto", "Erro de comunicação ao carregar projetos.", projeto);
    }
}

async function carregarResponsaveis() {
    if (!responsavel) {
        return;
    }

    try {
        const resposta = await requisitarApi("/usuarios");
        const dados = await resposta.json().catch(function () {
            return null;
        });

        if (!resposta.ok) {
            mostrarErroApi(extrairMensagemErro(dados, "Erro ao carregar responsáveis."));
            return;
        }

        const listaUsuarios = Array.isArray(dados)
            ? dados
            : Array.isArray(dados?.usuarios)
                ? dados.usuarios
                : null;

        if (!listaUsuarios) {
            return;
        }

        const valorAnterior = responsavel.value;
        responsavel.innerHTML = '<option value="">Sem responsável</option>';

        listaUsuarios.forEach(function (usuarioItem) {
            if (usuarioItem && usuarioItem.id !== undefined && usuarioItem.nome) {
                const option = document.createElement("option");
                option.value = String(usuarioItem.id);
                option.textContent = usuarioItem.nome;
                responsavel.appendChild(option);
            }
        });

        if (valorAnterior) {
            responsavel.value = valorAnterior;
        }
    } catch (erro) {
        console.warn("Não foi possível carregar responsáveis de /usuarios:", erro);
    }
}

function normalizarDataInput(valorData) {
    if (!valorData) {
        return "";
    }
    return String(valorData).slice(0, 10);
}

async function carregarDemandaParaEdicao() {
    if (!modoEdicao) {
        return;
    }

    document.title = "Editar Demanda";
    if (tituloPagina) {
        tituloPagina.textContent = "Editar Demanda";
    }
    if (subtituloPagina) {
        subtituloPagina.textContent = `Altere os dados da demanda #${demandaId} e salve as alterações.`;
    }
    if (botaoSubmit) {
        botaoSubmit.textContent = "Salvar Alterações";
    }

    try {
        const resposta = await requisitarApi(`/demandas/${encodeURIComponent(demandaId)}`);
        const dados = await resposta.json().catch(function () {
            return {};
        });

        if (!resposta.ok) {
            mostrarErroApi(extrairMensagemErro(dados, "Não foi possível carregar a demanda para edição."));
            return;
        }

        const item = dados && typeof dados === "object" && dados.demanda ? dados.demanda : dados;

        if (item.titulo !== undefined) titulo.value = item.titulo;
        if (item.descricao !== undefined) descricao.value = item.descricao;
        if (item.tipo !== undefined) tipo.value = item.tipo;
        if (item.prioridade !== undefined) prioridade.value = item.prioridade;

        const projValor = item.projetoId ?? item.fk_Projeto_ID_Projeto ?? item.projeto_id;
        if (projValor !== undefined && projValor !== null) {
            projeto.value = String(projValor);
        }

        if (responsavel) {
            const respValor = item.responsavelId ?? item.fk_Usuario_ID_Usuario ?? item.responsavel_id;
            responsavel.value = respValor !== undefined && respValor !== null ? String(respValor) : "";
        }

        const prazoValor = item.prazo ?? item.Prazo_Final ?? item.dataLimite;
        if (prazoValor) {
            dataLimite.value = normalizarDataInput(prazoValor);
        }
    } catch (erro) {
        console.error("Erro ao carregar demanda:", erro);
        mostrarErroApi("Não foi possível conectar ao servidor para carregar a demanda.");
    }
}

// ===============================
// VALIDAÇÕES DO FORMULÁRIO
// ===============================

function validarTitulo() {
    const valor = titulo.value.trim();

    if (valor === "") {
        mostrarErro("erroTitulo", "O título é obrigatório.", titulo);
        return false;
    }

    if (valor.length < 5) {
        mostrarErro("erroTitulo", "O título deve ter pelo menos 5 caracteres.", titulo);
        return false;
    }

    if (valor.length > 100) {
        mostrarErro("erroTitulo", "O título deve ter no máximo 100 caracteres.", titulo);
        return false;
    }

    mostrarErro("erroTitulo", "", titulo);
    return true;
}

function validarDescricao() {
    const valor = descricao.value.trim();

    if (valor === "") {
        mostrarErro("erroDescricao", "A descrição é obrigatória.", descricao);
        return false;
    }

    if (valor.length < 10) {
        mostrarErro("erroDescricao", "A descrição deve ter pelo menos 10 caracteres.", descricao);
        return false;
    }

    if (valor.length > 500) {
        mostrarErro("erroDescricao", "A descrição deve ter no máximo 500 caracteres.", descricao);
        return false;
    }

    mostrarErro("erroDescricao", "", descricao);
    return true;
}

function validarTipo() {
    if (tipo.value === "") {
        mostrarErro("erroTipo", "Selecione o tipo da demanda.", tipo);
        return false;
    }

    mostrarErro("erroTipo", "", tipo);
    return true;
}

function validarPrioridade() {
    if (prioridade.value === "") {
        mostrarErro("erroPrioridade", "Selecione a prioridade.", prioridade);
        return false;
    }

    mostrarErro("erroPrioridade", "", prioridade);
    return true;
}

function validarProjeto() {
    if (projeto.value === "") {
        mostrarErro("erroProjeto", "Selecione um projeto.", projeto);
        return false;
    }

    mostrarErro("erroProjeto", "", projeto);
    return true;
}

function validarData() {
    const valor = dataLimite.value;

    if (valor === "") {
        mostrarErro("erroData", "A data limite é obrigatória.", dataLimite);
        return false;
    }

    if (!modoEdicao) {
        const hoje = new Date();
        const ano = hoje.getFullYear();
        const mes = String(hoje.getMonth() + 1).padStart(2, "0");
        const dia = String(hoje.getDate()).padStart(2, "0");
        const dataAtual = `${ano}-${mes}-${dia}`;

        if (valor < dataAtual) {
            mostrarErro("erroData", "A data limite não pode ser anterior à data atual.", dataLimite);
            return false;
        }
    }

    mostrarErro("erroData", "", dataLimite);
    return true;
}

function validarFormulario() {
    const tituloValido = validarTitulo();
    const descricaoValida = validarDescricao();
    const tipoValido = validarTipo();
    const prioridadeValida = validarPrioridade();
    const projetoValido = validarProjeto();
    const dataValida = validarData();

    return (
        tituloValido &&
        descricaoValida &&
        tipoValido &&
        prioridadeValida &&
        projetoValido &&
        dataValida
    );
}

// ===============================
// SUBMISSÃO (POST /demandas OU PUT /demandas/:id)
// ===============================

form.addEventListener("submit", async function (event) {
    event.preventDefault();
    limparErros();

    if (!validarFormulario()) {
        mostrarErroApi("Corrija os campos destacados antes de enviar.");
        return;
    }

    const payload = {
        titulo: titulo.value.trim(),
        descricao: descricao.value.trim(),
        tipo: tipo.value,
        prioridade: prioridade.value,
        projetoId: Number(projeto.value),
        responsavelId: responsavel && responsavel.value !== "" ? Number(responsavel.value) : null,
        prazo: dataLimite.value || null
    };

    const url = modoEdicao ? `/demandas/${encodeURIComponent(demandaId)}` : "/demandas";
    const metodo = modoEdicao ? "PUT" : "POST";

    try {
        const resposta = await requisitarApi(url, {
            method: metodo,
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(payload)
        });

        const dados = await resposta.json().catch(function () {
            return {};
        });

        if (!resposta.ok) {
            const mensagemErro = extrairMensagemErro(
                dados,
                modoEdicao ? "Erro ao atualizar demanda." : "Erro ao cadastrar demanda."
            );
            mostrarErroApi(mensagemErro);
            if (resposta.status === 400 && dataLimite.value && mensagemErro.toLowerCase().includes("feriado")) {
                mostrarErro("erroData", mensagemErro, dataLimite);
            }
            return;
        }

        if (tituloResultado) {
            tituloResultado.textContent = modoEdicao ? "Demanda atualizada" : "Demanda cadastrada";
        }
        resultado.textContent = JSON.stringify(dados, null, 2);
        painelResultado.style.display = "block";
        painelResultado.scrollIntoView({ behavior: "smooth" });
    } catch (erro) {
        console.error("Erro:", erro);
        mostrarErroApi("Não foi possível conectar ao servidor.");
    }
});

// ===============================
// BOTÃO CANCELAR E VALIDAÇÃO EM TEMPO REAL
// ===============================

btnCancelar.addEventListener("click", function () {
    form.reset();
    limparErros();
    painelResultado.style.display = "none";
    if (modoEdicao) {
        carregarDemandaParaEdicao();
    }
});

titulo.addEventListener("blur", validarTitulo);
descricao.addEventListener("blur", validarDescricao);
tipo.addEventListener("change", validarTipo);
prioridade.addEventListener("change", validarPrioridade);
projeto.addEventListener("change", validarProjeto);
dataLimite.addEventListener("change", validarData);

async function inicializarTela() {
    await Promise.all([carregarProjetos(), carregarResponsaveis()]);
    await carregarDemandaParaEdicao();
}

inicializarTela();