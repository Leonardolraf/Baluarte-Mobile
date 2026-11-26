# Revisão crítica — AT2-N2 (plano e arquitetura)

> Revisão de 25/11/2026 sobre `docs/AT2-N2-PLANO.md` e `docs/AT2-N2-ARQUITETURA.md`, feita por sessão que não escreveu os documentos.
> App conferido em `260afa5` (`main`). Backend conferido em `d99efab` (`main`); o clone local está na branch `docs/readme-testes-jmeter` (`e88beae`), com `backend/src` idêntico ao da `main`.
> Rodei `npm run typecheck` e `npx jest --ci` no app. **Não rodei nada contra a VM nem contra a produção.**
> Caminhos `backend/...` são do repositório do TCC; caminhos `src/...` são do app.

## Resumo

Os dois documentos partem de três premissas que o código desmente:

1. **"Meu painel" não existe no backend.** O `GET /dashboard` devolve ao Colaborador dois números **da empresa inteira** e nada sobre ele.
2. **"Concluir o treinamento atualiza o painel" é falso.** Nenhum campo que o Colaborador recebe muda com a conclusão, e o plano não diz de onde o app tira o id do treinamento.
3. **"A tela `Training` ainda existe" é falso.** Ela foi apagada no commit `792f3f1`, junto com o teste.

Somando a isso o vídeo gravado só em modo demo, a entrega como está escrita mostra telas de um produto que o backend não tem. O item que se sustenta de ponta a ponta é **Analisar anexo**, e ele é o que mais exige trabalho que os documentos não contaram (multipart, tempo limite, módulo nativo, APK).

---

## 1. Achados

### Crítico

#### C1. O "Meu painel" mostra dados da empresa, não do colaborador

- **Problema:** o plano promete "resiliência a phishing, risco humano, treinamento pendente" do próprio colaborador a partir do `GET /dashboard`; a rota devolve agregados de todas as campanhas da empresa e não tem treinamento pendente.
- **Evidência:** PLANO §2 (linha "Meu painel"), §3 e §5 (legenda "Sua resiliência a phishing"); ARQUITETURA §1 ("Vê a própria resiliência") e §4. No código: `backend/src/services/dashboard.service.ts:57-61` calcula resiliência e risco humano sobre `listarComEventos()`, sem filtro por usuário; `:63-87` devolve ao não operador só `resilienciaPhishing` e `riscoHumano`, com todo o resto `null` ou lista vazia. `backend/src/controllers/dashboard.controller.ts:10` passa só o perfil ao service, nunca o id do usuário. `riscoHumano` e `totais` em `backend/src/services/campanhaMetricas.service.ts:74-89`.
- **Cenário:** em modo API, dois colaboradores diferentes abrem o app e veem exatamente os mesmos dois números. Em sala, o professor pergunta "essa resiliência é sua?" e a resposta honesta é não. A legenda do vídeo afirma o contrário.
- **Vazamento?** Não achei. O service documenta que resiliência e risco humano são visíveis aos três perfis (RN-006) e zera o que é técnico. O problema é de rótulo, não de acesso.
- **Correção:** escolher uma das três e escrever nos dois documentos:
  1. renomear para "Resiliência da empresa" e montar a parte pessoal com o que existe (`GET /arquivos/campanhas-recebidas` + `GET /treinamentos/:id`, ver C2);
  2. aceitar uma rota nova no backend para o painel pessoal, o que derruba a decisão D6;
  3. tirar o painel do centro da entrega e fazer de "Analisar anexo" a tela principal.
  Em qualquer caso, o mock tem de devolver o mesmo formato e a mesma semântica da API.

#### C2. O treinamento não tem fonte de id, e concluir não muda o painel

- **Problema:** o plano não diz de onde o app do Colaborador tira o id do evento, e promete que "o painel atualiza depois" de concluir, o que o backend não faz.
- **Evidência:** PLANO §2 (linha "Treinamento"), §3 e §5 (corte 18–25 s); ARQUITETURA §6 ("Ao concluir o treinamento, recarrega o painel"). No código:
  - o `GET /dashboard` do Colaborador não traz evento nem treinamento (`dashboard.service.ts:63-87`);
  - a única rota que entrega ao Colaborador os ids dos próprios eventos é `GET /arquivos/campanhas-recebidas` (`backend/src/routes/analiseArquivo.routes.ts:11`, `backend/src/services/analiseArquivo.service.ts:260-270`, consulta em `backend/src/repositories/analiseArquivo.repository.ts:219-231`). Nenhum dos dois documentos cita essa rota;
  - a conclusão grava `treinou` (`backend/src/services/treinamento.service.ts:67-73`), mas resiliência é `1 − clicados/enviados` (`dashboard.service.ts:59`) e risco humano usa clique e submissão (`campanhaMetricas.service.ts:74-82`). `treinou` não entra em nenhum dos dois, e `colaboradoresTreinados` vem `null` para o Colaborador (`dashboard.service.ts:76`).
- **Cenário:** na Fase 2 o `CollaboratorRepository.training(token)` não tem o que passar como `token`. Na Fase 3, "concluir → painel atualizado" só funciona no mock, que passa a inventar um comportamento que a API não tem; no smoke em modo API o painel fica igual.
- **O que funciona:** o backend confere a posse. Id de outra pessoa dá `403 TREINAMENTO_DE_OUTRO_USUARIO` e id inexistente dá 404 (`treinamento.service.ts:52-58`, `backend/src/models/treinamento.model.ts:38-40`).
- **Correção:** incluir `GET /arquivos/campanhas-recebidas` no contrato (PLANO §3) e na interface do repositório. Definir "treinamento pendente" como dado derivado no app (evento recebido cujo `GET /treinamentos/:id` traz `progresso: 0`) e dizer o custo: uma chamada por evento, até 50. O que muda depois de concluir é essa lista, não os índices; a legenda e o roteiro têm de dizer isso. Ler também o achado A6 antes de adotar essa saída.

#### C3. O vídeo como roteirizado prova tela, não funcionamento

- **Problema:** o roteiro manda gravar tudo em modo demo, onde o "malicioso" sai de uma regra fixa do mock e o "painel atualizado" não existe na API (C1, C2).
- **Evidência:** PLANO §5 ("Gravar no APK em modo demo") e §6; ARQUITETURA §5 (regra EICAR do mock) e D4 ("Modo demo como padrão da apresentação").
- **Cenário:** o critério (3) é funcionamento. O professor vê um cartão vermelho que nenhum antivírus produziu e pode dizer, com razão, que é um protótipo navegável. Se ele pedir para analisar um arquivo dele, o mock responde "limpo" para qualquer coisa.
- **Correção:** gravar o corte de "Analisar anexo" em **modo API**, mostrando o que só o servidor sabe: o nome da assinatura do ClamAV, o SHA-256 e a segunda opinião do VirusTotal (`AnaliseDto` em `backend/src/models/analiseArquivo.model.ts:101-116`). Como prova extra, a mesma análise aparecendo no histórico do portal web. O modo demo fica como plano B declarado na fala ("sem rede, o app roda com dados de demonstração"), nunca apresentado como resultado real.

### Alto

#### A1. A tela `Training` não existe mais; "reaproveitar" é reescrever

- **Problema:** os documentos afirmam que a tela está em `src/screens/` e só saiu das rotas; os arquivos foram apagados.
- **Evidência:** PLANO §2 ("a tela `Training` ainda existe em `src/screens/`, só saiu das rotas"); ARQUITETURA §4 ("reaproveita src/screens/Training"). `src/screens/Training/` é uma pasta vazia no disco, fora do git. O commit `792f3f1` removeu `src/screens/Training/index.tsx` (106 linhas), `styles.ts` (58), `src/__tests__/screens/Training.test.tsx` (139), a rota em `src/routes/app.routes.tsx`, a entrada em `src/routes/linking.ts` e o tipo em `src/types/navigation.ts:8-14`.
- **A tela antiga também não serve como está:**
  - era indexada por módulo (`TrainingId` = `trn-urgency`…), e a API é indexada por evento;
  - o botão alternava concluído ↔ não concluído (`src/contexts/trainings.tsx:35-44`); na API a conclusão é de mão única e idempotente;
  - mostrava resumo, 3 seções e 4 + 4 itens (`src/data/trainings.ts`); a API devolve título, tipo de ataque, código, duração e 3 + 3 itens, sem resumo nem seções (`backend/src/models/treinamento.model.ts:10-35`).
- **Cenário:** a Fase 3 estima "Treinamento religado" como religar uma rota. Na prática é recuperar do histórico, trocar o modelo de dados, refazer o teste e desenhar a tela para dois formatos de conteúdo.
- **Correção:** corrigir a afirmação nos dois documentos e tratar o item como tela nova. Decidir o que fazer com `TrainingsProvider` e `src/data/trainings.ts`, que continuam no código sem uso (ver M3).

#### A2. O modo é fixado no build: não existe "APK em modo demo" hoje

- **Problema:** o plano fala em gravar "no APK em modo demo", fazer "smoke no celular nos dois modos" e "apresentar em modo demo" se a VM cair, como se o modo fosse uma chave no aparelho.
- **Evidência:** PLANO §4 (Fase 5), §5 e §6; ARQUITETURA D4. O modo vem de `EXPO_PUBLIC_API_BASE_URL` em tempo de build (`src/lib/config.ts`, `IS_API_MODE`). O único perfil do `eas.json` é `preview`, com `environment: preview`, e o README diz que essa variável existe no EAS. Logo, o APK atual é modo API.
- **Cenário:** na sala, a VM cai. Para "trocar para o modo demo" é preciso instalar outro APK. Os dois têm o mesmo `android.package` (`com.baluarte.mobile`, `app.json`), então um substitui o outro; não dá para ter os dois lado a lado no mesmo aparelho.
- **Correção:** criar um segundo perfil de build sem a variável e decidir como os dois convivem (identificador de pacote diferente por perfil, ou dois aparelhos, ou web em modo demo como plano B). Contar dois builds na Fase 5. Dizer no plano em qual modo cada corte do vídeo é gravado.

#### A3. O cliente HTTP não envia arquivo, e os limites do app e do backend não foram alinhados

- **Problema:** a arquitetura descreve o envio multipart como se o `client.ts` já o suportasse; ele só monta JSON, corta em 15 s e descarta metade do envelope.
- **Evidência:** ARQUITETURA §5 ("O `client.ts` trata as duas plataformas", no presente e sem 🆕; "valida o tamanho antes de enviar", sem número). No código:
  - `src/lib/api/client.ts:64` fixa `Content-Type: application/json` sempre que há corpo, e `:78` faz `JSON.stringify`. Com `FormData` isso quebra o envio: o backend exige `multipart/form-data` com boundary (`backend/src/controllers/analiseArquivo.controller.ts:113`) e responde `400 ARQUIVO_OBRIGATORIO`;
  - `client.ts:61` corta em 15 s. No servidor o clamd tem até 300 s (`backend/src/config/antivirus.ts:25`) e a consulta ao VirusTotal até 8 s (`backend/src/config/virustotal.ts`, `tempoLimite`), depois do envio;
  - `client.ts:95` devolve só `dados`. A `mensagem` do resultado e o `resumo` (total, página, tamanho do histórico, e `selecionada` das campanhas recebidas) se perdem. A interface `analyses(page): Promise<Page<FileAnalysis>>` da ARQUITETURA §3 não tem de onde tirar o total;
  - limites reais: 250 MB por arquivo (`analiseArquivo.model.ts:20`), 20 análises por hora (`:25`), 2 simultâneas (`:33`), campo do formulário `arquivo` (`:57`), ociosidade de 60 s e teto de 30 min no envio (`backend/src/middlewares/tempoRequisicao.middleware.ts:16,22`). Os documentos só citam "limite por hora".
- **Cenário:** arquivo de alguns MB no 4G. Aos 15 s o app aborta e mostra "Não foi possível conectar à API". Se o corpo já tinha chegado inteiro, o servidor termina a análise e consome uma das 20 vagas. O usuário tenta de novo: análise duplicada no histórico e, na terceira tentativa em paralelo, `429 ANALISES_SIMULTANEAS`.
- **Correção:** especificar na arquitetura um caminho de envio próprio: sem `Content-Type` manual, tempo limite longo e separado do das leituras, botão cancelar, e bloqueio de reenvio enquanto houver análise em curso. Devolver o envelope inteiro onde a tela precisa de `mensagem` e `resumo`. Declarar o limite de tamanho do app (pode ser menor que 250 MB; dizer qual e por quê). Marcar tudo isso com 🆕.

#### A4. O bloqueio do Colaborador está em três pontos; a arquitetura trata um

- **Problema:** a arquitetura diz que a regra "sai do login" em `lib/auth.ts`; o modo API tem dois bloqueios próprios que continuariam de pé.
- **Evidência:** ARQUITETURA §4, último parágrafo. No código:
  - modo demo: `src/lib/auth.ts:37-39`;
  - modo API, login: `src/lib/api/apiRepository.ts:78-81`, que ainda chama `signOut()` e encerra a sessão no servidor;
  - modo API, reabertura: `src/lib/api/apiRepository.ts:101` devolve `null` para o Colaborador sem limpar o token.
- **Cenário:** se só `lib/auth.ts` mudar, o Colaborador entra no modo demo e continua barrado no modo API. Se o login for liberado e o `restoreSession` esquecido, o Colaborador entra, fecha o app, reabre e cai no Login toda vez, com um token órfão guardado no aparelho.
- **Testes que hoje exigem o bloqueio e terão de ser invertidos:** `src/__tests__/lib/auth.test.ts:26`, `src/__tests__/lib/apiRepository.test.ts:91`, `src/__tests__/screens/Login.test.tsx:50`. O plano de testes não fala deles.
- **Correção:** listar os três pontos na arquitetura e os três testes no plano de testes. Acrescentar um teste de `restoreSession` com perfil Colaborador.

#### A5. Módulos nativos novos só são testados na Fase 5

- **Problema:** o escopo exige módulos nativos que não estão no projeto, e o primeiro APK com eles só sai depois de todas as telas prontas.
- **Evidência:** PLANO §2 e §4; ARQUITETURA §5 e §8. O `package.json` não tem `expo-document-picker`, `AsyncStorage`, `expo-notifications`, nem nada para ler conteúdo de arquivo (a regra EICAR do mock precisa disso). O `app.json` não tem `scheme`. O README afirma "nenhum módulo nativo extra". A própria ARQUITETURA §8 diz que Jest e web não provam o lado nativo.
- **Cenário:** as Fases 2 a 4 são validadas com o seletor de arquivo simulado. Na Fase 5 o seletor real devolve um caminho que o `fetch` não lê, ou o build falha por configuração de plugin. O conserto custa outro build do EAS, na véspera.
- **Correção:** antes da Fase 2, um APK de fumaça com o seletor de arquivo e um envio real para um backend local. Cada módulo do escopo "Should/Could" que ficar entra nesse mesmo build, para não pagar um build por módulo. Corrigir o README.

#### A6. Listar campanhas recebidas e notificar "treinamento pendente" entrega a simulação

- **Problema:** a única fonte de treinamentos do Colaborador (C2) lista toda campanha que ele recebeu, com o nome, tenha ele clicado ou não, e a API não informa se houve clique.
- **Evidência:** PLANO §2 (linhas "Treinamento" e "Notificação local"). `campanhasRecebidas` filtra só por `enviadoEm` (`backend/src/repositories/analiseArquivo.repository.ts:219-231`) e devolve `campanha.nome`. `dadosTreinamento` não devolve `clicadoEm` (`backend/src/models/treinamento.model.ts:43-51`). A conclusão pelo app não exige clique (`treinamento.service.ts:67-73`), mas só conta como "treinado" quem clicou (`campanhaMetricas.service.ts:27-29`).
- **Cenário:** campanha ativa. O colaborador ainda não abriu o e-mail e o celular avisa "Você tem um treinamento pendente: Simulação Q4 – Financeiro". Ele fica sabendo que o e-mail é teste, não clica, e a taxa de clique da empresa, que é o que o produto mede, sai melhor do que a realidade. A legenda "Caiu numa simulação? Treinamento na hora" também não se sustenta: o app não sabe quem caiu.
- **Correção:** cortar a notificação. No treinamento, não rotular como "pendente" o que o app não sabe se é; mostrar como "Treinamentos das simulações que você recebeu" e, de preferência, só os de campanhas já encerradas, se a Fase 1 confirmar que dá para saber isso por essas rotas. Registrar a limitação como decisão.

#### A7. O cartão "Limpo" contradiz a regra do backend

- **Problema:** a arquitetura mostra o resultado como "Limpo" ou "Malicioso: não abra"; o backend nunca afirma que um arquivo é seguro e nem toda `AMEACA` é malware.
- **Evidência:** ARQUITETURA §5 (diagrama e texto); PLANO §2 ("resultado (limpo / malicioso)"). No backend: a mensagem do resultado sem detecção é "Nenhuma ameaça conhecida encontrada", com o comentário "Nunca afirma 'arquivo seguro'" (`analiseArquivo.model.ts:59-60`). `AMEACA` também cobre arquivo que o antivírus não conseguiu ler inteiro e variante de Zip64, "por precaução" (`:149-160`, `:178-184`). A segunda opinião do VirusTotal pode vir `MALICIOSO` com o ClamAV em `LIMPO`, ou `INDISPONIVEL`/`DESLIGADO` (`backend/src/models/segundaOpiniao.model.ts:7-10`).
- **Cenário:** arquivo com malware novo, que o ClamAV não conhece e o VirusTotal já marca. O app mostra um cartão verde "Limpo". É a classe de defeito "ausência de dado não é ausência de risco", num app de segurança, na tela principal.
- **Correção:** usar o texto do servidor. Três estados na tela: ameaça encontrada, nenhuma ameaça conhecida (com a ressalva visível) e não analisado por inteiro. A segunda opinião aparece sempre, inclusive quando está indisponível. O mapper preserva `ameaca`, `regraPropria` e `segundaOpiniao` como vieram; campo ausente fica desconhecido.

#### A8. Fase 0 sem data, fases sem estimativa e pré-condições do modo API fora da lista

- **Problema:** o plano diz que "a data da apresentação define o corte", mas nenhuma fase tem tamanho, e o smoke em modo API depende de coisas que ninguém listou.
- **Evidência:** PLANO §4 e §7.
- **O que trava se não chegar:**
  - **Resposta do professor:** se ele recusar o Baluarte, tudo depois da Fase 0 é descartado. Não começar a Fase 2 sem ela.
  - **Data:** sem ela não há como decidir entre o escopo inteiro e o mínimo.
  - **Conta Colaborador de teste:** precisa existir, ter dado ciência do aviso e, para o treinamento, **ter recebido uma campanha**. Sem evento, `GET /arquivos/campanhas-recebidas` vem vazio e não há id para o `curl` da Fase 1 nem treinamento para mostrar. Criar esse evento significa um operador criar campanha em produção, o que dispara e-mail real. O plano não diz quem faz isso nem com qual destinatário.
  - **VM:** as rotas existem no commit `20ef962` (conferido no git, ver seção 2). O que resta conferir é se a VM está nesse commit e se o ClamAV e a chave do VirusTotal estão configurados; sem ClamAV a rota responde `503 ANTIVIRUS_INDISPONIVEL` (`analiseArquivo.service.ts:59`).
- **Correção:** fixar agora uma data-limite hipotética (a pior plausível) e marcar o corte por ela. Acrescentar as pré-condições da conta de teste ao PLANO §7.

### Médio

#### M1. Tratamento de erros: o que a arquitetura descreve não cobre o que as rotas devolvem

- **Problema:** a arquitetura cita 401, 403 e "429 (limite por hora)"; as rotas novas devolvem mais códigos, e a regra de 401 descrita não é o que o app faz hoje.
- **Evidência:** ARQUITETURA §5 (nota do diagrama), §7 e §8.
  - Três 429 diferentes na análise: `MUITAS_ANALISES`, `ANALISES_SIMULTANEAS`, `LIMITE_ANEXOS_CAMPANHA` (`analiseArquivo.service.ts:43-44`, `:83-86`). Só o primeiro é "tente mais tarde"; o segundo é "aguarde a análise em curso".
  - Sem tratamento descrito: `413 ARQUIVO_MUITO_GRANDE` (`:143-144`), `503 ANTIVIRUS_INDISPONIVEL` (`:59`), `408 ENVIO_PARADO` e `ENVIO_TEMPO_MAXIMO`, `400 ARQUIVO_OBRIGATORIO` e `ENVIO_INTERROMPIDO` (`analiseArquivo.controller.ts:18-24`), `404 TREINAMENTO_NAO_ENCONTRADO` e `403 TREINAMENTO_DE_OUTRO_USUARIO` (`treinamento.service.ts:54-56`).
  - §7 diz "O app trata 401 como fim da sessão". Hoje isso só acontece na reabertura (`apiRepository.ts:110`). Um 401 no meio do uso vira erro genérico com "Tentar de novo" (`src/screens/Assets/load.ts:25-31`, e o `catch` de `src/contexts/campaigns.tsx`), que nunca resolve.
  - A nota do diagrama diz que o 403 de ciência "vira mensagem na tela". A regra do app, descrita no README e em `src/lib/notice.ts`, é levar à tela do aviso.
- **Cenário:** antivírus fora do ar na VM durante a demo. O app mostra erro genérico e o botão "tentar de novo" gasta as tentativas.
- **Correção:** uma tabela código → o que a tela mostra → se oferece repetir. Decidir o 401 no meio do uso (sair para o Login) e implementar para as telas novas.

#### M2. A pilha por perfil não resolve os providers

- **Problema:** a decisão D3 separa as telas, mas os providers são globais.
- **Evidência:** ARQUITETURA §3, §6 e D3. `src/contexts/index.tsx:20-30` monta `CampaignsProvider` e `TrainingsProvider` para qualquer usuário. Em modo API, `src/contexts/campaigns.tsx:50-63` chama `GET /campanhas` assim que há sessão, sem olhar o perfil; para o Colaborador a rota exige operador (`backend/src/routes/campanha.routes.ts:10`).
- **Cenário:** todo login de Colaborador em modo API faz uma chamada que responde `403 PERFIL_SEM_PERMISSAO`. Não aparece na tela, mas suja o log e contradiz "cada público vê só o que usa". A tabela de contexts da ARQUITETURA §6 também omite o `trainings`, que existe e fica órfão ao lado do novo `collaborator`.
- **Correção:** montar os providers de dados dentro de cada pilha, ou condicionar a carga ao perfil. Dizer na arquitetura o destino do `TrainingsProvider`.

#### M3. A regra EICAR do modo demo custa mais do que parece, e a persistência não foi especificada

- **Problema:** decidir "malicioso" pelo conteúdo exige ler o arquivo nas duas plataformas, e os dados em `AsyncStorage` não têm regra de dono nem de limpeza.
- **Evidência:** PLANO §2 e §6 (linha EICAR); ARQUITETURA §2, §3 e §5.
  - Ler conteúdo no celular pede mais um módulo nativo; na web é `Blob`. Dois caminhos de código só para o mock.
  - O plano sugere "gerar o EICAR na hora pelo app": isso é gravar arquivo no aparelho (outro módulo) e deixar a assinatura de teste dentro do pacote do app. A outra saída sugerida, guardar num `.zip`, faz o mock responder "limpo", a menos que ele descompacte; o ClamAV real detecta dentro do zip. Mock e API passam a divergir.
  - `AsyncStorage`: nenhum documento diz se os dados são separados por usuário ou se somem no logout. A ARQUITETURA §3 ainda descreve o modo demo como "em memória" na tabela e no diagrama de camadas, em contradição com o diagrama da §2. README e `ESCOLHAS.md` §10 dizem "tudo em memória".
- **Cenário:** no mesmo aparelho, entra o colaborador A, analisa um arquivo, sai; entra o B e vê o histórico do A.
- **Correção:** regra do mock pelo nome do arquivo (por exemplo, contém "eicar"), declarada como simulação. Cortar a persistência em `AsyncStorage`: não pesa em nenhum dos três critérios e traz módulo nativo, contradição de documentação e um risco de privacidade.

#### M4. O caminho do anexo até o app não está descrito

- **Problema:** "Recebeu um anexo estranho? Analise antes de abrir" pressupõe que o arquivo já está no armazenamento do celular.
- **Evidência:** PLANO §1 (fala em sala) e §5; ARQUITETURA §5 (o fluxo começa em "Escolher arquivo").
- **Cenário:** o professor avalia UX e pergunta como o anexo sai do e-mail e chega ao app. Hoje a resposta é: baixar o anexo suspeito para o aparelho, abrir o Baluarte, procurar o arquivo. São três passos, e o primeiro é justamente baixar o arquivo suspeito.
- **Correção:** assumir o fluxo real no roteiro e na fala, com o texto de orientação na própria tela ("salve o anexo sem abrir e escolha aqui"). Registrar "receber pelo menu Compartilhar do Android" como evolução, fora do escopo.

#### M5. O roteiro de 30 s não cabe e gasta tempo com as telas antigas

- **Problema:** cinco cortes, um deles com troca de conta, em 30 s.
- **Evidência:** PLANO §5.
  - Corte 5 (5 s): sair pelo avatar, confirmar, digitar e-mail e senha de Admin, abrir uma campanha. Não cabe sem edição pesada.
  - O corte 5 mostra exatamente as telas da entrega anterior, que o PLANO §1 aponta como risco de "trabalho reciclado".
  - Em modo API, depois do login aparece a tela do aviso se a conta não deu ciência; o roteiro não conta com isso.
  - "Treinamento de 5 min": o backend informa 6, 7 e 8 minutos (`treinamento.model.ts:15,23,31`).
  - Nenhuma legenda diz o que é novo.
- **Correção:** quatro cortes, sem troca de conta: login, painel, analisar anexo (em modo API, ver C3), treinamento. Primeira legenda dizendo o que a AT2 acrescenta. Sessões já abertas antes de gravar. Corrigir a duração e a legenda do painel (C1).

#### M6. O plano de testes tem buracos nos pontos de maior risco

- **Evidência:** ARQUITETURA §8.
  - **Escolha de pilha:** cobre "Colaborador cai no painel, Admin nas campanhas" pelo login. Falta a reabertura (`restoreSession`) e o caso de perfil desconhecido, que `roleFromPerfil` transforma em Colaborador (`src/lib/api/mappers.ts:41-42`).
  - **Multipart:** o Jest não exercita o `FormData` nativo nem o `Blob` do navegador. O teste de repositório só consegue afirmar que o corpo é `FormData`, que o campo se chama `arquivo` e que não há `Content-Type` manual. O resto é do aparelho.
  - **429:** citado sem distinguir os três códigos; faltam 413, 503 e o tempo limite do cliente.
  - **Checklist do aparelho:** lista layout, seletor, teclado e safe area. Falta: arquivo vindo de Downloads e de um app de nuvem, arquivo grande, modo avião no meio do envio, botão voltar durante o envio, segunda análise com uma em curso, e o caso de sessão restaurada como Colaborador.
- **Correção:** acrescentar esses casos à §8 e separar o que é do Jest do que é do aparelho.

#### M7. Deep link `baluarte://` não funciona com o e-mail que o backend envia

- **Problema:** o item "Could" assume que o link do e-mail pode abrir o app.
- **Evidência:** PLANO §2 (última linha). O link do e-mail é `https://<frontend>/t/<token>` (`backend/src/services/campanhaEmail.service.ts:36-39`), não `baluarte://`. O `<token>` é o token público do link, não o id do evento que `/treinamentos/:token` espera. Abrir o link público registra o clique (`treinamento.service.ts:79-89`). O `app.json` não tem `scheme`, e `src/routes/linking.ts` só é ligado na web.
- **Cenário:** para o app abrir a partir do e-mail seria preciso mudar o e-mail (backend) ou publicar a associação de domínio no frontend. As duas coisas estão fora do escopo declarado.
- **Correção:** cortar o item.

#### M8. Contradições entre os documentos novos e os que já existem

- **Evidência:**
  - **README:** manda rodar pelo Expo Go do SDK 57, que os documentos novos dizem não abrir mais; afirma "nenhum módulo nativo extra"; lista as telas `ResetPassword`, `ResetSent` e `Training` e a URL `/treinamentos/trn-urgency`, que não existem; conta Colaborador como "bloqueado pelo RBAC"; Figma `4Y3dexVBOGUzJjjvTWT4ZI`, enquanto o PLANO §4 cita `enX0R3…`; fala em "APK para o tablet", e o PLANO §1 em "testado num celular".
  - **ESCOLHAS.md:** §5 descreve duas pilhas com `Training`; §8 fala em 114 testes em 16 suítes; §11 descreve o aviso de ciência como mensagem na Home e tela "opcional", o contrário do README.
  - **docs/VALIDACAO.md:** 82 testes em 14 suítes, com `Training.test.tsx`.
  - **docs/spec.md:** especifica a tela Treinamento e a redefinição de senha; diz "O professor aprovou o uso do Baluarte" (era da entrega anterior) e "Não usar git".
  - **ARQUITETURA §1:** "Roda em Android e iOS (APK via EAS)". APK é só Android e não há build de iOS.
- **Cenário:** o professor abre o README do repositório público durante a apresentação e encontra instruções e números que não batem com o que está na tela.
- **Correção:** a Fase 6 diz só "README atualizado". Incluir `ESCOLHAS.md`, `VALIDACAO.md` (ou marcá-lo como registro histórico datado) e `spec.md` (idem). Dizer qual arquivo do Figma vale.

### Baixo

- **B1. "Sem gravar em disco" vale para a API, não para a cadeia toda.** ARQUITETURA §5. O código da API lê o arquivo em fluxo e não grava (`analiseArquivo.controller.ts:14-16`). O que o clamd faz com o fluxo recebido eu não conferi (seção 3). Escrever "a API não grava o arquivo".
- **B2. URLs da web para a pilha nova.** `src/routes/linking.ts:10-17` e o tipo `RootStackParamList` exigem que toda tela esteja listada; `linking.test.ts` confere os nomes. A arquitetura não cita o arquivo. Na web, `Home` ocupa o caminho `/campanhas`, que o Colaborador não tem.
- **B3. Perfil desconhecido vira Colaborador.** `mappers.ts:41-42`. Hoje isso bloqueia; depois da AT2 isso dá acesso à pilha do Colaborador. É o lado menos privilegiado e o servidor decide, mas a arquitetura deveria dizer que é intencional.
- **B4. "CORS do Funnel".** PLANO §1. O CORS é da API (`backend/src/app.ts:50-54`); a lista padrão não inclui a porta 8083 do app. O efeito descrito é plausível, a causa está mal nomeada.
- **B5. "Árvore limpa".** PLANO §1. Verdade para o código; os dois documentos novos estão sem commit.

### Áreas sem achado grave

- **RBAC e gate de ciência nas rotas novas:** todas usam `exigeToken`, que inclui o gate; nenhuma exige perfil de operador. Correto como descrito.
- **Histórico:** filtrado por usuário no servidor, com o dono vindo do login. Correto como descrito.
- **Posse do treinamento:** conferida no servidor. Sem achado.
- **Segredo no código:** não achei nenhum nos arquivos lidos.

### Excesso: o que pode sair sem perda na nota

| Item | Recomendação | Por quê |
|---|---|---|
| Notificação local | Cortar | Módulo nativo, permissão no Android 13+, e entrega a simulação (A6) |
| Deep link | Cortar | Inviável sem mexer no backend ou no frontend (M7) |
| Persistência em `AsyncStorage` | Cortar | Não pesa em nenhum critério; traz risco e contradição (M3) |
| Corte de Admin no vídeo | Cortar | Não cabe e mostra as telas antigas (M5) |
| Figma "Mobile — Colaborador" | Só se o professor pedir protótipo | É uma fase inteira para um artefato que nenhum dos três critérios cita |
| Histórico | Manter, mínimo | Barato (o servidor já filtra) e é prova de backend real; exige ler o `resumo` (A3) |

---

## 2. Afirmações conferidas e corretas

- App na `main` em `260afa5`; `tsc --noEmit` sem erro; 150 testes em 19 suítes (rodei).
- Backend na `main` em `d99efab`.
- As rotas do Colaborador existem no commit `20ef962`, o que o plano dizia ser "a conferir": `/dashboard`, `/treinamentos/:token`, `/treinamentos/:token/concluir`, `/arquivos/analise`, `/arquivos/analises` e `/arquivos/campanhas-recebidas` estão lá. Entre `20ef962` e a `main`, o único arquivo dessas rotas que mudou foi `campanhaMetricas.service.ts`, com campos novos que o Colaborador não recebe.
- Todas essas rotas usam `exigeToken`, sem `exigePerfil`, e passam pelo gate de ciência (`backend/src/middlewares/auth.middleware.ts:78-80`).
- `GET /monitoramento/aviso` e `POST /monitoramento/ciencia` usam `exigeSessao`, e o app já os consome.
- `:token` de `/treinamentos/:token` é o id do evento da campanha.
- `POST /arquivos/analise` é multipart, aceita um arquivo, tem limite por hora e responde 201 com `dados`, incluindo o SHA-256.
- O VirusTotal é consultado só pelo hash; o arquivo não é enviado a ele.
- No histórico, o Colaborador vê só as próprias análises.
- O Colaborador hoje recebe "O perfil Colaborador não tem acesso às campanhas neste app."
- Token em `expo-secure-store` no aparelho e `localStorage` na web; some no logout e no 401 da reabertura; fica no 403 e em erro de rede.
- A base da API não está no repositório (`.env.example` e variável do EAS).
- Modo demo aceita qualquer senha com 6 ou mais caracteres nas três contas `@empresa.com`.
- A Home tem os estados carregando, erro com "Tentar de novo" e vazio (`src/screens/Home/index.tsx:89-104`).
- Stack: React Native 0.86, Expo SDK 57, React Navigation 7, Jest com Testing Library.
- EAS: perfil `preview` gera APK; pacote `com.baluarte.mobile`; dono `leonardo.lraf`.
- "Reportar um e-mail qualquer" exigiria rota nova: o backend só tem o reporte pelo link da simulação.
- A copy "Caiu numa simulação" tem base parcial: o treinamento é por evento de campanha e contextual ao modelo.

## 3. O que não consegui conferir, e por quê

| Afirmação | Por quê |
|---|---|
| A VM está em `20ef962`, com ClamAV e chave do VirusTotal ativos | Proibido tocar na VM |
| Formato real das respostas (payload) | Sem `curl`; li só o código |
| Limite de tamanho e de tempo de envio no Tailscale Funnel | Não está em nenhum dos repositórios |
| "O modo API na web é bloqueado pelo CORS" | Depende do `CORS_ORIGIN` configurado na VM |
| Expo Go da loja no SDK 58 | Não há como conferir daqui |
| Build `1b215fa6` e "testado num celular" | Estado do EAS e do aparelho |
| A variável `EXPO_PUBLIC_API_BASE_URL` do ambiente `preview` do EAS | Estado do EAS; o README diz que existe |
| Figma `enX0R3…` e a página "Mobile (app)" | Não abri o Figma; o README cita outro arquivo |
| A cópia `Baluarte/baluarte-mobile` é do commit `5c4c7c6` | Instrução de não usar essa pasta; não abri |
| O clamd grava o fluxo em arquivo temporário | Comportamento do ClamAV, fora do código do repositório |
| Antivírus do aparelho ou Play Protect marcarem o APK por causa da assinatura EICAR no pacote | Só o aparelho prova |
| O seletor de arquivo devolve um caminho que o `fetch` nativo lê | Só o APK prova |

## 4. Perguntas que só você pode responder

1. Qual é a data da apresentação, ou a pior data plausível? Sem isso não há corte.
2. O professor já respondeu se o Baluarte vale para a AT2? O "aprovou" que está no `spec.md` era da entrega anterior.
3. Ele avalia só o vídeo, ou vai mexer no app em sala? Isso decide quanto o modo API ao vivo importa.
4. O TCC foi apresentado hoje. A decisão D6 (não mexer no backend) continua valendo? Uma rota de painel pessoal resolveria C1 e C2 de verdade.
5. Existe conta Colaborador de teste em produção? Ela já deu ciência do aviso e já recebeu alguma campanha? Se não, quem cria a campanha e para qual destinatário?
6. O ClamAV e a chave do VirusTotal estão ativos na VM hoje?
7. Um vídeo com o corte de análise em modo API é aceitável para você, sabendo que depende da VM no dia da gravação (não no dia da aula)?
8. Qual aparelho grava o vídeo e roda a demo (modelo, versão do Android, tem antivírus do fabricante)?
9. Quantos builds do EAS ainda cabem no plano gratuito este mês? O plano revisado precisa de pelo menos três (fumaça, API, demo).
10. Qual arquivo do Figma é o oficial do app: `4Y3d…` (README) ou `enX0R3…` (plano)? O professor pediu protótipo para a AT2?
11. Painel: você prefere mostrar "resiliência da empresa" com o rótulo certo, ou tirar o painel do centro e apresentar o app como "analisador de anexos + treinamento"?
