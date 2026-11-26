import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { buildInitialCampaigns } from '../data/campaigns';
import { campaignRepository } from '../data/repository';
import { isNoticePending } from '../lib/notice';
import { useAuth } from './auth';
import { canAccessCampaigns } from '../lib/auth';
import { IS_API_MODE } from '../lib/config';
import { sortByScheduleDesc } from '../lib/campaigns';
import type { Campaign, NewCampaignInput } from '../types';

interface CampaignsContextValue {
  /** Sempre ordenadas pela data agendada, mais recente primeiro. */
  campaigns: Campaign[];
  /** `true` enquanto a lista carrega da API (modo API); nunca no modo demo. */
  loading: boolean;
  /** Mensagem de erro do carregamento da lista, ou `null`. */
  error: string | null;
  getCampaign: (id: string) => Campaign | undefined;
  /** No modo API, busca o detalhe completo (funil, destinatários) da campanha. */
  loadCampaignDetail: (id: string) => Promise<Campaign | undefined>;
  scheduleCampaign: (input: NewCampaignInput) => Promise<Campaign>;
  /** Recarrega a lista a partir da origem (usado depois de um erro). */
  reload: () => void;
}

const CampaignsContext = createContext<CampaignsContextValue | null>(null);

interface CampaignsProviderProps {
  children: ReactNode;
  /** Lista inicial (útil em testes); por padrão, os dados do produto relativos a hoje. */
  initialCampaigns?: Campaign[];
}

const LOAD_ERROR = 'Não foi possível carregar as campanhas.';

export function CampaignsProvider({ children, initialCampaigns }: CampaignsProviderProps) {
  // No modo demo (e nos testes) a lista já nasce pronta, síncrona. No modo API,
  // começa vazia e carrega no efeito abaixo.
  const [campaigns, setCampaigns] = useState<Campaign[]>(() => {
    if (initialCampaigns) return sortByScheduleDesc(initialCampaigns);
    return IS_API_MODE ? [] : sortByScheduleDesc(buildInitialCampaigns(new Date()));
  });
  const { user, noticeRequired, requireNotice, dataEpoch } = useAuth();
  // GET /campanhas é de operador: só carrega com sessão de Administrador ou Analista.
  const canLoad = user !== null && canAccessCampaigns(user.role);
  const shouldFetch = IS_API_MODE && !initialCampaigns;
  const [fetching, setFetching] = useState(false);
  // Usuário cuja primeira carga já terminou (com sucesso ou erro). Até lá, quem pode
  // carregar vê `loading`, nunca a lista vazia, nem no quadro antes do efeito.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loading = fetching || (shouldFetch && canLoad && loadedFor !== user?.id);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    // Sem ciência, as rotas de dados respondem 403: espera a tela do aviso.
    if (!shouldFetch || !canLoad || noticeRequired) return;
    let active = true;
    const loadingFor = user.id;
    setFetching(true);
    setError(null);
    campaignRepository
      .list()
      .then((list) => {
        if (active) setCampaigns(sortByScheduleDesc(list));
      })
      .catch((err) => {
        if (!active) return;
        // Ciência do aviso pendente: sessão válida, falta a ciência — vai para a tela do aviso.
        if (isNoticePending(err)) {
          requireNotice();
        } else {
          setError(LOAD_ERROR);
        }
      })
      .finally(() => {
        if (!active) return;
        setFetching(false);
        setLoadedFor(loadingFor);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldFetch, canLoad, user?.id, reloadKey, dataEpoch, noticeRequired]);

  const getCampaign = useCallback(
    (id: string) => campaigns.find((campaign) => campaign.id === id),
    [campaigns, requireNotice],
  );

  const loadCampaignDetail = useCallback(
    async (id: string) => {
      if (!IS_API_MODE) return campaigns.find((campaign) => campaign.id === id);
      let detail: Campaign | undefined;
      try {
        detail = await campaignRepository.get(id);
      } catch (err) {
        if (isNoticePending(err)) requireNotice();
        throw err;
      }
      if (detail) {
        // Atualiza a cópia na lista para refletir o detalhe mais fresco.
        setCampaigns((current) =>
          current.some((c) => c.id === id)
            ? current.map((c) => (c.id === id ? detail : c))
            : current,
        );
      }
      return detail;
    },
    [campaigns],
  );

  const scheduleCampaign = useCallback(async (input: NewCampaignInput) => {
    let campaign: Campaign;
    try {
      campaign = await campaignRepository.create(input);
    } catch (err) {
      // O POST também é barrado sem ciência: leva à tela do aviso (o formulário se perde).
      if (isNoticePending(err)) requireNotice();
      throw err;
    }
    setCampaigns((current) => sortByScheduleDesc([campaign, ...current]));
    return campaign;
  }, [requireNotice]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const value = useMemo(
    () => ({
      campaigns,
      loading,
      error,
      getCampaign,
      loadCampaignDetail,
      scheduleCampaign,
      reload,
    }),
    [campaigns, loading, error, getCampaign, loadCampaignDetail, scheduleCampaign, reload],
  );

  return <CampaignsContext.Provider value={value}>{children}</CampaignsContext.Provider>;
}

export function useCampaigns(): CampaignsContextValue {
  const context = useContext(CampaignsContext);
  if (!context) throw new Error('useCampaigns precisa estar dentro de <CampaignsProvider>.');
  return context;
}
