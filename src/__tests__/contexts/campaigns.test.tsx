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
