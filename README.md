# KRONOS — Sistema de Horários da ETEC Bento Quirino

## Nome do projeto

**KRONOS — Sistema de Gestão e Geração Automática de Horários Escolares (ETEC Bento Quirino)**

---

## Integrantes

- **Fabrício de Araujo Krull** — RM: `20240194`
- **Gabriel de Carvalho Comparini** — RM: `20240147`

*(Turma do 3º ano de Análise e Desenvolvimento de Sistemas — ETEC Bento Quirino)*

---

## Descrição do projeto

O projeto **KRONOS** (Kronos-043) foi desenvolvido para solucionar os problemas enfrentados na organização dos horários de aula do colégio técnico **ETEC Bento Quirino**.

Antes da solução, a montagem manual das grades curriculares entre múltiplos cursos, turmas, períodos (Matutino, Vespertino e Noturno) e dezenas de professores gerava prejuízos diretos tanto para alunos quanto para docentes. Entre os principais problemas relatados estavam:

- Conflitos em que o mesmo professor era alocado em duas turmas simultaneamente (ou em desacordo com sua disponibilidade em outras escolas/compromissos);
- Divisão fragmentada das aulas de uma mesma disciplina, obrigando docentes a permanecerem várias janelas vagas entre aulas;
- Risco de turmas ficarem sem aula ou disciplinas não cumprirem a carga horária semanal prevista;
- Retrabalho lento e suscetível a erros humanos a cada alteração semestral.

O **KRONOS** centraliza todo o processo em uma aplicação web administrativa monolítica: permite cadastrar cursos, turmas vinculadas a períodos, disciplinas e docentes, registrar a disponibilidade semanal de cada professor em grade interativa, validar impedimentos antes da geração, gerar automaticamente uma grade livre de conflitos, ajustar aulas manualmente com validação em tempo real, versionar horários salvos e exportar grades em PDF prontas para impressão.

---

## Objetivos

- **Automatizar a geração de horários escolares** respeitando integralmente restrições rígidas: disponibilidade de cada docente (ausência de registro conta como indisponível), não duplicação de professor ou turma no mesmo horário, limites de aulas de cada período e cumprimento exato da carga horária semanal das disciplinas.
- **Eliminar choques de horário e reduzir janelas ociosas**, espalhando as aulas pela semana de forma equilibrada e evitando deslocamentos ou esperas desnecessárias para docentes e alunos.
- **Oferecer revisão assistida e acionável**, exibindo conflitos com causa, entidades envolvidas e sugestão de correção sempre que uma alocação ou movimentação manual não puder ser feita.
- **Garantir histórico e rastreabilidade** por meio de versionamento de horários (`v1`, `v2`, ... com status `Rascunho`, `Ativo` e `Arquivado`), sem sobrescrever versões anteriores.
- **Facilitar a distribuição institucional** com exportação de PDFs tabulares em formato A4 paisagem por grade completa, curso/turma, período ou docente.

---

## Metodologia

O desenvolvimento seguiu uma abordagem iterativa orientada por especificação técnica única ([`docs/SPEC-KRONOS.md`](docs/SPEC-KRONOS.md)), dividida em etapas claras:

1. **Levantamento de requisitos e modelagem de domínio:** Mapeamento das restrições reais da ETEC Bento Quirino (cursos, turmas por período, cargas semanais, disponibilidade docente em 4 estados e escopos de impressão) e definição do esquema relacional no Prisma (`User`, `Course`, `ClassGroup`, `Period`, `Teacher`, `TeacherAvailability`, `Subject`, `Schedule` e `ScheduleEntry`).
2. **Construção da fundação fullstack e segurança:** Estruturação do monólito em Next.js 15 (App Router) com rotas de API padronizadas, validação de entrada com Zod, autenticação administrativa por hash `bcryptjs` e sessão em cookie `httpOnly` assinado (`iron-session`), além de proteção de rotas via `middleware.ts`.
3. **Desenvolvimento da engine pura de horários:** Implementação do módulo isolado em `src/lib/scheduler` (`generate`, `validateSchedule` e `validateMove`) sem acoplamento a banco ou HTTP, permitindo validação unitária rigorosa das regras de negócio.
4. **Interface administrativa e exportação em PDF:** Construção das páginas de painel, CRUDs, grade de pintura em massa para disponibilidade docente, visualizador/editor por turma, docente e período, e geração de PDFs server-side com `@react-pdf/renderer`.
5. **Testes automatizados e adaptação para nuvem:** Criação de testes unitários e de integração com Vitest, migração do banco local SQLite para PostgreSQL gerenciado no Supabase e ajuste de build/bundling (`outputFileTracingIncludes` para fontes padrão do `pdfkit` e scripts Prisma) para operação completa na Vercel.

---

## Tecnologias utilizadas

### Banco de Dados

- **PostgreSQL (Supabase):** Banco de dados relacional utilizado em produção para persistência de todo o modelo acadêmico, disponibilidades docentes, versões de horários e alocações (`ScheduleEntry`), com chaves estrangeiras, índices compostos por slot (`scheduleId`, `teacherId`, `dayOfWeek`, `lessonNumber`) e restrições de unicidade para impedir colisões em nível de banco.
- **Prisma ORM (`@prisma/client` / `prisma`):** Camada de acesso a dados tipada em TypeScript com migrações versionadas em [`prisma/migrations`](prisma/migrations) e suporte a conexões serverless na Vercel via `DATABASE_URL` (transaction pooler / PgBouncer, porta `6543`) e `DIRECT_URL` (session pooler, porta `5432`, para migrações).

### Inteligência Artificial (IA) e Automação

- **Orquestração multiagente com IA generativa (Maestri + LLMs):** Durante o desenvolvimento do projeto, foram utilizadas ferramentas de Inteligência Artificial e orquestração multiagente (conforme especificado em [`docs/SPEC-KRONOS.md`](docs/SPEC-KRONOS.md)), dividindo responsabilidades entre arquitetura/APIs, engine de alocação, interface visual, geração de PDF e suíte de QA/testes automatizados, com consulta técnica à documentação de bibliotecas via servidor MCP Context7.
- **Motor determinístico de satisfação de restrições (núcleo em produção):** No tempo de execução da aplicação, o KRONOS utiliza um algoritmo próprio determinístico em TypeScript (`src/lib/scheduler/generator.ts`) baseado em **backtracking cronológico com heurística de grau (disciplinas de maior carga primeiro), espalhamento semanal e reparo de conflitos**. Essa escolha garante que as grades geradas sejam 100% reprodutíveis, rápidas e estritamente auditáveis contra todas as regras da escola, sem risco de inconsistências probabilísticas.

### Stack da Aplicação (Monólito Web)

- **Framework Fullstack:** Next.js 15 (App Router, Server & Client Components, API Routes em runtime Node.js) + React 19 + TypeScript (`strict`).
- **Estilização:** Tailwind CSS v4 com tokens visuais dark-first e tipografia `Inter` + `JetBrains Mono`.
- **Segurança e Validação:** `bcryptjs` (hash de senha), `iron-session` (sessão criptografada em cookie `httpOnly` `kronos_session`), `zod` (validação de payloads e envelopes de erro padronizados).
- **Exportação PDF:** `@react-pdf/renderer` (renderização tabular A4 paisagem server-side).
- **Testes:** Vitest (testes unitários em `src/**/*.test.ts` e integração end-to-end em `tests/api/**`).

---

## Arquitetura do Monólito

Todo o projeto roda em uma única aplicação Next.js implantável diretamente na Vercel:

```text
prisma/
  schema.prisma                 Modelo relacional PostgreSQL (Supabase)
  migrations/                   Migrações SQL versionadas
scripts/
  seed.ts                       Seed opcional de dados de exemplo
src/
  middleware.ts                 Proteção de /admin/** e /api/** (exceto /api/auth/login)
  app/
    page.tsx                    Landing page pública
    login/page.tsx              Tela de login administrativo
    admin/**                    Painel administrativo (cursos, turmas, períodos, disciplinas, docentes, gerar, horários)
    api/**                      Backend REST integrado (CRUDs, auth, geração, ajuste, exportação PDF)
  components/kronos/            Componentes de UI, grades interativas e cliente HTTP
  lib/
    auth.ts / session.ts        Autenticação isolada e sessão iron-session
    db.ts                       Singleton PrismaClient
    errors.ts / api-helpers.ts  Envelope único de erros e parsers
    validation.ts               Schemas Zod
    scheduler/                  Engine pura (generate, validateSchedule, validateMove)
    pdf/                        Montagem tabular e renderização @react-pdf/renderer
```

---

## Deploy na Vercel

O projeto é um monólito Next.js + Prisma pronto para deploy completo na Vercel com banco PostgreSQL no Supabase (ou Neon/Vercel Postgres):

1. **Banco de dados PostgreSQL:**
   Configure `DATABASE_URL` (pooler porta `6543`, `?pgbouncer=true`) e `DIRECT_URL` (porta `5432`).
   Aplique o schema no banco antes do primeiro uso:
   ```bash
   npx prisma migrate deploy
   ```
   *(Opcional) Para popular dados de exemplo iniciais:*
   ```bash
   npm run db:seed
   ```
2. **Variáveis de ambiente na Vercel (`Project Settings → Environment Variables`):**
   - `DATABASE_URL` — URL PostgreSQL (transaction pooler)
   - `DIRECT_URL` — URL PostgreSQL direta (session pooler)
   - `AUTH_USERNAME` — usuário administrativo para login (ex.: `admin`)
   - `AUTH_PASSWORD_HASH` — hash bcrypt da senha de acesso (gerado com `bcryptjs`, cost 10)
   - `SESSION_SECRET` — string aleatória com pelo menos 32 caracteres
3. **Build na Vercel:**
   O script `postinstall` executa `prisma generate` e o build (`npm run build`) executa `prisma generate && next build`. Em `next.config.ts`, `outputFileTracingIncludes` inclui `./node_modules/pdfkit/js/standard-fonts/**/*` para que a rota `/api/export/pdf` funcione corretamente em funções serverless.

---

## Rodando localmente do zero

1. **Requisitos:** Node.js 20+ e npm.
2. **Instalar dependências:**
   ```bash
   npm install
   ```
3. **Configurar ambiente:** copie `.env.example` para `.env` e preencha:
   ```env
   DATABASE_URL="postgresql://postgres.<SEU_PROJETO_SUPABASE>:<SUA_SENHA>@aws-0-us-west-2.pooler.supabase.com:6543/postgres?pgbouncer=true"
   DIRECT_URL="postgresql://postgres.<SEU_PROJETO_SUPABASE>:<SUA_SENHA>@aws-0-us-west-2.pooler.supabase.com:5432/postgres"
   AUTH_USERNAME=admin
   AUTH_PASSWORD_HASH=\$2b\$10\$...60.caracteres.com.cifrao.escapado...
   SESSION_SECRET=<segredo_aleatorio_com_pelo_menos_32_caracteres>
   NODE_ENV=development
   PORT=3000
   ```
   Gere o hash bcrypt da sua senha:
   ```bash
   node -e "console.log(require('bcryptjs').hashSync('suaSenhaForte', 10))"
   ```
   **Nota sobre `.env` local vs. Vercel:** localmente o Next.js expande `$VAR` via `dotenv-expand`, então no arquivo `.env` escape cada `$` como `\$` (sem aspas). Na Vercel Dashboard, cole o hash normal (`$2b$10$...`) — o código em `src/lib/auth.ts` normaliza ambos os formatos automaticamente.

   Gere um segredo de sessão aleatório:
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
4. **Aplicar migrações no banco:**
   ```bash
   npm run db:deploy
   ```
5. **(Opcional) Popular dados de exemplo:**
   ```bash
   npm run db:seed
   ```
6. **Iniciar em desenvolvimento ou produção:**
   ```bash
   npm run dev
   # ou
   npm run build && npm start
   ```

---

## Scripts

| Script | Descrição |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | `prisma generate` + build de produção |
| `npm start` | Servidor de produção |
| `npm run db:migrate` | Migrações Prisma em desenvolvimento |
| `npm run db:deploy` | Aplica migrações Prisma em produção |
| `npm run db:push` | Sincroniza schema Prisma diretamente no banco |
| `npm run db:seed` | Seed de dados de exemplo |
| `npm run db:studio` | Prisma Studio |
| `npm test` | Testes unitários (Vitest) |
| `npm run test:integration` | Testes de integração de API (`tests/api/**`) |

---

## Autenticação

Conta única administrativa configurada via variáveis de ambiente e isolada em `src/lib/auth.ts`:

- Usuário e senha validados contra `AUTH_USERNAME` e `AUTH_PASSWORD_HASH` (`bcryptjs`, comparação em tempo constante).
- Sessão criptografada em cookie `httpOnly` (`kronos_session`, `iron-session`) com TTL de 8 horas.
- `src/middleware.ts` protege `/admin/**` (redireciona para `/login`) e `/api/**` exceto `POST /api/auth/login` (retorna `401 AUTH_ERROR`).
- Credenciais nunca são armazenadas em texto puro nem expostas no código ou no cliente.

---

## Contrato de API

Envelope único de erro:
`{ "error": { "code": "VALIDATION_ERROR|CONFLICT|AUTH_ERROR|SYSTEM_ERROR", "message": "...", "details": {} } }`

| Método & Rota | Descrição |
|---|---|
| `POST /api/auth/login` | Autentica `{ username, password }` e grava cookie `kronos_session` |
| `POST /api/auth/logout` | Encerra a sessão |
| `GET /api/auth/me` | Retorna `{ authenticated, username }` |
| `GET/POST /api/courses`, `GET/PATCH/DELETE /api/courses/[id]` | CRUD de cursos |
| `GET(?courseId=)/POST /api/class-groups`, `GET/PATCH/DELETE /api/class-groups/[id]` | CRUD de turmas vinculadas a curso e período |
| `GET/POST /api/periods`, `GET/PATCH/DELETE /api/periods/[id]` | CRUD de períodos (`number`, `name`, `lessonsCount`) |
| `GET(?courseId=)/POST /api/subjects`, `GET/PATCH/DELETE /api/subjects/[id]` | CRUD de disciplinas |
| `GET/POST /api/teachers`, `GET/PATCH/DELETE /api/teachers/[id]` | CRUD de docentes |
| `GET/PUT /api/teachers/[id]/availability` | Substituição em massa da grade semanal do docente |
| `GET /api/schedules/preview-context` | Monta e retorna o `GenerationContext` atual do banco |
| `POST /api/schedules/generate` | Executa `src/lib/scheduler` e persiste `Schedule` DRAFT v1 se `ok=true` |
| `GET/POST /api/schedules`, `GET/PATCH/DELETE /api/schedules/[id]` | Lista, clona versões (`sourceScheduleId`), altera status e exclui horários |
| `PATCH /api/schedules/[id]/entries/[entryId]` | Move aula `{ dayOfWeek, lessonNumber }` validando via `validateMove` (`409` em conflito) |
| `POST /api/export/pdf` | Gera stream `application/pdf` nos escopos `full`, `course`, `period` ou `teacher` |
