/**
 * Cliente HTTP da API do produto. Monta a URL a partir da base configurada,
 * injeta o Bearer do token guardado, e desembrulha o envelope padrão
 * `{ status, mensagem?, dados, resumo? }` / `{ status: 'erro', mensagem, codigoErro }`.
 */
import { Platform } from 'react-native';
import { API_BASE_URL } from '../config';
import { tokenStore } from './tokenStore';
import { UPLOAD_TIMEOUT_MS } from '../upload';

/** Erro de API com o código do backend (ex.: CREDENCIAIS_INVALIDAS). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

/** Erro de rede (sem resposta do servidor): timeout, DNS, offline. */
export class NetworkError extends Error {
  constructor(message = 'Não foi possível conectar à API.') {
    super(message);
    this.name = 'NetworkError';
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  body?: unknown;
  /** Anexa o token de sessão no header Authorization (padrão: true). */
  auth?: boolean;
  /** Tempo máximo da requisição em ms (padrão: 15000). */
  timeoutMs?: number;
}

interface Envelope<T> {
  status?: string;
  mensagem?: string;
  codigoErro?: string;
  code?: string;
  dados?: T;
  resumo?: unknown;
}

function baseUrl(): string {
  if (!API_BASE_URL) {
    // Só acontece se alguém usar o cliente em modo demo (bug de fiação).
    throw new Error('API não configurada (EXPO_PUBLIC_API_BASE_URL ausente).');
  }
  return API_BASE_URL;
}

/**
 * Faz uma requisição e devolve o campo `dados` já tipado. Lança `ApiError` para
 * respostas de erro da API e `NetworkError` quando a requisição nem chega lá.
 */
export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, timeoutMs = 15000 } = options;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch (error) {
    logNetworkFailure(path, error);
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
  }

  const envelope = await parseEnvelope<T>(response);

  if (!response.ok || envelope.status === 'erro') {
    const code = envelope.codigoErro ?? envelope.code ?? 'ERRO_DESCONHECIDO';
    const message = envelope.mensagem ?? 'Erro ao falar com a API.';
    throw new ApiError(message, response.status, code);
  }

  return (envelope.dados ?? (undefined as T)) as T;
}

async function parseEnvelope<T>(response: Response): Promise<Envelope<T>> {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text) as Envelope<T>;
  } catch {
    // Resposta não-JSON (ex.: HTML de erro de proxy): trata como erro genérico.
    return { status: 'erro', mensagem: 'Resposta inesperada da API.', codigoErro: 'RESPOSTA_INVALIDA' };
  }
}

// ---- Envelope inteiro e envio de arquivo (AT2) ----

/** Tempo esgotado no cliente: a requisição foi abortada pelo limite do app. */
export class TimeoutError extends NetworkError {
  constructor(message = 'A requisição passou do tempo limite do app.') {
    super(message);
    this.name = 'TimeoutError';
  }
}

/** Cancelado por quem chamou (o `signal` externo abortou). Não é falha de rede. */
export class CanceledError extends Error {
  constructor(message = 'Requisição cancelada.') {
    super(message);
    this.name = 'CanceledError';
  }
}

/** Sucesso com o envelope inteiro: `dados` e, quando vierem, `mensagem` e `resumo`. */
export interface ApiEnvelope<T> {
  dados: T;
  mensagem?: string;
  resumo?: unknown;
}

interface EnvelopeOptions {
  method?: 'GET' | 'POST' | 'DELETE';
  /** JSON (objeto) ou `FormData`; com `FormData` o `fetch` põe o `Content-Type` com o boundary. */
  body?: unknown;
  auth?: boolean;
  timeoutMs?: number;
  signal?: AbortSignal;
}

async function sendForEnvelope<T>(path: string, options: EnvelopeOptions): Promise<ApiEnvelope<T>> {
  const { method = 'GET', body, auth = true, timeoutMs = 15000, signal } = options;
  if (signal?.aborted) throw new CanceledError();

  const isForm = typeof FormData !== 'undefined' && body instanceof FormData;
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await tokenStore.get();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const controller = new AbortController();
  let timedOut = false;
  let canceled = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const onCancel = () => {
    canceled = true;
    controller.abort();
  };
  signal?.addEventListener('abort', onCancel);

  let response: Response;
  let text: string;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : isForm ? (body as FormData) : JSON.stringify(body),
      signal: controller.signal,
    });
    text = await response.text();
  } catch (error) {
    if (canceled) throw new CanceledError();
    if (timedOut) throw new TimeoutError();
    logNetworkFailure(path, error);
    throw new NetworkError();
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onCancel);
  }

  const envelope = parseEnvelopeText<T>(text);
  if (!response.ok || envelope.status === 'erro') {
    const code = envelope.codigoErro ?? envelope.code ?? 'ERRO_DESCONHECIDO';
    const message = envelope.mensagem ?? 'Erro ao falar com a API.';
    throw new ApiError(message, response.status, code);
  }

  return {
    dados: (envelope.dados ?? (undefined as T)) as T,
    ...(typeof envelope.mensagem === 'string' ? { mensagem: envelope.mensagem } : null),
    ...(envelope.resumo !== undefined ? { resumo: envelope.resumo } : null),
  };
}

function parseEnvelopeText<T>(text: string): Envelope<T> {
  if (!text) return {};
  try {
    return JSON.parse(text) as Envelope<T>;
  } catch {
    return { status: 'erro', mensagem: 'Resposta inesperada da API.', codigoErro: 'RESPOSTA_INVALIDA' };
  }
}

/**
 * Igual ao `request`, mas devolve o envelope inteiro (o histórico precisa do
 * `resumo`). Aceita `signal`; tempo esgotado sobe como `TimeoutError`.
 */
export function requestEnvelope<T>(
  path: string,
  options: RequestOptions & { signal?: AbortSignal } = {},
): Promise<ApiEnvelope<T>> {
  return sendForEnvelope<T>(path, options);
}

/**
 * Envio multipart (`POST`). Sem `Content-Type` manual: o `fetch` monta o
 * boundary. Tempo limite próprio (padrão `UPLOAD_TIMEOUT_MS`) combinado com o
 * `signal` de quem chamou: cancelar sobe como `CanceledError`, o limite do app
 * como `TimeoutError`, falha de rede como `NetworkError`, erro do servidor como
 * `ApiError`. Devolve o envelope inteiro (`dados`, `mensagem`, `resumo`).
 */
export function upload<T>(
  path: string,
  form: FormData,
  options: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<ApiEnvelope<T>> {
  if (Platform.OS !== 'web') {
    return sendFormWithXhr<T>(path, form, options.signal, options.timeoutMs ?? UPLOAD_TIMEOUT_MS);
  }
  return sendForEnvelope<T>(path, {
    method: 'POST',
    body: form,
    signal: options.signal,
    timeoutMs: options.timeoutMs ?? UPLOAD_TIMEOUT_MS,
  });
}

/**
 * Registra a causa de uma falha sem resposta (o `NetworkError` esconde a
 * original). Só nome e mensagem: nunca token, cabeçalho ou conteúdo enviado.
 */
function logNetworkFailure(path: string, error: unknown): void {
  const name = error instanceof Error ? error.name : typeof error;
  const message = error instanceof Error ? error.message : String(error);
  console.warn(`[api] falha sem resposta em ${path}: ${name}: ${message}`);
}

/**
 * Envio multipart no celular. No SDK 57 o `fetch` global é o `expo/fetch`, que
 * não aceita a parte `{ uri, name, type }` do React Native ("Unsupported
 * FormDataPart implementation"). O `XMLHttpRequest` do React Native lê o
 * arquivo do `uri` direto do disco e monta o boundary sozinho.
 */
async function sendFormWithXhr<T>(
  path: string,
  form: FormData,
  signal: AbortSignal | undefined,
  timeoutMs: number,
): Promise<ApiEnvelope<T>> {
  if (signal?.aborted) throw new CanceledError();
  const url = `${baseUrl()}${path}`;
  const token = await tokenStore.get();

  const { status, text } = await new Promise<{ status: number; text: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let timedOut = false;
    let canceled = false;
    const timer = setTimeout(() => {
      timedOut = true;
      xhr.abort();
    }, timeoutMs);
    const onCancel = () => {
      canceled = true;
      xhr.abort();
    };
    const cleanup = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onCancel);
    };
    signal?.addEventListener('abort', onCancel);

    xhr.onload = () => {
      cleanup();
      resolve({ status: xhr.status, text: typeof xhr.responseText === 'string' ? xhr.responseText : '' });
    };
    xhr.onerror = () => {
      cleanup();
      logNetworkFailure(path, new Error(`XMLHttpRequest onerror (status ${xhr.status})`));
      reject(new NetworkError());
    };
    xhr.onabort = () => {
      cleanup();
      if (canceled) reject(new CanceledError());
      else if (timedOut) reject(new TimeoutError());
      else reject(new NetworkError());
    };

    try {
      xhr.open('POST', url);
      xhr.setRequestHeader('Accept', 'application/json');
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      xhr.send(form);
    } catch (error) {
      cleanup();
      logNetworkFailure(path, error);
      reject(new NetworkError());
    }
  });

  const envelope = parseEnvelopeText<T>(text);
  if (status < 200 || status >= 300 || envelope.status === 'erro') {
    const code = envelope.codigoErro ?? envelope.code ?? 'ERRO_DESCONHECIDO';
    const message = envelope.mensagem ?? 'Erro ao falar com a API.';
    throw new ApiError(message, status, code);
  }
  return {
    dados: (envelope.dados ?? (undefined as T)) as T,
    ...(typeof envelope.mensagem === 'string' ? { mensagem: envelope.mensagem } : null),
    ...(envelope.resumo !== undefined ? { resumo: envelope.resumo } : null),
  };
}
