# Roteiro do vídeo — AT2-N2 (30 s)

Gravação em **modo API, no APK** (perfil `preview` do EAS), com o backend real: o resultado da análise vem do ClamAV e do VirusTotal, não de uma regra do app. O último corte é o portal web do Baluarte, que já existe.

## Cortes

| Tempo | Tela | Legenda |
|---|---|---|
| 0–5 s | Login como colaborador | "Baluarte: defesa contra golpes de e-mail, no bolso do funcionário" |
| 5–18 s | Analisar anexo → `.zip` de teste → resultado com assinatura e SHA-256 | "Recebeu um anexo estranho? Analise antes de abrir" |
| 18–23 s | Histórico | "Tudo o que você já conferiu" |
| 23–30 s | Portal web do admin: o arquivo contado como crítico no risco técnico | "E a empresa vê o risco na hora" |

**0–5 s, Login.** A conta Colaborador de teste já preenchida; toque em Entrar e a tela **Analisar anexo** abre direto (sem aviso de monitoramento, ver preparação).

**5–18 s, Analisar anexo.** Toque em escolher arquivo, abra Downloads e pegue o `.zip` com o EICAR. Mostre o estado de envio e pare no resultado: a mensagem do servidor ("Ameaça encontrada: …"), o **nome da assinatura** como o servidor mandar, o **SHA-256** e a linha do **VirusTotal**. Segure o resultado uns 3 s, é o corte que prova funcionamento. <!-- conferir na integração: rótulos do botão, do estado de envio e dos campos do resultado -->

**18–23 s, Histórico.** Abra o Histórico: a análise que acabou de ser feita aparece no topo. <!-- conferir na integração: como se chega ao Histórico a partir do resultado -->

**23–30 s, portal web.** No navegador, já logado como Administrador, abra `/dashboard`. O backend soma os arquivos com ameaça dos últimos 30 dias ao Crítico do risco técnico (`dashboard.service.ts`, `sev['Crítico'] += arquivosMaliciosos`). Na tela isso aparece no cartão **Críticas** ("inclui N arquivo com ameaça") e no rodapé da **Distribuição por severidade** ("Crítico inclui …"). Se sobrar tempo, `/files` mostra a mesma análise com o nome do colaborador.

## Preparação antes de gravar

- **Sessões já abertas.** Colaborador: faça um login de ensaio antes, para não gravar o carregamento da primeira vez. Admin: portal web logado e aberto no `/dashboard`, em outra janela ou aba.
- **Ciência do aviso já dada** pela conta Colaborador. Sem ela, o login cai na tela do aviso de monitoramento e o corte de 5 s estoura.
- **EICAR dentro de um `.zip` no Downloads do celular.** Solto, o antivírus do celular pode apagar o arquivo antes da gravação; dentro do `.zip` ele costuma ficar, e o ClamAV do servidor detecta dentro do zip. O Windows Defender também apaga o EICAR no PC, então o caminho mais simples é baixar o `eicar_com.zip` oficial do site da EICAR direto no celular. Confira que o arquivo ainda está lá logo antes de gravar. Com o zip oficial, o VirusTotal tende a reconhecer o hash; com um zip feito à mão, a segunda opinião pode vir sem registro, o que também é honesto.
- **Anote o número de Críticas** do dashboard antes da análise, para mostrar que ele sobe em um (a contagem é da empresa e da janela de 30 dias, então pode já haver outros arquivos nela).
- **Rede estável** no celular (Wi-Fi bom, não o 4G), para o envio não travar no meio do corte.
- **Ensaios contam no limite:** o servidor aceita 20 análises por hora e 2 ao mesmo tempo por usuário. Não repita o envio em sequência; espere uma terminar antes de mandar outra.
- Notificações do celular desligadas (modo Não perturbar) e brilho no máximo.

## Plano B (sem a VM)

Se a API não responder, grave o mesmo roteiro com o **app na web em modo demo** (`npm run web` sem `.env`) e o portal web em modo mock. No modo demo a regra é fixa: **nome do arquivo com "eicar" = ameaça**, e o app não lê o conteúdo. Nesse caso:

- troque a legenda do corte de 5–18 s por "Demonstração: sem conexão com o servidor";
- diga na fala que é **demonstração**, não resultado real: nenhum antivírus analisou o arquivo;
- não mostre o SHA-256 nem a linha do VirusTotal como se fossem reais;
- no corte do portal, os números do mock são os dados de exemplo do frontend e não incluem o arquivo analisado no app (são sistemas separados): não diga que "subiu em um".

O APK do perfil `preview` é modo API (a base da API vem do build), então o plano B não é "trocar o modo no celular": é outro alvo.

## Resultado sem ameaça

Se for mostrar um arquivo comum, o texto é **"Nenhuma ameaça conhecida encontrada"** (texto do servidor; na legenda pode ser "Nenhuma ameaça encontrada"). Nunca "Limpo" nem "Seguro": o antivírus só responde pelas ameaças que conhece.

## Legendas (`.srt`)

Copie o bloco abaixo para um arquivo `legendas-at2.srt` no editor de vídeo.

```srt
1
00:00:00,000 --> 00:00:05,000
Baluarte: defesa contra golpes de e-mail, no bolso do funcionário

2
00:00:05,000 --> 00:00:18,000
Recebeu um anexo estranho? Analise antes de abrir

3
00:00:18,000 --> 00:00:23,000
Tudo o que você já conferiu

4
00:00:23,000 --> 00:00:30,000
E a empresa vê o risco na hora
```
