# Especificação — App Baluarte (Programação de App)

> **Atenção:** as seções iniciais são da entrega anterior (Treinamento e redefinição de senha não estão mais no app). O contrato da AT2-N2 está na seção "AT2 — Contrato do Colaborador", no fim.

App mobile em **React Native + Expo + TypeScript** com as mesmas telas pedidas pelo professor (Login, Home, Detalhes, Agendar com troca de estado da categoria), no **tema e com os dados do Baluarte** — módulo de **phishing simulado** da plataforma de cibersegurança do TCC. O professor aprovou o uso do Baluarte.

Correspondência com o GamePlay: categorias → **modelos de e-mail**; partidas agendadas → **campanhas**; Detalhes do servidor → **Detalhes da campanha**; jogadores → **destinatários**; Disponível/Ocupado → **etapas** (Reportou, Clicou…); Agendar partida → **Nova campanha**; servidor → **grupo-alvo**; descrição → **destinatários**.

> O professor vai perguntar sobre **estrutura de código das telas, componentes e estilização**. Componentes pequenos e reutilizáveis, estilos isolados por componente (`styles.ts`), tema com tokens centralizados e nomes claros são requisitos.

## Fontes de verdade
- Figma: `https://www.figma.com/design/4Y3dexVBOGUzJjjvTWT4ZI` (arquivo "Baluarte — Protótipo App"), 16 telas + componentes.
- Capturas de referência (375×812): `docs/referencias/*.png` — **abra e compare**.
- Ícone, ícone adaptativo, splash e favicon do app (gerados da marca no Figma): `assets/` (icon.png 1024, adaptive-icon.png 1024, splash-icon.png 512, favicon.png 196) — use no `app.json` (splash com fundo `#0B1220`).
- Código web do produto (para copiar textos, regras e cores): repositório do produto ([Leonardolraf/Baluarte](https://github.com/Leonardolraf/Baluarte)), pasta `baluarte-frontend/` — `DESIGN.md`, `tailwind.config.cjs`, `src/lib/severity.ts` (rótulos e classes de status/etapa/modelo), `src/mocks/data.ts` (campanhas e treinamentos), `src/pages/Campaigns/*`, `src/pages/Auth/*`, `src/pages/Training/TrainingPage.tsx`, `src/components/Brand/BaluarteMark.tsx`. **Somente leitura** — não altere nada lá.

## Stack e restrições
- Projeto criado com `npx create-expo-app@latest baluarte --template blank-typescript` (SDK mais recente, hoje 57). Dependências **sempre com `npx expo install`**.
- Navegação: `@react-navigation/native` + `@react-navigation/native-stack` (+ `react-native-screens`, `react-native-safe-area-context`).
- `react-native-svg` + `lucide-react-native` (ícones: AlarmClock, Briefcase, Gift, Plus, Calendar, ArrowLeft, Eye, EyeOff, Users, ChevronRight, X, GraduationCap, CircleCheck/CheckCircle2, Info, Mail, Check), `expo-font` + `@expo-google-fonts/archivo` (500, 700, 800), `@expo-google-fonts/ibm-plex-sans` (400, 500, 600), `@expo-google-fonts/ibm-plex-mono` (400), `expo-splash-screen`, `expo-status-bar`, `expo-linear-gradient`.
- Web: `react-dom`, `react-native-web`, `@expo/metro-runtime`. Tem que rodar no **Expo Go** e no **web**.
- **Sem segredos no código**: nenhuma senha fixa. Autenticação **simulada** (ver Login). **Não usar git.**

## Estrutura de pastas (obrigatória)
```
baluarte/
  App.tsx, app.json (nome "Baluarte", slug "baluarte", userInterfaceStyle dark, backgroundColor #0B1220)
  src/
    theme/ (colors.ts, typography.ts, spacing.ts, index.ts)   # tokens do DESIGN.md
    components/<Nome>/index.tsx + styles.ts
    screens/<Nome>/index.tsx + styles.ts
    routes/ (auth.routes.tsx, app.routes.tsx, index.tsx)
    store/ ou contexts/ (auth, campaigns, trainings, toast)
    data/ (users.ts, campaigns.ts, trainings.ts, groups.ts, templates.ts)
    lib/ (format.ts — datas pt-BR; validation.ts — e-mail/domínio/agendamento)
    types/
```
Componentes esperados: `Screen` (fundo + safe area + StatusBar clara), `Header` (voltar + título), `BaluarteMark` (SVG da marca), `Wordmark`, `Button` (primário branco com texto ink; variante contorno), `FormField` (rótulo, `*` obrigatório em `#DC2626`, dica, erro), `TextField`, `PasswordField` (olho mostra/oculta), `SmallInput`, `TextArea`, `TemplateSelect` + `TemplateCard`, `GroupSelect` + `GroupPickerModal`, `StatusPill`, `StageBadge`, `CampaignListItem`, `ListHeader`, `ListDivider`, `KpiRow`, `Avatar` (iniciais), `Toast`, `ProgressBar`, `SectionCard`.

## Tokens (tema escuro do produto — DESIGN.md: "a única cor cromática da interface é o risco")
| token | valor | uso |
|---|---|---|
| bg.page | `#0B1220` | fundo das telas (slate-950 / ink) |
| bg.surface | `#131C2E` | cabeçalho, cartões, cards de modelo (slate-900) |
| bg.raised | `#1B2A44` | avatares, blocos de ícone (ink-soft) |
| border.default | `#26324A` | bordas e divisórias (slate-800) |
| border.input | `#3C4B63` | borda de input e rádio vazio (slate-700) |
| text.primary | `#EEF2F7` | texto principal |
| text.secondary | `#8E9DB5` | rótulos, legendas |
| text.muted | `#647590` | dicas, placeholders |
| action.primary | `#FFFFFF` | botão primário |
| action.onPrimary | `#0B1220` | texto/ícone sobre o botão primário |
| severity.critical/high/medium/low/info | `#DC2626` / `#EA580C` / `#CA8A04` / `#16A34A` / `#2563EB` | somente risco |

Status de campanha (pílula: fundo, borda, ponto, texto): **Ativa** `rgba(5,46,22,0.6)`, `rgba(34,197,94,0.3)`, `#22C55E`, `#86EFAC` · **Agendada** `rgba(8,47,73,0.6)`, `rgba(14,165,233,0.3)`, `#0EA5E9`, `#7DD3FC` · **Encerrada** `#26324A`, `rgba(100,117,144,0.3)`, `#647590`, `#C3CEDC`.
Etapas do destinatário (ponto, texto): **Recebeu** `#647590`, `#DCE3EC` · **Abriu** `#0EA5E9`, `#7DD3FC` · **Clicou** `#EA580C`, `#FDBA74` · **Submeteu credenciais** `#DC2626`, `#FCA5A5` · **Reportou** `#16A34A`, `#86EFAC` · **Não recebeu** `#647590`, `#8E9DB5`.
Tipografia: display = Archivo 700/800 (títulos, numerais, wordmark); corpo = IBM Plex Sans 400/500/600; dados = IBM Plex Mono 400 (e-mails). Rótulos em caixa alta: 10–11, 600, letterSpacing ~0.8, cor secondary.
Espaçamento base 4 (DESIGN.md): inset de tela 24, cartão 16–20, entre campos 16–20, botões 48 de altura, raio 8 (inputs/botões) e 12 (cartões).

`BaluarteMark` (react-native-svg, viewBox 32): `<Rect width=32 height=32 rx=8 fill=#FFFFFF/>`, `<Path d="M16 5.5 26.5 12.6 22.6 25.5H9.4L5.5 12.6Z" stroke=#0B1220 strokeWidth=2.2 strokeLinejoin=round fill=none/>`, `<Path d="M12.2 17.2 15 20l4.9-5.2" stroke=#0B1220 strokeWidth=2.2 strokeLinecap=round strokeLinejoin=round fill=none/>`. Ilustração de fundo do Login: três pentágonos concêntricos (mesma forma, escalas ~10.5/8/5.6 centradas atrás da marca) com traço `#26324A`, opacidades 0.9/0.7/0.5.

## Dados (reproduzir de `src/mocks/data.ts` do produto; datas relativas a "hoje", 09:00)
Usuários demo (sem senha no código): `admin@empresa.com` → Leonardo Rodrigues, Administrador, Diretoria · `analista@empresa.com` → Rafael Nunes, Analista, TI · `colaborador@empresa.com` → João Pereira, Colaborador, Comercial.

Modelos (templates): **Urgência** — "Pressão por ação imediata: \"sua conta será bloqueada em 24h\"." · **Autoridade** — "Solicitação vinda de um \"diretor\" ou de \"TI\": \"atualize sua senha agora\"." · **Curiosidade** — "Isca de interesse: \"veja o novo plano de cargos e salários\"." Ícones: AlarmClock, Briefcase, Gift.

Grupos-alvo (TARGET_GROUPS): Financeiro, TI, RH, Comercial, Operações, Diretoria, Todos os colaboradores.

Campanhas (métricas: destinatários, enviados, abertos, clicaram, submeteram, reportaram):
| nome | modelo | grupo | status | agendada | métricas | amostra de destinatários (etapa) |
|---|---|---|---|---|---|---|
| Diretoria – Autoridade Q4 | Autoridade | Diretoria | Agendada | hoje +25 d | 24, 0, 0, 0, 0, 0 | Marcelo Martins, Patrícia Pereira, Otávio Oliveira (Não recebeu) |
| Simulação Q3 – Financeiro | Urgência | Financeiro | Ativa | hoje −5 d | 156, 156, 97, 37, 17, 30 | Ana Almeida (Reportou), Bruno Barbosa (Clicou), Carla Cardoso (Submeteu credenciais) |
| Fake Invoice Julho | Curiosidade | Comercial | Encerrada | hoje −62 d | 120, 120, 70, 34, 16, 11 | Gabriela Gonçalves (Submeteu credenciais), Henrique Lima (Recebeu), Isabela Martins (Clicou) |
| Campanha Junho 2026 – Urgência | Urgência | Toda a empresa | Encerrada | hoje −92 d | 203, 203, 144, 63, 30, 24 | Daniel Dias (Abriu), Eduarda Esteves (Reportou), Felipe Ferreira (Clicou) |
| Simulação Credencial Maio | Autoridade | TI e Operações | Encerrada | hoje −118 d | 180, 180, 119, 31, 14, 40 | João Nunes (Reportou), Larissa Oliveira (Reportou), Natália Queiroz (Abriu) |

Taxa de clique = clicaram / enviados (arredondar: 24%, 28%, 31%, 17%); "—" quando enviados = 0.

Treinamentos (texto exato de `src/mocks/data.ts`, ids `trn-urgency`, `trn-authority`, `trn-curiosity`): código US-005/US-006/US-007, título, tipo de ataque ("Phishing por urgência"…), resumo, 3 seções (título + corpo), "Sinais de alerta" (4 itens) e "Boas práticas" (4 itens). Copie os textos do arquivo do produto, sem resumir.

## Telas e comportamento
Todas as telas: fundo `bg.page`, StatusBar clara, conteúdo respeitando safe area; largura fluida (padding 24), sem posições absolutas frágeis. Capturas de referência mostram o layout esperado.

1. **Login** (`01-login.png`): ilustração (pentágonos + `BaluarteMark` 64), wordmark **"Baluarte"** (Archivo 800 26), tagline **"PLATAFORMA DE CIBERSEGURANÇA"** (IBM Plex 600 10, letterSpacing largo), título **"Entrar no Baluarte"** (Archivo 700 28), subtítulo **"Acesse o painel unificado de risco técnico e humano da sua empresa."**; campos **E-mail*** (placeholder `voce@empresa.com`, pré-preenchido `admin@empresa.com`) e **Senha*** (placeholder `••••••••`, vazio, olho mostra/oculta); botão **"Entrar"**; link **"Esqueci minha senha"**; rodapé **"Perfis: Administrador · Analista · Colaborador"**.
   - Validação (mensagens do produto): "E-mail é obrigatório", "Formato de e-mail inválido", "Senha é obrigatória" (mínimo 6 caracteres: "A senha deve ter ao menos 6 caracteres.").
   - Autenticação **simulada**: e-mail tem que ser um dos 3 demo, senão "E-mail ou senha inválidos."; qualquer senha com 6+ caracteres é aceita (modo demonstração — **não** guarde senhas). **RBAC**: Colaborador não acessa campanhas → mensagem "O perfil Colaborador não tem acesso às campanhas neste app." (como no produto, campanhas são de Administrador e Analista).
2. **Redefinir senha** (`02-redefinir-senha.png`): voltar, marca 48, **"Redefinir senha"**, **"Informe o e-mail cadastrado. Se ele existir, enviaremos um link para criar uma nova senha."**, campo E-mail*, botão **"Enviar link de redefinição"**, link **"Voltar ao login"**. Validação de e-mail igual ao Login. Enviar → tela 3.
3. **Solicitação enviada** (`03-solicitacao-enviada.png`): ícone Mail num círculo verde, **"Solicitação enviada"**, **"Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha em instantes."**, dica **"Não recebeu? Verifique a caixa de spam ou aguarde alguns minutos antes de tentar de novo."**, botão **"Voltar ao login"** (volta ao Login limpando a pilha).
4. **Home** (`04-home.png`, `07-home-apos-agendar.png`): avatar com iniciais, **"Olá, {primeiro nome}"** (Archivo 500/700 22), **"{Perfil} · {Departamento}"**; botão **"+"** 48×48 branco → Nova campanha. `TemplateSelect` modo exibição (3 cards 104×120 com ícone 32 e rótulo) que **filtra a lista** por modelo (tocar seleciona com borda branca; tocar de novo limpa). **"Campanhas"** + **"Total N"**. Lista (FlatList, ordenada pela data agendada, mais recente primeiro): bloco 64×64 com o ícone do modelo, nome (1 linha, reticências), modelo à direita, ícone calendário + **"DD/MM às HH:MMh"**, status (ponto + texto na cor do status), divisória. Tocar → Detalhes daquela campanha.
5. **Nova campanha** (`05-nova-campanha.png`): cabeçalho **"Nova campanha"** com voltar. Campos na ordem: **Nome da campanha*** (placeholder "Ex.: Simulação Q4 – Financeiro"; 3–80 caracteres: "O nome deve ter ao menos 3 caracteres." / "O nome deve ter no máximo 80 caracteres."); **Modelo de e-mail*** = `TemplateSelect` modo **rádio** (cards com rádio no canto; selecionado: borda branca 2 px + fundo `#1F2738`, ícone/rótulo brancos, rádio branco preenchido com ponto ink; não selecionado: borda `#26324A`, ícone/rótulo `#8E9DB5`, rádio vazado `#3C4B63`); abaixo, a descrição do modelo selecionado (ou "Selecione um modelo."). **Tocar no modelo já selecionado mantém a seleção** (é rádio, como no produto). **Grupo-alvo*** = linha (bloco com ícone Users, nome do grupo, legenda "Toque para trocar o grupo-alvo", chevron) que abre `GroupPickerModal` (título "Grupo-alvo", fechar X, os 7 grupos, check no selecionado; tocar escolhe e fecha). **Dia e mês** / **Horário** (4 `SmallInput`, pré-preenchidos com hoje +7 dias às 09:00) + dica **"A campanha dispara automaticamente na data e hora informadas."**; validação: data/hora válidas e no futuro ("Informe uma data e hora futuras."). **Destinatários*** (TextArea em IBM Plex Mono, um e-mail por linha ou separados por vírgula/ponto e vírgula; dica à direita "Somente @empresa.com"; pré-preenchido com ana.almeida@, bruno.barbosa@, carla.cardoso@ empresa.com); validação: "Informe ao menos um destinatário.", "E-mail inválido: {x}", "Somente destinatários @empresa.com: {x}". Botão **"Agendar campanha"** (ícone Calendar).
   - Ao agendar com sucesso: cria a campanha (status Agendada, métricas zeradas, destinatários = lista informada com nome derivado do e-mail, ex. "ana.almeida" → "Ana Almeida", etapa "Não recebeu"), mostra o **Toast "Campanha agendada com sucesso"** (some sozinho em ~2,5 s) e vai para os **Detalhes da campanha nova**, substituindo a Nova campanha na pilha (voltar leva à Home, que agora mostra a campanha nova e Total 6).
6. **Detalhes da campanha** (`06`, `09`, `10`, `12`): cabeçalho **"Detalhes"** + voltar. Banner (gradiente `#131C2E → #0B1220`, pentágonos decorativos à direita): `StatusPill` + calendário + **"Agendada para DD/MM/AAAA HH:MM"**; nome (Archivo 700 22, até 2 linhas); **"Grupo-alvo: X · Modelo: Y"**; KPIs (Archivo 800 22 + rótulo caps): Agendada → `N DESTINATÁRIOS`, `0 ENVIADOS`, `— TAXA DE CLIQUE`; demais → `ENVIADOS`, `TAXA DE CLIQUE`, `REPORTARAM`. **"Destinatários"** + **"Total N"** e a amostra (avatar com iniciais, nome, ponto + etapa colorida). Se Agendada: aviso com ícone Info **"Campanha ainda não disparada — as etapas aparecem depois do envio."** Botão **"Ver material de treinamento"** (bloco com GraduationCap à esquerda) → Treinamento do modelo da campanha.
7. **Treinamento** (`11-treinamento-urgencia.png`): cabeçalho **"Treinamento"** + voltar; ScrollView: pílula com o tipo de ataque + código (US-00X); título (Archivo 700 24); resumo; **"PROGRESSO"** + barra (0% → 100% ao concluir); 3 cartões de seção; cartão **"Sinais de alerta"** (subtítulo "O que denuncia uma mensagem maliciosa") com os 4 itens; cartão **"Boas práticas"** ("Como reagir com segurança") com 4 itens; cartão **"Conclusão"** com o botão **"Marcar como concluído"** ↔ **"Concluído"** (verde, ícone check) que alterna e mostra o Toast **"Treinamento concluído!"** ao concluir. O estado de conclusão fica guardado por módulo (voltar e entrar de novo mantém).

## Testes (jest-expo + @testing-library/react-native)
- Login: validações; e-mail fora da lista → erro; colaborador → mensagem de RBAC; admin + senha válida → Home.
- TemplateSelect rádio: tocar seleciona, tocar no selecionado mantém; descrição acompanha (`accessibilityRole="radio"` + `accessibilityState.checked`).
- Nova campanha: destinatário externo → erro "Somente destinatários @empresa.com: …"; sucesso → campanha criada, toast exibido, navegação para Detalhes com status Agendada e "Não recebeu".
- GroupPickerModal: escolher "RH" atualiza a linha.
- Home: filtro por modelo altera a lista e o Total; Total 6 depois de agendar.
- Treinamento: botão alterna "Marcar como concluído" ↔ "Concluído" e a barra vai a 100%.
- `lib/validation.ts` e `lib/format.ts` com testes unitários.

## Validação obrigatória antes de encerrar
1. `npx tsc --noEmit` sem erros. 2. `npx jest --ci` passando. 3. `npx expo export --platform web` sem erro. 4. `npx expo-doctor` sem problemas críticos. 5. `README.md` (como rodar no Expo Go, web, testes, contas demo sem senha fixa, estrutura) e `ESCOLHAS.md` (em português, para a apresentação: estrutura, componentes, estado da seleção de modelo, tokens/estilização, navegação, validações, RBAC, testes).

---

## AT2 — Contrato do Colaborador

> Levantado em 25/11/2026 do **código do backend** (repositório do TCC, `backend/src`, commit `d99efab`) e conferido com `curl` contra um backend local (Docker Compose, projeto `at2`, ClamAV 1.5 e VirusTotal reais). Nada foi rodado contra a VM. Caminhos `backend/src/...` são do repositório do TCC.
> Como subir o ambiente local: `ProgramacaodeApp/_teste-local/COMO-USAR.md` (fora deste repositório). Respostas brutas em `_teste-local/respostas/`.

### Versão: `20ef962` (VM) × `d99efab` (clone local)

`git diff 20ef962 d99efab -- backend/src` **não muda nada** do que o app usa: rotas `/login`, `/me`, `/monitoramento/*` e `/arquivos/*`, controllers, services, models e repository da análise, `segundaOpiniao.*`, `config/antivirus.ts`, `config/virustotal.ts`, `utils/`, `app.ts`, `auth.middleware.ts` e `tempoRequisicao.middleware.ts` são idênticos. O diff mexe em vínculo de estação, iscas e métricas de campanha (`campanhaMetricas.service.ts`, campos que o Colaborador não recebe) e acrescenta `models/vinculoEstacao.model.ts`. **Conclusão:** o teste local em `d99efab` vale para a VM; não foi preciso worktree em `20ef962`.

### Envelope

- Sucesso: `{ status: "sucesso", mensagem?, dados, resumo? }` (`utils/resposta.ts:13-15`, cada controller).
- Erro: `{ status: "erro", mensagem, codigoErro, timestamp }`, `timestamp` ISO sem milissegundos (`utils/resposta.ts:9-11,33-35`). Exceção não prevista vira `500 ERRO_INTERNO` "Erro interno no servidor" (`utils/resposta.ts:58-68`).
- Base: `/api` (`app.ts:96`). Rota desconhecida: `404 ROTA_NAO_ENCONTRADA` (`app.ts:99`).

### `POST /login`

`routes/auth.routes.ts:11`, `controllers/auth.controller.ts:12-16`, `services/auth.service.ts:46-78`. Corpo JSON `{ email, senha }`.

```json
{"status":"sucesso","mensagem":"Autenticado com sucesso","dados":{"token":"<token>","idUsuario":"cmwwxy5nt0004y7mg8th9kpsi","email":"colaborador.at2@empresa.com","perfil":"Colaborador"}}
```

- O perfil vem em `dados.perfil` (`"Administrador" | "Analista" | "Colaborador"`). **O login não traz `cienciaAvisoPendente`, nem nome, nem departamento** (`auth.service.ts:77`); isso só vem do `/me`.
- Token JWT de 30 min (`services/token.service.ts:41`); `POST /auth/renovar` renova até 8 h desde o login, depois `401 SESSAO_EXPIRADA` (`auth.service.ts:146-150`, `token.service.ts:36`). O token só é conferido no início da requisição: um envio longo não cai por expirar no meio.

### `GET /me`

`routes/usuario.routes.ts:13` (só `exigeSessao`, **sem** o gate de ciência), `controllers/usuario.controller.ts:20-22`, `services/usuario.service.ts:61-71`.

```json
{"status":"sucesso","dados":{"id":"cmwwxy5nt0004y7mg8th9kpsi","nome":"Colaborador AT2","email":"colaborador.at2@empresa.com","perfil":"Colaborador","status":"Ativo","departamento":"Financeiro","cienciaAvisoPendente":true}}
```

- `cienciaAvisoPendente` = sem ciência da versão em vigor (`usuario.service.ts:69`). Só orienta; quem decide é o `403 CIENCIA_AVISO_PENDENTE` das rotas com `exigeToken` (`middlewares/auth.middleware.ts:27-35,68-80`). Conferido: com `true`, `POST /arquivos/analise` e `GET /arquivos/analises` dão 403; depois de `POST /monitoramento/ciencia { versao }` (versão de `GET /monitoramento/aviso`, hoje `2026-10-19`; `201` "Ciência registrada", `200` se repetida, `controllers/avisoMonitoramento.controller.ts:16-24`) o `/me` passa a `false` e as rotas abrem.
- `departamento` pode vir `null` (conta sem departamento).

### `POST /arquivos/analise`

`routes/analiseArquivo.routes.ts:9` (`exigeToken`, sem `exigePerfil`: os três perfis), `controllers/analiseArquivo.controller.ts:101-128`, `services/analiseArquivo.service.ts:58-184`.

**Requisição**
- `Content-Type: multipart/form-data` com boundary (conferido por regex, `analiseArquivo.controller.ts:113`). Sem isso, ou JSON: `400 ARQUIVO_OBRIGATORIO`. O app **não** pode fixar `Content-Type` à mão.
- Campo do arquivo: `arquivo` (`models/analiseArquivo.model.ts:57`). **Um arquivo só**: o busboy aceita `files: 1` (`analiseArquivo.controller.ts:43`) e só o primeiro arquivo do campo `arquivo` é analisado; outros campos de arquivo são descartados (`:69-72`). Campo de arquivo com outro nome = `400 ARQUIVO_OBRIGATORIO` (conferido).
- O nome exibido é o `filename` do multipart, sem caminho, sem caracteres de controle, até 255 caracteres; vazio vira `arquivo-sem-nome` (`analiseArquivo.model.ts:122-126`).
- Query opcional `eventoCampanha=<id do evento>` (id de `GET /arquivos/campanhas-recebidas`), formato `^[A-Za-z0-9_-]{1,64}$` (`models/analiseArquivo.model.ts:246-248`, `utils/esquemas.ts:97`). Fora do escopo da tela da AT2, mas o contrato aceita.

**Ordem das recusas** (o que vem primeiro ganha): 401/403 do login → `400 EVENTO_CAMPANHA_INVALIDO` → `503 ANTIVIRUS_INDISPONIVEL` (sem antivírus configurado) → `429 MUITAS_ANALISES` → `404 CAMPANHA_NAO_RECEBIDA` → `429 ANALISES_SIMULTANEAS` → `429 LIMITE_ANEXOS_CAMPANHA` → `400 ARQUIVO_OBRIGATORIO` → durante o envio: `413`, `503`, `408` (`analiseArquivo.controller.ts:101-128`, `analiseArquivo.service.ts:58-89`). A vaga é reservada antes de ler o corpo e devolvida em todo erro (`analiseArquivo.controller.ts:104-119`): 413, 408 e 503 não gastam o limite por hora.

**Resposta 201** (`analiseArquivo.controller.ts:127`; DTO em `models/analiseArquivo.model.ts:101-116`, montado em `analiseArquivo.service.ts:188-202`). Real, arquivo `.txt` inofensivo:

```json
{"status":"sucesso","mensagem":"Nenhuma ameaça conhecida encontrada","dados":{"id":"cmwwxywvf000jy7mg9qq5a55n","nome":"inofensivo.txt","tamanho":83,"sha256":"1225b3c164ca38cef4e582e89e66dd1c054158a7d7617f718e16b882244d7b49","resultado":"LIMPO","ameaca":null,"analisadoEm":"2026-11-26T02:36:58.731Z","segundaOpiniao":{"fonte":"VirusTotal","situacao":"DESCONHECIDO","motivo":null,"deteccoes":null,"total":null,"consultadoEm":"2026-11-26T02:36:58.729Z","link":"https://www.virustotal.com/gui/file/1225b3c164ca38cef4e582e89e66dd1c054158a7d7617f718e16b882244d7b49","mensagem":"O VirusTotal não tem relatório deste arquivo (consultado só pelo SHA-256; o arquivo não foi enviado)"},"regraPropria":false,"campanha":null}}
```

EICAR dentro de `.zip` (o ClamAV abre o zip; o zip foi gerado na hora, então o hash dele é inédito para o VirusTotal):

```json
{"status":"sucesso","mensagem":"Ameaça encontrada: Eicar-Test-Signature","dados":{"id":"cmwwxyxac000ny7mgdbcwgdkl","nome":"eicar.zip","tamanho":184,"sha256":"c91a0fb3095bc107bf2140f158c73e2286562f137e52d9fd4736b97522f3f0c4","resultado":"AMEACA","ameaca":"Eicar-Test-Signature","analisadoEm":"2026-11-26T02:36:59.268Z","segundaOpiniao":{"fonte":"VirusTotal","situacao":"DESCONHECIDO", "...": "igual ao de cima"},"regraPropria":false,"campanha":null}}
```

EICAR solto (`eicar.com`, hash conhecido): `segundaOpiniao` = `{"situacao":"MALICIOSO","motivo":null,"deteccoes":65,"total":67,"mensagem":"65 de 67 mecanismos do VirusTotal detectaram este arquivo como malicioso ou suspeito", ...}`.

| Campo | Tipo | Regra (fonte) |
|---|---|---|
| `mensagem` (envelope) | string | `mensagemDoResultado` (`analiseArquivo.model.ts:215-222`): "Nenhuma ameaça conhecida encontrada" (nunca "seguro", `:59-60`) ou "Ameaça encontrada: X", com sufixo entre parênteses para regra própria, limite excedido e Zip64 |
| `id` | string (cuid) | |
| `nome` | string | ver requisição |
| `tamanho` | number (bytes) | sempre presente |
| `sha256` | string, 64 hex | calculado no caminho (`analiseArquivo.service.ts:150,166`) |
| `resultado` | `"LIMPO" \| "AMEACA"` | `analiseArquivo.model.ts:64`. Só do ClamAV + Zip64; o VirusTotal **não** muda isto |
| `ameaca` | string \| null | nome da detecção. ClamAV: `Eicar-Test-Signature`, `Win.Trojan...`; regra própria: `YARA.Baluarte<...>.UNOFFICIAL` (`:135`); não lido inteiro: `Heuristics.Limits.Exceeded[.<Limite>]` (`:151`), `Baluarte.Zip64.NaoAnalisavel`, `Baluarte.Zip64.VerificacaoIncompleta` (`:178-180`). Esses três últimos são `AMEACA` "por precaução" |
| `analisadoEm` | string ISO com ms | `criadoEm` do registro |
| `segundaOpiniao` | objeto \| null | `null` só em análise anterior ao VirusTotal (`models/segundaOpiniao.model.ts:87-88`); análise nova sempre traz o objeto |
| `segundaOpiniao.fonte` | `"VirusTotal"` | |
| `segundaOpiniao.situacao` | `MALICIOSO \| SUSPEITO \| SEM_DETECCAO \| DESCONHECIDO \| INDISPONIVEL \| DESLIGADO` | `segundaOpiniao.model.ts:7`. `DESLIGADO` = sem chave no ambiente (`services/segundaOpiniao.service.ts:33-34`) |
| `segundaOpiniao.motivo` | `COTA \| CHAVE_INVALIDA \| LIMITE_VIRUSTOTAL \| TEMPO_ESGOTADO \| FALHA` \| null | só com `INDISPONIVEL` (`segundaOpiniao.model.ts:10`) |
| `segundaOpiniao.deteccoes` / `total` | number \| null | só em `MALICIOSO`/`SUSPEITO`/`SEM_DETECCAO` (`:53-58`) |
| `segundaOpiniao.consultadoEm` | string ISO \| null | `null` em `DESLIGADO`/`INDISPONIVEL`. **Em resultado de cache (24 h por hash) é a hora da consulta original, não a desta análise** (`segundaOpiniao.service.ts:38-46`; conferido: análise das 02:40 com `consultadoEm` 02:36) |
| `segundaOpiniao.link` | string | `https://www.virustotal.com/gui/file/<sha256>` (`:14-16`) |
| `segundaOpiniao.mensagem` | string | texto pronto (`:69-84`); a tela deve usar este |
| `regraPropria` | boolean | `true` só para `YARA.Baluarte*.UNOFFICIAL` (`analiseArquivo.model.ts:135-140`) |
| `campanha` | `{ id, nome }` \| null | `null` no envio avulso |
| `usuario` | `{ nome, email }` | **só no histórico e só para operadores**; nunca chega ao Colaborador (`analiseArquivo.service.ts:216-218`) |

VirusTotal: consultado só pelo SHA-256, depois do ClamAV, com 8 s de tempo limite (`config/virustotal.ts:30-32`); cota padrão 4/min e 500/dia (`segundaOpiniao.model.ts:22-23`); falha nunca derruba a análise (`segundaOpiniao.service.ts:56-60`).

### `GET /arquivos/analises`

`routes/analiseArquivo.routes.ts:10`, `controllers/analiseArquivo.controller.ts:134-144`, `services/analiseArquivo.service.ts:209-220`, `repositories/analiseArquivo.repository.ts:163-179`.

- Query: `pagina` (inteiro ≥ 1, padrão 1), `tamanho` (1 a 100, padrão 20), `resultado` opcional (`LIMPO`/`AMEACA`). Vazio conta como ausente. Erros: `400 PAGINA_INVALIDA` "Página inválida: use um inteiro a partir de 1", `400 TAMANHO_INVALIDO` "Tamanho inválido: use um inteiro de 1 a 100", `400 RESULTADO_INVALIDO` (`models/analiseArquivo.model.ts:70-71,81-89`, `utils/esquemas.ts:111-121`).
- `dados` = lista de `AnaliseDto` (mesmo formato do 201, sem a `mensagem` do envelope), ordem `analisadoEm` decrescente e `id` decrescente.
- `resumo` = `{ "total": number, "pagina": number, "tamanho": number }`. `pagina` e `tamanho` ecoam o pedido (ou o padrão); página além do fim volta `dados: []` com o `total` certo.
- Dono: o Colaborador vê **só as próprias**; o `userId` vem do login (`usuarioDe(req)`), nunca da query (`analiseArquivo.service.ts:210-212`). Administrador/Analista veem todas, com `usuario`.

```json
{"status":"sucesso","dados":[{"id":"cmwwxyxac000ny7mgdbcwgdkl","nome":"eicar.zip","tamanho":184,"sha256":"c91a…f0c4","resultado":"AMEACA","ameaca":"Eicar-Test-Signature","analisadoEm":"2026-11-26T02:36:59.268Z","segundaOpiniao":{"fonte":"VirusTotal","situacao":"DESCONHECIDO","...":"..."},"regraPropria":false,"campanha":null}],"resumo":{"total":2,"pagina":1,"tamanho":1}}
```

### Limites

| Limite | Valor | Fonte |
|---|---|---|
| Tamanho por arquivo | 250 MB (250 × 1024 × 1024 bytes; exatamente 250 MB passa) | `models/analiseArquivo.model.ts:20-22`, `analiseArquivo.controller.ts:43`, `analiseArquivo.service.ts:135-145` |
| Análises por hora, por usuário | 20 (a 21ª dá 429; conferido) | `analiseArquivo.model.ts:25` |
| Simultâneas, por usuário | 2 (a 3ª dá 429; conferido) | `analiseArquivo.model.ts:33` |
| Anexos por campanha, por destinatário | 5 | `analiseArquivo.model.ts:237` |
| Ociosidade do envio | 60 s sem nenhum byte → 408 (conferido: 60 s) | `middlewares/tempoRequisicao.middleware.ts:16`, `analiseArquivo.controller.ts:19-20` |
| Teto do envio | 30 min → 408 | `tempoRequisicao.middleware.ts:22`, `analiseArquivo.controller.ts:23-24` |
| Varredura no clamd | até 300 s sem troca de dados → 503; o clamd tem 240 s de varredura e responde antes com `Heuristics.Limits.Exceeded.MaxScanTime` (AMEACA) | `config/antivirus.ts:25`, `docker-compose.yml` (`MaxScanTime`) |
| Segunda opinião | 8 s → `INDISPONIVEL`/`TEMPO_ESGOTADO`, a análise segue | `config/virustotal.ts:30-32` |
| App (cliente) | 50 MB e 10 min | `src/lib/upload.ts` |

### Erros das rotas usadas

Status, `codigoErro` e `mensagem` exatos. "Real" = visto no `curl` local. Coluna "Tela" é sugestão.

| Status | `codigoErro` | `mensagem` | Onde | Real | Tela / repetir? |
|---|---|---|---|---|---|
| 400 | `EMAIL_OBRIGATORIO` | E-mail é obrigatório | `/login` (`models/auth.model.ts:25-30`) | | erro no campo; não |
| 400 | `SENHA_OBRIGATORIA` | Senha é obrigatória | `/login` | sim | erro no campo; não |
| 400 | `EMAIL_INVALIDO` | Formato de e-mail inválido | `/login` | | erro no campo; não |
| 401 | `CREDENCIAIS_INVALIDAS` | E-mail ou senha inválidos | `/login` (`auth.service.ts:63`) | sim | mensagem no formulário; não |
| 403 | `USUARIO_INATIVO` | Usuário inativo. Contate o administrador. | `/login` (`auth.service.ts:67`) | | mensagem; não |
| 403 | `CONTA_PENDENTE` | Conta ainda não ativada. Crie sua senha pelo link do convite. | `/login` (`auth.service.ts:70-71`) | | mensagem; não |
| 429 | `MUITAS_TENTATIVAS` | Muitas tentativas de login. Aguarde alguns minutos. | `/login`, 5 falhas em 15 min (`auth.service.ts:19-20,52`) | | mensagem; não (esperar) |
| 401 | `TOKEN_AUSENTE` | Token não fornecido | toda rota com sessão (`auth.middleware.ts:39`) | sim | fim da sessão → Login |
| 401 | `TOKEN_INVALIDO` | Token inválido | idem, inclui token expirado (`auth.middleware.ts:41`, `token.service.ts:45-51`) | sim | fim da sessão → Login |
| 401 | `USUARIO_REMOVIDO` | Usuário não existe mais | idem (`auth.middleware.ts:44`) | | fim da sessão → Login |
| 401 | `USUARIO_INATIVO` | Usuário inativo. Contate o administrador. | idem (`auth.middleware.ts:45-46`). **Mesmo código do 403 do login, outro status** | | fim da sessão → Login |
| 401 | `SENHA_REDEFINIDA` | Sessão encerrada: a senha foi redefinida | idem (`auth.middleware.ts:48-49`) | | fim da sessão → Login |
| 401 | `SESSAO_ENCERRADA` | Sessão encerrada | idem, logout em outro aparelho (`auth.middleware.ts:50-51`) | | fim da sessão → Login |
| 401 | `SESSAO_EXPIRADA` | Sessão expirada. Faça login novamente. | `POST /auth/renovar` após 8 h (`auth.service.ts:148`) | | fim da sessão → Login |
| 403 | `CIENCIA_AVISO_PENDENTE` | Confirme que leu o aviso de monitoramento para usar o Baluarte | rotas com `exigeToken`, inclui as duas de arquivo (`auth.middleware.ts:68-72`) | sim | levar à tela do aviso (sessão vale); não |
| 403 | `PERFIL_SEM_PERMISSAO` | Acesso negado para o seu perfil | rota de operador, ex. `GET /campanhas` para o Colaborador (`auth.middleware.ts:84-92`, `routes/campanha.routes.ts:10`) | sim | não deve acontecer na pilha do Colaborador; se vier, mensagem sem repetir |
| 400 | `ARQUIVO_OBRIGATORIO` | Nenhum arquivo enviado (campo "arquivo") | análise (`analiseArquivo.controller.ts:18,45,85,113`) | sim | defeito do app; mensagem genérica, sim |
| 400 | `ENVIO_INTERROMPIDO` | A conexão caiu antes do fim do envio | análise (`analiseArquivo.controller.ts:21,65-67`). O cliente quase nunca recebe: a conexão já caiu; no app chega como erro de rede | | "A conexão caiu"; sim |
| 400 | `EVENTO_CAMPANHA_INVALIDO` | Campanha de origem inválida | análise com `eventoCampanha` (`analiseArquivo.model.ts:247`) | sim | defeito do app; não |
| 404 | `CAMPANHA_NAO_RECEBIDA` | Campanha não encontrada entre as que você recebeu | análise com `eventoCampanha` (`analiseArquivo.service.ts:69`) | sim | não |
| 408 | `ENVIO_PARADO` | O envio ficou parado por mais de 60 s sem receber dados | análise (`analiseArquivo.controller.ts:19-20`); responde e fecha a conexão (`:120-124`) | sim | "Envio parado. Confira a conexão"; sim |
| 408 | `ENVIO_TEMPO_MAXIMO` | O envio passou do tempo máximo de 30 min | análise (`analiseArquivo.controller.ts:23-24`) | não (30 min; só pelo código) | "Arquivo grande demais para esta conexão"; sim, em rede melhor |
| 413 | `ARQUIVO_MUITO_GRANDE` | Arquivo maior que o limite de 250 MB | análise (`analiseArquivo.service.ts:143-144`) | sim (250 MB + 1 byte, 1,3 s em localhost) | mensagem; não. O app barra antes em 50 MB (`ARQUIVO_GRANDE_APP`, sem chamada) |
| 429 | `MUITAS_ANALISES` | Limite de análises por hora atingido. Tente novamente mais tarde. | análise (`analiseArquivo.service.ts:42-45,68,83`) | sim | mensagem; não (esperar) |
| 429 | `ANALISES_SIMULTANEAS` | Já há 2 análises suas em andamento. Aguarde uma terminar. | análise (`analiseArquivo.service.ts:84-85`) | sim | "Aguarde a análise em curso"; sim, depois |
| 429 | `LIMITE_ANEXOS_CAMPANHA` | Limite de 5 anexos por campanha atingido | análise com `eventoCampanha` (`analiseArquivo.service.ts:86`) | sim | mensagem; não |
| 400 | `PAGINA_INVALIDA` / `TAMANHO_INVALIDO` / `RESULTADO_INVALIDO` | ver histórico | histórico | sim | defeito do app; não |
| 503 | `ANTIVIRUS_INDISPONIVEL` | A análise de arquivos não está disponível neste ambiente | análise: antes (sem `CLAMAV_HOST`, `analiseArquivo.service.ts:59`) ou durante (clamd fora, tempo esgotado, resposta inválida, `:160-163`, `config/antivirus.ts:74-77,108-109`) | sim (clamd parado) | "Antivírus fora do ar agora"; sim |
| 400 | `CARACTERE_INVALIDO` | Caractere inválido na requisição | qualquer rota, NUL na query/corpo (`app.ts:88-92`) | | defeito do app; não |
| 500 | `ERRO_INTERNO` | Erro interno no servidor | qualquer rota (`utils/resposta.ts:65-66`, `auth.middleware.ts:59`) | | genérico; sim |

Não há **422** em nenhuma dessas rotas (o 422 do backend é de cadastro de campanha e de usuário). Erros do cliente, sem resposta do servidor: rede, tempo esgotado do app, cancelamento e arquivo acima de 50 MB (`REDE`, `TEMPO_ESGOTADO`, `CANCELADO`, `ARQUIVO_GRANDE_APP` em `CollaboratorError`).

### Diferenças em relação aos tipos do passo 0 (`src/types/index.ts`, bloco AT2)

Os tipos batem com o contrato. Pontos que o mapper e as telas precisam respeitar:

1. **`SecondOpinion.checkedAt`**: em resultado de cache é a hora da consulta original ao VirusTotal, não a da análise. Rotular como "Consultado em", nunca "agora".
2. **`incompleteScan`**: derivar de `ameaca` casando `^Heuristics\.Limits\.Exceeded(\.[A-Za-z0-9_]+)?$` ou igual a `Baluarte.Zip64.NaoAnalisavel` / `Baluarte.Zip64.VerificacaoIncompleta` (`models/analiseArquivo.model.ts:151,178-180`). Nesses casos `resultado` já é `AMEACA`.
3. **`FileAnalysis.size`**: o servidor sempre manda `tamanho`; o opcional só cobre campo ausente.
4. **`FileAnalysis.message`**: só existe no 201; no histórico fica `undefined`. A tela do histórico monta o texto a partir de `verdict`/`threat`, sem inventar "seguro".
5. **`usuario`** do DTO não está no tipo, e está certo: o Colaborador nunca recebe.
6. **`CollaboratorError.code = 'TEMPO_ESGOTADO'`** do cliente tem o mesmo nome do `motivo` `TEMPO_ESGOTADO` da segunda opinião. Campos diferentes, sem conflito, mas não misturar no mapper.
7. **`analyses(page)`** não passa `tamanho`: vale o padrão do servidor (20). `Page.pageSize` vem de `resumo.tamanho`.
8. **Login sem ciência**: `noticePending` só pode vir do `/me` (o `apiRepository` já chama `/me` depois do login). Se o `/me` falhar, a pendência fica desconhecida e quem decide é o 403.
9. Para o vídeo: EICAR em zip gerado na hora dá ClamAV `AMEACA` com VirusTotal `DESCONHECIDO` (hash inédito). Para mostrar o VirusTotal `MALICIOSO`, o arquivo precisa ter hash conhecido (o `eicar.com` solto, ou o zip oficial do eicar.org).

### Decisões da integração (26/11/2026)

- O resultado mostra a situação e a contagem do VirusTotal, mas não o link do relatório (`segundaOpiniao.link`). O link é mapeado e fica para uma evolução.
- Um 403 `CIENCIA_AVISO_PENDENTE` no meio do uso leva à tela do aviso e desmonta a pilha do Colaborador: o arquivo escolhido, o resultado e o histórico em memória são descartados. Depois da ciência, o Colaborador volta a "Analisar anexo" do zero. É o comportamento seguro.
