/**
 * Mapper das análises de arquivo contra respostas REAIS do backend local
 * (`src/__tests__/fixtures/respostas-arquivos.json`).
 */
import {
  analysesPageFromEnvelope,
  fileAnalysisFromDto,
  isIncompleteScanThreat,
  secondOpinionFromDto,
} from '../../lib/api/collaboratorMappers';
import real from '../fixtures/respostas-arquivos.json';

describe('fileAnalysisFromDto (respostas reais)', () => {
  it('inofensivo.txt: nenhuma ameaça conhecida, VirusTotal sem relatório', () => {
    const { dados, mensagem } = real['analise-inofensivo'].body;
    expect(fileAnalysisFromDto(dados, mensagem)).toEqual({
      id: 'cmwwxywvf000jy7mg9qq5a55n',
      name: 'inofensivo.txt',
      size: 83,
      sha256: '1225b3c164ca38cef4e582e89e66dd1c054158a7d7617f718e16b882244d7b49',
      verdict: 'noKnownThreat',
      threat: null,
      ownRule: false,
      incompleteScan: false,
      analyzedAt: '2026-11-26T02:36:58.731Z',
      secondOpinion: {
        source: 'VirusTotal',
        status: 'unknown',
        reason: null,
        detections: null,
        total: null,
        checkedAt: '2026-11-26T02:36:58.729Z',
        link: 'https://www.virustotal.com/gui/file/1225b3c164ca38cef4e582e89e66dd1c054158a7d7617f718e16b882244d7b49',
        message:
          'O VirusTotal não tem relatório deste arquivo (consultado só pelo SHA-256; o arquivo não foi enviado)',
      },
      campaign: null,
      message: 'Nenhuma ameaça conhecida encontrada',
    });
  });

  it('eicar.zip: ameaça Eicar-Test-Signature, leitura completa', () => {
    const { dados, mensagem } = real['analise-eicar-zip'].body;
    const analysis = fileAnalysisFromDto(dados, mensagem);
    expect(analysis).toMatchObject({
      name: 'eicar.zip',
      verdict: 'threat',
      threat: 'Eicar-Test-Signature',
      ownRule: false,
      incompleteScan: false,
      message: 'Ameaça encontrada: Eicar-Test-Signature',
    });
    expect(analysis?.secondOpinion?.status).toBe('unknown');
  });

  it('eicar.com: VirusTotal MALICIOSO com detecções e total', () => {
    const analysis = fileAnalysisFromDto(real['analise-eicar-com'].body.dados);
    expect(analysis?.secondOpinion).toMatchObject({ status: 'malicious', detections: 65, total: 67, reason: null });
  });

  it('com campanha: { id, nome } vira { id, name }', () => {
    const analysis = fileAnalysisFromDto(real['analise-com-campanha'].body.dados);
    expect(analysis?.campaign).toEqual({ id: 'cmwwy3o2b003ay7mgxrhz0w2t', name: 'Simulacao local AT2' });
  });

  it('sem a mensagem do envelope (histórico), message fica ausente', () => {
    const analysis = fileAnalysisFromDto(real['historico-colab'].body.dados[0]);
    expect(analysis).not.toHaveProperty('message');
  });
});

describe('segunda opinião', () => {
  it('indisponível por cota: motivo como veio, sem números nem data', () => {
    // Montado do contrato (segundaOpiniao.model.ts:69-84): INDISPONIVEL leva motivo e zera o resto.
    expect(
      secondOpinionFromDto({
        fonte: 'VirusTotal',
        situacao: 'INDISPONIVEL',
        motivo: 'COTA',
        deteccoes: null,
        total: null,
        consultadoEm: null,
        link: 'https://www.virustotal.com/gui/file/abc',
        mensagem: 'Segunda opinião indisponível agora (cota)',
      }),
    ).toEqual({
      source: 'VirusTotal',
      status: 'unavailable',
      reason: 'COTA',
      detections: null,
      total: null,
      checkedAt: null,
      link: 'https://www.virustotal.com/gui/file/abc',
      message: 'Segunda opinião indisponível agora (cota)',
    });
  });

  it.each([
    ['MALICIOSO', 'malicious'],
    ['SUSPEITO', 'suspicious'],
    ['SEM_DETECCAO', 'noDetection'],
    ['DESCONHECIDO', 'unknown'],
    ['INDISPONIVEL', 'unavailable'],
    ['DESLIGADO', 'disabled'],
  ])('situacao %s → %s', (situacao, status) => {
    expect(secondOpinionFromDto({ situacao })?.status).toBe(status);
  });

  it('situacao desconhecida → status undefined (nunca "sem detecção")', () => {
    expect(secondOpinionFromDto({ situacao: 'NOVA' })?.status).toBeUndefined();
  });

  it('null = análise sem segunda opinião; ausente ou de outro tipo = undefined', () => {
    expect(secondOpinionFromDto(null)).toBeNull();
    expect(secondOpinionFromDto(undefined)).toBeUndefined();
    expect(secondOpinionFromDto('x')).toBeUndefined();
  });
});

describe('campo ausente ou de tipo errado = desconhecido', () => {
  it('só id e nome: o resto fica undefined, nunca 0, false ou "nenhuma ameaça"', () => {
    const analysis = fileAnalysisFromDto({ id: 'a1', nome: 'x.pdf' });
    expect(analysis).toEqual({
      id: 'a1',
      name: 'x.pdf',
      size: undefined,
      sha256: undefined,
      verdict: undefined,
      threat: undefined,
      ownRule: undefined,
      incompleteScan: undefined,
      analyzedAt: undefined,
      secondOpinion: undefined,
      campaign: undefined,
    });
  });

  it('tipos errados viram undefined', () => {
    const analysis = fileAnalysisFromDto({
      id: 'a1',
      nome: 'x.pdf',
      tamanho: '83',
      sha256: 123,
      resultado: true,
      ameaca: 0,
      regraPropria: 'false',
      analisadoEm: 1,
      campanha: { id: 1 },
    });
    expect(analysis).toMatchObject({
      size: undefined,
      sha256: undefined,
      verdict: undefined,
      threat: undefined,
      ownRule: undefined,
      incompleteScan: undefined,
      analyzedAt: undefined,
      campaign: undefined,
    });
  });

  it('resultado desconhecido → verdict undefined', () => {
    expect(fileAnalysisFromDto({ id: 'a', nome: 'b', resultado: 'QUARENTENA' })?.verdict).toBeUndefined();
  });

  it('sem id ou sem nome não é uma análise', () => {
    expect(fileAnalysisFromDto({ nome: 'b' })).toBeNull();
    expect(fileAnalysisFromDto({ id: 'a' })).toBeNull();
    expect(fileAnalysisFromDto(null)).toBeNull();
    expect(fileAnalysisFromDto([])).toBeNull();
  });

  it('regraPropria true vem como veio', () => {
    const analysis = fileAnalysisFromDto({
      id: 'a',
      nome: 'b',
      resultado: 'AMEACA',
      ameaca: 'YARA.BaluarteMacroSuspeita.UNOFFICIAL',
      regraPropria: true,
    });
    expect(analysis).toMatchObject({ ownRule: true, incompleteScan: false, threat: 'YARA.BaluarteMacroSuspeita.UNOFFICIAL' });
  });
});

describe('incompleteScan pelo nome da detecção', () => {
  it.each([
    'Heuristics.Limits.Exceeded',
    'Heuristics.Limits.Exceeded.MaxScanTime',
    'Heuristics.Limits.Exceeded.MaxFileSize',
    'Baluarte.Zip64.NaoAnalisavel',
    'Baluarte.Zip64.VerificacaoIncompleta',
  ])('%s → leitura incompleta', (threat) => {
    expect(isIncompleteScanThreat(threat)).toBe(true);
    expect(fileAnalysisFromDto({ id: 'a', nome: 'b', resultado: 'AMEACA', ameaca: threat })?.incompleteScan).toBe(true);
  });

  it.each(['Eicar-Test-Signature', 'Heuristics.Limits.ExceededX', 'Baluarte.Zip64', 'Win.Trojan.Agent'])(
    '%s → leitura completa',
    (threat) => {
      expect(isIncompleteScanThreat(threat)).toBe(false);
    },
  );
});

describe('analysesPageFromEnvelope', () => {
  it('histórico real: itens na ordem do servidor e resumo', () => {
    const { dados, resumo } = real['historico-colab'].body;
    const page = analysesPageFromEnvelope(dados, resumo, { page: 1, pageSize: 20 });
    expect(page.items.map((item) => item.name)).toEqual(['eicar.zip', 'inofensivo.txt']);
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 2 });
  });

  it('página além do fim: vazia, com o total certo', () => {
    const { dados, resumo } = real['historico-colab-p9'].body;
    expect(analysesPageFromEnvelope(dados, resumo, { page: 9, pageSize: 20 })).toEqual({
      items: [],
      page: 9,
      pageSize: 20,
      total: 2,
    });
  });

  it('sem resumo: total undefined, página e tamanho do pedido', () => {
    expect(analysesPageFromEnvelope([], undefined, { page: 3, pageSize: 20 })).toEqual({
      items: [],
      page: 3,
      pageSize: 20,
      total: undefined,
    });
  });

  it('linha sem id é descartada; as outras ficam', () => {
    const page = analysesPageFromEnvelope([{ nome: 'sem-id' }, { id: 'a', nome: 'ok' }], { total: 2 }, { page: 1, pageSize: 20 });
    expect(page.items.map((item) => item.id)).toEqual(['a']);
    expect(page.total).toBe(2);
  });
});
