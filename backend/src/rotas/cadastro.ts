// Autor: Henrique Kenji Tutiya
// Rotas de projetos e cadastro/edição de demandas no Oracle

import { Router, Request, Response } from "express";
import oracledb from "oracledb";
import { getConn } from "../db";
import { usuarioLogado, exigirPerfil } from "../autenticacao";
import { buscarFeriado } from "../regras/feriados";

const router = Router();

const TIPOS_VALIDOS = ["Tarefa", "Defeito", "Melhoria", "Documentação"];
const PRIORIDADES_VALIDAS = ["Baixa", "Média", "Alta", "Crítica"];

function dataAtualISO(): string {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const mes = String(hoje.getMonth() + 1).padStart(2, "0");
    const dia = String(hoje.getDate()).padStart(2, "0");
    return `${ano}-${mes}-${dia}`;
}

function validarCamposDemanda(body: any, modoEdicao: boolean): string | null {
    const titulo = typeof body?.titulo === "string" ? body.titulo.trim() : "";
    const descricao = typeof body?.descricao === "string" ? body.descricao.trim() : "";
    const tipo = typeof body?.tipo === "string" ? body.tipo : "";
    const prioridade = typeof body?.prioridade === "string" ? body.prioridade : "";
    const projetoId = Number(body?.projetoId);
    const prazo = typeof body?.prazo === "string" ? body.prazo.slice(0, 10) : "";

    if (!titulo || titulo.length < 5 || titulo.length > 100) {
        return "O título deve ter entre 5 e 100 caracteres.";
    }

    if (!descricao || descricao.length < 10 || descricao.length > 500) {
        return "A descrição deve ter entre 10 e 500 caracteres.";
    }

    if (!TIPOS_VALIDOS.includes(tipo)) {
        return "Tipo de demanda inválido.";
    }

    if (!PRIORIDADES_VALIDAS.includes(prioridade)) {
        return "Prioridade inválida.";
    }

    if (!Number.isInteger(projetoId) || projetoId <= 0) {
        return "Projeto inválido.";
    }

    if (!prazo || !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) {
        return "Data limite obrigatória no formato YYYY-MM-DD.";
    }

    if (!modoEdicao && prazo < dataAtualISO()) {
        return "A data limite não pode ser anterior à data atual.";
    }

    return null;
}

// ===============================
// GET /projetos
// ===============================
router.get("/projetos", usuarioLogado, async (_req: Request, res: Response) => {
    let conn;
    try {
        conn = await getConn();
        const r = await conn.execute(
            `SELECT ID_Projeto AS "id", Nome AS "nome", Descricao AS "descricao"
               FROM Projeto
              ORDER BY Nome`
        );
        return res.status(200).json(r.rows ?? []);
    } catch (erro) {
        console.error("Erro ao buscar projetos:", erro);
        return res.status(500).json({ mensagem: "Erro ao buscar projetos." });
    } finally {
        if (conn) await conn.close();
    }
});

// ===============================
// POST /demandas
// ===============================
router.post(
    "/demandas",
    usuarioLogado,
    exigirPerfil("Administrador", "Líder de Projeto"),
    async (req: Request, res: Response) => {
        const erroValidacao = validarCamposDemanda(req.body, false);
        if (erroValidacao) {
            return res.status(400).json({ mensagem: erroValidacao });
        }

        const titulo = req.body.titulo.trim();
        const descricao = req.body.descricao.trim();
        const tipo = req.body.tipo;
        const prioridade = req.body.prioridade;
        const projetoId = Number(req.body.projetoId);
        const responsavelId =
            req.body.responsavelId !== null &&
            req.body.responsavelId !== undefined &&
            req.body.responsavelId !== ""
                ? Number(req.body.responsavelId)
                : null;
        const prazo = String(req.body.prazo).slice(0, 10);

        if (responsavelId !== null && (!Number.isInteger(responsavelId) || responsavelId <= 0)) {
            return res.status(400).json({ mensagem: "Responsável inválido." });
        }

        // Valida feriado nacional na BrasilAPI
        try {
            const feriado = await buscarFeriado(prazo);
            if (feriado) {
                return res.status(400).json({
                    mensagem: `O prazo cai em feriado nacional (${feriado.name}).`
                });
            }
        } catch (erroFeriado) {
            console.error("Erro ao consultar BrasilAPI:", erroFeriado);
            return res.status(503).json({
                mensagem: "Serviço de feriados nacionais indisponível no momento. Tente novamente."
            });
        }

        let conn;
        try {
            conn = await getConn();

            // Confere se o projeto existe
            const projRes = await conn.execute(
                `SELECT ID_Projeto AS "id" FROM Projeto WHERE ID_Projeto = :projetoId`,
                { projetoId }
            );
            if (!projRes.rows || projRes.rows.length === 0) {
                return res.status(400).json({ mensagem: "Projeto informado não existe." });
            }

            // Confere se o responsável existe (quando informado)
            if (responsavelId !== null) {
                const userRes = await conn.execute(
                    `SELECT ID_Usuario AS "id" FROM Usuario WHERE ID_Usuario = :responsavelId`,
                    { responsavelId }
                );
                if (!userRes.rows || userRes.rows.length === 0) {
                    return res.status(400).json({ mensagem: "Responsável informado não existe." });
                }
            }

            const insertRes = await conn.execute<{ id: number[] }>(
                `INSERT INTO Demanda (
                    Titulo,
                    Descricao,
                    Tipo,
                    Prioridade,
                    Prazo_Final,
                    fk_Projeto_ID_Projeto,
                    fk_Usuario_ID_Usuario
                ) VALUES (
                    :titulo,
                    :descricao,
                    :tipo,
                    :prioridade,
                    TO_DATE(:prazo, 'YYYY-MM-DD'),
                    :projetoId,
                    :responsavelId
                )
                RETURNING ID_Demanda INTO :id`,
                {
                    titulo,
                    descricao,
                    tipo,
                    prioridade,
                    prazo,
                    projetoId,
                    responsavelId,
                    id: { dir: oracledb.BIND_OUT, type: oracledb.NUMBER }
                },
                { autoCommit: true }
            );

            const novoId = insertRes.outBinds?.id?.[0];

            return res.status(201).json({
                mensagem: "Demanda cadastrada com sucesso.",
                demanda: {
                    id: novoId,
                    titulo,
                    descricao,
                    tipo,
                    prioridade,
                    status: "Aberta",
                    prazo,
                    projetoId,
                    responsavelId
                }
            });
        } catch (erro) {
            console.error("Erro ao cadastrar demanda:", erro);
            return res.status(500).json({ mensagem: "Erro ao cadastrar demanda." });
        } finally {
            if (conn) await conn.close();
        }
    }
);

// ===============================
// PUT /demandas/:id
// ===============================
router.put(
    "/demandas/:id",
    usuarioLogado,
    exigirPerfil("Administrador", "Líder de Projeto"),
    async (req: Request, res: Response) => {
        const demandaId = Number(req.params.id);
        if (!Number.isInteger(demandaId) || demandaId <= 0) {
            return res.status(400).json({ mensagem: "ID da demanda inválido." });
        }

        const erroValidacao = validarCamposDemanda(req.body, true);
        if (erroValidacao) {
            return res.status(400).json({ mensagem: erroValidacao });
        }

        const titulo = req.body.titulo.trim();
        const descricao = req.body.descricao.trim();
        const tipo = req.body.tipo;
        const prioridade = req.body.prioridade;
        const projetoId = Number(req.body.projetoId);
        const responsavelId =
            req.body.responsavelId !== null &&
            req.body.responsavelId !== undefined &&
            req.body.responsavelId !== ""
                ? Number(req.body.responsavelId)
                : null;
        const prazo = String(req.body.prazo).slice(0, 10);

        if (responsavelId !== null && (!Number.isInteger(responsavelId) || responsavelId <= 0)) {
            return res.status(400).json({ mensagem: "Responsável inválido." });
        }

        // Valida feriado nacional na BrasilAPI
        try {
            const feriado = await buscarFeriado(prazo);
            if (feriado) {
                return res.status(400).json({
                    mensagem: `O prazo cai em feriado nacional (${feriado.name}).`
                });
            }
        } catch (erroFeriado) {
            console.error("Erro ao consultar BrasilAPI:", erroFeriado);
            return res.status(503).json({
                mensagem: "Serviço de feriados nacionais indisponível no momento. Tente novamente."
            });
        }

        let conn;
        try {
            conn = await getConn();

            // Busca valores atuais da demanda para comparar e gravar histórico
            const atualRes = await conn.execute<any>(
                `SELECT ID_Demanda AS "id",
                        Prioridade AS "prioridade",
                        TO_CHAR(Prazo_Final, 'YYYY-MM-DD') AS "prazo",
                        fk_Usuario_ID_Usuario AS "responsavelId",
                        Status AS "status"
                   FROM Demanda
                  WHERE ID_Demanda = :demandaId`,
                { demandaId }
            );

            if (!atualRes.rows || atualRes.rows.length === 0) {
                return res.status(404).json({ mensagem: "Demanda não encontrada." });
            }

            const atual = atualRes.rows[0];

            // Confere se o projeto existe
            const projRes = await conn.execute(
                `SELECT ID_Projeto AS "id" FROM Projeto WHERE ID_Projeto = :projetoId`,
                { projetoId }
            );
            if (!projRes.rows || projRes.rows.length === 0) {
                return res.status(400).json({ mensagem: "Projeto informado não existe." });
            }

            // Confere se o responsável existe (quando informado)
            if (responsavelId !== null) {
                const userRes = await conn.execute(
                    `SELECT ID_Usuario AS "id" FROM Usuario WHERE ID_Usuario = :responsavelId`,
                    { responsavelId }
                );
                if (!userRes.rows || userRes.rows.length === 0) {
                    return res.status(400).json({ mensagem: "Responsável informado não existe." });
                }
            }

            // Atualiza a demanda (sem autoCommit para gravar o histórico na mesma transação)
            await conn.execute(
                `UPDATE Demanda
                    SET Titulo = :titulo,
                        Descricao = :descricao,
                        Tipo = :tipo,
                        Prioridade = :prioridade,
                        Prazo_Final = TO_DATE(:prazo, 'YYYY-MM-DD'),
                        fk_Projeto_ID_Projeto = :projetoId,
                        fk_Usuario_ID_Usuario = :responsavelId
                  WHERE ID_Demanda = :demandaId`,
                {
                    titulo,
                    descricao,
                    tipo,
                    prioridade,
                    prazo,
                    projetoId,
                    responsavelId,
                    demandaId
                },
                { autoCommit: false }
            );

            const usuarioId = (req as any).usuario.id;
            const alteracoes: { campo: string; anterior: string | null; novo: string | null }[] = [];

            if (atual.prioridade !== prioridade) {
                alteracoes.push({
                    campo: "Prioridade",
                    anterior: atual.prioridade ?? null,
                    novo: prioridade
                });
            }

            if ((atual.prazo ?? null) !== prazo) {
                alteracoes.push({
                    campo: "Prazo",
                    anterior: atual.prazo ?? null,
                    novo: prazo
                });
            }

            const respAnterior =
                atual.responsavelId !== null && atual.responsavelId !== undefined
                    ? Number(atual.responsavelId)
                    : null;

            if (respAnterior !== responsavelId) {
                alteracoes.push({
                    campo: "Responsável",
                    anterior: respAnterior !== null ? String(respAnterior) : "Sem responsável",
                    novo: responsavelId !== null ? String(responsavelId) : "Sem responsável"
                });
            }

            for (const alt of alteracoes) {
                const descricaoHistorico = `${alt.campo} alterado de "${alt.anterior ?? ""}" para "${alt.novo ?? ""}"`;

                await conn.execute(
                    `INSERT INTO Historico (
                        Descricao,
                        Campo_Alterado,
                        Valor_Anterior,
                        Valor_Novo,
                        fk_Demanda_ID_Demanda,
                        fk_Usuario_ID_Usuario
                    ) VALUES (
                        :descricao,
                        :campo,
                        :anterior,
                        :novo,
                        :demandaId,
                        :usuarioId
                    )`,
                    {
                        descricao: descricaoHistorico,
                        campo: alt.campo,
                        anterior: alt.anterior,
                        novo: alt.novo,
                        demandaId,
                        usuarioId
                    },
                    { autoCommit: false }
                );
            }

            await conn.commit();

            return res.status(200).json({
                mensagem: "Demanda atualizada com sucesso.",
                demanda: {
                    id: demandaId,
                    titulo,
                    descricao,
                    tipo,
                    prioridade,
                    status: atual.status,
                    prazo,
                    projetoId,
                    responsavelId
                }
            });
        } catch (erro) {
            if (conn) {
                try {
                    await conn.rollback();
                } catch {
                    // ignora erro no rollback
                }
            }
            console.error("Erro ao atualizar demanda:", erro);
            return res.status(500).json({ mensagem: "Erro ao atualizar demanda." });
        } finally {
            if (conn) await conn.close();
        }
    }
);

export default router;