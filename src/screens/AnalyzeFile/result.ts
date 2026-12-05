import { EMPTY_VALUE } from '../../lib/format';
import { colors, type StatusTone } from '../../theme';
import type { FileAnalysis, SecondOpinion, SecondOpinionStatus } from '../../types';

/**
 * Como a tela lê uma análise. `incomplete` vem antes de `threat`: o servidor já
 * manda AMEACA nesses casos, mas o motivo é outro (o antivírus não leu tudo).
 * Sem `verdict` é `unknown`, nunca "nenhuma ameaça".
 */
export type ResultKind = 'threat' | 'incomplete' | 'noThreat' | 'unknown';

export function resultKind(analysis: Pick<FileAnalysis, 'verdict' | 'incompleteScan'>): ResultKind {
  if (analysis.incompleteScan === true) return 'incomplete';
  if (analysis.verdict === 'threat') return 'threat';
  if (analysis.verdict === 'noKnownThreat') return 'noThreat';
  return 'unknown';
}

export const RESULT_TITLE: Record<ResultKind, string> = {
  threat: 'Ameaça encontrada',
  incomplete: 'Análise incompleta',
  noThreat: 'Nenhuma ameaça encontrada',
  unknown: 'Resultado desconhecido',
};

/** Rótulo curto do selo no histórico. */
export const RESULT_BADGE: Record<ResultKind, string> = {
  threat: 'Ameaça',
  incomplete: 'Análise incompleta',
  noThreat: 'Nenhuma ameaça encontrada',
  unknown: 'Desconhecido',
};

/** O que a pessoa deve fazer, em cada estado. */
export const RESULT_GUIDANCE: Record<ResultKind, string> = {
  threat: 'Não abra este arquivo. Apague o anexo e avise a equipe de segurança.',
  incomplete:
    'O antivírus não conseguiu ler o arquivo inteiro. Por precaução, trate como ameaça: não abra e avise a equipe de segurança.',
  noThreat:
    'Isso não garante que o arquivo é seguro: o antivírus só reconhece ameaças já conhecidas. Se o e-mail parecer estranho, não abra e fale com a equipe de segurança.',
  unknown:
    'O servidor não informou o resultado desta análise. Não abra o arquivo até confirmar com a equipe de segurança.',
};

/** Cores do selo e do cartão: só tokens do tema; o verde fica só no "nenhuma ameaça". */
export const RESULT_TONE: Record<ResultKind, StatusTone> = {
  threat: {
    background: colors.danger.background,
    border: colors.danger.border,
    dot: colors.severity.critical,
    text: colors.danger.text,
  },
  incomplete: {
    background: colors.bg.surface,
    border: colors.severity.high,
    dot: colors.severity.high,
    text: colors.text.primary,
  },
  noThreat: {
    background: colors.success.background,
    border: colors.success.border,
    dot: colors.success.solid,
    text: colors.success.text,
  },
  unknown: {
    background: colors.bg.raised,
    border: colors.border.input,
    dot: colors.text.muted,
    text: colors.text.secondary,
  },
};

/** O VirusTotal apontou o arquivo, mesmo com o antivírus sem detecção. */
export function secondOpinionFlags(opinion: SecondOpinion | null | undefined): boolean {
  return opinion?.status === 'malicious' || opinion?.status === 'suspicious';
}

export const SECOND_OPINION_LABEL: Record<SecondOpinionStatus, string> = {
  malicious: 'Malicioso',
  suspicious: 'Suspeito',
  noDetection: 'Sem detecção',
  unknown: 'Sem relatório',
  unavailable: 'Indisponível',
  disabled: 'Desligado',
};

export function secondOpinionLabel(opinion: SecondOpinion | null | undefined): string {
  if (opinion === null) return 'Não consultado';
  if (!opinion?.status) return EMPTY_VALUE;
  return SECOND_OPINION_LABEL[opinion.status];
}

/** "65 de 67 mecanismos"; sem os dois números, `undefined`. */
export function secondOpinionCount(opinion: SecondOpinion | null | undefined): string | undefined {
  if (typeof opinion?.detections !== 'number' || typeof opinion?.total !== 'number') return undefined;
  return `${opinion.detections} de ${opinion.total} mecanismos`;
}

/** Nome da detecção: `null` = o servidor disse que não houve; ausente = "—". */
export function threatLabel(threat: string | null | undefined): string {
  if (threat === null) return 'Nenhuma';
  return threat ?? EMPTY_VALUE;
}

function decimal(value: number): string {
  return value.toFixed(1).replace('.', ',').replace(/,0$/, '');
}

/** 83 -> "83 bytes"; 1536 -> "1,5 KB"; ausente -> "—". */
export function formatBytes(bytes: number | undefined): string {
  if (typeof bytes !== 'number' || !Number.isFinite(bytes) || bytes < 0) return EMPTY_VALUE;
  if (bytes < 1024) return `${bytes} ${bytes === 1 ? 'byte' : 'bytes'}`;
  if (bytes < 1024 * 1024) return `${decimal(bytes / 1024)} KB`;
  return `${decimal(bytes / (1024 * 1024))} MB`;
}
