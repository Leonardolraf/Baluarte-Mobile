import { fireEvent, screen } from '@testing-library/react-native';
import type { HistoryState } from '../../contexts';
import { analysis, fakeCollaborator, renderCollaborator } from '../../test-utils/collaborator';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

function history(overrides: Partial<HistoryState>): HistoryState {
  return { status: 'ready', items: [], page: 1, hasMore: false, loadingMore: false, ...overrides };
}

const ITEMS = [
  analysis({
    id: 'a3',
    name: 'eicar.zip',
    verdict: 'threat',
    threat: 'Eicar-Test-Signature',
    analyzedAt: '2026-11-26T02:36:59.268Z',
  }),
  analysis({
    id: 'a2',
    name: 'pesado.iso',
    verdict: 'threat',
    threat: 'Heuristics.Limits.Exceeded.MaxScanTime',
    incompleteScan: true,
  }),
  analysis({ id: 'a1', name: 'inofensivo.txt' }),
  analysis({ id: 'a0', name: 'antigo.bin', verdict: undefined, threat: undefined }),
];

describe('Histórico', () => {
  afterEach(() => jest.clearAllMocks());

  it('carrega a primeira página ao abrir e mostra o carregando', async () => {
    const value = fakeCollaborator({ history: history({ status: 'loading', page: 0 }) });
    await renderCollaborator(value, 'Analyses');

    expect(screen.getByText('Carregando análises…')).toBeOnTheScreen();
    expect(value.loadHistory).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Você ainda não analisou nenhum arquivo.')).not.toBeOnTheScreen();
  });

  it('erro: mensagem e "Tentar de novo" recarrega', async () => {
    const value = fakeCollaborator({
      history: history({
        status: 'error',
        error: { code: 'REDE', message: 'Sem conexão com o servidor.', retryable: true },
      }),
    });
    await renderCollaborator(value, 'Analyses');

    expect(screen.getByText('Sem conexão com o servidor.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(value.loadHistory).toHaveBeenCalledTimes(2);
  });

  it('vazio: convite para analisar o primeiro arquivo', async () => {
    const value = fakeCollaborator({ history: history({ total: 0 }) });
    await renderCollaborator(value, 'Analyses');

    expect(screen.getByText('Você ainda não analisou nenhum arquivo.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Analisar um arquivo' }));
    expect(await screen.findByText('Analisar anexo')).toBeOnTheScreen();
  });

  it('conteúdo: nome, data, selo dos quatro estados, detecção e total', async () => {
    const value = fakeCollaborator({ history: history({ items: ITEMS, total: 4 }) });
    await renderCollaborator(value, 'Analyses');

    expect(screen.getByText('Total 4')).toBeOnTheScreen();
    expect(screen.getAllByTestId(/^analysis-item-/).map((item) => item.props.testID)).toEqual([
      'analysis-item-a3',
      'analysis-item-a2',
      'analysis-item-a1',
      'analysis-item-a0',
    ]);
    expect(screen.getByText('eicar.zip')).toBeOnTheScreen();
    expect(screen.getByText('Eicar-Test-Signature')).toBeOnTheScreen();
    expect(screen.getByLabelText('Resultado: Ameaça')).toBeOnTheScreen();
    expect(screen.getByLabelText('Resultado: Análise incompleta')).toBeOnTheScreen();
    expect(screen.getByLabelText('Resultado: Nenhuma ameaça encontrada')).toBeOnTheScreen();
    expect(screen.getByLabelText('Resultado: Desconhecido')).toBeOnTheScreen();
    expect(screen.queryByText(/limpo/i)).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeOnTheScreen();
  });

  it('sem total do servidor não inventa um', async () => {
    const value = fakeCollaborator({ history: history({ items: ITEMS.slice(0, 1) }) });
    await renderCollaborator(value, 'Analyses');

    expect(screen.queryByText(/^Total/)).not.toBeOnTheScreen();
  });

  it('carregar mais pede a próxima página', async () => {
    const value = fakeCollaborator({ history: history({ items: ITEMS, total: 30, hasMore: true }) });
    await renderCollaborator(value, 'Analyses');

    await fireEvent.press(screen.getByRole('button', { name: 'Carregar mais' }));
    expect(value.loadMoreHistory).toHaveBeenCalled();
  });

  it('carregando a próxima página: sem botão para pedir de novo', async () => {
    const value = fakeCollaborator({
      history: history({ items: ITEMS, total: 30, hasMore: true, loadingMore: true }),
    });
    await renderCollaborator(value, 'Analyses');

    expect(screen.getByLabelText('Carregando mais')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeOnTheScreen();
  });

  it('falha ao carregar mais mantém a lista e oferece tentar de novo', async () => {
    const value = fakeCollaborator({
      history: history({
        items: ITEMS,
        total: 30,
        hasMore: true,
        error: { code: 'REDE', message: 'Sem conexão com o servidor.', retryable: true },
      }),
    });
    await renderCollaborator(value, 'Analyses');

    expect(screen.getByText('eicar.zip')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(value.loadMoreHistory).toHaveBeenCalled();
  });

  it('rolar até o fim pede a próxima página', async () => {
    const value = fakeCollaborator({ history: history({ items: ITEMS, total: 30, hasMore: true }) });
    await renderCollaborator(value, 'Analyses');

    await fireEvent(screen.getByTestId('analyses-list'), 'endReached');
    expect(value.loadMoreHistory).toHaveBeenCalledTimes(1);
  });

  it('depois de falhar ao carregar mais, chegar ao fim não pede de novo sozinho', async () => {
    const value = fakeCollaborator({
      history: history({
        items: ITEMS,
        total: 30,
        hasMore: true,
        error: { code: 'MUITAS_ANALISES', status: 429, message: 'Aguarde.', retryable: false },
      }),
    });
    await renderCollaborator(value, 'Analyses');

    await fireEvent(screen.getByTestId('analyses-list'), 'endReached');
    await fireEvent(screen.getByTestId('analyses-list'), 'endReached');
    expect(value.loadMoreHistory).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(value.loadMoreHistory).toHaveBeenCalledTimes(1);
  });
});
