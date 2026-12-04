# KRONOS — Sistema de Horarios ETEC Bento Quirino

O projeto Kronos (ou Kronos-043) foi desenvolvido por Fabrício de Araujo Krull (RM: 20240194) e Gabriel de Carvalho Comparini (RM: 20240147), do terceiro ano de Análise e Desenvolvimento de Sistemas visando solucionar problemas do colégio técnico ETEC Bento Quirino.
O problema a ser resolvido foi em relação à organização dos horários de aula, que no momento da decisão do tema do projeto, estavam causando prejuízos tanto aos alunos quanto aos professores. O principal problema relatado eram os horários que exigiam que o professor estivesse em duas classes ao mesmo tempo, em alguns casos, até em duas escolas diferentes, além da divisão de aulas da mesma matéria de forma a exigir que o professor ficasse por várias horas vagas entre uma aula e outra. Dessa forma, o objetivo do projeto é oferecer um sistema que organize os horários de aula de forma flexível tanto aos alunos e professores, sem exigir uma movimentação exagerada ou desnecessária.


## Stack

- Next.js 15 (App Router, Node runtime nas API routes) + TypeScript strict
- Tailwind CSS v4
- Prisma ORM + PostgreSQL (Supabase via pooler)
- bcryptjs (hash de senha), iron-session (cookie httpOnly `kronos_session`), Zod (validacao)
- Vitest (testes)

## Rodando do zero

1. **Requisitos:** Node.js 20+ e npm.
2. **Instalar dependencias:**

   ```bash
   npm install
   ```

3. **Configurar ambiente** — copie `.env.example` para `.env` e preencha:

   ```bash
   DATABASE_URL="postgresql://postgres.<SEU_PROJETO_SUPABASE>:<SUA_SENHA>@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.<SEU_PROJETO_SUPABASE>:<SUA_SENHA>@aws-0-us-west-2.pooler.supabase.com:5432/postgres"
   AUTH_USERNAME="seu_usuario_admin"
   AUTH_PASSWORD_HASH=\$2b\$10\$...60.caracteres.escaped...
   SESSION_SECRET="<segredo aleatorio com >= 32 caracteres>"
   NODE_ENV=development
   PORT=3000
   ```

   **Nota sobre o banco (Supabase/PostgreSQL):** as migracoes Prisma rodam via `DIRECT_URL` (session pooler, porta **5432**), enquanto o runtime da aplicacao usa `DATABASE_URL` (transaction pooler / pgbouncer, porta **6543**).

   Gere um hash bcrypt da sua senha (a senha nunca fica em texto puro no env):

   ```bash
   node -e "console.log(require('bcryptjs').hashSync('suaSenhaForte', 10))"
   ```

   **IMPORTANTE — como gravar o hash no `.env`:** o Next.js expande referencias `$VAR` dentro dos valores do `.env` (dotenv-expand), e um hash bcrypt contem varios `$`. Grave o hash escapando cada `$` como `\$` e SEM aspas envolvendo o valor:

   ```bash
   AUTH_PASSWORD_HASH=\$2b\$10\$Nt6...
   ```

   Aspas simples NAO protegem (a expansao acontece mesmo dentro delas). O valor carregado em runtime sai limpo: exatamente 60 caracteres, comecando com `$2b$10$`, sem barras invertidas. Se gravar sem escape, o valor chega corrompido ao servidor e o login falha. Para conferir o que o Next realmente le:

   ```bash
   node -e "require('@next/env').loadEnvConfig('.'); const b=require('bcryptjs'); b.compare('suaSenhaForte', process.env.AUTH_PASSWORD_HASH).then(r=>console.log('hash ok:', r, '| len:', process.env.AUTH_PASSWORD_HASH.length))"
   ```

   Gere um segredo de sessao aleatorio:

   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```

   `.env` esta fora do git. Credenciais vivem SOMENTE em variaveis de ambiente.

4. **Migrar o banco:**

   ```bash
   npm run db:migrate
   ```

5. **(Opcional) Popular dados de exemplo** — 1 curso (Informatica/INF), 3 periodos x 6 aulas, 2 turmas, ~6 disciplinas e 3 docentes com disponibilidade parcial:

   ```bash
   npm run db:seed
   ```

   O seed limpa e recria os dados de exemplo a cada execucao e NAO cria usuario (o usuario vem do env). Como o banco e Postgres (Supabase, compartilhado/producao), evite limpar manualmente; rode o seed apenas quando for intencional.

6. **Desenvolvimento:**

   ```bash
   npm run dev
   ```

7. **Build de producao:**

   ```bash
   npm run build && npm start
   ```

## Scripts

| Script | Descricao |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | `prisma generate` + build de producao |
| `npm start` | Servidor de producao |
| `npm run db:migrate` | Migracoes Prisma (desenvolvimento) |
| `npm run db:seed` | Seed de dados de exemplo |
| `npm run db:studio` | Prisma Studio |
| `npm test` | Testes (Vitest) |

## Autenticacao

Conta unica administrativa temporaria, isolada em `src/lib/auth.ts`:

- Usuario/senha comparados contra `AUTH_USERNAME` / `AUTH_PASSWORD_HASH` (bcryptjs).
- Sessao em cookie httpOnly assinado (`kronos_session`, iron-session) com TTL de 8h.
- `src/middleware.ts` protege `/admin/**` e `/api/**` (exceto `POST /api/auth/login`); sem sessao, APIs recebem 401 padronizado e paginas admin sao redirecionadas para `/login`.
- Falha de login retorna mensagem generica "Credenciais invalidas"; senha nunca e logada.
- Para trocar por sistema real de usuarios futuramente, substitua apenas `src/lib/auth.ts` + o schema de `User`.

## Contrato de API

Envelope unico de erro: `{ "error": { "code": "VALIDATION_ERROR|CONFLICT|AUTH_ERROR|SYSTEM_ERROR", "message": "...", "details": {} } }` (HTTP 400/409/401/500; nunca vaza stack).

| Metodo & Rota | Descricao |
|---|---|
| `POST /api/auth/login` | `{username,password}` → cookie httpOnly |
| `POST /api/auth/logout` | Encerra sessao |
| `GET /api/auth/me` | `{authenticated,username}` |
| `GET/POST /api/courses`, `PATCH/DELETE /api/courses/[id]` | CRUD cursos |
| `GET(?courseId=)/POST /api/class-groups`, `PATCH/DELETE /api/class-groups/[id]` | CRUD turmas |
| `GET /api/periods`, `PATCH/DELETE /api/periods/[id]` | Periodos (lessonsCount configuravel) |
| `GET(?courseId=)/POST /api/subjects`, `PATCH/DELETE /api/subjects/[id]` | CRUD disciplinas |
| `GET/POST /api/teachers`, `PATCH/DELETE /api/teachers/[id]` | CRUD docentes |
| `GET/PUT /api/teachers/[id]/availability` | PUT = grade completa (bulk replace) |
| `POST /api/schedules/generate` | Roda a engine real (`src/lib/scheduler`) sobre o contexto do banco; `ok=true` persiste Schedule DRAFT + entries e retorna 201 com `{ok,scheduleId,entries,conflicts,stats}`; `ok=false` retorna 200 com o GenerateResult (conflitos detalhados) SEM persistir nada |
| `GET/POST /api/schedules`, `GET/PATCH/DELETE /api/schedules/[id]` | Listar/criar/abrir/status/arquivar. POST com `sourceScheduleId` cria nova VERSAO (`version = origem.version + 1`), copia entradas da origem (ou usa `entries` recebidas) e deixa a versao anterior intacta e recuperavel |
| `GET /api/schedules/preview-context` | Retorna o `GenerationContext` montado do banco (mesmo builder do generate) |
| `PATCH /api/schedules/[id]/entries/[entryId]` | Move entrada `{dayOfWeek,lessonNumber}`; valida via `validateMove` da engine contra o contexto completo; invalido → 409 + conflitos detalhados |

Notas de comportamento:

- Delecoes com registros vinculados retornam `409 CONFLICT` (nunca destroem dados silenciosamente).
- Versionamento: cada salvamento de nova versao cria um novo registro de Schedule (v+1); versoes anteriores permanecem listaveis e recuperaveis pelos proprios endpoints — nunca ha destruicao silenciosa. (Versionamento completo com diff esta fora do escopo atual.)
- Escolha de contrato do generate: resultado com `ok=false` NAO e erro de requisicao — a engine completou e aponta conflitos/acoes no tipo `GenerateResult`; por isso retorna 200 com o resultado tipado em vez de envelope de erro, e nao persiste horario parcial.
- O movimento de entradas passa pela engine (`validateMove`): professor duplicado no slot, turma duplicada, docente sem disponibilidade (ausencia de registro = INDISPONIVEL), limite de aulas do periodo e vinculos disciplina/turma/docente.
- `POST /api/export/pdf` sera implementada pelo modulo de PDF.

## Estrutura relevante

```
prisma/schema.prisma        modelo de dados (contrato SPEC secao 5)
scripts/seed.ts             seed opcional de dados de exemplo
src/middleware.ts           protecao de rotas
src/lib/db.ts               cliente Prisma singleton
src/lib/session.ts          iron-session
src/lib/auth.ts             autenticacao (isolada p/ troca futura)
src/lib/errors.ts           ApiError + envelope unico
src/lib/api-helpers.ts      helpers de rota (jsonOk/handleApiError/parseJsonBody)
src/lib/validation.ts       schemas Zod de toda entrada
src/lib/kronos/types.ts     tipos compartilhados do time (SPEC secao 6)
src/app/api/**              rotas da API
```
