/**
 * Estado do Colaborador: a análise em curso e o histórico das próprias análises.
 * As telas usam só `useCollaborator`. O provider fica em volta da pilha do
 * Colaborador; ao sair da sessão (ou trocar de usuário) tudo é descartado.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { collaboratorRepository, type CollaboratorRepository } from '../data/repository';
import { CanceledError } from '../lib/api/client';
import { fileTooLargeForAppError, isSessionEnded, toCollaboratorError } from '../lib/collaboratorErrors';
import { isNoticePending } from '../lib/notice';
import { MAX_UPLOAD_BYTES } from '../lib/upload';
import type { CollaboratorError, FileAnalysis, Page, PickedFile } from '../types';
import { useAuth } from './auth';

export interface AnalysisState {
  /** idle: nada escolhido · sending: envio/análise em curso · done: resultado · error: falhou. */
  status: 'idle' | 'sending' | 'done' | 'error';
  file?: PickedFile;
  result?: FileAnalysis;
  error?: CollaboratorError;
}

export interface HistoryState {
  /** idle: ainda não carregou · loading: primeira página · ready · error. */
  status: 'idle' | 'loading' | 'ready' | 'error';
  items: FileAnalysis[];
  /** Última página carregada (começa em 1; 0 = nenhuma). */
  page: number;
  total?: number;
  hasMore: boolean;
  loadingMore: boolean;
  /** Com `status: 'ready'`, é a falha do "carregar mais" (a lista fica). */
  error?: CollaboratorError;
}

export interface CollaboratorContextValue {
  analysis: AnalysisState;
  /** Envia e analisa. Ignora a chamada se já houver uma análise em curso. */
  analyze: (file: PickedFile) => Promise<void>;
  /** Aborta o envio em curso; a análise volta a `idle` com o arquivo escolhido. */
  cancelAnalysis: () => void;
  /** Volta ao estado idle (escolher outro arquivo). Aborta o envio, se houver. */
  resetAnalysis: () => void;
  history: HistoryState;
  /** Carrega (ou recarrega) a primeira página. */
  loadHistory: () => Promise<void>;
  loadMoreHistory: () => Promise<void>;
}

const CollaboratorContext = createContext<CollaboratorContextValue | null>(null);

const IDLE_ANALYSIS: AnalysisState = { status: 'idle' };
const EMPTY_HISTORY: HistoryState = { status: 'idle', items: [], page: 0, hasMore: false, loadingMore: false };

function hasMoreAfter(loaded: number, page: Page<FileAnalysis>): boolean {
  if (page.items.length === 0) return false;
  if (page.total !== undefined) return loaded < page.total;
  return page.items.length >= page.pageSize;
}

function withoutDuplicates(current: FileAnalysis[], incoming: FileAnalysis[]): FileAnalysis[] {
  const seen = new Set(current.map((item) => item.id));
  return incoming.filter((item) => !seen.has(item.id));
}

/** O modo demo guarda o histórico em memória; a API não tem o que limpar. */
function resetRepository() {
  (collaboratorRepository as CollaboratorRepository & { reset?: () => void }).reset?.();
}

function LiveCollaboratorProvider({ children }: { children: ReactNode }) {
  const { user, signOut, requireNotice, dataEpoch } = useAuth();
  const [analysis, setAnalysis] = useState<AnalysisState>(IDLE_ANALYSIS);
  const [history, setHistory] = useState<HistoryState>(EMPTY_HISTORY);

  const historyRef = useRef(history);
  historyRef.current = history;
  const sendingRef = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  /** Muda a cada envio, reset ou troca de sessão: resposta de tentativa velha é descartada. */
  const attemptRef = useRef(0);
  /** Idem para o histórico (recarga invalida a página que ainda vinha). */
  const historyRequestRef = useRef(0);
  const loadingMoreRef = useRef(false);

  /** 401 encerra a sessão; 403 de ciência leva ao aviso; o resto vira erro de tela (`null` nos dois primeiros). */
  const handleFailure = useCallback(
    (error: unknown): CollaboratorError | null => {
      if (isSessionEnded(error)) {
        signOut();
        return null;
      }
      if (isNoticePending(error)) {
        requireNotice();
        return null;
      }
      return toCollaboratorError(error);
    },
    [signOut, requireNotice],
  );

  const loadHistory = useCallback(async () => {
    const request = ++historyRequestRef.current;
    loadingMoreRef.current = false;
    setHistory((current) => ({ ...current, status: 'loading', loadingMore: false, error: undefined }));
    try {
      const page = await collaboratorRepository.analyses(1);
      if (request !== historyRequestRef.current) return;
      setHistory({
        status: 'ready',
        items: page.items,
        page: page.page,
        total: page.total,
        hasMore: hasMoreAfter(page.items.length, page),
        loadingMore: false,
      });
    } catch (err) {
      if (request !== historyRequestRef.current) return;
      const error = handleFailure(err);
      if (!error) {
        setHistory(EMPTY_HISTORY);
        return;
      }
      // Já havia lista (puxar para atualizar): ela fica, e o erro vai para o rodapé.
      setHistory((h) =>
        h.page > 0
          ? { ...h, status: 'ready', loadingMore: false, error }
          : { ...EMPTY_HISTORY, status: 'error', error },
      );
    }
  }, [handleFailure]);

  const loadMoreHistory = useCallback(async () => {
    const current = historyRef.current;
    if (current.status !== 'ready' || !current.hasMore || loadingMoreRef.current) return;
    const request = historyRequestRef.current;
    loadingMoreRef.current = true;
    setHistory((h) => ({ ...h, loadingMore: true, error: undefined }));
    try {
      const page = await collaboratorRepository.analyses(current.page + 1);
      if (request !== historyRequestRef.current) return;
      setHistory((h) => {
        const items = [...h.items, ...withoutDuplicates(h.items, page.items)];
        return {
          ...h,
          items,
          page: page.page,
          total: page.total ?? h.total,
          hasMore: hasMoreAfter(items.length, page),
          loadingMore: false,
        };
      });
    } catch (err) {
      if (request !== historyRequestRef.current) return;
      const error = handleFailure(err);
      setHistory((h) => (error ? { ...h, loadingMore: false, error } : EMPTY_HISTORY));
    } finally {
      if (request === historyRequestRef.current) loadingMoreRef.current = false;
    }
  }, [handleFailure]);

  const analyze = useCallback(
    async (file: PickedFile) => {
      if (sendingRef.current) return;
      if (file.size !== undefined && file.size > MAX_UPLOAD_BYTES) {
        setAnalysis({ status: 'error', file, error: fileTooLargeForAppError() });
        return;
      }
      sendingRef.current = true;
      const attempt = ++attemptRef.current;
      const controller = new AbortController();
      abortRef.current = controller;
      setAnalysis({ status: 'sending', file });
      try {
        const result = await collaboratorRepository.analyzeFile(file, { signal: controller.signal });
        if (attempt !== attemptRef.current) return;
        setAnalysis({ status: 'done', file, result });
        const listed = historyRef.current.status;
        if (listed === 'ready') {
          // A análise nova entra no topo, sem nova chamada.
          setHistory((h) => ({
            ...h,
            items: [result, ...h.items.filter((item) => item.id !== result.id)],
            total: h.total !== undefined ? h.total + 1 : undefined,
          }));
        } else if (listed === 'loading') {
          // A página que ainda vem pode não ter a análise nova: pede de novo.
          void loadHistory();
        }
      } catch (err) {
        if (attempt !== attemptRef.current) return;
        if (err instanceof CanceledError) {
          setAnalysis({ status: 'idle', file });
          return;
        }
        const error = handleFailure(err);
        setAnalysis(error ? { status: 'error', file, error } : { status: 'idle', file });
      } finally {
        if (abortRef.current === controller) {
          abortRef.current = null;
          sendingRef.current = false;
        }
      }
    },
    [handleFailure, loadHistory],
  );

  const cancelAnalysis = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const resetAnalysis = useCallback(() => {
    attemptRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    sendingRef.current = false;
    setAnalysis(IDLE_ANALYSIS);
  }, []);

  // Sessão saiu (o provider desmonta) ou outro usuário entrou: descarta tudo,
  // inclusive o histórico em memória do modo demo.
  const userId = user?.id;
  useEffect(() => {
    setAnalysis(IDLE_ANALYSIS);
    setHistory(EMPTY_HISTORY);
    return () => {
      attemptRef.current += 1;
      historyRequestRef.current += 1;
      loadingMoreRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
      sendingRef.current = false;
      resetRepository();
    };
  }, [userId]);

  // Ciência registrada de novo: recarrega o que já tinha sido carregado.
  const epochRef = useRef(dataEpoch);
  useEffect(() => {
    if (epochRef.current === dataEpoch) return;
    epochRef.current = dataEpoch;
    if (historyRef.current.status !== 'idle') void loadHistory();
  }, [dataEpoch, loadHistory]);

  const value = useMemo(
    () => ({ analysis, analyze, cancelAnalysis, resetAnalysis, history, loadHistory, loadMoreHistory }),
    [analysis, analyze, cancelAnalysis, resetAnalysis, history, loadHistory, loadMoreHistory],
  );

  return <CollaboratorContext.Provider value={value}>{children}</CollaboratorContext.Provider>;
}

export function CollaboratorProvider({
  children,
  value,
}: {
  children: ReactNode;
  /** Valor pronto (testes de tela): dispensa o estado real e a sessão. */
  value?: CollaboratorContextValue;
}) {
  if (value) return <CollaboratorContext.Provider value={value}>{children}</CollaboratorContext.Provider>;
  return <LiveCollaboratorProvider>{children}</LiveCollaboratorProvider>;
}

export function useCollaborator(): CollaboratorContextValue {
  const ctx = useContext(CollaboratorContext);
  if (!ctx) throw new Error('useCollaborator precisa de <CollaboratorProvider>');
  return ctx;
}
