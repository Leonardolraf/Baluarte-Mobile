/**
 * Camada de repositório: a única porta entre a UI e a origem dos dados.
 *
 * A UI (contexts) só conhece estas interfaces. A implementação concreta é
 * escolhida uma vez, por ambiente:
 * - **modo demo** (padrão): `mockRepository` — tudo em memória;
 * - **modo API** (`EXPO_PUBLIC_API_BASE_URL` definida): `apiRepository` — fetch real.
 *
 * Assim a mesma tela roda contra os mocks (demo-safe, testes) ou contra a API
 * da VM sem nenhuma mudança nos componentes.
 */
import { IS_API_MODE } from '../lib/config';
import type { AuthResult } from '../lib/auth';
import type {
  Asset,
  Campaign,
  FileAnalysis,
  MonitoringNotice,
  NewCampaignInput,
  Page,
  PickedFile,
  User,
} from '../types';

export interface AuthRepository {
  /** Autentica e, no modo API, guarda o token de sessão. */
  signIn(email: string, password: string): Promise<AuthResult>;
  /** Encerra a sessão (no modo API, também no servidor) e limpa o token. */
  signOut(): Promise<void>;
  /** Na abertura do app: devolve o usuário se houver sessão válida, senão `null`. */
  restoreSession(): Promise<User | null>;
}

export interface CampaignRepository {
  list(): Promise<Campaign[]>;
  get(id: string): Promise<Campaign | undefined>;
  create(input: NewCampaignInput): Promise<Campaign>;
}

/** Ativos: só leitura (GET /assets). O detalhe sai da mesma lista, sem endpoint novo. */
export interface AssetRepository {
  list(): Promise<Asset[]>;
  get(id: string): Promise<Asset | undefined>;
}

/**
 * Aviso de monitoramento: ler e registrar a ciência funcionam SEM ciência
 * (exigeSessao no servidor) — é o caminho de quem está barrado pelo 403.
 */
export interface NoticeRepository {
  get(): Promise<MonitoringNotice>;
  /** Registra a ciência da versão LIDA. 409 VERSAO_DESATUALIZADA sobe como ApiError. */
  acknowledge(version: string): Promise<void>;
}

/**
 * Colaborador: analisar um anexo e consultar o próprio histórico. O servidor
 * filtra o histórico pelo dono da sessão; o app não manda id de usuário.
 */
export interface CollaboratorRepository {
  /**
   * POST /arquivos/analise (multipart, campo `arquivo`). Devolve a análise com a
   * `mensagem` do envelope. Erro sobe como `ApiError`/`NetworkError`; `signal`
   * cancela o envio.
   */
  analyzeFile(file: PickedFile, options?: { signal?: AbortSignal }): Promise<FileAnalysis>;
  /** GET /arquivos/analises?pagina=&tamanho= — página começa em 1. */
  analyses(page?: number): Promise<Page<FileAnalysis>>;
}

/** Carregamento preguiçoso: o módulo da API (e `expo-secure-store`) só entra em modo API. */
function pickAuth(): AuthRepository {
  if (IS_API_MODE) return require('../lib/api/apiRepository').apiAuthRepository;
  return require('./mockRepository').mockAuthRepository;
}

function pickCampaigns(): CampaignRepository {
  if (IS_API_MODE) return require('../lib/api/apiRepository').apiCampaignRepository;
  return require('./mockRepository').mockCampaignRepository;
}

function pickAssets(): AssetRepository {
  if (IS_API_MODE) return require('../lib/api/apiRepository').apiAssetRepository;
  return require('./mockRepository').mockAssetRepository;
}

function pickNotice(): NoticeRepository {
  if (IS_API_MODE) return require('../lib/api/apiRepository').apiNoticeRepository;
  return require('./mockRepository').mockNoticeRepository;
}

function pickCollaborator(): CollaboratorRepository {
  if (IS_API_MODE) return require('../lib/api/collaboratorRepository').apiCollaboratorRepository;
  return require('./mockCollaboratorRepository').mockCollaboratorRepository;
}

export const authRepository: AuthRepository = pickAuth();
export const campaignRepository: CampaignRepository = pickCampaigns();
export const assetRepository: AssetRepository = pickAssets();
export const noticeRepository: NoticeRepository = pickNotice();
export const collaboratorRepository: CollaboratorRepository = pickCollaborator();
