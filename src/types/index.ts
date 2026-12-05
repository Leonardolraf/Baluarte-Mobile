/** Modelos de domínio do app (identificadores em inglês, textos em português). */

export type Role = 'admin' | 'analyst' | 'collaborator';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  department: string;
  /**
   * Modo API: `true`/`false` quando o backend informa a ciência do aviso de
   * monitoramento; `undefined` = DESCONHECIDO (API antiga que não manda o campo,
   * ou modo demo). Nunca assumir `false` na ausência. A autoridade sobre a
   * pendência é o 403 CIENCIA_AVISO_PENDENTE das rotas de dados; este campo só
   * serve para rotear antes.
   */
  noticePending?: boolean;
}

export type TemplateId = 'urgency' | 'authority' | 'curiosity';

export type TrainingId = 'trn-urgency' | 'trn-authority' | 'trn-curiosity';

/** Modelo de e-mail da simulação (gatilho de engenharia social). */
export interface EmailTemplate {
  id: TemplateId;
  label: string;
  description: string;
  trainingId: TrainingId;
}

export type CampaignStatus = 'scheduled' | 'active' | 'completed';

/** Etapa mais avançada alcançada por um destinatário. */
export type RecipientStage =
  | 'notReceived'
  | 'received'
  | 'opened'
  | 'clicked'
  | 'submitted'
  | 'reported';

export interface Recipient {
  id: string;
  name: string;
  email: string;
  stage: RecipientStage;
}

export interface CampaignMetrics {
  recipients: number;
  sent: number;
  opened: number;
  clicked: number;
  submitted: number;
  reported: number;
}

export interface Campaign {
  id: string;
  name: string;
  template: TemplateId;
  targetGroup: string;
  status: CampaignStatus;
  /** Data/hora do disparo em ISO 8601. */
  scheduledAt: string;
  metrics: CampaignMetrics;
  /** Amostra de destinatários exibida nos Detalhes. */
  recipients: Recipient[];
}

export interface MonitoringNoticeSection {
  id: string;
  title: string;
  paragraphs: string[];
  items: string[];
  notes: string[];
}

/** Aviso de monitoramento (GET /monitoramento/aviso): texto e versão vêm do servidor. */
export interface MonitoringNotice {
  version: string;
  title: string;
  intro: string;
  sections: MonitoringNoticeSection[];
  /** Ciência do usuário atual NESTA versão. */
  acknowledged: boolean;
}

/** Severidades que entram na nota de risco do ativo (as quatro chaves do servidor). */
export type AssetSeverity = 'critical' | 'high' | 'medium' | 'low';

/**
 * Ativo monitorado (GET /assets), só leitura no app.
 *
 * `riskScore`, `openFindings` e `openBySeverity` vêm calculados pelo servidor.
 * Quando a API não os manda, ficam `undefined` = DESCONHECIDO — nunca 0, porque
 * "sem dado" não é "sem risco".
 */
export interface Asset {
  id: string;
  name: string;
  /** Rótulo do tipo como o servidor manda (Servidor, Aplicação, Rede…). */
  type: string;
  host: string;
  ip: string | null;
  description: string | null;
  status: 'active' | 'inactive';
  /** ISO da última varredura (concluída ou, se ainda em curso, iniciada); `null` = nunca varrido. */
  lastScanAt: string | null;
  riskScore?: number;
  openFindings?: number;
  openBySeverity?: Record<AssetSeverity, number>;
}

/** Dados já validados para agendar uma campanha nova. */
export interface NewCampaignInput {
  name: string;
  template: TemplateId;
  targetGroup: string;
  scheduledAt: Date;
  recipients: string[];
}

export interface TrainingSection {
  heading: string;
  body: string;
}

export interface Training {
  id: TrainingId;
  moduleCode: string;
  title: string;
  attackType: string;
  summary: string;
  sections: TrainingSection[];
  warningSigns: string[];
  bestPractices: string[];
}

// ---- AT2: Colaborador — análise de anexo (POST /arquivos/analise, GET /arquivos/analises) ----

/**
 * Arquivo escolhido no aparelho (expo-document-picker). No celular o envio usa
 * `{ uri, name, type }`; na web, o `file` (Blob) que o seletor devolve.
 */
export interface PickedFile {
  uri: string;
  name: string;
  mimeType?: string;
  /** Bytes; `undefined` quando o seletor não informa. */
  size?: number;
  /** Só na web. */
  file?: Blob;
}

/** Veredito principal do antivírus (`LIMPO` / `AMEACA` do servidor). */
export type AnalysisVerdict = 'noKnownThreat' | 'threat';

/** Situação da segunda opinião do VirusTotal (consultada só pelo SHA-256). */
export type SecondOpinionStatus =
  | 'malicious'
  | 'suspicious'
  | 'noDetection'
  | 'unknown'
  | 'unavailable'
  | 'disabled';

export interface SecondOpinion {
  source: 'VirusTotal';
  /** `undefined` quando o servidor manda uma situação que o app não conhece. */
  status?: SecondOpinionStatus;
  /** Motivo da indisponibilidade como o servidor manda (COTA, TEMPO_ESGOTADO…). */
  reason?: string | null;
  detections?: number | null;
  total?: number | null;
  checkedAt?: string | null;
  link?: string;
  /** Texto do servidor; a tela mostra este, nunca um "seguro" inventado. */
  message?: string;
}

/**
 * Uma análise. Campo ausente na resposta = DESCONHECIDO (`undefined`), nunca
 * zero, falso ou "limpo". `verdict` ausente não é "nenhuma ameaça".
 */
export interface FileAnalysis {
  id: string;
  name: string;
  size?: number;
  sha256?: string;
  verdict?: AnalysisVerdict;
  /** Nome da detecção (assinatura do ClamAV, regra YARA, Zip64…); `null` sem detecção. */
  threat?: string | null;
  /** A detecção veio de uma regra YARA própria do Baluarte. */
  ownRule?: boolean;
  /**
   * O antivírus não leu o arquivo inteiro (limite excedido ou Zip64 não lido) e o
   * servidor tratou como ameaça por precaução. Derivado do nome da detecção.
   */
  incompleteScan?: boolean;
  /** ISO 8601. */
  analyzedAt?: string;
  /** `null` = análise sem segunda opinião registrada; `undefined` = campo ausente. */
  secondOpinion?: SecondOpinion | null;
  campaign?: { id: string; name: string } | null;
  /** `mensagem` do envelope do POST (só no resultado do envio). */
  message?: string;
}

/** Página do histórico, com o `resumo` do envelope. */
export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  /** `undefined` quando o servidor não manda o total. */
  total?: number;
}

/** Erro já traduzido para a tela (código do servidor → texto e se vale repetir). */
export interface CollaboratorError {
  /** `codigoErro` do servidor, ou `REDE`, `TEMPO_ESGOTADO`, `CANCELADO`, `ARQUIVO_GRANDE_APP`. */
  code: string;
  status?: number;
  message: string;
  /** A tela oferece "Tentar de novo" só quando `true`. */
  retryable: boolean;
}
