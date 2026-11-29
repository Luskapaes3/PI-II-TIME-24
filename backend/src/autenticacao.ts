// Autor: Gabriel André Cogo Fernandes

import { Request, Response, NextFunction } from "express";
import "express-session";

// Dados do usuário guardados na sessão (nunca a senha)
export interface UsuarioSessao {
    id: number;
    nome: string;
    email: string;
    perfil: "Administrador" | "Líder de Projeto" | "Membro da Equipe";
}

declare module "express-session" {
    interface SessionData {
        usuario?: UsuarioSessao;
    }
}

// Só deixa passar quem tem sessão válida
export function usuarioLogado(req: Request, res: Response, next: NextFunction) {
    const usuario = req.session.usuario;

    if (!usuario) {
        return res.status(401).json({
            mensagem: "Faça login para continuar."
        });
    }

    (req as any).usuario = usuario;

    next();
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
