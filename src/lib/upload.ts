/**
 * Limites do envio de arquivo para análise.
 *
 * O servidor aceita até 250 MB (`LIMITE_ARQUIVO_MB` no backend). O app barra
 * antes, em 50 MB: o envio passa pela rede do celular e pelo Tailscale Funnel,
 * e um arquivo maior que isso, no 4G, fica perto do teto de 30 min do servidor.
 * Anexo de e-mail costuma ficar bem abaixo (25 MB no Gmail).
 */
export const MAX_UPLOAD_MB = 50;
export const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

/** Limite do servidor, para a mensagem do 413. */
export const SERVER_MAX_UPLOAD_MB = 250;

/** Nome do campo do multipart que leva o arquivo (`CAMPO_ARQUIVO` no backend). */
export const UPLOAD_FIELD = 'arquivo';

/**
 * Tempo máximo do envio + análise no cliente. O servidor corta com 60 s de
 * ociosidade e 30 min no total; o clamd tem até 300 s. 10 min cobre o caso
 * normal sem segurar o usuário até o teto do servidor.
 */
export const UPLOAD_TIMEOUT_MS = 10 * 60 * 1000;
