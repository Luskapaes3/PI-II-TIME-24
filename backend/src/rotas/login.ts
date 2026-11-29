
// Autor: Gabriel André Cogo Fernandes
// Rotas de login, sessão e logout (Aula 11)

import { Router } from "express";
import bcrypt from "bcryptjs";
import { getConn } from "../db";
import { usuarioLogado } from "../autenticacao";

const router = Router();

// Confere e-mail e senha e cria a sessão
router.post("/login", async (req, res, next) => {
    let { email, senha } = req.body ?? {};

    if (typeof email !== "string" || email.trim() === "" ||
        typeof senha !== "string" || senha === "") {
        return res.status(400).json({
            mensagem: "E-mail e senha são obrigatórios."
        });
    }

    email = email.trim();

    let conn;
    let usuario: any;

    try {
        conn = await getConn();

        // Busca o usuário pelo e-mail
        const result = await conn.execute<any>(
            `SELECT ID_Usuario AS "id",
                    Nome AS "nome",
                    Email AS "email",
                    Perfil AS "perfil",
                    Senha AS "senhaHash"
             FROM Usuario
             WHERE Email = :email`,
            { email }
        );

        usuario = result.rows?.[0];

    } catch (erro) {
        console.error(erro);
        return res.status(500).json({
            mensagem: "Erro ao realizar login."
        });

    } finally {
        if (conn) await conn.close();
    }

    // Compara a senha digitada com o hash do banco
    const senhaCorreta = usuario && await bcrypt.compare(senha, usuario.senhaHash);

    if (!usuario || !senhaCorreta) {
        return res.status(401).json({
            mensagem: "E-mail ou senha incorretos."
        });
    }

    // Cria uma nova sessão
    req.session.regenerate((erro) => {
        if (erro) return next(erro);

        req.session.usuario = {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            perfil: usuario.perfil
        };

        req.session.save((erro) => {
            if (erro) return next(erro);

            return res.status(200).json({
                mensagem: "Login realizado com sucesso!",
                usuario: req.session.usuario
            });
        });
    });
});

// Devolve os dados de quem está logado
router.get("/sessao", usuarioLogado, (req, res) => {
    return res.json(req.session.usuario);
});

// Encerra a sessão no servidor e apaga o cookie
router.post("/logout", (req, res, next) => {
    req.session.destroy((erro) => {
        if (erro) return next(erro);

        res.clearCookie("pi2.sid", {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: false
        });

        return res.json({
            mensagem: "Sessão encerrada."
        });
    });
});

export default router;
