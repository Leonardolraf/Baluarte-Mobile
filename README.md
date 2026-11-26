# Baluarte — app mobile (Programação de App)

App em **React Native + Expo (SDK 57) + TypeScript** com o módulo de **phishing simulado** do Baluarte, a plataforma de cibersegurança do TCC. As telas pedidas pelo professor (Login, Home, Detalhes e Agendar com troca de estado da categoria) foram adaptadas para o domínio do produto:

| GamePlay (NLW) | Baluarte |
|---|---|
| Categorias | Modelos de e-mail (Urgência, Autoridade, Curiosidade) |
| Partidas agendadas | Campanhas |
| Detalhes do servidor | Detalhes da campanha |
| Jogadores (Disponível/Ocupado) | Destinatários (Reportou, Clicou, Não recebeu…) |
| Agendar partida | Nova campanha |
| Servidor | Grupo-alvo |

Na **AT2** o app ganhou o público que faltava: o **Colaborador** entra e analisa um anexo suspeito antes de abrir, contra o antivírus real do produto (ver [AT2: fluxo do Colaborador](#at2-fluxo-do-colaborador)). Administrador e Analista continuam com as mesmas telas.

> Entrega da disciplina de Programação de App (UCB). Protótipo no Figma:
> [Baluarte — Protótipo App](https://www.figma.com/design/4Y3dexVBOGUzJjjvTWT4ZI).
> A versão original pedida pelo professor (GamePlay, NLW Together) está em
> [Leonardolraf/GamePlay-App](https://github.com/Leonardolraf/GamePlay-App).
> Os dois apps são independentes: cada repositório instala e roda sozinho.

## Como rodar

Pré-requisitos: Node 22.13+ (linha 22) ou 24.3+ (testado com Node 24.16 e npm 11; o React Native 0.86 e a Testing Library 14 não aceitam Node 20). Para o celular Android, o **APK** gerado pelo EAS (ver [APK Android](#apk-android-eas-build)).

```bash
git clone https://github.com/Leonardolraf/Baluarte-Mobile.git
cd Baluarte-Mobile
npm install
npm start               # Metro na porta 8083
npm run android         # emulador/aparelho Android
npm run ios             # simulador iOS (macOS)
npm run web             # versão web no navegador
```

Os scripts fixam o Metro na porta **8083**, então o app roda junto com o GamePlay (porta 8082) e com o Docker do Baluarte (8081) sem conflito — prefira `npm start` a `npx expo start`, que usaria a 8081.

**Expo Go:** o app está no **SDK 57**, e o Expo Go da loja já está no SDK 58, que não abre projeto do SDK 57. Por isso a demonstração no celular é pelo APK, não pelo Expo Go. O SDK não foi atualizado de propósito, para não arriscar os testes e o APK perto da entrega.

**Módulos nativos:** além de `expo-secure-store` (token no modo API), a AT2 acrescenta **`expo-document-picker`** (escolher o anexo no aparelho), instalado com `npx expo install` na versão do SDK 57. <!-- conferir na integração: expo-document-picker no package.json e no app.json -->

No navegador, cada tela tem URL própria (`/campanhas`, `/campanhas/nova`, `/campanhas/camp-001`, `/ativos`, `/ativos/:id`…) e o botão Voltar do navegador navega dentro do app. <!-- conferir na integração: URLs da pilha do Colaborador em src/routes/linking.ts --> A sessão e as campanhas criadas ficam só em memória: recarregar a página volta ao Login e, depois de entrar, o app reabre a tela da URL (com a Home embaixo). Para servir o `dist/` gerado pelo `export:web` num servidor estático, ative o fallback de SPA (todas as rotas entregam o `index.html`), por exemplo `npx serve -s dist`.

## Contas de demonstração

A autenticação é **simulada** e o código **não tem nenhuma senha fixa**: vale qualquer senha com **6 ou mais caracteres**, desde que o e-mail seja de uma das contas abaixo.

| E-mail | Pessoa | Perfil | Acesso |
|---|---|---|---|
| `admin@empresa.com` (já vem preenchido) | Leonardo Rodrigues | Administrador · Diretoria | entra |
| `analista@empresa.com` | Rafael Nunes | Analista · TI | entra |
| `colaborador@empresa.com` | João Pereira | Colaborador · Comercial | entra na pilha do Colaborador (Analisar anexo e Histórico) |

Como no produto web, campanhas e ativos são só de Administrador e Analista. Desde a AT2 o Colaborador não é mais barrado no login: ele cai numa pilha própria, sem campanhas nem ativos, que começa em **Analisar anexo**. O app só escolhe a pilha pelo perfil; quem decide o acesso de verdade é o servidor (403 nas rotas de operador). Para trocar de conta, toque no avatar e confirme a saída. <!-- conferir na integração: saída da conta na pilha do Colaborador -->

Os dados são os do produto (arquivo `baluarte-frontend/src/mocks/data.ts` do repositório [Leonardolraf/Baluarte](https://github.com/Leonardolraf/Baluarte)), guardados em memória: as datas das campanhas são relativas a **hoje às 09:00**, então a lista sempre parece atual. No modo demo nada é enviado de verdade: nem e-mail de campanha, nem arquivo para análise.

## AT2: fluxo do Colaborador

O problema: o funcionário recebe um e-mail com anexo e não sabe se pode abrir. O app dá a ele um jeito de conferir antes, no próprio celular, com o mesmo antivírus que o portal do Baluarte usa.

**Fluxo:**

1. **Login** como Colaborador. Sem a ciência do aviso de monitoramento, o app mostra o aviso primeiro (mesma regra das outras contas).
2. **Analisar anexo** (tela inicial do Colaborador): a tela orienta a salvar o anexo no aparelho **sem abrir** e escolher o arquivo aqui.
3. **Escolher arquivo** pelo seletor do sistema (`expo-document-picker`). O app recusa arquivo acima de **50 MB** antes de enviar (`src/lib/upload.ts`; o servidor aceita até 250 MB).
4. **Enviando**: o arquivo sobe e o servidor analisa. Dá para cancelar; enquanto há uma análise em curso, o app não deixa mandar outra.
5. **Resultado**: o texto vem do servidor, com o nome da assinatura quando há detecção, o **SHA-256** do arquivo e a segunda opinião do **VirusTotal** (que aparece mesmo quando está indisponível ou desligada). Sem detecção, a tela diz **"Nenhuma ameaça conhecida encontrada"**, nunca "limpo" ou "seguro": o antivírus só sabe das ameaças que conhece.
6. **Histórico**: as análises do próprio colaborador, da mais recente para a mais antiga, paginadas.

<!-- conferir na integração: nomes das telas (AnalyzeFile / Analyses), textos de orientação, botão cancelar e rótulos do resultado -->

**O que é real e o que é mock:**

| | Modo API (APK da demonstração) | Modo demo (sem `EXPO_PUBLIC_API_BASE_URL`) |
|---|---|---|
| Login e perfil | `POST /api/login` e `/me` reais; JWT no Keychain/Keystore | contas `@empresa.com`, senha simulada |
| Análise | `POST /arquivos/analise` (multipart, campo `arquivo`) contra **ClamAV** real, regras YARA próprias e **VirusTotal** pelo SHA-256 | regra fixa: **nome do arquivo com "eicar" = ameaça**; qualquer outro, "Nenhuma ameaça conhecida encontrada". Não lê o conteúdo |
| SHA-256 | calculado no servidor | simulado <!-- conferir na integração --> |
| Histórico | `GET /arquivos/analises`, **filtrado no servidor** pelo dono do token (o app não manda id de usuário) | em memória, some ao sair ou recarregar |
| RBAC | no servidor: o Colaborador recebe 403 nas rotas de operador | o app escolhe a pilha pelo perfil |
| Limites | 20 análises por hora e 2 simultâneas por usuário (429), 250 MB no servidor (413), antivírus fora do ar (503) | não se aplicam |

O modo demo existe para a apresentação não depender da rede. O resultado dele é uma demonstração da tela, não uma análise.

**Limitações conhecidas:**

- O anexo precisa estar salvo no aparelho antes: o app não recebe arquivo pelo menu Compartilhar do Android nem lê o e-mail. Receber pelo Compartilhar fica como evolução.
- O app não tem painel pessoal do Colaborador: o `GET /dashboard` só devolve índices da empresa, não do usuário. O treinamento continua no portal web.
- O modo é fixado no build (`EXPO_PUBLIC_API_BASE_URL`): o APK do perfil `preview` é modo API. Para o modo demo no celular seria outro build, e os dois usam o mesmo pacote (`com.baluarte.mobile`), então um substitui o outro no aparelho.

## Modo API (backend real) — opcional

Por padrão o app roda em **modo demo** (tudo em memória, login simulado). Para
rodar contra a **API real do produto** ([Leonardolraf/Baluarte](https://github.com/Leonardolraf/Baluarte)),
defina a base da API em `EXPO_PUBLIC_API_BASE_URL` (veja `.env.example`):

```bash
cp .env.example .env
# edite .env:  EXPO_PUBLIC_API_BASE_URL=http://localhost:8080/api
npm start
```

Nesse modo o app faz `POST /api/login`, guarda o token JWT em **armazenamento
seguro** (Keychain/Keystore no celular via `expo-secure-store`; `localStorage` na
web) e lê as campanhas de `GET /api/campanhas`. A base URL **não é segredo** e
nunca fica no código — só no `.env` (fora do git). A troca é transparente: as
mesmas telas rodam nos dois modos, escolhidos só por essa variável, e caem no
modo demo quando ela está ausente. O que o app consome da API segue o backend
atual (campanhas sempre `AGENDADA`, sem rastreio de abertura/submissão, lista
sem destinatários — o detalhe traz quem clicou/reportou). O Colaborador usa
`POST /arquivos/analise` e `GET /arquivos/analises` (ver [AT2](#at2-fluxo-do-colaborador)).

> Contas: o modo demo aceita as contas `@empresa.com` acima; o modo API exige
> uma conta real cadastrada no backend (domínio interno, ex.: `@baluarte.test`).

## Versão enxuta (apresentação de 25/11/2026)

A pedido do professor o app ficou mais minimalista: **Login → Campanhas → Detalhes**, mais **Nova campanha**. Saíram as telas de redefinição de senha e de treinamento (as duas ficam no portal web), o filtro por modelo da Home e os elementos decorativos. No tablet o conteúdo fica numa coluna central de até 720 px.

**Aviso de monitoramento (ciência):** sem a ciência, o app mostra o aviso de monitoramento antes de qualquer dado. Isso acontece logo depois do login, quando o `/me` traz `cienciaAvisoPendente: true`, ou quando qualquer rota (lista, detalhe, Nova campanha, Ativos) responde `403 CIENCIA_AVISO_PENDENTE`, que é quem decide. O texto e a versão vêm do `GET /monitoramento/aviso` (no modo demo, da cópia do `MOCK_MONITORING_NOTICE` do frontend). "Li e estou ciente" faz `POST /monitoramento/ciencia { versao }`: 201 ou 200 liberam e o app volta para a Home recarregando os dados; o que estava preenchido num formulário se perde. Um `409 VERSAO_DESATUALIZADA` recarrega o aviso para nova leitura. O 403 não apaga a sessão, e dá para sair da conta pelo aviso.

**Ativos (só leitura):** o botão de servidor na Home (Administrador e Analista) abre a lista do `GET /assets`, com o ativo de maior nota de risco primeiro, e o detalhe de cada ativo: nota, achados abertos por severidade, tipo, host, IP, situação, última varredura e descrição. O detalhe usa os campos da própria lista, sem endpoint novo. Não há cadastro, edição nem exclusão. Quem decide o acesso é o servidor: `PERFIL_SEM_PERMISSAO` aparece como "sem acesso", um 403 de código desconhecido ganha uma mensagem neutra, `CIENCIA_AVISO_PENDENTE` leva ao aviso, e o app não tenta de novo. Nota ou contagem que o servidor não mandou aparece como "—", nunca como zero. No modo demo os seis ativos são os do mock do frontend.

No **modo API** a Nova campanha pede só nome, modelo e destinatários: o backend não tem grupo-alvo nem data, e quem decide o domínio e as contas que podem receber é ele (o 422 aparece no formulário com a mensagem do backend). **Atenção:** criar campanha em produção dispara e-mail simulado para contas reais. Na demonstração, use só um destinatário de teste interno.

### APK Android (EAS Build)

O `eas.json` tem o perfil `preview`, que gera um APK de instalação direta para celular ou tablet Android (não há build de iOS). A base da API **não fica no repositório**: ela vem da variável de ambiente `preview` do EAS (`EXPO_PUBLIC_API_BASE_URL`, criada com `eas env:create`). Por isso esse APK roda em **modo API**; o modo demo é a versão web (`npm run web` sem `.env`) ou um build sem a variável.

```bash
npx eas-cli login
npx eas-cli build --platform android --profile preview
```

## Scripts

| Comando | O que faz |
|---|---|
| `npm test` | Jest (jest-expo + Testing Library) <!-- números: coordenador preenche --> |
| `npm run typecheck` | `tsc --noEmit` com TypeScript estrito |
| `npm run export:web` | `expo export --platform web` (gera `dist/`) |
| `npx expo-doctor` | confere dependências e configuração do SDK |

## Estrutura

```
Baluarte-Mobile/
  App.tsx                  fontes + splash + SafeAreaProvider + providers + rotas
  app.json                 nome "Baluarte", tema escuro, fundo #0B1220, ícones e splash da marca
  src/
    theme/                 tokens: colors, typography, spacing, icons (Lucide), fonts
    components/<Nome>/     index.tsx (componente) + styles.ts (StyleSheet)
    screens/<Nome>/        index.tsx (tela) + styles.ts
    routes/                auth.routes, app.routes, notice.routes, pilha do Colaborador, index.tsx (troca pela sessão e pelo perfil), options.ts, linking.ts (URLs na web)
    contexts/              auth, campaigns, trainings, collaborator, toast (+ AppProviders)
    data/                  users, campaigns, trainings, groups, templates, assets, monitoringNotice, repository (+ mocks)
    lib/                   format (datas pt-BR), validation, auth, campaigns (regras), assets, notice, upload (limites do envio), labels, api/ (cliente, repositórios, mappers, token)
    types/                 modelos de domínio e tipos da navegação
    test-utils/            renderApp(), relógio congelado para os testes
    __tests__/             lib/, routes/, components/, screens/
```

Telas: `Login`, `Notice` (aviso de monitoramento), `Home`, `NewCampaign`, `CampaignDetails`, `Assets`, `AssetDetails` e, na pilha do Colaborador, `AnalyzeFile` (Analisar anexo) e `Analyses` (Histórico). <!-- conferir na integração: nomes das telas e do arquivo de rotas do Colaborador -->

Componentes: `Screen`, `Header`, `BackButton`, `BaluarteMark`, `BastionRings`, `Wordmark`, `Button`, `ButtonIcon`, `SquareButton`, `FormField`, `TextField`, `PasswordField`, `SmallInput`, `TextArea`, `ErrorBanner`, `TemplateSelect`, `TemplateCard`, `GroupSelect`, `GroupPickerModal`, `StatusPill`, `StageBadge`, `Tag`, `CampaignListItem`, `RecipientListItem`, `ListHeader`, `ListDivider`, `KpiRow`, `CampaignBanner`, `Avatar`, `InfoNote`, `BulletList`, `SectionCard`, `ProgressBar`, `Toast`, `ToastOffset`, `ConfirmDialog`.

As decisões de código (para a apresentação) estão em [`ESCOLHAS.md`](./ESCOLHAS.md).

## Documentação

| Arquivo | Conteúdo |
|---|---|
| [`ESCOLHAS.md`](./ESCOLHAS.md) | decisões de estrutura, componentes, estado e estilização (para a apresentação) |
| [`docs/spec.md`](./docs/spec.md) | especificação usada para construir o app (telas, tokens, dados, comportamento, testes) |
| [`docs/referencias/`](./docs/referencias/) | capturas das telas do Figma (375×812) usadas na comparação visual |
| [`docs/VALIDACAO.md`](./docs/VALIDACAO.md) | resultado da validação (tipos, testes, build web, expo-doctor, fluxo no navegador e teste de independência) |
| [`docs/ROTEIRO-VIDEO-AT2.md`](./docs/ROTEIRO-VIDEO-AT2.md) | roteiro do vídeo de 30 s da AT2, com preparação, legendas e plano B |
| [`docs/APRESENTACAO-AT2.md`](./docs/APRESENTACAO-AT2.md) | guia de fala da AT2: problema, o que é novo, real × mock, limitações |
