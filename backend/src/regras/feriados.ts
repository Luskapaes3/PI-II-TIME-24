// Autor: Henrique Kenji Tutiya
// Consulta os feriados nacionais na BrasilAPI
const cache = new Map<number, { date: string; name: string }[]>();

export async function buscarFeriado(dataISO: string) { // ex.: "2026-12-25"
    const ano = Number(dataISO.slice(0, 4));
    if (!cache.has(ano)) {
        const resposta = await fetch(`https://brasilapi.com.br/api/feriados/v1/${ano}`);
        if (!resposta.ok) throw new Error("API de feriados indisponível.");
        cache.set(ano, await resposta.json());
    }
    return cache.get(ano)!.find((f) => f.date === dataISO) ?? null;
}