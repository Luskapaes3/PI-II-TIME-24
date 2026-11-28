
// Autor: Gabriel André Cogo Fernandes

import { Router } from "express";
import { getConn } from "../db";

const router = Router();

router.post("/login", async (req, res) => {
    let { email, senha } = req.body;

    if (typeof email !== "string" || email.trim() === "" || typeof senha !== "string" || senha === "") {
        return res.status(400).json({ mensagem: "E-mail e senha são obrigatórios." });
    }

    email = email.trim();

    let conn;

    try {
        conn = await getConn();

        const result = await conn.execute(
            `SELECT ID_Usuario AS "id",
                    Nome AS "nome",
                    Email AS "email",
                    Perfil AS "perfil"
             FROM Usuario
             WHERE Email = :email AND Senha = :senha`,
            { email, senha }
        );

        if (!result.rows || result.rows.length === 0) {
            return res.status(401).json({
                mensagem: "E-mail ou senha incorretos."
            });
        }

        return res.status(200).json({
            mensagem: "Login realizado com sucesso!",
            usuario: result.rows[0]
        });

    } catch (erro) {
        console.error(erro);

        return res.status(500).json({
            mensagem: "Erro ao realizar login."
        });

    } finally {
        if (conn) await conn.close();
    }
});

export default router;
