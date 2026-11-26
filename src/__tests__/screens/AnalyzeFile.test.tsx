import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import * as DocumentPicker from 'expo-document-picker';
import { MAX_UPLOAD_BYTES } from '../../lib/upload';
import { SHA, analysis, fakeCollaborator, renderCollaborator } from '../../test-utils/collaborator';

jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const getDocumentAsync = DocumentPicker.getDocumentAsync as jest.MockedFunction<
  typeof DocumentPicker.getDocumentAsync
>;

function picks(asset: Partial<DocumentPicker.DocumentPickerAsset>) {
  getDocumentAsync.mockResolvedValueOnce({
    canceled: false,
    assets: [{ uri: 'file:///cache/anexo.pdf', name: 'anexo.pdf', lastModified: 0, ...asset }],
  });
}

async function choose(name = 'Escolher arquivo') {
  await fireEvent.press(screen.getByRole('button', { name }));
}

describe('Analisar anexo', () => {
  afterEach(() => jest.clearAllMocks());

  it('em idle orienta a salvar o anexo sem abrir e oferece escolher o arquivo', async () => {
    await renderCollaborator(fakeCollaborator());

    expect(screen.getByText('Analisar anexo')).toBeOnTheScreen();
    expect(screen.getByText(/Salve o arquivo no aparelho sem abrir e escolha aqui/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Escolher arquivo' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /Sair da conta/ })).toBeOnTheScreen();
    expect(screen.getByText('Um arquivo por vez, de até 50 MB.')).toBeOnTheScreen();
  });

  it('escolher um arquivo abre o seletor com cópia para o cache e envia o PickedFile', async () => {
    const value = fakeCollaborator();
    picks({ name: 'nota.pdf', size: 2048, mimeType: 'application/pdf', uri: 'file:///cache/nota.pdf' });
    await renderCollaborator(value);

    await choose();

    expect(getDocumentAsync).toHaveBeenCalledWith(expect.objectContaining({ copyToCacheDirectory: true }));
    await waitFor(() =>
      expect(value.analyze).toHaveBeenCalledWith({
        uri: 'file:///cache/nota.pdf',
        name: 'nota.pdf',
        mimeType: 'application/pdf',
        size: 2048,
        file: undefined,
      }),
    );
  });

  it('fechar o seletor sem escolher não envia nada', async () => {
    const value = fakeCollaborator();
    getDocumentAsync.mockResolvedValueOnce({ canceled: true, assets: null });
    await renderCollaborator(value);

    await choose();

    await waitFor(() => expect(getDocumentAsync).toHaveBeenCalled());
    expect(value.analyze).not.toHaveBeenCalled();
  });

  it('arquivo acima de 50 MB não chama analyze e mostra o limite do app', async () => {
    const value = fakeCollaborator();
    picks({ name: 'grande.zip', size: MAX_UPLOAD_BYTES + 1 });
    await renderCollaborator(value);

    await choose();

    expect(await screen.findByText('"grande.zip" tem 50 MB. O app analisa arquivos de até 50 MB.')).toBeOnTheScreen();
    expect(value.analyze).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Escolher outro arquivo' })).toBeOnTheScreen();
  });

  it('tamanho desconhecido envia mesmo assim (o servidor decide)', async () => {
    const value = fakeCollaborator();
    picks({ name: 'sem-tamanho.bin', size: undefined });
    await renderCollaborator(value);

    await choose();

    await waitFor(() => expect(value.analyze).toHaveBeenCalledWith(expect.objectContaining({ size: undefined })));
  });

  it('enviando: indicador, nome do arquivo, Cancelar chama cancelAnalysis e não há como reenviar', async () => {
    const value = fakeCollaborator({
      analysis: { status: 'sending', file: { uri: 'file:///x', name: 'contrato.docx', size: 1536 } },
    });
    await renderCollaborator(value);

    expect(screen.getByText('Analisando o arquivo')).toBeOnTheScreen();
    expect(screen.getByText('contrato.docx · 1,5 KB')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: /Escolher/ })).not.toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar' }));
    expect(value.cancelAnalysis).toHaveBeenCalledTimes(1);
  });

  it('ameaça: assinatura, regra própria, SHA-256 e VirusTotal', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'done',
        result: analysis({
          name: 'fatura.zip',
          verdict: 'threat',
          threat: 'YARA.BaluarteMacro.UNOFFICIAL',
          ownRule: true,
          message: 'Ameaça encontrada: YARA.BaluarteMacro.UNOFFICIAL (regra própria do Baluarte)',
          secondOpinion: {
            source: 'VirusTotal',
            status: 'malicious',
            detections: 65,
            total: 67,
            checkedAt: '2026-11-26T02:36:58.729Z',
            message: '65 de 67 mecanismos do VirusTotal detectaram este arquivo como malicioso ou suspeito',
          },
        }),
      },
    });
    await renderCollaborator(value);

    expect(screen.getByTestId('result-threat')).toBeOnTheScreen();
    expect(screen.getByText('Ameaça encontrada')).toBeOnTheScreen();
    expect(screen.getByText('Ameaça encontrada: YARA.BaluarteMacro.UNOFFICIAL (regra própria do Baluarte)')).toBeOnTheScreen();
    expect(screen.getByLabelText('Detecção: YARA.BaluarteMacro.UNOFFICIAL')).toBeOnTheScreen();
    expect(screen.getByText('Regra própria do Baluarte')).toBeOnTheScreen();
    expect(screen.getByText(SHA)).toBeOnTheScreen();
    expect(screen.getByLabelText('Tamanho: 83 bytes')).toBeOnTheScreen();
    expect(screen.getByLabelText('Situação no VirusTotal: Malicioso')).toBeOnTheScreen();
    expect(screen.getByLabelText('Detecções: 65 de 67 mecanismos')).toBeOnTheScreen();
    expect(
      screen.getByText('65 de 67 mecanismos do VirusTotal detectaram este arquivo como malicioso ou suspeito'),
    ).toBeOnTheScreen();
    expect(screen.queryByText(/Nenhuma ameaça/)).not.toBeOnTheScreen();
  });

  it('nenhuma ameaça: título, ressalva visível, nunca "Limpo", e o VirusTotal aparece', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'done',
        result: analysis({ message: 'Nenhuma ameaça conhecida encontrada' }),
      },
    });
    await renderCollaborator(value);

    expect(screen.getByTestId('result-noThreat')).toBeOnTheScreen();
    expect(screen.getByText('Nenhuma ameaça encontrada')).toBeOnTheScreen();
    expect(screen.getByText('Nenhuma ameaça conhecida encontrada')).toBeOnTheScreen();
    expect(screen.getByText(/não garante que o arquivo é seguro/)).toBeOnTheScreen();
    expect(screen.queryByText(/limpo/i)).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Detecção: Nenhuma')).toBeOnTheScreen();
    expect(screen.getByLabelText('Situação no VirusTotal: Sem relatório')).toBeOnTheScreen();
    expect(screen.getByText(/O VirusTotal não tem relatório deste arquivo/)).toBeOnTheScreen();
  });

  it('nenhuma ameaça no antivírus, mas o VirusTotal marcou: sai do verde e avisa', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'done',
        result: analysis({
          secondOpinion: { source: 'VirusTotal', status: 'malicious', detections: 10, total: 70, message: 'x' },
        }),
      },
    });
    await renderCollaborator(value);

    expect(screen.getByText('Nenhuma ameaça encontrada')).toBeOnTheScreen();
    expect(screen.getByText(/O VirusTotal marcou este arquivo como malicioso/)).toBeOnTheScreen();
  });

  it('VirusTotal indisponível ou desligado aparece com a mensagem do servidor; campo ausente vira "—"', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'done',
        result: analysis({
          sha256: undefined,
          size: undefined,
          analyzedAt: undefined,
          secondOpinion: {
            source: 'VirusTotal',
            status: 'unavailable',
            reason: 'COTA',
            checkedAt: null,
            message: 'Cota do VirusTotal esgotada; a análise do antivírus vale sozinha',
          },
        }),
      },
    });
    await renderCollaborator(value);

    expect(screen.getByLabelText('Situação no VirusTotal: Indisponível')).toBeOnTheScreen();
    expect(screen.getByText('Cota do VirusTotal esgotada; a análise do antivírus vale sozinha')).toBeOnTheScreen();
    expect(screen.getByLabelText('SHA-256: —')).toBeOnTheScreen();
    expect(screen.getByLabelText('Tamanho: —')).toBeOnTheScreen();
    expect(screen.getByLabelText('Analisado em: —')).toBeOnTheScreen();
  });

  it('segunda opinião nula vira "Não consultado"', async () => {
    const value = fakeCollaborator({
      analysis: { status: 'done', result: analysis({ secondOpinion: null }) },
    });
    await renderCollaborator(value);

    expect(screen.getByLabelText('Situação no VirusTotal: Não consultado')).toBeOnTheScreen();
    expect(screen.getByText('Esta análise não tem segunda opinião registrada.')).toBeOnTheScreen();
  });

  it('segunda opinião ausente na resposta vira "—"', async () => {
    const value = fakeCollaborator({
      analysis: { status: 'done', result: analysis({ secondOpinion: undefined }) },
    });
    await renderCollaborator(value);

    expect(screen.getByLabelText('Situação no VirusTotal: —')).toBeOnTheScreen();
  });

  it('análise incompleta: tratada como ameaça por precaução', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'done',
        result: analysis({
          verdict: 'threat',
          threat: 'Heuristics.Limits.Exceeded.MaxScanTime',
          incompleteScan: true,
        }),
      },
    });
    await renderCollaborator(value);

    expect(screen.getByTestId('result-incomplete')).toBeOnTheScreen();
    expect(screen.getByText('Análise incompleta')).toBeOnTheScreen();
    expect(screen.getByText(/Por precaução, trate como ameaça/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Detecção: Heuristics.Limits.Exceeded.MaxScanTime')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhuma ameaça encontrada')).not.toBeOnTheScreen();
  });

  it('veredito indefinido: "Resultado desconhecido", nunca o estado sem ameaça', async () => {
    const value = fakeCollaborator({
      analysis: { status: 'done', result: analysis({ verdict: undefined, threat: undefined }) },
    });
    await renderCollaborator(value);

    expect(screen.getByTestId('result-unknown')).toBeOnTheScreen();
    expect(screen.getByText('Resultado desconhecido')).toBeOnTheScreen();
    expect(screen.queryByText('Nenhuma ameaça encontrada')).not.toBeOnTheScreen();
    expect(screen.getByLabelText('Detecção: —')).toBeOnTheScreen();
  });

  it('depois do resultado: analisar outro arquivo e ir ao histórico', async () => {
    const value = fakeCollaborator({ analysis: { status: 'done', result: analysis() } });
    picks({ name: 'outro.pdf', size: 10 });
    await renderCollaborator(value);

    await choose('Analisar outro arquivo');
    await waitFor(() => expect(value.analyze).toHaveBeenCalledWith(expect.objectContaining({ name: 'outro.pdf' })));

    await fireEvent.press(screen.getByRole('button', { name: 'Ver histórico' }));
    expect(await screen.findByText('Histórico das minhas análises')).toBeOnTheScreen();
  });

  it('erro repetível: mensagem do servidor, "Tentar de novo" reenvia o mesmo arquivo', async () => {
    const file = { uri: 'file:///x', name: 'boleto.pdf', size: 100 };
    const value = fakeCollaborator({
      analysis: {
        status: 'error',
        file,
        error: {
          code: 'ANTIVIRUS_INDISPONIVEL',
          status: 503,
          message: 'O antivírus está fora do ar agora. Tente de novo em alguns minutos.',
          retryable: true,
        },
      },
    });
    await renderCollaborator(value);

    expect(screen.getByText('O antivírus está fora do ar agora. Tente de novo em alguns minutos.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(value.analyze).toHaveBeenCalledWith(file);
    expect(screen.getByRole('button', { name: 'Escolher outro arquivo' })).toBeOnTheScreen();
  });

  it('erro não repetível: só "Escolher outro arquivo"', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'error',
        file: { uri: 'file:///x', name: 'x.pdf' },
        error: {
          code: 'MUITAS_ANALISES',
          status: 429,
          message: 'Limite de análises por hora atingido. Tente novamente mais tarde.',
          retryable: false,
        },
      },
    });
    await renderCollaborator(value);

    expect(screen.getByText('Limite de análises por hora atingido. Tente novamente mais tarde.')).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Escolher outro arquivo' })).toBeOnTheScreen();
  });

  it('veredito indefinido e o VirusTotal marcou: avisa para tratar como ameaça', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'done',
        result: analysis({
          verdict: undefined,
          threat: undefined,
          secondOpinion: { source: 'VirusTotal', status: 'suspicious', detections: 2, total: 70, message: 'x' },
        }),
      },
    });
    await renderCollaborator(value);

    expect(screen.getByText('Resultado desconhecido')).toBeOnTheScreen();
    expect(screen.getByText(/O VirusTotal marcou este arquivo como suspeito/)).toBeOnTheScreen();
  });

  it('falha do seletor depois do resultado aparece, e some ao escolher com sucesso', async () => {
    const value = fakeCollaborator({ analysis: { status: 'done', result: analysis() } });
    getDocumentAsync.mockRejectedValueOnce(new Error('seletor'));
    await renderCollaborator(value);

    await choose('Analisar outro arquivo');
    expect(
      await screen.findByText('Não foi possível abrir o seletor de arquivos. Tente de novo.'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Nenhuma ameaça encontrada')).toBeOnTheScreen();

    picks({ name: 'ok.pdf', size: 10 });
    await choose('Analisar outro arquivo');
    await waitFor(() => expect(value.analyze).toHaveBeenCalled());
    expect(
      screen.queryByText('Não foi possível abrir o seletor de arquivos. Tente de novo.'),
    ).not.toBeOnTheScreen();
  });

  it('falha do seletor no estado de erro aparece, e some ao fechar o seletor', async () => {
    const value = fakeCollaborator({
      analysis: {
        status: 'error',
        file: { uri: 'file:///x', name: 'x.pdf' },
        error: { code: 'REDE', message: 'Sem conexão com o servidor.', retryable: true },
      },
    });
    getDocumentAsync.mockRejectedValueOnce(new Error('seletor'));
    await renderCollaborator(value);

    await choose('Escolher outro arquivo');
    expect(
      await screen.findByText('Não foi possível abrir o seletor de arquivos. Tente de novo.'),
    ).toBeOnTheScreen();

    getDocumentAsync.mockResolvedValueOnce({ canceled: true, assets: null });
    await choose('Escolher outro arquivo');
    await waitFor(() =>
      expect(
        screen.queryByText('Não foi possível abrir o seletor de arquivos. Tente de novo.'),
      ).not.toBeOnTheScreen(),
    );
    expect(value.analyze).not.toHaveBeenCalled();
  });

  it('dois toques rápidos abrem um seletor só', async () => {
    let resolvePick: (result: DocumentPicker.DocumentPickerResult) => void = () => {};
    getDocumentAsync.mockImplementationOnce(
      () => new Promise((resolve) => {
        resolvePick = resolve;
      }),
    );
    const value = fakeCollaborator();
    await renderCollaborator(value);

    // O seletor fica aberto (promessa pendente) entre os dois toques.
    const button = screen.getByRole('button', { name: 'Escolher arquivo' });
    await act(async () => {
      button.props.onClick?.();
      button.props.onClick?.();
      expect(getDocumentAsync).toHaveBeenCalledTimes(1);
      resolvePick({ canceled: true, assets: null });
    });
    expect(getDocumentAsync).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Escolher arquivo' })).toBeEnabled());
  });
});
