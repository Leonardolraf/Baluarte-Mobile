/**
 * Colaborador no modo demonstração. É SIMULAÇÃO: nenhum arquivo é lido, enviado
 * ou analisado de verdade.
 *
 * Regra fixa: nome do arquivo contendo "eicar" (sem diferenciar maiúsculas) =
 * ameaça `Eicar-Test-Signature`; qualquer outro = nenhuma ameaça conhecida. As
 * mensagens são as mesmas do servidor. Não há SHA-256 (o conteúdo não é lido)
 * nem consulta ao VirusTotal: a segunda opinião vem `disabled`.
 *
 * O histórico fica só em memória, mais recente primeiro, paginado como a API
 * (20 por página), e some com `reset()`, que o context chama quando a sessão
 * sai ou outro usuário entra. Também simula o limite de 20 análises por hora.
 */
import { ApiError, CanceledError } from '../lib/api/client';
import { ANALYSES_PER_HOUR } from '../lib/collaboratorErrors';
import type { FileAnalysis, Page, PickedFile } from '../types';
import type { CollaboratorRepository } from './repository';

export const MOCK_ANALYSIS_DELAY_MS = 1500;
export const MOCK_PAGE_SIZE = 20;
const HOUR_MS = 60 * 60 * 1000;

export const MOCK_THREAT = 'Eicar-Test-Signature';
export const MOCK_SECOND_OPINION_MESSAGE =
  'Modo demonstração: não há consulta ao VirusTotal (nenhum arquivo é enviado).';

export function isMockThreat(fileName: string): boolean {
  return fileName.toLowerCase().includes('eicar');
}

let history: FileAnalysis[] = [];
let sentAt: number[] = [];
let counter = 0;

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new CanceledError());
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(new CanceledError());
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', onAbort);
  });
}

function buildAnalysis(file: PickedFile, now: Date): FileAnalysis {
  counter += 1;
  const threat = isMockThreat(file.name);
  return {
    id: `demo-analise-${now.getTime()}-${counter}`,
    name: file.name,
    size: file.size,
    sha256: undefined,
    verdict: threat ? 'threat' : 'noKnownThreat',
    threat: threat ? MOCK_THREAT : null,
    ownRule: false,
    incompleteScan: false,
    analyzedAt: now.toISOString(),
    secondOpinion: {
      source: 'VirusTotal',
      status: 'disabled',
      reason: null,
      detections: null,
      total: null,
      checkedAt: null,
      message: MOCK_SECOND_OPINION_MESSAGE,
    },
    campaign: null,
    message: threat ? `Ameaça encontrada: ${MOCK_THREAT}` : 'Nenhuma ameaça conhecida encontrada',
  };
}

export const mockCollaboratorRepository: CollaboratorRepository & { reset(): void } = {
  async analyzeFile(file, options) {
    const now = Date.now();
    sentAt = sentAt.filter((t) => now - t < HOUR_MS);
    if (sentAt.length >= ANALYSES_PER_HOUR) {
      throw new ApiError(
        'Limite de análises por hora atingido. Tente novamente mais tarde.',
        429,
        'MUITAS_ANALISES',
      );
    }
    sentAt.push(now);
    try {
      await wait(MOCK_ANALYSIS_DELAY_MS, options?.signal);
    } catch (error) {
      // Como no servidor, envio que não terminou não gasta o limite.
      sentAt.splice(sentAt.lastIndexOf(now), 1);
      throw error;
    }
    const analysis = buildAnalysis(file, new Date());
    // No histórico não há `mensagem` do envelope, como na API.
    const stored: FileAnalysis = { ...analysis };
    delete stored.message;
    history = [stored, ...history];
    return analysis;
  },

  async analyses(page = 1): Promise<Page<FileAnalysis>> {
    const start = (page - 1) * MOCK_PAGE_SIZE;
    return {
      items: history.slice(start, start + MOCK_PAGE_SIZE),
      page,
      pageSize: MOCK_PAGE_SIZE,
      total: history.length,
    };
  },

  reset() {
    history = [];
    sentAt = [];
  },
};
