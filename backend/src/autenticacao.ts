
// Autor: Gabriel André Cogo Fernandes

import { Request, Response, NextFunction } from "express";
import { getConn } from "./db";

// Identifica o usuário pelo ID e consulta seu perfil no banco
export async function usuarioLogado(req: Request, res: Response, next: NextFunction) {
    const id = Number(req.header("x-usuario-id"));

    if (!Number.isInteger(id) || id <= 0) {
        return res.status(401).json({
            mensagem: "Faça login para continuar."
        });
    }

    let conn;

    try {
        conn = await getConn();

        const r = await conn.execute<any>(
            `SELECT ID_Usuario AS "id",
                    Nome AS "nome",
                    Perfil AS "perfil"
             FROM Usuario
             WHERE ID_Usuario = :id`,
            { id }
        );

        if (!r.rows || r.rows.length === 0) {
            return res.status(401).json({
                mensagem: "Usuário não encontrado."
            });
        }

        (req as any).usuario = r.rows[0];

        next();

    } catch (erro) {
        return res.status(500).json({
            mensagem: "Erro ao conferir o usuário."
        });

    } finally {
        if (conn) await conn.close();
    }
}

// Verifica se o perfil possui permissão para executar a ação
export function exigirPerfil(...perfis: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {

        if (!perfis.includes((req as any).usuario.perfil)) {
            return res.status(403).json({
                mensagem: "Seu perfil não tem permissão para esta ação."
            });
        }

        next();
    };
}


// Líder e Membro só enxergam demandas dos projetos em que estão vinculados
export function filtroProjetos(req: Request, coluna: string) {
    const usuario = (req as any).usuario;

    if (usuario.perfil === "Administrador") {
        return { sql: "", valores: {} };
    }

    return {
        sql: `${coluna} IN (SELECT fk_Projeto_ID_Projeto
                            FROM Pro_U_Projeto_usuario
                            WHERE fk_Usuario_ID_Usuario = :usuarioId)`,
        valores: { usuarioId: usuario.id }
    };
}
