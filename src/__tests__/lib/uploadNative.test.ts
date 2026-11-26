/**
 * Envio do anexo no celular. No SDK 57 o `fetch` global é o `expo/fetch`, que
 * recusa a parte `{ uri, name, type }`; por isso fora da web o `upload` vai
 * pelo `XMLHttpRequest` do React Native. Aqui o XHR é simulado.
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

import { Platform } from 'react-native';
import { ApiError, CanceledError, NetworkError, TimeoutError, upload } from '../../lib/api/client';
import { buildAnalysisForm, mimeTypeFromName } from '../../lib/api/collaboratorRepository';
import { UPLOAD_FIELD } from '../../lib/upload';

type Outcome = { status: number; body: string } | 'error' | 'hang';

class FakeXhr {
  static instances: FakeXhr[] = [];
  static outcome: Outcome = { status: 201, body: '{}' };

  method = '';
  url = '';
  headers: Record<string, string> = {};
  body: unknown;
  status = 0;
  responseText = '';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  onabort: (() => void) | null = null;

  constructor() {
    FakeXhr.instances.push(this);
  }

  open(method: string, url: string) {
    this.method = method;
    this.url = url;
  }

  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }

  send(body: unknown) {
    this.body = body;
    const outcome = FakeXhr.outcome;
    if (outcome === 'hang') return;
    setTimeout(() => {
      if (outcome === 'error') {
        this.onerror?.();
        return;
      }
      this.status = outcome.status;
      this.responseText = outcome.body;
      this.onload?.();
    }, 0);
  }

  abort() {
    this.onabort?.();
  }
}

const originalXhr = globalThis.XMLHttpRequest;
const fetchMock = jest.fn();

beforeAll(() => {
  jest.replaceProperty(Platform, 'OS', 'android');
});

beforeEach(() => {
  FakeXhr.instances = [];
  FakeXhr.outcome = { status: 201, body: '{}' };
  globalThis.XMLHttpRequest = FakeXhr as unknown as typeof XMLHttpRequest;
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  fetchMock.mockReset();
  mockSecureStore.getItemAsync.mockResolvedValue('jwt-abc');
});

afterAll(() => {
  globalThis.XMLHttpRequest = originalXhr;
});

const androidFile = { uri: 'file:///data/user/0/cache/DocumentPicker/abc.zip', name: 'eicar_com.zip', size: 184 };

describe('upload no celular', () => {
  it('vai pelo XMLHttpRequest, nunca pelo fetch do Expo', async () => {
    await upload('/arquivos/analise', buildAnalysisForm(androidFile));
    expect(fetchMock).not.toHaveBeenCalled();
    expect(FakeXhr.instances).toHaveLength(1);
    expect(FakeXhr.instances[0].method).toBe('POST');
    expect(FakeXhr.instances[0].url).toBe('https://vm.test/api/arquivos/analise');
  });

  it('manda Bearer e Accept, e nenhum Content-Type manual (o boundary vem do FormData)', async () => {
    await upload('/arquivos/analise', buildAnalysisForm(androidFile));
    const { headers, body } = FakeXhr.instances[0];
    expect(headers.Authorization).toBe('Bearer jwt-abc');
    expect(headers.Accept).toBe('application/json');
    expect(Object.keys(headers).map((k) => k.toLowerCase())).not.toContain('content-type');
    expect(body).toBeInstanceOf(FormData);
  });

  it('a parte do arquivo tem uri, nome e type, no campo arquivo', async () => {
    const appendSpy = jest.spyOn(FormData.prototype, 'append');
    const form = buildAnalysisForm(androidFile);
    expect(appendSpy).toHaveBeenCalledWith(UPLOAD_FIELD, {
      uri: androidFile.uri,
      name: 'eicar_com.zip',
      type: 'application/zip',
    });
    appendSpy.mockRestore();
    await upload('/arquivos/analise', form);
    expect(FakeXhr.instances[0].body).toBe(form);
  });

  it('devolve o envelope inteiro no 201', async () => {
    FakeXhr.outcome = {
      status: 201,
      body: JSON.stringify({ status: 'sucesso', mensagem: 'Ameaça encontrada: X', dados: { id: 'a1' } }),
    };
    const envelope = await upload<{ id: string }>('/arquivos/analise', buildAnalysisForm(androidFile));
    expect(envelope).toEqual({ dados: { id: 'a1' }, mensagem: 'Ameaça encontrada: X' });
  });

  it('erro do servidor sobe como ApiError com status e código', async () => {
    FakeXhr.outcome = {
      status: 429,
      body: JSON.stringify({ status: 'erro', mensagem: 'Limite', codigoErro: 'MUITAS_ANALISES' }),
    };
    const error = await upload('/arquivos/analise', buildAnalysisForm(androidFile)).catch((e) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 429, code: 'MUITAS_ANALISES' });
  });

  it('falha sem resposta vira NetworkError e registra a causa sem o token', async () => {
    FakeXhr.outcome = 'error';
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = await upload('/arquivos/analise', buildAnalysisForm(androidFile)).catch((e) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect(error).not.toBeInstanceOf(TimeoutError);
    expect(warn).toHaveBeenCalledTimes(1);
    const logged = String(warn.mock.calls[0][0]);
    expect(logged).toContain('/arquivos/analise');
    expect(logged).not.toContain('jwt-abc');
    warn.mockRestore();
  });

  it('cancelar pelo signal sobe como CanceledError', async () => {
    FakeXhr.outcome = 'hang';
    const controller = new AbortController();
    const pending = upload('/arquivos/analise', buildAnalysisForm(androidFile), { signal: controller.signal });
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(CanceledError);
  });

  it('tempo esgotado sobe como TimeoutError', async () => {
    FakeXhr.outcome = 'hang';
    await expect(
      upload('/arquivos/analise', buildAnalysisForm(androidFile), { timeoutMs: 10 }),
    ).rejects.toBeInstanceOf(TimeoutError);
  });
});

describe('type da parte do arquivo', () => {
  it('sem mimeType do seletor, usa o da extensão', () => {
    expect(mimeTypeFromName('anexo.ZIP')).toBe('application/zip');
    expect(mimeTypeFromName('relatorio.pdf')).toBe('application/octet-stream');
    expect(mimeTypeFromName('sem-extensao')).toBe('application/octet-stream');
  });

  it('mimeType vazio também cai no padrão, nunca vai sem type', () => {
    const appendSpy = jest.spyOn(FormData.prototype, 'append');
    buildAnalysisForm({ ...androidFile, mimeType: '' });
    expect(appendSpy.mock.calls[0][1]).toMatchObject({ type: 'application/zip' });
    appendSpy.mockRestore();
  });
});
