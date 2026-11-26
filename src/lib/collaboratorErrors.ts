/**
 * Erros do Colaborador (análise de anexo e histórico) traduzidos para a tela:
 * código → texto em português → se vale oferecer "Tentar de novo".
 * Tabela de origem: `docs/spec.md`, "Erros das rotas usadas". O texto técnico
 * do servidor nunca chega cru à tela.
 */
import { ApiError, CanceledError, NetworkError, TimeoutError } from './api/client';
import { MAX_UPLOAD_MB, SERVER_MAX_UPLOAD_MB, UPLOAD_TIMEOUT_MS } from './upload';
import type { CollaboratorError } from '../types';

/** Limite do servidor por usuário (`LIMITE_ANALISES_POR_HORA` no backend). */
export const ANALYSES_PER_HOUR = 20;

const UPLOAD_TIMEOUT_MIN = Math.round(UPLOAD_TIMEOUT_MS / 60000);

/** Códigos do próprio app (sem resposta do servidor). */
export const CLIENT_ERROR = {
  network: 'REDE',
  timeout: 'TEMPO_ESGOTADO',
  canceled: 'CANCELADO',
  fileTooLargeForApp: 'ARQUIVO_GRANDE_APP',
  invalidResponse: 'RESPOSTA_INVALIDA',
  unknown: 'DESCONHECIDO',
} as const;

const SESSION_ENDED = 'Sua sessão terminou. Entre de novo para continuar.';
const APP_REQUEST_REJECTED = 'O servidor recusou o pedido do app. Atualize o app ou avise o suporte.';

/** Texto e repetição por `codigoErro` do servidor. */
const BY_CODE: Record<string, { message: string; retryable: boolean }> = {
  CIENCIA_AVISO_PENDENTE: {
    message: 'Confirme o aviso de monitoramento para continuar.',
    retryable: false,
  },
  PERFIL_SEM_PERMISSAO: { message: 'Seu perfil não tem acesso a esta função.', retryable: false },
  ARQUIVO_OBRIGATORIO: {
    message: 'O arquivo não chegou ao servidor. Escolha o arquivo e envie de novo.',
    retryable: true,
  },
  ENVIO_INTERROMPIDO: {
    message: 'A conexão caiu antes do fim do envio. Confira a internet e tente de novo.',
    retryable: true,
  },
  ENVIO_PARADO: {
    message: 'O envio ficou parado por mais de 60 s. Confira a conexão e tente de novo.',
    retryable: true,
  },
  ENVIO_TEMPO_MAXIMO: {
    message: 'O envio passou do tempo máximo do servidor (30 min). Tente numa conexão mais rápida.',
    retryable: true,
  },
  ARQUIVO_MUITO_GRANDE: {
    message: `O arquivo passa do limite de ${SERVER_MAX_UPLOAD_MB} MB do servidor.`,
    retryable: false,
  },
  MUITAS_ANALISES: {
    message: `Você chegou ao limite de ${ANALYSES_PER_HOUR} análises por hora. Tente mais tarde.`,
    retryable: false,
  },
  ANALISES_SIMULTANEAS: {
    message: 'Já há análises suas em andamento. Aguarde a análise em curso terminar e tente de novo.',
    retryable: true,
  },
  LIMITE_ANEXOS_CAMPANHA: {
    message: 'Esta campanha já chegou ao limite de 5 anexos analisados.',
    retryable: false,
  },
  CAMPANHA_NAO_RECEBIDA: {
    message: 'Essa campanha não está entre as que você recebeu.',
    retryable: false,
  },
  ANTIVIRUS_INDISPONIVEL: {
    message: 'O antivírus está fora do ar agora. Tente de novo em alguns minutos.',
    retryable: true,
  },
  EVENTO_CAMPANHA_INVALIDO: { message: APP_REQUEST_REJECTED, retryable: false },
  PAGINA_INVALIDA: { message: APP_REQUEST_REJECTED, retryable: false },
  TAMANHO_INVALIDO: { message: APP_REQUEST_REJECTED, retryable: false },
  RESULTADO_INVALIDO: { message: APP_REQUEST_REJECTED, retryable: false },
  CARACTERE_INVALIDO: { message: APP_REQUEST_REJECTED, retryable: false },
  ERRO_INTERNO: { message: 'O servidor teve um erro. Tente de novo.', retryable: true },
  [CLIENT_ERROR.invalidResponse]: {
    message: 'O servidor respondeu num formato inesperado. Tente de novo.',
    retryable: true,
  },
};

/** Códigos que o cliente HTTP inventa quando a resposta não traz o envelope da API. */
const isServerCode = (code: string) => code !== CLIENT_ERROR.invalidResponse && code !== 'ERRO_DESCONHECIDO';

/** Resposta de proxy (Tailscale Funnel, Nginx) sem o envelope: decide pelo status. */
const BY_STATUS_WITHOUT_ENVELOPE: Record<number, { message: string; retryable: boolean }> = {
  413: {
    message: 'O arquivo passa do limite de tamanho aceito no caminho até o servidor.',
    retryable: false,
  },
  429: {
    message: 'Limite de pedidos atingido. Aguarde alguns minutos antes de tentar de novo.',
    retryable: false,
  },
};

/** 401 em qualquer rota com sessão: a sessão acabou (o context leva ao Login). */
export function isSessionEnded(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/** Erro da validação prévia da tela: arquivo acima do limite do app (sem chamada). */
export function fileTooLargeForAppError(): CollaboratorError {
  return {
    code: CLIENT_ERROR.fileTooLargeForApp,
    message: `O arquivo tem mais de ${MAX_UPLOAD_MB} MB, o limite do app para análise.`,
    retryable: false,
  };
}

export function toCollaboratorError(error: unknown): CollaboratorError {
  if (error instanceof CanceledError) {
    return { code: CLIENT_ERROR.canceled, message: 'Envio cancelado.', retryable: true };
  }
  // Antes de NetworkError: o tempo esgotado é um caso particular dela.
  if (error instanceof TimeoutError) {
    return {
      code: CLIENT_ERROR.timeout,
      message: `A análise passou de ${UPLOAD_TIMEOUT_MIN} min e foi interrompida pelo app. Tente numa conexão melhor.`,
      retryable: true,
    };
  }
  if (error instanceof NetworkError) {
    return {
      code: CLIENT_ERROR.network,
      message: 'Sem conexão com o servidor. Confira a internet e tente de novo.',
      retryable: true,
    };
  }
  if (error instanceof ApiError) {
    if (error.status === 401) {
      return { code: error.code, status: 401, message: SESSION_ENDED, retryable: false };
    }
    // Corpo sem envelope (HTML do proxy, corpo vazio): o código não é do servidor, vale o status.
    if (!isServerCode(error.code)) {
      const byStatus = BY_STATUS_WITHOUT_ENVELOPE[error.status];
      if (byStatus) return { code: error.code, status: error.status, ...byStatus };
    }
    const known = BY_CODE[error.code];
    if (known) return { code: error.code, status: error.status, ...known };
    return {
      code: error.code,
      status: error.status,
      message:
        error.status >= 500
          ? 'O servidor não conseguiu concluir agora. Tente de novo.'
          : 'Não foi possível concluir o pedido.',
      retryable: error.status >= 500,
    };
  }
  return {
    code: CLIENT_ERROR.unknown,
    message: 'Algo deu errado. Tente de novo.',
    retryable: true,
  };
}
