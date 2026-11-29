/* Autor: Gabriel André Cogo Fernandes */

const URL_API = "";
const PAGINA_LOGIN = "/";

const CHAVE_TOKEN = "pi2_token";
const CHAVE_USUARIO = "pi2_usuario";

// ---------- Sessão do usuário ----------

// Guarda os dados do usuário depois do login
function salvarSessao(token, usuario){
    if (token){
        localStorage.setItem(CHAVE_TOKEN, token);
    } else {
        localStorage.removeItem(CHAVE_TOKEN);
    }

    localStorage.setItem(CHAVE_USUARIO, JSON.stringify(usuario));
}

// Devolve o token guardado
function obterToken(){
    return localStorage.getItem(CHAVE_TOKEN);
}

// Devolve os dados do usuário logado
function obterUsuario(){
    const texto = localStorage.getItem(CHAVE_USUARIO);

    if (!texto){
        return null;
    }

    try {
        return JSON.parse(texto);
    } catch (erro){
        return null;
    }
}

// Verifica se existe um usuário salvo no navegador
function estaLogado(){
    return obterUsuario() !== null;
}

// Sem login, volta para a tela inicial
function exigirLogin(){
    if (!estaLogado()){
        window.location.replace(PAGINA_LOGIN);
    }
}

// Limpa os dados do usuário e volta para o login
function limparSessaoLocal(){
    localStorage.removeItem(CHAVE_TOKEN);
    localStorage.removeItem(CHAVE_USUARIO);
    window.location.replace(PAGINA_LOGIN);
}

// Encerra a sessão no servidor e limpa o navegador
async function sair(){
    try {
        await fetch(URL_API + "/logout", { method: "POST" });
    } catch (erro){
        // Mesmo se o servidor estiver fora, limpa o navegador
    }

    limparSessaoLocal();
}

// ---------- Conversa com a API ----------

// Escolhe a mensagem de erro que será mostrada na tela
function mensagemDaApi(status, dados){
    const textoApi = dados.mensagem || dados.erro || dados.message || dados.error;

    if (typeof textoApi === "string" && textoApi !== ""){
        return textoApi;
    }

    if (status === 400) return "Dados inválidos. Confira o que foi preenchido e tente de novo.";
    if (status === 401) return "Acesso não autorizado. Confira e-mail e senha ou entre novamente.";
    if (status === 403) return "Seu perfil não tem permissão para esta ação.";
    if (status === 404) return "Registro não encontrado.";

    return "Erro no servidor (código " + status + "). Tente de novo em instantes.";
}

// Faz uma chamada à API
async function chamarApi(caminho, opcoes = {}){
    const cabecalhos = { ...opcoes.headers };

    // Avisa que o corpo é JSON quando existe corpo
    if (opcoes.body){
        cabecalhos["Content-Type"] = "application/json";
    }

    // Se houver token, envia junto na chamada
    const token = obterToken();

    if (token){
        cabecalhos["Authorization"] = "Bearer " + token;
    }

    let resposta;

    try {
        resposta = await fetch(URL_API + caminho, {
            ...opcoes,
            headers: cabecalhos
        });
    } catch (erro){
        return {
            ok: false,
            status: 0,
            dados: {
                mensagem: "Não foi possível conectar à API. Confira se o servidor está ligado."
            }
        };
    }

    // Lê o JSON da resposta
    let dados = {};

    try {
        dados = (await resposta.json()) || {};
    } catch (erro){
        dados = {};
    }

    // Sessão inválida ou vencida
    if (resposta.status === 401 && caminho !== "/login"){
        limparSessaoLocal();
    }

    return {
        ok: resposta.ok,
        status: resposta.status,
        dados: dados
    };
}
