# AT2-N2 — Documento de arquitetura do app

> Baluarte-Mobile com o fluxo do Colaborador · rascunho de 25/11/2026.
> Descreve **o que já existe** (`main` em `260afa5`) e **o que a AT2 acrescenta** (marcado com 🆕).
> O plano, o escopo e o cronograma estão em [AT2-N2-PLANO.md](AT2-N2-PLANO.md).

## 1. Visão geral

App mobile do **Baluarte**, plataforma de cibersegurança para empresas de médio porte. O app tem dois públicos:

| Perfil | O que faz no app | Situação |
|---|---|---|
| Administrador / Analista | Acompanha e cria campanhas de phishing simulado; consulta ativos | Já existe |
| **Colaborador** 🆕 | Vê a própria resiliência, analisa anexos suspeitos, faz o treinamento | AT2 |

**Stack:** React Native 0.86 + Expo SDK 57 + TypeScript, React Navigation 7 (native stack), `StyleSheet` com tokens próprios, Jest + Testing Library. Roda em Android e iOS (APK via EAS) e na web (`react-native-web`).

## 2. Contexto do sistema

```mermaid
flowchart LR
  subgraph Celular
    APP[App Baluarte<br/>React Native + Expo]
    SS[(expo-secure-store<br/>token JWT)]
    AS[(AsyncStorage 🆕<br/>dados do modo demo)]
  end
  subgraph Servidor["VM do Baluarte (atrás do Tailscale Funnel)"]
    API[API Express + TS<br/>/api]
    DB[(PostgreSQL 17)]
    AV[ClamAV<br/>+ VirusTotal por hash]
  end
  APP -- HTTPS / JSON --> API
  APP --- SS
  APP --- AS
  API --- DB
  API --- AV
```

O app nunca fala direto com o banco nem com o antivírus. Tudo passa pela API, que aplica autenticação, RBAC (401/403), o gate de ciência do aviso e os limites de envio.

## 3. Camadas

```mermaid
flowchart TB
  S[screens/ — telas<br/>layout e interação] --> C
  CP[components/ — peças reutilizáveis<br/>sem acesso a dados] --> S
  C[contexts/ — estado global<br/>auth, campaigns, collaborator 🆕, toast] --> R
  R[data/repository.ts — interfaces<br/>única porta para os dados] --> M
  R --> A
  M[data/mockRepository.ts<br/>modo demo, em memória]
  A[lib/api/ — modo API<br/>client, apiRepository, mappers, tokenStore]
  L[lib/ — regras puras<br/>validação, formatação, RBAC] -.-> S
  L -.-> C
```

| Camada | Pasta | Responsabilidade | Regra |
|---|---|---|---|
| Apresentação | `src/screens/*` | Uma pasta por tela: `index.tsx` (estrutura) + `styles.ts` (aparência) | Não chama `fetch`; só usa contexts |
| Componentes | `src/components/*` | Peças visuais reutilizáveis (Button, Header, KpiRow, ProgressBar…) | Recebem tudo por props |
| Estado | `src/contexts/*` | Sessão, campanhas, toast; 🆕 `collaborator` (painel, treinamento, análises) | Falam só com as interfaces do repositório |
| Dados | `src/data/repository.ts` | Interfaces + escolha da implementação | Escolhida uma vez, por variável de ambiente |
| Modo demo | `src/data/mockRepository.ts` + `src/data/*.ts` | Dados de demonstração em memória | Padrão; é o que os testes usam |
| Modo API | `src/lib/api/*` | `client` (fetch + erros), `mappers` (API em português → tipos do app), `tokenStore` | Só é carregado se `EXPO_PUBLIC_API_BASE_URL` existir |
| Tema | `src/theme/*` | Cores, fontes (Archivo, IBM Plex), espaçamento, tipografia | Nenhuma cor solta nas telas |

### Padrão repositório (já existe; a AT2 estende)

A troca entre demo e API não toca em nenhuma tela:

```ts
// src/data/repository.ts — o que a AT2 acrescenta 🆕
export interface CollaboratorRepository {
  dashboard(): Promise<CollaboratorDashboard>;          // GET /dashboard
  training(token: string): Promise<TrainingContent>;    // GET /treinamentos/:token
  completeTraining(token: string): Promise<void>;       // POST /treinamentos/:token/concluir
  analyzeFile(file: PickedFile): Promise<FileAnalysis>; // POST /arquivos/analise (multipart)
  analyses(page?: number): Promise<Page<FileAnalysis>>; // GET /arquivos/analises
}
export const collaboratorRepository = IS_API_MODE ? apiCollaboratorRepository : mockCollaboratorRepository;
```

Os tipos (`CollaboratorDashboard`, `FileAnalysis`…) ficam em `src/types` e são **do app**. O `mappers.ts` converte o JSON da API para esses tipos. Se a API mudar um nome de campo, só o mapper muda.

**Regra herdada do projeto:** campo ausente na resposta é **desconhecido** (`undefined`), nunca "zero" ou "falso". Exemplo: se o painel não trouxer a resiliência, a tela mostra "sem dados ainda", não "0%".

## 4. Navegação

A pilha é escolhida pela sessão e, 🆕, pelo perfil:

```mermaid
flowchart TD
  start((Abrir app)) --> R{Sessão?}
  R -- não --> Auth[AuthRoutes<br/>Login]
  R -- sim --> N{Ciência do aviso pendente?}
  N -- sim --> Notice[NoticeRoutes<br/>Aviso de monitoramento]
  N -- não --> P{Perfil}
  P -- Administrador / Analista --> AppR[AppRoutes<br/>Campanhas · Detalhe · Nova campanha · Ativos]
  P -- Colaborador 🆕 --> Col[CollaboratorRoutes<br/>Meu painel · Treinamento · Analisar anexo · Histórico]
```

```text
CollaboratorRoutes 🆕
  MyDashboard        "Meu painel"     → resiliência, risco humano, treinamento pendente
    ├─ Training      "Treinamento"    → conteúdo + Concluir (reaproveita src/screens/Training)
    ├─ AnalyzeFile   "Analisar anexo" → escolher arquivo → enviando → resultado
    └─ Analyses      "Histórico"      → minhas análises (paginado)
```

Hoje `lib/auth.ts` barra o Colaborador ("O perfil Colaborador não tem acesso às campanhas neste app."). Na AT2 essa regra sai do login e vira escolha de pilha em `routes/index.tsx`. O RBAC de verdade continua no servidor: a tela só esconde o que o perfil não usa.

## 5. Fluxo principal: analisar um anexo 🆕

```mermaid
sequenceDiagram
  actor U as Colaborador
  participant T as Tela AnalyzeFile
  participant C as CollaboratorContext
  participant R as apiCollaboratorRepository
  participant API as API /arquivos/analise
  participant AV as ClamAV (+ VirusTotal)
  U->>T: toca em "Escolher arquivo"
  T->>T: expo-document-picker (uri, nome, tipo, tamanho)
  T->>T: valida o tamanho antes de enviar
  T->>C: analyze(arquivo)
  C->>R: analyzeFile(arquivo)
  R->>API: POST multipart (Authorization: Bearer)
  API->>AV: arquivo em fluxo, sem gravar em disco
  AV-->>API: limpo / malicioso (+ SHA-256)
  API-->>R: 201 { dados }
  R-->>C: FileAnalysis (via mapper)
  C-->>T: resultado
  T-->>U: cartão "Limpo" ou "Malicioso: não abra"
  Note over T,API: 429 (limite por hora) e 403 de ciência viram mensagens na tela, nunca tela em branco
```

No modo demo, o `mockCollaboratorRepository` decide o resultado sem rede: um arquivo com a assinatura de teste EICAR é "malicioso" e qualquer outro é "limpo". Assim a demonstração não depende da VM.

Ponto técnico: no celular, o `FormData` aceita `{ uri, name, type }`; na web, precisa de um `Blob`. O `client.ts` trata as duas plataformas.

## 6. Estado

| Context | Guarda | Observação |
|---|---|---|
| `auth` | usuário, `restoring`, `noticeRequired` | Já existe; o perfil passa a escolher a pilha |
| `campaigns` | lista e criação de campanhas | Já existe (Admin/Analista) |
| `collaborator` 🆕 | painel, treinamento atual, última análise, histórico | Ao concluir o treinamento, recarrega o painel |
| `toast` | mensagens curtas | Já existe |

Cada tela tem os estados **carregando**, **erro com "tentar de novo"**, **vazio** e **conteúdo**. O padrão já existe na Home e é obrigatório nas telas novas.

## 7. Segurança

- **Token:** JWT da API em `expo-secure-store` (Keychain/Keystore); `localStorage` só na web. Ele sai no logout e na falha real de autenticação. No 403 de ciência e em erro de rede, ele fica.
- **Sem segredo no código:** a base da API fica só no `.env` (há `.env.example`) e na env `preview` do EAS. O repositório é público.
- **Arquivo analisado:** o app só envia o arquivo que o usuário escolheu e não guarda cópia. Quem decide se é malicioso é o servidor.
- **RBAC:** decidido no servidor. O app trata 401 como fim da sessão, 403 `PERFIL_SEM_PERMISSAO` como "sem acesso" e outros 403 como neutros.
- **Senhas de teste:** o app de demonstração não tem senha fixa. No modo demo vale qualquer senha com 6+ caracteres nas contas `@empresa.com`.

## 8. Testes

| Nível | Ferramenta | O que cobre |
|---|---|---|
| Unidade | Jest | `mappers` (API → app), validações, formatação, regra EICAR do mock |
| Repositório | Jest + `fetch` simulado | Rotas, cabeçalho de autenticação, tratamento de 401/403/429 |
| Tela | Testing Library (`jest-expo`) | Cada tela nova nos quatro estados; rota por perfil (Colaborador cai no painel, Admin nas campanhas) |
| Tipos | `tsc --noEmit` | Contratos entre camadas |
| Aparelho | APK + checklist manual | Layout nativo, seletor de arquivo, teclado, safe area |

Ponto de partida: 150 testes verdes. Jest e build web **não provam layout nativo** (lição do modal do GamePlay), por isso o APK no celular faz parte do "pronto".

## 9. Build e execução

| Uso | Comando / caminho |
|---|---|
| Desenvolvimento | `npm start` (Metro na porta 8083) |
| Web (modo demo) | `npm run web` · `npm run export:web` |
| Testes | `npm test` · `npm run typecheck` |
| APK | EAS, perfil `preview` (`eas build -p android --profile preview`); projeto `@leonardo.lraf/baluarte`, package `com.baluarte.mobile` |

O Expo Go da loja (SDK 58) não abre um projeto do SDK 57. Para demonstrar no celular, use o APK.

## 10. Decisões

| # | Decisão | Por quê | Alternativa rejeitada |
|---|---|---|---|
| D1 | Estender o app existente em vez de criar outro | Base testada e backend real já prontos | App novo do zero, sem backend |
| D2 | Colaborador como público principal da AT2 | É quem tem o problema no celular (e-mail, anexo, treinamento) | Só melhorar o console do admin |
| D3 | Pilha de rotas separada por perfil | Cada público vê só o que usa; nenhuma tela com `if (perfil)` espalhado | Uma pilha com telas escondidas |
| D4 | Modo demo como padrão da apresentação | Não depende de rede, VM nem limite por hora | Demo ao vivo contra a produção |
| D5 | Ficar no SDK 57 | Atualizar perto da entrega arrisca quebrar 150 testes e o APK | Atualizar para o 58 só para o Expo Go |
| D6 | Nenhuma mudança no backend | As rotas do Colaborador já existem; mexer na VM exige release coordenado | Rota nova de "reportar e-mail" |
