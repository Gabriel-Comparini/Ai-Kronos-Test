# SPEC KRONOS — Sistema de Horarios ETEC Bento Quirino

> Fonte unica de verdade do time. Executores LEEM esta spec; nao a alteram.
> Documento-fonte complementar e autoritativo: nota `Todo-Maestro` (requisitos completos) e `MaestroDesign` (design system).
> Qualquer duvida de contrato -> registrar em `bloqueios-e-perguntas` e fazer `maestri ask "Maestro"`.

---

## 1. CONTEXTO E PROBLEMA

A ETEC Bento Quirino monta seus horarios manualmente: multiplos cursos, 3 periodos, 6 aulas por periodo, dezenas de docentes com disponibilidades distintas. O processo e lento e propenso a conflitos (professor em duas salas ao mesmo tempo, turma sem aula, disciplina sem cumprir carga).

## 2. OBJETIVO

Aplicacao web administrativa que permite cadastrar o modelo academico, configurar disponibilidade docente, gerar horarios automaticamente respeitando restricoes, visualiza-los por turma/docente/periodo, ajusta-los manualmente com validacao, salva-los e exporta-los em PDF. Inclui landing page publica e login unico administrativo.

## 3. STACK FIXADA (decisao do usuario + Maestro)

- Next.js 15 (App Router, Node runtime nas API routes) + TypeScript strict
- Tailwind CSS v4 (tokens do MaestroDesign via @theme — bloco pronto na nota)
- Prisma ORM + SQLite (DATABASE_URL="file:./dev.db")
- bcryptjs para hash de senha (evita modulo nativo no Windows)
- iron-session para sessao em cookie httpOnly assinado
- Zod para validacao de entrada
- Vitest para testes
- Sugestoes (executor confirma via Context7 antes de instalar): @dnd-kit/core (drag-and-drop), @react-pdf/renderer (PDF server-side; fallback aceitavel: pdfkit)
- Fontes: Inter Variable + JetBrains Mono (substitutos do par Linear) via next/font/google
- Idioma da UI: pt-BR

Regra: qualquer duvida de API/configuracao dessas libs -> consultar Context7, nao inventar.

## 4. ESCOPO

### IN
Landing page publica; login (conta unica); dashboard; CRUD de cursos/turmas/periodos/disciplinas/docentes; grade de disponibilidade docente editavel em massa; gerador automatico; visualizacao por turma, docente e periodo; ajuste manual drag-and-drop validado; camada de conflitos acionavel; persistencia de horarios; PDF (curso/turma, periodo, geral, docente); seed opcional; README; .env.example.

### OUT (nao implementar agora)
Multiusuario/perfis; versionamento completo com diff; notificacoes; importacao/exportacao planilhas; preferencias avancadas de geracao alem do hook minimo; publicacao externa; integracoes externas.

## 5. MODELO DE DADOS (Prisma — contrato fechado)

ATENCAO: SQLite NAO suporta enum do Prisma. Usar campos String + union types TS em src/lib/kronos/types.ts + validacao Zod. Valores fixados abaixo.

```
User            id, username @unique, passwordHash, createdAt
Course          id, name, code @unique, classGroups[], subjects[], createdAt
ClassGroup      id, name, courseId->Course (Cascade), entries[]
Period          id, number Int @unique (1..3 inicialmente), name, lessonsCount Int @default(6)
Teacher         id, name, email?, availability[], subjects[], entries[], createdAt
Subject         id, name, code, courseId->Course, weeklyLessons Int (>0),
                teacherId->Teacher?, entries[]   @@unique([courseId, code])
TeacherAvailability  id, teacherId->Teacher (Cascade), dayOfWeek Int, lessonNumber Int,
                status String ("AVAILABLE"|"UNAVAILABLE"|"BUSY"|"RESTRICTED"), note?
                @@unique([teacherId, dayOfWeek, lessonNumber])
Schedule        id, name, status String ("DRAFT"|"ACTIVE"|"ARCHIVED") default DRAFT,
                version Int @default(1), entries[], createdAt, updatedAt @updatedAt
ScheduleEntry   id, scheduleId->Schedule (Cascade), classGroupId->ClassGroup,
                subjectId->Subject, teacherId->Teacher, periodId->Period,
                dayOfWeek Int, lessonNumber Int
                @@unique([scheduleId, classGroupId, dayOfWeek, lessonNumber])
                @@index([scheduleId, teacherId, dayOfWeek, lessonNumber])
SchedulePreference  id, type String, payload String (JSON), enabled Bool @default(true)
```

Convencoes de valor: dayOfWeek: 1=Segunda ... 6=Sabado. lessonNumber: 1..lessonsCount do periodo.

## 6. TIPOS COMPARTILHADOS — src/lib/kronos/types.ts (dono: Axiom)

Todo o time importa tipos daqui. Contrato minimo:

```ts
type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6;
type AvailabilityStatus = "AVAILABLE" | "UNAVAILABLE" | "BUSY" | "RESTRICTED";
type ScheduleStatus = "DRAFT" | "ACTIVE" | "ARCHIVED";
type ConflictKind =
  | "TEACHER_DOUBLE_BOOKED" | "GROUP_DOUBLE_BOOKED" | "TEACHER_UNAVAILABLE"
  | "SUBJECT_INCOMPLETE" | "LOAD_MISMATCH" | "PERIOD_VIOLATION";

interface SlotRef { dayOfWeek: DayOfWeek; lessonNumber: number }

interface ConflictItem {
  kind: ConflictKind;
  message: string;            // pt-BR, acionavel
  entityIds: string[];        // ids de teacher/classGroup/subject envolvidos
  slot?: SlotRef;
  suggestion?: string;
}

interface ScheduleEntryDTO {
  id: string; scheduleId?: string;
  courseId: string; classGroupId: string; periodId: string;
  subjectId: string; subjectName: string;
  teacherId: string; teacherName: string;
  dayOfWeek: DayOfWeek; lessonNumber: number;
}

interface GenerationContext {
  periods: { id: string; number: number; lessonsCount: number }[];
  courses: { id: string; name: string; code: string }[];
  classGroups: { id: string; name: string; courseId: string }[];
  subjects: { id: string; name: string; code: string; courseId: string;
              weeklyLessons: number; teacherId: string | null }[];
  teachers: { id: string; name: string }[];
  availability: Record<string, Record<string, AvailabilityStatus>>;
  // chave: `${teacherId}|${dayOfWeek}-${lessonNumber}` -> status
}

interface GenerateResult {
  ok: boolean;
  entries: ScheduleEntryDTO[];     // parcial se ok=false
  conflicts: ConflictItem[];       // pre-checagem + pos-validacao
  stats: { placed: number; required: number; teachersUsed: number };
}
```

## 7. ENGINE DE HORARIOS — src/lib/scheduler/** (dono: Cogwork)

Modulo PURO (sem Prisma, sem HTTP): recebe GenerationContext, devolve alocacoes/conflitos.

API exportada:
```ts
generate(context: GenerationContext): GenerateResult;
validateSchedule(entries: ScheduleEntryDTO[], context: GenerationContext): ConflictItem[];
validateMove(entries: ScheduleEntryDTO[], entryId: string, target: SlotRef,
             context: GenerationContext): { ok: boolean; conflicts: ConflictItem[] };
```

Restricoes obrigatorias (hard): professor nao duplicado no mesmo slot; turma nao duplicada no mesmo slot; disciplina cumpre weeklyLessons; professor so alocado em status AVAILABLE (ausencia de registro = indisponivel por padrao); respeitar periodos/aulas configuradas; vinculo disciplina<->turma<->docente.
Estrategia sugerida: backtracking deterministico com heuristica de grau + reparo; escala escolar e pequena. Testes unitarios Vitest cobrindo: geracao valida, professor duplicado, turma duplicada, professor indisponivel, carga incompleta, movimentacao valida/invalida.

## 8. CONTRATO DE API (App Router, todas sob cookie de sessao exceto auth/landing)

Envelope de erro unico:
```json
{ "error": { "code": "VALIDATION_ERROR|CONFLICT|AUTH_ERROR|SYSTEM_ERROR", "message": "...pt-BR...", "details": {} } }
```
HTTP: VALIDATION_ERROR->400, CONFLICT->409, AUTH_ERROR->401, SYSTEM_ERROR->500. Nunca vazar stack/erro bruto.

| Metodo & Rota | Descricao |
|---|---|
| POST /api/auth/login | {username,password} -> cookie httpOnly kronos_session. Falha generica "Credenciais invalidas". Log sem senha. |
| POST /api/auth/logout ; GET /api/auth/me | encerrar sessao / {authenticated,username} |
| GET/POST /api/courses ; PATCH/DELETE /api/courses/[id] | CRUD cursos |
| GET(?courseId=)/POST /api/class-groups ; PATCH/DELETE /api/class-groups/[id] | CRUD turmas |
| GET /api/periods ; PATCH/DELETE /api/periods/[id] | periodos (lessonsCount configuravel) |
| GET(?courseId=)/POST /api/subjects ; PATCH/DELETE /api/subjects/[id] | CRUD disciplinas |
| GET/POST /api/teachers ; PATCH/DELETE /api/teachers/[id] | CRUD docentes |
| GET/PUT /api/teachers/[id]/availability | PUT recebe grade completa (bulk replace) |
| POST /api/schedules/generate | roda engine real -> GenerateResult |
| GET/POST /api/schedules ; GET/PATCH/DELETE /api/schedules/[id] | listar/salvar/abrir/status/arquivar. Salvar nova versao incrementa version e mantem recuperacao (nunca destruir silenciosamente). |
| PATCH /api/schedules/[id]/entries/[entryId] | {dayOfWeek,lessonNumber} -> valida via validateMove; invalido -> 409 + conflitos detalhados |
| POST /api/export/pdf | {scheduleId, scope:"course"|"period"|"teacher"|"full", targetId?} -> stream application/pdf |

Middleware protege /admin/** e todas as rotas /api/** exceto /api/auth/login (e /api/export/pdf TAMBEM protegida). Sem sessao -> 401 padronizado (paginas admin redirecionam para /login).

## 9. SEGURANCA E CONFIGURACAO (obrigatorio)

.env.example (sem valores reais): DATABASE_URL, AUTH_USERNAME, AUTH_PASSWORD_HASH (bcrypt cost >=10), SESSION_SECRET (>=32 chars), NODE_ENV, PORT. .env no .gitignore. Senha JAMAIS hardcoded/logada/exposta client-side. Arquitetura de auth isolada em src/lib/auth.ts para troca futura por sistema real de usuarios. Gerar um .env local funcional (hash real gerado por voce + SESSION_SECRET aleatorio) para os gates passarem — fora do git.

## 10. SEED (opcional, npm run db:seed)

1 curso exemplo ("Informatica"/INF), 3 periodos (6 aulas cada), ~6 disciplinas vinculadas, 3 docentes com disponibilidade parcial suficiente para gerar horario valido sem conflito impossivel, 2 turmas. Identificado como dado de exemplo, facil de limpar. NAO cria User (usuario vem do env).

## 11. FRONTEND — DIRECAO VISUAL (dono: Vesper)

Skill impeccable OBRIGATORIA em toda construcao/refinamento. Tokens exatos no MaestroDesign (bloco Tailwind v4 @theme pronto para copiar): canvas #08090a, cards #0f1011, hairline #23252a, texto #ffffff/#d0d6e0/#8a8f98, accent unico acid-lime #e4f222 (so acao primaria por view), Inter weights <=590, tracking -0.022em >=48px, radius 6/12px/pill, bordas hairline em vez de sombras, gaps 8/12/24/96. NAO criar design system concorrente. Grade de horarios e o elemento central; conflitos imediatamente percepteiveis (coral-red como wash de destaque, nao cor de status crua); estados loading/vazio/erro em todas as telas; responsivo desktop->mobile sem quebras; acessibilidade (teclado, labels, foco visivel, contraste). UI pt-BR.

Telas: / landing | /login | /admin dashboard | /admin/cursos | /admin/turmas | /admin/periodos | /admin/disciplinas | /admin/docentes | /admin/docentes/[id]/disponibilidade (grade dia x aula com edicao em massa) | /admin/horarios (lista salvos) | /admin/horarios/[id] (visualizacao turma/docente/periodo + modo ajuste drag-drop com feedback de conflito) | /admin/gerar (fluxo: validar->conflitos->gerar->resultado->salvar->PDF).

## 12. PDF — src/lib/pdf/** + /api/export/pdf (dono: Papyrus)

Documento tabular impressao-friendly (Dia x Aula), legivel A4 paisagem para grades, cabecalho com nome do curso/turma/docente/periodo e data de emissao, paginacao. 4 escopos do contrato secao 8. Nao e screenshot da UI. Nao travar a UI (botao com loading).

## 13. MAPA DE OWNERSHIP (fronteira de arquivos)

| Agente | POSSUI (exclusivo) | NUNCA TOCAR |
|---|---|---|
| Axiom | package.json, tsconfig, next.config, postcss/tailwind configs (scaffold), .gitignore, .env.example, prisma/**, scripts/**, src/lib/{db,auth,session,api-helpers,errors,validation,kronos/types}.ts, src/app/api/** (exceto api/export/pdf), middleware.ts, README.md, git init/commits locais | src/app/(paginas UI), src/components, src/styles, src/lib/scheduler, src/lib/pdf |
| Cogwork | src/lib/scheduler/** (+ *.test.ts co-localizados) | tudo fora de src/lib/scheduler; importa apenas de src/lib/kronos/types.ts |
| Vesper | src/app/layout.tsx, src/app/page.tsx, src/app/login/**, src/app/admin/**, src/components/**, src/styles/globals.css, public/** | src/app/api/**, src/lib/**, prisma/**, configs raiz |
| Papyrus | src/lib/pdf/**, src/app/api/export/pdf/route.ts | demais rotas api, UI, scheduler |
| Sentinel | tests/** (integracao/e2e), execucao de gates; correcoes pontuais SOMENTE na fase exclusiva dele, logando cada arquivo tocado em tasks-sentinel | codigo de producao durante ondas 1-3 |

Arquivo compartilhado somente-leitura: src/lib/kronos/types.ts (so Axiom escreve).
Root layout/globals: Axiom cria scaffold placeholder minimo na Onda 1; ownership transfere a Vesper na Onda 2.

## 14. ONDAS

- Onda 1 — Fundacao (Axiom sozinho): git init; scaffold Next15+TS+Tailwind4+Prisma+SQLite; schema secao 5 + migrate; types secao 6; auth+middleware+envelope de erro; TODAS as APIs CRUD (secao 8, generate pode lancar 501 temporario); Zod; seed secao 10; .env.example; gate local: build passa, migrate roda, seed popula, login funciona.
- Onda 2 — Paralela: Cogwork engine+testes | Vesper frontend completo (impeccable, dados mockados onde API ainda nao integrada) | Papyrus PDF 4 escopos (le DTOs).
- Onda 3 — Integracao: Axiom pluga engine real em generate/save/move | Vesper conecta UI as APIs reais (drag-drop validando, estados reais) | Sentinel escreve suite de integracao do fluxo completo.
- Onda 4 — QA final (Sentinel exclusivo): gates build/lint/test; fluxo login->configurar->gerar->ajustar->salvar->exportar; correcoes pontuais logadas; relatorio de aceite secao 25 do Todo-Maestro.

## 15. CRITERIOS DE ACEITE (resumo executavel)

Lista completa secoes 25+37 do Todo-Maestro. Destaque verificavel: build/lint/testes passam; fluxo completo funciona; PDF baixa nos 4 escopos; credenciais so via env; seed opcional funcional; erros seguem envelope unico; README permite rodar do zero; visual conforme MaestroDesign validado com impeccable.

## 16. DECISOES JA TOMADAS (nao reabrir)

Stack Next.js 15 fullstack + SQLite (usuario); bcryptjs/iron-session/Zod/Vitest (Maestro); dayOfWeek 1-6 Seg-Sab; ausencia de registro de disponibilidade = INDISPONIVEL; UI pt-BR; git local sem remote; sugestoes @dnd-kit/core e @react-pdf/renderer a confirmar via Context7 pelo executor responsavel.
Alternativas rejeitadas: Postgres (peso desnecessario p/ uso local da escola); argon2 nativo (problemas de build Windows); Auth.js (overkill p/ conta unica); Playwright nesta fase (custo de setup vs. valor).
