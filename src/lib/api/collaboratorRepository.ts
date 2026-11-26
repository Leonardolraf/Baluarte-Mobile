/**
 * Colaborador no modo API: `POST /arquivos/analise` (multipart) e
 * `GET /arquivos/analises`. O servidor filtra o histórico pelo dono da sessão.
 */
import type { CollaboratorRepository } from '../../data/repository';
import type { FileAnalysis, Page, PickedFile } from '../../types';
import { UPLOAD_FIELD } from '../upload';
import { ApiError, requestEnvelope, upload } from './client';
import { analysesPageFromEnvelope, fileAnalysisFromDto } from './collaboratorMappers';

/** Tamanho de página do histórico: o padrão do servidor. */
export const HISTORY_PAGE_SIZE = 20;

const INVALID_RESPONSE = 'Resposta inesperada da API.';

/**
 * Monta o corpo do envio. Na web vai o `Blob` do seletor, com o nome; no
 * celular, o objeto `{ uri, name, type }` que o `fetch` do React Native lê do disco.
 */
export function buildAnalysisForm(file: PickedFile): FormData {
  const form = new FormData();
  if (file.file) {
    form.append(UPLOAD_FIELD, file.file, file.name);
  } else {
    const part = { uri: file.uri, name: file.name, type: file.mimeType || mimeTypeFromName(file.name) };
    form.append(UPLOAD_FIELD, part as unknown as Blob);
  }
  return form;
}

/** O Android falha calado com parte sem `type`; o seletor nem sempre informa. */
export function mimeTypeFromName(name: string): string {
  return /\.zip$/i.test(name) ? 'application/zip' : 'application/octet-stream';
}

export const apiCollaboratorRepository: CollaboratorRepository = {
  async analyzeFile(file: PickedFile, options?: { signal?: AbortSignal }): Promise<FileAnalysis> {
    const envelope = await upload<unknown>('/arquivos/analise', buildAnalysisForm(file), {
      signal: options?.signal,
    });
    const analysis = fileAnalysisFromDto(envelope.dados, envelope.mensagem);
    if (!analysis) throw new ApiError(INVALID_RESPONSE, 201, 'RESPOSTA_INVALIDA');
    return analysis;
  },

  async analyses(page = 1): Promise<Page<FileAnalysis>> {
    const envelope = await requestEnvelope<unknown>(
      `/arquivos/analises?pagina=${page}&tamanho=${HISTORY_PAGE_SIZE}`,
    );
    if (!Array.isArray(envelope.dados)) throw new ApiError(INVALID_RESPONSE, 200, 'RESPOSTA_INVALIDA');
    return analysesPageFromEnvelope(envelope.dados, envelope.resumo, {
      page,
      pageSize: HISTORY_PAGE_SIZE,
    });
  },
};
