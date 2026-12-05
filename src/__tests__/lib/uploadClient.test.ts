/**
 * `upload` e `requestEnvelope` do cliente HTTP, com `fetch` e o armazenamento
 * seguro mockados. Nenhuma rede real é tocada.
 */
jest.mock('../../lib/config', () => ({
  API_BASE_URL: 'https://vm.test/api',
  IS_API_MODE: true,
}));

const mockSecureStore = {
  getItemAsync: jest.fn(async () => 'jwt-abc' as string | null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
};
jest.mock('expo-secure-store', () => mockSecureStore);

import {
  ApiError,
  CanceledError,
  NetworkError,
  TimeoutError,
  request,
  requestEnvelope,
  upload,
} from '../../lib/api/client';
import { UPLOAD_FIELD, UPLOAD_TIMEOUT_MS } from '../../lib/upload';
import { Platform } from 'react-native';

// Estes casos cobrem o envio pelo `fetch`, que é o caminho da web. O do celular
// (XMLHttpRequest, porque o `expo/fetch` não aceita `{ uri }`) está em uploadNative.test.ts.
beforeAll(() => {
  jest.replaceProperty(Platform, 'OS', 'web');
});

function reply(status: number, body: Record<string, unknown>): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

/** `fetch` que só termina quando o `signal` aborta (envio que não acaba). */
function hangingFetch() {
  return (_url: string, init: RequestInit) =>
    new Promise<Response>((_resolve, reject) => {
      init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    });
}

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  (globalThis as unknown as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
});

function form(): FormData {
  const data = new FormData();
  data.append(UPLOAD_FIELD, new Blob(['oi']), 'oi.txt');
  return data;
}

describe('upload', () => {
  it('POST multipart: corpo FormData, sem Content-Type manual, com Bearer', async () => {
    fetchMock.mockResolvedValueOnce(reply(201, { status: 'sucesso', mensagem: 'ok', dados: { id: 'a' } }));
    const body = form();

    await upload('/arquivos/analise', body);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://vm.test/api/arquivos/analise');
    expect(init.method).toBe('POST');
    expect(init.body).toBe(body);
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).has('arquivo')).toBe(true);
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(Object.keys(init.headers).map((k) => k.toLowerCase())).not.toContain('content-type');
    expect(init.headers.Authorization).toBe('Bearer jwt-abc');
  });

  it('devolve o envelope inteiro: dados, mensagem e resumo', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(201, { status: 'sucesso', mensagem: 'Ameaça encontrada: X', dados: { id: 'a' }, resumo: { total: 1 } }),
    );
    await expect(upload('/arquivos/analise', form())).resolves.toEqual({
      dados: { id: 'a' },
      mensagem: 'Ameaça encontrada: X',
      resumo: { total: 1 },
    });
  });

  it('erro do servidor sobe como ApiError com status e código', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(429, { status: 'erro', mensagem: 'Limite', codigoErro: 'MUITAS_ANALISES' }),
    );
    const error = await upload('/arquivos/analise', form()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: 'MUITAS_ANALISES' });
  });

  it('falha de rede sobe como NetworkError (e não como tempo esgotado)', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const error = await upload('/arquivos/analise', form()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect(error).not.toBeInstanceOf(TimeoutError);
  });

  it(`tempo limite padrão é UPLOAD_TIMEOUT_MS (${UPLOAD_TIMEOUT_MS} ms) e sobe como TimeoutError`, async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementationOnce(hangingFetch());
    const pending = upload('/arquivos/analise', form()).catch((e: unknown) => e);

    await jest.advanceTimersByTimeAsync(UPLOAD_TIMEOUT_MS - 1);
    expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(false);
    await jest.advanceTimersByTimeAsync(1);

    const error = await pending;
    expect(error).toBeInstanceOf(TimeoutError);
    expect(error).toBeInstanceOf(NetworkError);
  });

  it('o timeoutMs passado substitui o padrão', async () => {
    jest.useFakeTimers();
    fetchMock.mockImplementationOnce(hangingFetch());
    const pending = upload('/arquivos/analise', form(), { timeoutMs: 1000 }).catch((e: unknown) => e);
    await jest.advanceTimersByTimeAsync(1000);
    expect(await pending).toBeInstanceOf(TimeoutError);
  });

  it('cancelar pelo signal sobe como CanceledError, não como rede nem tempo', async () => {
    fetchMock.mockImplementationOnce(hangingFetch());
    const controller = new AbortController();
    const pending = upload('/arquivos/analise', form(), { signal: controller.signal }).catch((e: unknown) => e);

    await Promise.resolve();
    await Promise.resolve();
    controller.abort();

    const error = await pending;
    expect(error).toBeInstanceOf(CanceledError);
    expect(error).not.toBeInstanceOf(NetworkError);
  });

  it('signal já abortado nem chama o fetch', async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(upload('/arquivos/analise', form(), { signal: controller.signal })).rejects.toBeInstanceOf(
      CanceledError,
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('requestEnvelope', () => {
  it('GET devolve dados + resumo, sem Content-Type', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(200, { status: 'sucesso', dados: [], resumo: { total: 2, pagina: 9, tamanho: 20 } }),
    );
    await expect(requestEnvelope('/arquivos/analises?pagina=9')).resolves.toEqual({
      dados: [],
      resumo: { total: 2, pagina: 9, tamanho: 20 },
    });
    const init = fetchMock.mock.calls[0][1];
    expect(init.method).toBe('GET');
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer jwt-abc');
  });

  it('resposta que não é JSON vira ApiError RESPOSTA_INVALIDA', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502, text: async () => '<html>' } as unknown as Response);
    await expect(requestEnvelope('/x')).rejects.toMatchObject({ status: 502, code: 'RESPOSTA_INVALIDA' });
  });
});

describe('request (sem mudança)', () => {
  it('continua devolvendo só os dados e mandando JSON', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { status: 'sucesso', mensagem: 'm', dados: { a: 1 }, resumo: {} }));
    await expect(request('/x', { method: 'POST', body: { b: 2 } })).resolves.toEqual({ a: 1 });
    const init = fetchMock.mock.calls[0][1];
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(init.body).toBe('{"b":2}');
  });
});
