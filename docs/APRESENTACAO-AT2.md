# Guia de fala — AT2-N2

## O problema

O golpe de e-mail chega no celular do funcionário, não no console do analista. Ele recebe um anexo, não sabe se pode abrir e não tem a quem perguntar na hora.

## O que é novo em relação à entrega anterior

A entrega anterior só tinha o console de **Administrador e Analista** (campanhas, ativos); o Colaborador era barrado no login. Agora o **Colaborador entra** e cai numa tela própria, **Analisar anexo**: escolhe o arquivo, o app envia, e o servidor analisa com **ClamAV** e **VirusTotal** reais. Depois, o **Histórico** mostra tudo o que ele já conferiu. Administrador e Analista continuam como estavam.

## O que é real

- **API do produto**: o mesmo backend do portal web, com login JWT e token guardado no Keychain/Keystore.
- **Antivírus**: o arquivo vai para o ClamAV do servidor; o VirusTotal dá a segunda opinião pelo hash.
- **SHA-256**: calculado no servidor e mostrado no resultado.
- **Histórico**: filtrado no servidor pelo dono do token; o app não manda id de usuário.
- **RBAC**: decidido no servidor (403 nas rotas de operador); o app só escolhe quais telas mostrar.
- **Risco da empresa**: o arquivo com ameaça entra no Crítico do risco técnico, no portal web.
- **Texto do resultado**: vem do servidor. Sem detecção, "Nenhuma ameaça conhecida encontrada", nunca "seguro".

## O que é mock

O **modo demo** (sem a variável da API): login simulado e uma regra fixa, **nome com "eicar" = ameaça**, sem ler o conteúdo. Serve para mostrar as telas sem rede e é dito como demonstração, nunca como resultado real.

## Limitações (dizer antes que perguntem)

- **O anexo precisa ser salvo no aparelho antes.** O app não lê o e-mail nem recebe pelo menu Compartilhar; o fluxo é salvar sem abrir e escolher no app. Receber pelo Compartilhar é a evolução natural.
- **Sem painel pessoal.** O backend só devolve índices da empresa no `/dashboard`, não do colaborador. Mostrar esses números como "seus" seria enganar; por isso ficou fora.
- **Sem detecção não é garantia.** O antivírus responde pelas ameaças que conhece; a tela diz isso.
- O modo (API ou demo) é fixado no build; o APK da demonstração é modo API.

<!-- conferir na integração: nomes das telas e textos citados batem com o app final -->
