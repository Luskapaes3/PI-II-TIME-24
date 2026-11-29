// Autor: Lucas Paes Amaro

import "dotenv/config";
import express from "express";
import session from "express-session";
import path from "path";

// Rotas de cada integrante
import rotasLogin from "./rotas/login";
import rotasUsuarios from "./rotas/usuarios";
import rotasDashboard from "./rotas/dashboard";
import rotasListagem from "./rotas/listagem";
import rotasCadastro from "./rotas/cadastro";
import rotasDetalhes from "./rotas/detalhes";
import { initPool } from "./db";
import { usuarioLogado } from "./autenticacao";

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

// Permite ler o JSON enviado pelas telas
app.use(express.json());

// Segredo da sessão guardado no .env
const segredo = process.env.SESSION_SECRET;

if (!segredo || segredo.length < 32) {
    throw new Error("Defina SESSION_SECRET no .env com pelo menos 32 caracteres aleatórios.");
}

// Configura a sessão do usuário
app.use(session({
    name: "pi2.sid",
    secret: segredo,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        sameSite: "lax",
        secure: false,
        maxAge: 60 * 60 * 1000
    }
}));

// Rota de teste do servidor
app.get("/status", (req, res) => {
    res.json({ mensagem: "Servidor funcionando!" });
});

// Rotas da API
app.use(rotasLogin);

// Exige sessão válida nas rotas protegidas
app.use(["/usuarios", "/dashboard", "/demandas", "/projetos"], usuarioLogado);

app.use(rotasUsuarios);
app.use(rotasDashboard);
app.use(rotasListagem);
app.use(rotasCadastro);
app.use(rotasDetalhes);

// Disponibiliza as telas do frontend
app.use(express.static(path.join(__dirname, "../../frontend")));

// Conecta ao Oracle e inicia o servidor
initPool().then(() => {
    app.listen(PORT, () => {
        console.log(`Servidor rodando em http://localhost:${PORT}`);
    });
});
