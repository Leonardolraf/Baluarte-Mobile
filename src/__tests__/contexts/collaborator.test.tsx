/**
 * Context do Colaborador com o repositório mockado: envio, cancelamento,
 * histórico paginado e as saídas por 401 (fim da sessão) e 403 de ciência.
 */
const mockCollaborator = {
  analyzeFile: jest.fn(),
  analyses: jest.fn(),
  reset: jest.fn(),
};
const mockAuth = {
  signIn: jest.fn(),
  signOut: jest.fn(async () => undefined),
  restoreSession: jest.fn(async () => null),
};
// Getters: o import do context (içado) avalia o mock antes destas constantes existirem.
jest.mock('../../data/repository', () => ({
  get authRepository() {
    return mockAuth;
  },
  get collaboratorRepository() {
    return mockCollaborator;
  },
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from '../../contexts/auth';
import {
  CollaboratorProvider,
  useCollaborator,
  type CollaboratorContextValue,
} from '../../contexts/collaborator';
import { ApiError, CanceledError, NetworkError } from '../../lib/api/client';
import { DEMO_USERS } from '../../data/users';
import { MAX_UPLOAD_BYTES } from '../../lib/upload';
import type { FileAnalysis, Page, PickedFile, User } from '../../types';

const COLLABORATOR: User = DEMO_USERS[2];
const FILE: PickedFile = { uri: 'file:///a.txt', name: 'a.txt', size: 10 };

const analysisOf = (id: string, name = `${id}.txt`): FileAnalysis => ({
  id,
  name,
  verdict: 'noKnownThreat',
  threat: null,
});

function page(ids: string[], pageNumber: number, total: number): Page<FileAnalysis> {
  return { items: ids.map((id) => analysisOf(id)), page: pageNumber, pageSize: 20, total };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function setup(user: User | null = COLLABORATOR) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider initialUser={user}>
      <CollaboratorProvider>{children}</CollaboratorProvider>
    </AuthProvider>
  );
  return renderHook(() => ({ collab: useCollaborator(), auth: useAuth() }), { wrapper });
}

beforeEach(() => {
  mockCollaborator.analyzeFile.mockReset();
  mockCollaborator.analyses.mockReset();
  mockCollaborator.reset.mockReset();
  mockAuth.signOut.mockClear();
});

describe('analyze', () => {
  it('sending → done com o resultado', async () => {
    const pending = deferred<FileAnalysis>();
    mockCollaborator.analyzeFile.mockReturnValueOnce(pending.promise);
    const { result } = await setup();

    let call!: Promise<void>;
    await act(async () => {
      call = result.current.collab.analyze(FILE);
    });
    expect(result.current.collab.analysis).toEqual({ status: 'sending', file: FILE });

    await act(async () => {
      pending.resolve(analysisOf('n1'));
      await call;
    });
    expect(result.current.collab.analysis).toEqual({ status: 'done', file: FILE, result: analysisOf('n1') });
  });

  it('envio duplo é ignorado enquanto há um em curso', async () => {
    const pending = deferred<FileAnalysis>();
    mockCollaborator.analyzeFile.mockReturnValue(pending.promise);
    const { result } = await setup();

    await act(async () => {
      void result.current.collab.analyze(FILE);
      void result.current.collab.analyze(FILE);
      await result.current.collab.analyze({ ...FILE, name: 'outro.txt' });
    });
    expect(mockCollaborator.analyzeFile).toHaveBeenCalledTimes(1);

    await act(async () => pending.resolve(analysisOf('n1')));
    // Terminou: um novo envio passa.
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    expect(mockCollaborator.analyzeFile).toHaveBeenCalledTimes(2);
  });

  it('arquivo acima de 50 MB nem é enviado: ARQUIVO_GRANDE_APP', async () => {
    const { result } = await setup();
    const big = { ...FILE, size: MAX_UPLOAD_BYTES + 1 };
    await act(async () => {
      await result.current.collab.analyze(big);
    });
    expect(mockCollaborator.analyzeFile).not.toHaveBeenCalled();
    expect(result.current.collab.analysis).toMatchObject({
      status: 'error',
      error: { code: 'ARQUIVO_GRANDE_APP', retryable: false },
    });
  });

  it('cancelAnalysis aborta o signal e volta a idle com o arquivo', async () => {
    let signal: AbortSignal | undefined;
    mockCollaborator.analyzeFile.mockImplementationOnce(
      (_file: PickedFile, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal = options.signal;
          options.signal.addEventListener('abort', () => reject(new CanceledError()));
        }),
    );
    const { result } = await setup();

    let call!: Promise<void>;
    await act(async () => {
      call = result.current.collab.analyze(FILE);
    });
    await act(async () => {
      result.current.collab.cancelAnalysis();
      await call;
    });
    expect(signal?.aborted).toBe(true);
    expect(result.current.collab.analysis).toEqual({ status: 'idle', file: FILE });
  });

  it('resetAnalysis no meio do envio descarta a resposta que chegar depois', async () => {
    const pending = deferred<FileAnalysis>();
    mockCollaborator.analyzeFile.mockReturnValueOnce(pending.promise);
    const { result } = await setup();

    let call!: Promise<void>;
    await act(async () => {
      call = result.current.collab.analyze(FILE);
    });
    await act(async () => result.current.collab.resetAnalysis());
    await act(async () => {
      pending.resolve(analysisOf('tarde'));
      await call;
    });
    expect(result.current.collab.analysis).toEqual({ status: 'idle' });
  });

  it('erro vira CollaboratorError no estado (429 simultâneas, repetir)', async () => {
    mockCollaborator.analyzeFile.mockRejectedValueOnce(
      new ApiError('Já há 2 análises suas em andamento.', 429, 'ANALISES_SIMULTANEAS'),
    );
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    expect(result.current.collab.analysis).toMatchObject({
      status: 'error',
      file: FILE,
      error: { code: 'ANALISES_SIMULTANEAS', status: 429, retryable: true },
    });
  });

  it('rede caída: REDE, repetível', async () => {
    mockCollaborator.analyzeFile.mockRejectedValueOnce(new NetworkError());
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    expect(result.current.collab.analysis.error).toMatchObject({ code: 'REDE', retryable: true });
  });

  it('401 no meio do uso encerra a sessão', async () => {
    mockCollaborator.analyzeFile.mockRejectedValueOnce(new ApiError('Token inválido', 401, 'TOKEN_INVALIDO'));
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    expect(result.current.auth.user).toBeNull();
    expect(mockAuth.signOut).toHaveBeenCalledTimes(1);
  });

  it('403 de ciência leva ao aviso, sem sair da sessão', async () => {
    mockCollaborator.analyzeFile.mockRejectedValueOnce(
      new ApiError('Confirme o aviso', 403, 'CIENCIA_AVISO_PENDENTE'),
    );
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    expect(result.current.auth.noticeRequired).toBe(true);
    expect(result.current.auth.user).not.toBeNull();
    expect(result.current.collab.analysis.status).toBe('idle');
  });
});

describe('histórico', () => {
  it('loadHistory → ready; loadMore acrescenta a página 2 e para no total', async () => {
    const ids1 = Array.from({ length: 20 }, (_, i) => `p1-${i}`);
    mockCollaborator.analyses
      .mockResolvedValueOnce(page(ids1, 1, 22))
      .mockResolvedValueOnce(page(['p2-0', 'p2-1'], 2, 22));
    const { result } = await setup();

    await act(async () => {
      await result.current.collab.loadHistory();
    });
    expect(result.current.collab.history).toMatchObject({ status: 'ready', page: 1, total: 22, hasMore: true });
    expect(mockCollaborator.analyses).toHaveBeenLastCalledWith(1);

    await act(async () => {
      await result.current.collab.loadMoreHistory();
    });
    expect(mockCollaborator.analyses).toHaveBeenLastCalledWith(2);
    expect(result.current.collab.history.items).toHaveLength(22);
    expect(result.current.collab.history).toMatchObject({ page: 2, hasMore: false, loadingMore: false });

    await act(async () => {
      await result.current.collab.loadMoreHistory();
    });
    expect(mockCollaborator.analyses).toHaveBeenCalledTimes(2);
  });

  it('loadMore em dobro dispara uma chamada só', async () => {
    mockCollaborator.analyses.mockResolvedValueOnce(page(['a'], 1, 5));
    const next = deferred<Page<FileAnalysis>>();
    mockCollaborator.analyses.mockReturnValueOnce(next.promise);
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });

    await act(async () => {
      void result.current.collab.loadMoreHistory();
      void result.current.collab.loadMoreHistory();
    });
    expect(result.current.collab.history.loadingMore).toBe(true);
    await act(async () => next.resolve(page(['b'], 2, 5)));
    expect(mockCollaborator.analyses).toHaveBeenCalledTimes(2);
  });

  it('sem total: hasMore só quando a página veio cheia', async () => {
    mockCollaborator.analyses.mockResolvedValueOnce({ items: [analysisOf('a')], page: 1, pageSize: 20 });
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    expect(result.current.collab.history).toMatchObject({ status: 'ready', hasMore: false });
    expect(result.current.collab.history.total).toBeUndefined();
  });

  it('página 2 repetindo itens (análise nova deslocou a lista) não duplica', async () => {
    mockCollaborator.analyses
      .mockResolvedValueOnce(page(Array.from({ length: 20 }, (_, i) => `i${i}`), 1, 21))
      .mockResolvedValueOnce(page(['i19', 'i20'], 2, 22));
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    await act(async () => {
      await result.current.collab.loadMoreHistory();
    });
    const ids = result.current.collab.history.items.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toHaveLength(21);
  });

  it('análise concluída entra no topo do histórico já carregado, sem nova chamada', async () => {
    mockCollaborator.analyses.mockResolvedValueOnce(page(['velha'], 1, 1));
    mockCollaborator.analyzeFile.mockResolvedValueOnce(analysisOf('nova'));
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    expect(result.current.collab.history.items.map((item) => item.id)).toEqual(['nova', 'velha']);
    expect(result.current.collab.history.total).toBe(2);
    expect(mockCollaborator.analyses).toHaveBeenCalledTimes(1);
  });

  it('análise concluída com o histórico ainda carregando: pede a página de novo', async () => {
    const first = deferred<Page<FileAnalysis>>();
    mockCollaborator.analyses.mockReturnValueOnce(first.promise).mockResolvedValueOnce(page(['nova', 'velha'], 1, 2));
    mockCollaborator.analyzeFile.mockResolvedValueOnce(analysisOf('nova'));
    const { result } = await setup();

    await act(async () => {
      void result.current.collab.loadHistory();
    });
    await act(async () => {
      await result.current.collab.analyze(FILE);
    });
    await act(async () => first.resolve(page(['velha'], 1, 1)));

    await waitFor(() => expect(result.current.collab.history.status).toBe('ready'));
    expect(mockCollaborator.analyses).toHaveBeenCalledTimes(2);
    expect(result.current.collab.history.items.map((item) => item.id)).toEqual(['nova', 'velha']);
  });

  it('erro ao atualizar uma lista já carregada: lista e total ficam, erro no rodapé', async () => {
    mockCollaborator.analyses
      .mockResolvedValueOnce(page(['a', 'b'], 1, 2))
      .mockRejectedValueOnce(new NetworkError());
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    expect(result.current.collab.history).toMatchObject({
      status: 'ready',
      total: 2,
      page: 1,
      error: { code: 'REDE', retryable: true },
    });
    expect(result.current.collab.history.items.map((item) => item.id)).toEqual(['a', 'b']);
  });

  it('erro na primeira página: status error com CollaboratorError', async () => {
    mockCollaborator.analyses.mockRejectedValueOnce(new ApiError('x', 503, 'ANTIVIRUS_INDISPONIVEL'));
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    expect(result.current.collab.history).toMatchObject({
      status: 'error',
      error: { code: 'ANTIVIRUS_INDISPONIVEL', retryable: true },
    });
  });

  it('erro no "carregar mais" mantém a lista e põe o erro', async () => {
    mockCollaborator.analyses
      .mockResolvedValueOnce(page(['a'], 1, 5))
      .mockRejectedValueOnce(new NetworkError());
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    await act(async () => {
      await result.current.collab.loadMoreHistory();
    });
    expect(result.current.collab.history).toMatchObject({
      status: 'ready',
      loadingMore: false,
      error: { code: 'REDE' },
    });
    expect(result.current.collab.history.items).toHaveLength(1);
  });

  it('401 no histórico encerra a sessão; 403 de ciência leva ao aviso', async () => {
    mockCollaborator.analyses.mockRejectedValueOnce(new ApiError('x', 403, 'CIENCIA_AVISO_PENDENTE'));
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    expect(result.current.auth.noticeRequired).toBe(true);
    expect(result.current.collab.history.status).toBe('idle');

    mockCollaborator.analyses.mockRejectedValueOnce(new ApiError('x', 401, 'SESSAO_ENCERRADA'));
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    expect(result.current.auth.user).toBeNull();
  });

  it('nova ciência (dataEpoch) recarrega o histórico já carregado', async () => {
    mockCollaborator.analyses.mockResolvedValue(page(['a'], 1, 1));
    const { result } = await setup();
    await act(async () => {
      await result.current.collab.loadHistory();
    });
    await act(async () => {
      result.current.auth.noticeAcknowledged();
    });
    await waitFor(() => expect(mockCollaborator.analyses).toHaveBeenCalledTimes(2));
  });
});

describe('sessão', () => {
  it('sair da sessão (provider desmonta) limpa o repositório do modo demo e aborta o envio', async () => {
    let signal: AbortSignal | undefined;
    mockCollaborator.analyzeFile.mockImplementationOnce(
      (_file: PickedFile, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal = options.signal;
          options.signal.addEventListener('abort', () => reject(new CanceledError()));
        }),
    );
    const { result, unmount } = await setup();
    await act(async () => {
      void result.current.collab.analyze(FILE);
    });
    await unmount();
    expect(signal?.aborted).toBe(true);
    expect(mockCollaborator.reset).toHaveBeenCalled();
  });

  it('prop value substitui o estado real (testes de tela)', async () => {
    const value = { analysis: { status: 'idle' } } as unknown as CollaboratorContextValue;
    const { result } = await renderHook(() => useCollaborator(), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <CollaboratorProvider value={value}>{children}</CollaboratorProvider>
      ),
    });
    expect(result.current).toBe(value);
  });

  it('sem provider, useCollaborator avisa', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await expect(renderHook(() => useCollaborator())).rejects.toThrow(
      'useCollaborator precisa de <CollaboratorProvider>',
    );
  });
});
