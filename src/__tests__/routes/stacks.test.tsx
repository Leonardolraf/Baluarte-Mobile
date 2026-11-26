import { fireEvent, screen } from '@testing-library/react-native';
import { MOCK_MONITORING_NOTICE } from '../../data/monitoringNotice';
import { DEMO_USERS } from '../../data/users';
import { roleFromPerfil } from '../../lib/api/mappers';
import { ADMIN, ANALYST, freezeDate, renderApp } from '../../test-utils';
import type { Role, User } from '../../types';

const COLLABORATOR: User = DEMO_USERS[2];

async function signInAs(email: string) {
  await fireEvent.changeText(screen.getByLabelText('E-mail'), email);
  await fireEvent.changeText(screen.getByLabelText('Senha'), 'senha-forte');
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
}

function expectCollaboratorStack() {
  expect(screen.getByText('Analisar anexo')).toBeOnTheScreen();
  expect(screen.queryByText('Campanhas')).not.toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Nova campanha' })).not.toBeOnTheScreen();
}

function expectCampaignStack() {
  expect(screen.getByText('Campanhas')).toBeOnTheScreen();
  expect(screen.queryByText('Analisar anexo')).not.toBeOnTheScreen();
}

describe('Pilha escolhida pelo perfil (routes/index.tsx)', () => {
  beforeEach(() => freezeDate());

  describe('pelo login no modo demo', () => {
    it('Colaborador cai em Analisar anexo', async () => {
      await renderApp();
      await signInAs('colaborador@empresa.com');

      expect(await screen.findByText('Analisar anexo')).toBeOnTheScreen();
      expectCollaboratorStack();
    });

    it('Administrador cai nas campanhas', async () => {
      await renderApp();
      await signInAs('admin@empresa.com');

      expect(await screen.findByText('Olá, Leonardo')).toBeOnTheScreen();
      expectCampaignStack();
    });
  });

  describe('pela sessão inicial', () => {
    it('Colaborador cai em Analisar anexo', async () => {
      await renderApp({ user: COLLABORATOR });
      expectCollaboratorStack();
    });

    it('Administrador cai nas campanhas', async () => {
      await renderApp({ user: ADMIN });
      expectCampaignStack();
    });

    it('Analista cai nas campanhas', async () => {
      await renderApp({ user: ANALYST });
      expectCampaignStack();
    });

    it('perfil desconhecido do servidor vira Colaborador e vai para a pilha dele', async () => {
      await renderApp({ user: { ...ADMIN, role: roleFromPerfil('Auditor') } });
      expectCollaboratorStack();
    });

    it('um papel fora do tipo também não abre as campanhas', async () => {
      await renderApp({ user: { ...ADMIN, role: 'auditor' as Role } });
      expectCollaboratorStack();
    });

    it('Colaborador sem a ciência vê só o aviso', async () => {
      await renderApp({ user: { ...COLLABORATOR, noticePending: true } });

      expect(await screen.findByText(MOCK_MONITORING_NOTICE.title)).toBeOnTheScreen();
      expect(screen.queryByText('Analisar anexo')).not.toBeOnTheScreen();
    });
  });

  describe('dentro da pilha do Colaborador', () => {
    it('vai para o Histórico e volta', async () => {
      await renderApp({ user: COLLABORATOR });

      await fireEvent.press(screen.getByRole('button', { name: 'Histórico' }));
      expect(await screen.findByText('Histórico das minhas análises')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: /voltar/i }));
      expect(await screen.findByText('Analisar anexo')).toBeOnTheScreen();
    });

    it('o avatar pede confirmação e sai da conta', async () => {
      await renderApp({ user: COLLABORATOR });

      await fireEvent.press(screen.getByRole('button', { name: /Sair da conta/ }));
      expect(screen.getByText('Deseja sair do Baluarte?')).toBeOnTheScreen();

      await fireEvent.press(screen.getByRole('button', { name: 'Sim, sair' }));
      expect(await screen.findByText('Entrar no Baluarte')).toBeOnTheScreen();
    });
  });
});
