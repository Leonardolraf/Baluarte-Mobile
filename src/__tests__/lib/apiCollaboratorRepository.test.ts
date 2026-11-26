/**
 * Colaborador no modo API, com `fetch` e o armazenamento seguro mockados, e as
 * respostas reais do backend local (`fixtures/respostas-arquivos.json`).
 * Também fixa a tabela de erros (`toCollaboratorError`).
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

import { ApiError, CanceledError, NetworkError, TimeoutError } from '../../lib/api/client';
import { apiCollaboratorRepository, buildAnalysisForm } from '../../lib/api/collaboratorRepository';
import {
  fileTooLargeForAppError,
  isSessionEnded,
  toCollaboratorError,
} from '../../lib/collaboratorErrors';
import { isNoticePending } from '../../lib/notice';
import type { PickedFile } from '../../types';
import real from '../fixtures/respostas-arquivos.json';
import { Platform } from 'react-native';

// Estes casos cobrem o envio pelo `fetch`, que é o caminho da web. O do celular
// (XMLHttpRequest, porque o `expo/fetch` não aceita `{ uri }`) está em uploadNative.test.ts.
beforeAll(() => {
  jest.replaceProperty(Platform, 'OS', 'web');
});

type Real = keyof typeof real;

function reply(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  } as unknown as Response;
}

function replyReal(name: Exclude<Real, '_origem'>): Response {
  const { http, body } = real[name] as { http: number; body: unknown };
  return reply(http, body);
}

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  (globalThis as unknown as { fetch: typeof fetch }).fetch = fetchMock as unknown as typeof fetch;
});

const NATIVE_FILE: PickedFile = {
  uri: 'file:///cache/eicar.zip',
  name: 'eicar.zip',
  mimeType: 'application/zip',
  size: 184,
};

describe('buildAnalysisForm', () => {
  let appendSpy: jest.SpyInstance;
  beforeEach(() => {
    appendSpy = jest.spyOn(FormData.prototype, 'append');
  });
  afterEach(() => appendSpy.mockRestore());

  it('celular: campo `arquivo` com { uri, name, type }', () => {
    buildAnalysisForm(NATIVE_FILE);
    expect(appendSpy).toHaveBeenCalledTimes(1);
    expect(appendSpy).toHaveBeenCalledWith('arquivo', {
      uri: 'file:///cache/eicar.zip',
      name: 'eicar.zip',
      type: 'application/zip',
    });
  });

  it('celular sem tipo: application/octet-stream', () => {
    buildAnalysisForm({ uri: 'file:///x', name: 'x' });
    expect(appendSpy.mock.calls[0][1]).toMatchObject({ type: 'application/octet-stream' });
  });

  it('web: o Blob do seletor, com o nome', () => {
    const blob = new Blob(['conteúdo']);
    buildAnalysisForm({ uri: 'blob:x', name: 'relatorio.pdf', file: blob });
    expect(appendSpy).toHaveBeenCalledWith('arquivo', blob, 'relatorio.pdf');
  });
});

describe('apiCollaboratorRepository.analyzeFile', () => {
  it('POST /arquivos/analise multipart com Bearer; mapeia a resposta real com a mensagem', async () => {
    fetchMock.mockResolvedValueOnce(replyReal('analise-eicar-zip'));

    const analysis = await apiCollaboratorRepository.analyzeFile(NATIVE_FILE);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://vm.test/api/arquivos/analise');
    expect(init.method).toBe('POST');
    expect(init.body).toBeInstanceOf(FormData);
    expect(init.headers['Content-Type']).toBeUndefined();
    expect(init.headers.Authorization).toBe('Bearer jwt-abc');
    expect(analysis).toMatchObject({
      name: 'eicar.zip',
      verdict: 'threat',
      threat: 'Eicar-Test-Signature',
      message: 'Ameaça encontrada: Eicar-Test-Signature',
    });
  });

  it('passa o signal adiante (cancelar)', async () => {
    fetchMock.mockImplementationOnce(
      (_url: string, init: RequestInit) =>
        new Promise((_resolve, reject) => init.signal?.addEventListener('abort', () => reject(new Error('x')))),
    );
    const controller = new AbortController();
    const pending = apiCollaboratorRepository.analyzeFile(NATIVE_FILE, { signal: controller.signal });
    await Promise.resolve();
    await Promise.resolve();
    controller.abort();
    await expect(pending).rejects.toBeInstanceOf(CanceledError);
  });

  it('201 sem id/nome vira RESPOSTA_INVALIDA (nunca uma análise "limpa" inventada)', async () => {
    fetchMock.mockResolvedValueOnce(reply(201, { status: 'sucesso', dados: { resultado: 'LIMPO' } }));
    await expect(apiCollaboratorRepository.analyzeFile(NATIVE_FILE)).rejects.toMatchObject({
      code: 'RESPOSTA_INVALIDA',
    });
  });

  it.each<[Exclude<Real, '_origem'>, number, string, boolean]>([
    ['sem-token-analise', 401, 'TOKEN_AUSENTE', false],
    ['analise-antes-ciencia', 403, 'CIENCIA_AVISO_PENDENTE', false],
    ['analise-413', 413, 'ARQUIVO_MUITO_GRANDE', false],
    ['analise-muitas-429', 429, 'MUITAS_ANALISES', false],
    ['analise-simultaneas-429', 429, 'ANALISES_SIMULTANEAS', true],
    ['analise-anexos-campanha-429', 429, 'LIMITE_ANEXOS_CAMPANHA', false],
    ['analise-503', 503, 'ANTIVIRUS_INDISPONIVEL', true],
    ['analise-sem-arquivo', 400, 'ARQUIVO_OBRIGATORIO', true],
  ])('%s → ApiError %i %s (repetir: %s)', async (name, status, code, retryable) => {
    fetchMock.mockResolvedValueOnce(replyReal(name));
    const error = await apiCollaboratorRepository.analyzeFile(NATIVE_FILE).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status, code });
    const translated = toCollaboratorError(error);
    expect(translated).toMatchObject({ code, status, retryable });
    // O texto da tela é do app, não a mensagem crua do servidor.
    expect(translated.message).not.toBe((error as ApiError).message);
  });

  it('401 é fim de sessão; 403 de ciência é pendência, não fim de sessão', async () => {
    fetchMock.mockResolvedValueOnce(replyReal('sem-token-analise'));
    const e401 = await apiCollaboratorRepository.analyzeFile(NATIVE_FILE).catch((e: unknown) => e);
    fetchMock.mockResolvedValueOnce(replyReal('analise-antes-ciencia'));
    const e403 = await apiCollaboratorRepository.analyzeFile(NATIVE_FILE).catch((e: unknown) => e);

    expect(isSessionEnded(e401)).toBe(true);
    expect(isSessionEnded(e403)).toBe(false);
    expect(isNoticePending(e403)).toBe(true);
  });

  it('rede caída → NetworkError → REDE, repetível', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    const error = await apiCollaboratorRepository.analyzeFile(NATIVE_FILE).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(NetworkError);
    expect(toCollaboratorError(error)).toMatchObject({ code: 'REDE', retryable: true });
  });
});

describe('apiCollaboratorRepository.analyses', () => {
  it('GET /arquivos/analises?pagina=1&tamanho=20 com resumo real', async () => {
    fetchMock.mockResolvedValueOnce(replyReal('historico-colab'));

    const page = await apiCollaboratorRepository.analyses();

    expect(fetchMock.mock.calls[0][0]).toBe('https://vm.test/api/arquivos/analises?pagina=1&tamanho=20');
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe('Bearer jwt-abc');
    expect(page.items.map((item) => item.name)).toEqual(['eicar.zip', 'inofensivo.txt']);
    expect(page.items[0]).not.toHaveProperty('message');
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 2 });
  });

  it('página além do fim: vazia com o total', async () => {
    fetchMock.mockResolvedValueOnce(replyReal('historico-colab-p9'));
    const page = await apiCollaboratorRepository.analyses(9);
    expect(fetchMock.mock.calls[0][0]).toContain('pagina=9&tamanho=20');
    expect(page).toEqual({ items: [], page: 9, pageSize: 20, total: 2 });
  });

  it('dados que não são lista → RESPOSTA_INVALIDA (não "histórico vazio")', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { status: 'sucesso', dados: null }));
    await expect(apiCollaboratorRepository.analyses()).rejects.toMatchObject({ code: 'RESPOSTA_INVALIDA' });
  });

  it.each<[Exclude<Real, '_origem'>, number, string]>([
    ['sem-token-historico', 401, 'TOKEN_AUSENTE'],
    ['token-invalido', 401, 'TOKEN_INVALIDO'],
    ['historico-antes-ciencia', 403, 'CIENCIA_AVISO_PENDENTE'],
  ])('%s → ApiError %i %s', async (name, status, code) => {
    fetchMock.mockResolvedValueOnce(replyReal(name));
    await expect(apiCollaboratorRepository.analyses()).rejects.toMatchObject({ status, code });
  });
});

describe('toCollaboratorError', () => {
  it.each([
    [413, 'tamanho', false],
    [429, 'Limite de pedidos', false],
  ])('%i com HTML de proxy (sem envelope): mensagem pelo status, não "formato inesperado"', async (status, texto, retryable) => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status,
      text: async () => '<html><body>Request Entity Too Large</body></html>',
    } as unknown as Response);
    const error = await apiCollaboratorRepository.analyzeFile(NATIVE_FILE).catch((e: unknown) => e);
    expect(error).toMatchObject({ status, code: 'RESPOSTA_INVALIDA' });
    const translated = toCollaboratorError(error);
    expect(translated).toMatchObject({ status, retryable });
    expect(translated.message).toContain(texto);
    expect(translated.message).not.toContain('formato inesperado');
  });

  it('413/429 com corpo vazio também decidem pelo status', () => {
    expect(toCollaboratorError(new ApiError('x', 413, 'ERRO_DESCONHECIDO')).message).toContain('tamanho');
    expect(toCollaboratorError(new ApiError('x', 429, 'ERRO_DESCONHECIDO'))).toMatchObject({ retryable: false });
  });

  it('com envelope, o código do servidor continua valendo (429 ANALISES_SIMULTANEAS repete)', () => {
    expect(toCollaboratorError(new ApiError('x', 429, 'ANALISES_SIMULTANEAS'))).toMatchObject({ retryable: true });
  });

  it('403 PERFIL_SEM_PERMISSAO (resposta real de /campanhas), sem repetir', () => {
    const { http, body } = real['campanhas-colab-403'];
    const error = new ApiError(body.mensagem, http, body.codigoErro);
    expect(toCollaboratorError(error)).toEqual({
      code: 'PERFIL_SEM_PERMISSAO',
      status: 403,
      message: 'Seu perfil não tem acesso a esta função.',
      retryable: false,
    });
  });

  it.each([
    ['ENVIO_PARADO', 408, true],
    ['ENVIO_TEMPO_MAXIMO', 408, true],
    ['ENVIO_INTERROMPIDO', 400, true],
    ['ERRO_INTERNO', 500, true],
    ['PAGINA_INVALIDA', 400, false],
  ])('%s (%i) → repetir %s', (code, status, retryable) => {
    expect(toCollaboratorError(new ApiError('cru', status, code))).toMatchObject({ code, status, retryable });
  });

  it('textos que citam os limites', () => {
    expect(toCollaboratorError(new ApiError('x', 413, 'ARQUIVO_MUITO_GRANDE')).message).toContain('250 MB');
    expect(toCollaboratorError(new ApiError('x', 429, 'MUITAS_ANALISES')).message).toContain('20 análises por hora');
    expect(toCollaboratorError(new ApiError('x', 429, 'ANALISES_SIMULTANEAS')).message).toContain(
      'Aguarde a análise em curso',
    );
    expect(fileTooLargeForAppError()).toMatchObject({ code: 'ARQUIVO_GRANDE_APP', retryable: false });
    expect(fileTooLargeForAppError().message).toContain('50 MB');
  });

  it('qualquer 401 encerra a sessão, inclusive USUARIO_INATIVO (que no login é 403)', () => {
    expect(toCollaboratorError(new ApiError('x', 401, 'USUARIO_INATIVO'))).toMatchObject({
      code: 'USUARIO_INATIVO',
      retryable: false,
      message: 'Sua sessão terminou. Entre de novo para continuar.',
    });
  });

  it('cliente: tempo esgotado, cancelado, rede', () => {
    expect(toCollaboratorError(new TimeoutError())).toMatchObject({ code: 'TEMPO_ESGOTADO', retryable: true });
    expect(toCollaboratorError(new TimeoutError()).message).toContain('10 min');
    expect(toCollaboratorError(new CanceledError())).toMatchObject({ code: 'CANCELADO', retryable: true });
    expect(toCollaboratorError(new NetworkError())).toMatchObject({ code: 'REDE', retryable: true });
  });

  it('desconhecido: 4xx sem repetir, 5xx repetindo, e nunca a mensagem crua', () => {
    expect(toCollaboratorError(new ApiError('stack trace', 418, 'NOVO'))).toMatchObject({
      code: 'NOVO',
      retryable: false,
      message: 'Não foi possível concluir o pedido.',
    });
    expect(toCollaboratorError(new ApiError('x', 502, 'RESPOSTA_INVALIDA'))).toMatchObject({ retryable: true });
    expect(toCollaboratorError(new ApiError('x', 504, 'GATEWAY'))).toMatchObject({ retryable: true });
    expect(toCollaboratorError(new Error('TypeError: undefined'))).toEqual({
      code: 'DESCONHECIDO',
      message: 'Algo deu errado. Tente de novo.',
      retryable: true,
    });
  });
});
