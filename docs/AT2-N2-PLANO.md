# AT2-N2 — Plano de desenvolvimento

> Programação de App (UCB) · última atividade da disciplina · rascunho de 25/11/2026.
> Entrega: vídeo de ~30 s no AVA + apresentação em sala (data a confirmar).
> Critérios: (1) resolver um problema real, (2) UI/UX, (3) funcionamento.

## 1. Diagnóstico: dá para usar a base do Baluarte?

**Dá, e é a melhor base disponível. Mas entregar o app como ele está hoje é o caminho mais fraco.**

### A base está saudável

- Repositório certo: `ProgramacaodeApp/Baluarte-Mobile` (GitHub `Leonardolraf/Baluarte-Mobile`), `main` em `260afa5`.
- Conferido em 25/11/2026: `tsc` sem erro, **150/150 testes em 19 suítes**, árvore limpa.
- Já tem: dois modos de dados (demo e API real), token em `expo-secure-store`, RBAC, tela do aviso de monitoramento, APK via EAS (build `1b215fa6`, testado num celular).

> **Atenção: o caminho `Baluarte/baluarte-mobile` (dentro do repositório do TCC) é uma cópia antiga.**
> É um *subtree* do commit `5c4c7c6` (19/10). Não tem Ativos nem a tela do aviso, e ainda tem as telas que saíram na versão enxuta. **Não desenvolver ali.**

### Por que o app atual não basta para a AT2

1. **O app atual é um console de administrador no celular.** Criar campanha de phishing e listar ativos são tarefas de mesa, feitas no portal web. No celular é o uso menos convincente, e isso pesa justamente em "problema real" e "UX".
2. **Ele barra quem mais usaria o celular.** O risco humano está no **colaborador**: é ele que recebe o e-mail suspeito no celular, abre o anexo e faz o treinamento. Hoje o Colaborador recebe "não tem acesso às campanhas neste app".
3. **Pode parecer trabalho reciclado.** Estas mesmas telas já foram a entrega anterior desta disciplina (Login/Home/Detalhes/Agendar adaptados ao Baluarte) e a demonstração do TCC em 25/11. Se o vídeo da AT2 mostrar as mesmas telas, o professor pode dizer, com razão, que nada foi construído para a AT2. **É preciso uma diferença visível.**
4. **A demonstração tem riscos.** O Expo Go da loja está no SDK 58 e o projeto está no 57, então o Expo Go do celular provavelmente **não abre** o projeto. O modo API na web é bloqueado pelo CORS do Funnel. O modo API no celular depende da VM e da rede da faculdade.

### Recomendação

Manter a base e criar **"Baluarte Colaborador": o lado do funcionário no mesmo app.**
O Administrador e o Analista continuam com o que já existe. O Colaborador ganha um fluxo próprio, pensado para o celular. O backend já tem as rotas (seção 3), então o modo API funciona sem mexer no backend.

O que dizer em sala: *"Empresas de médio porte perdem dinheiro com golpes de e-mail. O Baluarte mede esse risco, e o app coloca a defesa no bolso do funcionário: ele analisa um anexo suspeito antes de abrir, faz o treinamento curto logo depois de cair numa simulação e acompanha a própria resiliência."*

**Alternativa descartada:** um app novo, sem ligação com o Baluarte. Ele começaria do zero, sem backend real e sem testes. Só vale se o professor recusar o Baluarte; nesse caso, este plano muda.

## 2. Escopo

### Entra (MoSCoW)

| Prioridade | Item | Modo demo | Modo API |
|---|---|---|---|
| **Must** | Login do Colaborador liberado; rotas escolhidas pelo perfil | mock | `POST /login`, `GET /me` |
| **Must** | **Meu painel**: resiliência a phishing, risco humano, treinamento pendente | mock | `GET /dashboard` |
| **Must** | **Treinamento**: conteúdo curto + "concluir"; o painel atualiza depois | mock (a tela `Training` ainda existe em `src/screens/`, só saiu das rotas) | `GET /treinamentos/:token`, `POST .../concluir` |
| **Must** | **Analisar anexo**: escolher um arquivo no celular → resultado (limpo / malicioso) | mock com regra fixa (arquivo de teste EICAR = malicioso) | `POST /arquivos/analise` (ClamAV + VirusTotal) |
| **Should** | Histórico das minhas análises | mock | `GET /arquivos/analises` |
| **Should** | Dados do modo demo persistidos no aparelho (sobrevivem a fechar o app) | `AsyncStorage` | — |
| **Should** | Frames novos no Figma: página "Mobile — Colaborador" | — | — |
| **Could** | Notificação local "Você tem um treinamento pendente" | `expo-notifications` (local) | idem |
| **Could** | Abrir o treinamento direto pelo link do e-mail simulado (deep link `baluarte://`) | — | só no APK |

### Não entra

- Rotas ou mudanças no backend: ele fica como está na VM.
- "Reportar um e-mail qualquer": o backend só registra o reporte da **simulação**, pelo link do e-mail. Um reporte genérico exigiria uma rota nova.
- Atualizar o projeto para o SDK 58: o risco é alto e o ganho é só abrir no Expo Go. A demonstração usa APK.
- Mexer na cópia `Baluarte/baluarte-mobile` do repositório do TCC.

## 3. Rotas do backend que o fluxo do Colaborador usa

Conferido no código (`backend/src/routes`, `main` em `d99efab`). Todas exigem login (`exigeToken`), não dependem de perfil de operador e passam pelo gate de ciência do aviso:

| Rota | Uso no app |
|---|---|
| `GET /dashboard` | Meu painel (resiliência, risco humano, treinamento pendente) |
| `GET /treinamentos/:token` · `POST /treinamentos/:token/concluir` | Treinamento dentro do app (`:token` = id do evento da campanha) |
| `POST /arquivos/analise` | Analisar anexo (multipart, 1 arquivo, limite por hora) |
| `GET /arquivos/analises` | Histórico (o Colaborador vê só o dele) |
| `GET /monitoramento/aviso` · `POST /monitoramento/ciencia` | Já existe no app |

**A conferir na Fase 1:** o formato exato de cada resposta e se a VM (`20ef962`) já tem todas essas rotas. A primeira tarefa da implementação é medir isso com `curl`. Um contrato relatado não substitui o código.

## 4. Fases

A data da apresentação define o corte. Se o prazo apertar, as fases 1–3 e 5 são o mínimo; a 4 cai para "Should".

| Fase | O que sai | Pronto quando |
|---|---|---|
| **0. Decisão** (você) | Ok para o escopo acima; data da apresentação; perguntar ao professor se o Baluarte vale para a AT2 | As três respostas existem |
| **1. Contrato** | Payloads reais das rotas da seção 3 anotados em `docs/spec.md` | `curl` com conta Colaborador de teste (você roda a parte com senha) |
| **2. Dados** | `CollaboratorRepository` (demo + API), mappers e tipos | Testes unitários do mapper e do repositório verdes |
| **3. Telas** | Rotas por perfil, Meu painel, Treinamento religado, Analisar anexo, Histórico | Testes de tela verdes; fluxo completo na web em modo demo |
| **4. Protótipo** | Página "Mobile — Colaborador" no Figma `enX0R3…`, gerada das telas reais pelo mesmo pipeline da página "Mobile (app)" | Frames conferidos (ícones sem recorte) |
| **5. Aparelho** | APK novo (EAS `preview`); smoke no celular nos dois modos | Você confirma no aparelho |
| **6. Entrega** | Vídeo de 30 s, guia de apresentação, README atualizado, merge na `main` com o seu ok | Vídeo enviado no AVA |

Regras de sempre: branch `feat/at2-colaborador`; commits só no seu nome, sem coautoria; merge na `main` só com o seu "pode".

## 5. Roteiro do vídeo (30 s)

Gravar no **APK em modo demo** (não depende de rede). Uma ação por corte, com legenda curta.

| Tempo | Tela | Legenda |
|---|---|---|
| 0–4 s | Login como colaborador | "Baluarte: segurança contra golpes de e-mail" |
| 4–10 s | Meu painel | "Sua resiliência a phishing, medida nas simulações" |
| 10–18 s | Analisar anexo → resultado "malicioso" | "Recebeu um anexo estranho? Analise antes de abrir" |
| 18–25 s | Treinamento → concluir → painel atualizado | "Caiu numa simulação? Treinamento de 5 min na hora" |
| 25–30 s | Troca para Admin → campanha com o funil | "E a empresa acompanha o risco humano" |

## 6. Riscos

| Risco | Efeito | Saída |
|---|---|---|
| Professor considera o Baluarte reaproveitado | Nota de "problema real"/esforço cai | Perguntar antes (Fase 0); mostrar a diferença AT1 → AT2 no vídeo e na fala |
| Expo Go (SDK 58) não abre o projeto (SDK 57) | Sem demo pelo QR code | APK instalado no celular antes da aula; web em modo demo como plano B |
| VM fora do ar ou rede bloqueada na sala | Modo API falha ao vivo | Apresentar em modo demo; o modo API vira bônus |
| Limite de análises por hora no backend | "Analisar anexo" recusa no meio da demo | Não ensaiar contra a produção minutos antes; o 429 aparece como mensagem no app |
| Arquivo EICAR no celular | Antivírus do aparelho pode apagar o arquivo | Gerar o EICAR na hora pelo app (modo demo) ou guardar dentro de um `.zip` |
| Figma diverge do app | Professor compara os dois | Fase 4 gera o Figma das telas reais |

## 7. Pendências que dependem de você

1. Data da apresentação em sala.
2. Ok para o escopo "Baluarte Colaborador" (ou outro caminho).
3. Perguntar ao professor se o Baluarte vale como projeto da AT2.
4. Conta Colaborador de teste no backend, para a Fase 1 e para o smoke (eu não digito senha em host remoto).
