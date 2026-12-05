/**
 * Conversão das respostas de `/arquivos/analise` e `/arquivos/analises` para o
 * modelo do app (contrato em `docs/spec.md`, "AT2 — Contrato do Colaborador").
 *
 * Regra: campo ausente ou de tipo errado fica `undefined` (desconhecido), nunca
 * zero, falso ou "nenhuma ameaça". `null` explícito do servidor é mantido onde o
 * tipo aceita, porque significa outra coisa ("sem detecção", "sem segunda opinião").
 */
import type { AnalysisVerdict, FileAnalysis, Page, SecondOpinion, SecondOpinionStatus } from '../../types';

/** `AnaliseDto` do backend (`models/analiseArquivo.model.ts`). Tudo opcional: o app não confia no formato. */
export interface AnaliseDto {
  id?: unknown;
  nome?: unknown;
  tamanho?: unknown;
  sha256?: unknown;
  resultado?: unknown;
  ameaca?: unknown;
  analisadoEm?: unknown;
  segundaOpiniao?: unknown;
  regraPropria?: unknown;
  campanha?: unknown;
}

export interface SegundaOpiniaoDto {
  fonte?: unknown;
  situacao?: unknown;
  motivo?: unknown;
  deteccoes?: unknown;
  total?: unknown;
  consultadoEm?: unknown;
  link?: unknown;
  mensagem?: unknown;
}

const VERDICT: Record<string, AnalysisVerdict> = {
  LIMPO: 'noKnownThreat',
  AMEACA: 'threat',
};

const SECOND_OPINION_STATUS: Record<string, SecondOpinionStatus> = {
  MALICIOSO: 'malicious',
  SUSPEITO: 'suspicious',
  SEM_DETECCAO: 'noDetection',
  DESCONHECIDO: 'unknown',
  INDISPONIVEL: 'unavailable',
  DESLIGADO: 'disabled',
};

/** Detecções que o servidor marca como AMEACA por precaução: o arquivo não foi lido inteiro. */
const INCOMPLETE_LIMITS = /^Heuristics\.Limits\.Exceeded(\.[A-Za-z0-9_]+)?$/;
const INCOMPLETE_ZIP64 = new Set(['Baluarte.Zip64.NaoAnalisavel', 'Baluarte.Zip64.VerificacaoIncompleta']);

export function isIncompleteScanThreat(threat: string): boolean {
  return INCOMPLETE_LIMITS.test(threat) || INCOMPLETE_ZIP64.has(threat);
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function str(value: unknown): string | undefined {
  return typeof value === 'string' ? value : undefined;
}

function num(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

/** `string | null` quando veio assim; `undefined` se ausente ou de outro tipo. */
function strOrNull(value: unknown): string | null | undefined {
  return value === null ? null : str(value);
}

function numOrNull(value: unknown): number | null | undefined {
  return value === null ? null : num(value);
}

function lookup<T>(table: Record<string, T>, value: unknown): T | undefined {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(table, value)
    ? table[value]
    : undefined;
}

export function secondOpinionFromDto(raw: unknown): SecondOpinion | null | undefined {
  if (raw === null) return null;
  if (!isObject(raw)) return undefined;
  const dto = raw as SegundaOpiniaoDto;
  return {
    source: 'VirusTotal',
    status: lookup(SECOND_OPINION_STATUS, dto.situacao),
    reason: strOrNull(dto.motivo),
    detections: numOrNull(dto.deteccoes),
    total: numOrNull(dto.total),
    checkedAt: strOrNull(dto.consultadoEm),
    link: str(dto.link),
    message: str(dto.mensagem),
  };
}

function campaignFromDto(raw: unknown): FileAnalysis['campaign'] {
  if (raw === null) return null;
  if (!isObject(raw)) return undefined;
  const id = str(raw.id);
  const name = str(raw.nome);
  return id !== undefined && name !== undefined ? { id, name } : undefined;
}

/**
 * Uma análise. Devolve `null` quando falta `id` ou `nome` como texto: sem eles
 * o registro não se identifica, e o chamador decide (o envio vira erro, o
 * histórico descarta a linha). `message` é a `mensagem` do envelope do POST.
 */
export function fileAnalysisFromDto(raw: unknown, message?: unknown): FileAnalysis | null {
  if (!isObject(raw)) return null;
  const dto = raw as AnaliseDto;
  const id = str(dto.id);
  const name = str(dto.nome);
  if (id === undefined || name === undefined) return null;

  const threat = strOrNull(dto.ameaca);
  const analysis: FileAnalysis = {
    id,
    name,
    size: num(dto.tamanho),
    sha256: str(dto.sha256),
    verdict: lookup(VERDICT, dto.resultado),
    threat,
    ownRule: typeof dto.regraPropria === 'boolean' ? dto.regraPropria : undefined,
    // `null` = sem detecção, então leitura completa; ausente = desconhecido.
    incompleteScan: typeof threat === 'string' ? isIncompleteScanThreat(threat) : threat === null ? false : undefined,
    analyzedAt: str(dto.analisadoEm),
    secondOpinion: secondOpinionFromDto(dto.segundaOpiniao),
    campaign: campaignFromDto(dto.campanha),
  };
  const text = str(message);
  if (text !== undefined) analysis.message = text;
  return analysis;
}

/**
 * Página do histórico. `pagina`/`tamanho` do `resumo` ecoam o pedido; se não
 * vierem, valem os do pedido. `total` ausente fica `undefined`.
 */
export function analysesPageFromEnvelope(
  dados: readonly unknown[],
  resumo: unknown,
  requested: { page: number; pageSize: number },
): Page<FileAnalysis> {
  const items = dados
    .map((item) => fileAnalysisFromDto(item))
    .filter((item): item is FileAnalysis => item !== null);
  const summary = isObject(resumo) ? resumo : {};
  return {
    items,
    page: num(summary.pagina) ?? requested.page,
    pageSize: num(summary.tamanho) ?? requested.pageSize,
    total: num(summary.total),
  };
}
