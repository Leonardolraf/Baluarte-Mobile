/**
 * M2: no modo API, `GET /campanhas` só sai para quem tem acesso às campanhas.
 * O Colaborador não dispara a chamada (o servidor responderia 403 PERFIL_SEM_PERMISSAO).
 */
jest.mock('../../lib/config', () => ({
  API_BASE_URL: 'https://vm.test/api',
  IS_API_MODE: true,
}));

const mockCampaigns = { list: jest.fn(), get: jest.fn(), create: jest.fn() };
const mockAuth = {
  signIn: jest.fn(),
  signOut: jest.fn(async () => undefined),
  restoreSession: jest.fn(async () => null),
};
jest.mock('../../data/repository', () => ({
  get authRepository() {
    return mockAuth;
  },
  get campaignRepository() {
    return mockCampaigns;
  },
}));

import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AuthProvider, useAuth } from '../../contexts/auth';
import { CampaignsProvider, useCampaigns } from '../../contexts/campaigns';
import { DEMO_USERS } from '../../data/users';
import type { User } from '../../types';

const [ADMIN, ANALYST, COLLABORATOR] = DEMO_USERS;

function setup(user: User | null) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthProvider initialUser={user}>
      <CampaignsProvider>{children}</CampaignsProvider>
    </AuthProvider>
  );
  return renderHook(() => ({ campaigns: useCampaigns(), auth: useAuth() }), { wrapper });
}

beforeEach(() => {
  mockCampaigns.list.mockReset();
  mockCampaigns.list.mockResolvedValue([]);
  mockAuth.signIn.mockReset();
});

describe('carga das campanhas pelo perfil (modo API)', () => {
  it('Colaborador: não chama GET /campanhas e não fica carregando', async () => {
    const { result } = await setup(COLLABORATOR);
    await act(async () => undefined);
    expect(mockCampaigns.list).not.toHaveBeenCalled();
    expect(result.current.campaigns.loading).toBe(false);
    expect(result.current.campaigns.error).toBeNull();
  });

  it.each([
    ['Administrador', ADMIN],
    ['Analista', ANALYST],
  ])('%s: carrega como antes', async (_label, user) => {
    const { result } = await setup(user);
    await waitFor(() => expect(result.current.campaigns.loading).toBe(false));
    expect(mockCampaigns.list).toHaveBeenCalledTimes(1);
  });

  it('sem sessão não chama; o Administrador que entra depois carrega', async () => {
    mockAuth.signIn.mockResolvedValueOnce({ ok: true, user: ADMIN });
    const { result } = await setup(null);
    await act(async () => undefined);
    expect(mockCampaigns.list).not.toHaveBeenCalled();

    await act(async () => {
      await result.current.auth.signIn(ADMIN.email, 'senha-forte');
    });
    await waitFor(() => expect(mockCampaigns.list).toHaveBeenCalledTimes(1));
  });

  it('Administrador nunca vê lista vazia sem loading antes da primeira carga', async () => {
    mockAuth.signIn.mockResolvedValueOnce({ ok: true, user: ADMIN });
    let resolveList!: (list: unknown[]) => void;
    mockCampaigns.list.mockReturnValueOnce(new Promise((resolve) => (resolveList = resolve)));
    let listDone = false;
    const seen: { user: boolean; loading: boolean; listDone: boolean }[] = [];
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider initialUser={null}>
        <CampaignsProvider>{children}</CampaignsProvider>
      </AuthProvider>
    );
    const { result } = await renderHook(
      () => {
        const value = { campaigns: useCampaigns(), auth: useAuth() };
        seen.push({
          user: value.auth.user !== null,
          loading: value.campaigns.loading,
          listDone,
        });
        return value;
      },
      { wrapper },
    );

    await act(async () => {
      await result.current.auth.signIn(ADMIN.email, 'senha-forte');
    });
    expect(result.current.campaigns.loading).toBe(true);
    await act(async () => {
      listDone = true;
      resolveList([]);
    });
    expect(result.current.campaigns.loading).toBe(false);

    // Todo quadro com o Administrador logado e a lista ainda por vir mostra loading.
    const waiting = seen.filter((frame) => frame.user && !frame.listDone);
    expect(waiting.length).toBeGreaterThan(0);
    expect(waiting.every((frame) => frame.loading)).toBe(true);
  });

  it('Administrador já logado na montagem nasce com loading', async () => {
    mockCampaigns.list.mockReturnValueOnce(new Promise(() => undefined));
    const first: boolean[] = [];
    const wrapper = ({ children }: { children: ReactNode }) => (
      <AuthProvider initialUser={ADMIN}>
        <CampaignsProvider>{children}</CampaignsProvider>
      </AuthProvider>
    );
    await renderHook(
      () => {
        const value = useCampaigns();
        first.push(value.loading);
        return value;
      },
      { wrapper },
    );
    expect(first[0]).toBe(true);
  });

  it('o Colaborador que entra depois também não chama', async () => {
    mockAuth.signIn.mockResolvedValueOnce({ ok: true, user: COLLABORATOR });
    const { result } = await setup(null);
    await act(async () => {
      await result.current.auth.signIn(COLLABORATOR.email, 'senha-forte');
    });
    await act(async () => undefined);
    expect(mockCampaigns.list).not.toHaveBeenCalled();
  });
});
