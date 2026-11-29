# Projeto Integrador II - PUC-Campinas - Time 24

Sistema de Gerenciamento de Demandas.

Curso: Engenharia de Software, 2º semestre
Professora: Renata Antonia Tadeu Arantes

## Integrantes

Bernardo Garcia Barbosa
Gabriel André Cogo Fernandes
Henrique Kenji Tutiya
Lucas Paes Amaro
Matheus Yudi Misumi

## Como rodar

1. Instale o Node.js (versão LTS) e conecte na VPN da PUC.
2. No Oracle, rode `database/01-criar-tabelas.sql` e depois `database/02-carga-inicial.sql`.
3. Crie o arquivo `backend/.env` com os dados da sua conta Oracle:

```
PORT=3000
ORACLE_HOST=172.16.12.14
ORACLE_PORT=1521
ORACLE_SERVICE=XE
ORACLE_USER=seu_usuario
ORACLE_PASSWORD=sua_senha
```

4. No terminal:

```
cd backend
npm install
npm run dev
```

5. Abra http://localhost:3000 no navegador.

## Usuários de teste

Administrador -    ana.souza@pi2.com   -   Admin@123 
Líder de Projeto - bruno.lima@pi2.com  -   Lider@123 
Membro da Equipe - diego.alves@pi2.com -   Membro@123 
