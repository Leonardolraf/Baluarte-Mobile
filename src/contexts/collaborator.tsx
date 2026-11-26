/**
 * Estado do Colaborador: a análise em curso e o histórico.
 * Passo 0: só o contrato (tipos + provider + hook). A sessão de Dados implementa
 * mantendo esta assinatura; as telas usam só `useCollaborator`.
 */
import { createContext, useContext, type ReactNode } from 'react';
import type { CollaboratorError, FileAnalysis, PickedFile } from '../types';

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
  /** Última página carregada (começa em 1). */
  page: number;
  total?: number;
  hasMore: boolean;
  loadingMore: boolean;
  error?: CollaboratorError;
}

export interface CollaboratorContextValue {
  analysis: AnalysisState;
  /** Envia e analisa. Ignora a chamada se já houver uma análise em curso. */
  analyze: (file: PickedFile) => Promise<void>;
  cancelAnalysis: () => void;
  /** Volta ao estado idle (escolher outro arquivo). */
  resetAnalysis: () => void;
  history: HistoryState;
  /** Carrega (ou recarrega) a primeira página. */
  loadHistory: () => Promise<void>;
  loadMoreHistory: () => Promise<void>;
}

const CollaboratorContext = createContext<CollaboratorContextValue | null>(null);

export function CollaboratorProvider({
  children,
  value,
}: {
  children: ReactNode;
  /** Valor pronto (testes de tela). */
  value?: CollaboratorContextValue;
}) {
  return <CollaboratorContext.Provider value={value ?? null}>{children}</CollaboratorContext.Provider>;
}

export function useCollaborator(): CollaboratorContextValue {
  const ctx = useContext(CollaboratorContext);
  if (!ctx) throw new Error('useCollaborator precisa de <CollaboratorProvider>');
  return ctx;
}
