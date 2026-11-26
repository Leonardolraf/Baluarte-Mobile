import { CanceledError } from '../../lib/api/client';
import {
  MOCK_ANALYSIS_DELAY_MS,
  MOCK_SECOND_OPINION_MESSAGE,
  isMockThreat,
  mockCollaboratorRepository as repo,
} from '../../data/mockCollaboratorRepository';
import type { PickedFile } from '../../types';

const file = (name: string, size = 10): PickedFile => ({ uri: `file:///${name}`, name, size });

async function analyzeNow(name: string) {
  const pending = repo.analyzeFile(file(name));
  await jest.advanceTimersByTimeAsync(MOCK_ANALYSIS_DELAY_MS);
  return pending;
}

beforeEach(() => {
  jest.useFakeTimers();
  repo.reset();
});

describe('regra fixa do modo demonstração', () => {
  it.each(['eicar.zip', 'EICAR.com', 'teste-Eicar.txt'])('"%s" contém eicar → ameaça', (name) => {
    expect(isMockThreat(name)).toBe(true);
  });

  it.each(['relatorio.pdf', 'eica.r', 'fatura.zip'])('"%s" → nenhuma ameaça conhecida', (name) => {
    expect(isMockThreat(name)).toBe(false);
  });

  it('eicar: ameaça Eicar-Test-Signature, com a mensagem do servidor', async () => {
    const analysis = await analyzeNow('Eicar.zip');
    expect(analysis).toMatchObject({
      name: 'Eicar.zip',
      verdict: 'threat',
      threat: 'Eicar-Test-Signature',
      message: 'Ameaça encontrada: Eicar-Test-Signature',
      incompleteScan: false,
      ownRule: false,
    });
  });

  it('outro nome: "Nenhuma ameaça conhecida encontrada", nunca "seguro"', async () => {
    const analysis = await analyzeNow('relatorio.pdf');
    expect(analysis).toMatchObject({ verdict: 'noKnownThreat', threat: null });
    expect(analysis.message).toBe('Nenhuma ameaça conhecida encontrada');
  });

  it('sem SHA-256 inventado e segunda opinião desligada, dizendo por quê', async () => {
    const analysis = await analyzeNow('a.txt');
    expect(analysis.sha256).toBeUndefined();
    expect(analysis.secondOpinion).toMatchObject({ status: 'disabled', message: MOCK_SECOND_OPINION_MESSAGE });
    expect(analysis.secondOpinion?.message).toContain('VirusTotal');
  });

  it('tamanho vem do seletor; sem tamanho fica desconhecido', async () => {
    const pending = repo.analyzeFile({ uri: 'file:///x', name: 'x' });
    await jest.advanceTimersByTimeAsync(MOCK_ANALYSIS_DELAY_MS);
    expect((await pending).size).toBeUndefined();
  });
});

describe('atraso e cancelamento', () => {
  it('responde só depois do atraso simulado', async () => {
    let done = false;
    const pending = repo.analyzeFile(file('a.txt')).then(() => {
      done = true;
    });
    await jest.advanceTimersByTimeAsync(MOCK_ANALYSIS_DELAY_MS - 1);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  });

  it('o signal cancela com CanceledError e nada entra no histórico', async () => {
    const controller = new AbortController();
    const pending = repo.analyzeFile(file('a.txt'), { signal: controller.signal }).catch((e: unknown) => e);
    await jest.advanceTimersByTimeAsync(500);
    controller.abort();
    expect(await pending).toBeInstanceOf(CanceledError);
    expect((await repo.analyses(1)).total).toBe(0);
  });
});

describe('histórico em memória', () => {
  it('mais recente primeiro, sem a mensagem do envelope', async () => {
    await analyzeNow('primeiro.txt');
    await analyzeNow('eicar.zip');
    const page = await repo.analyses();
    expect(page.items.map((item) => item.name)).toEqual(['eicar.zip', 'primeiro.txt']);
    expect(page.items[0]).not.toHaveProperty('message');
    expect(page).toMatchObject({ page: 1, pageSize: 20, total: 2 });
  });

  it('paginado como a API: 20 por página, página além do fim vazia com o total', async () => {
    for (let i = 1; i <= 20; i += 1) await analyzeNow(`a${i}.txt`);
    jest.setSystemTime(Date.now() + 60 * 60 * 1000); // passa o limite de 20/h
    for (let i = 21; i <= 25; i += 1) await analyzeNow(`a${i}.txt`);

    const first = await repo.analyses(1);
    expect(first.items).toHaveLength(20);
    expect(first.items[0].name).toBe('a25.txt');
    expect(first).toMatchObject({ page: 1, pageSize: 20, total: 25 });
    const second = await repo.analyses(2);
    expect(second.items.map((item) => item.name)).toEqual(['a5.txt', 'a4.txt', 'a3.txt', 'a2.txt', 'a1.txt']);
    expect(await repo.analyses(3)).toEqual({ items: [], page: 3, pageSize: 20, total: 25 });
  });

  it('reset limpa o histórico (colaborador B não vê o do A)', async () => {
    await analyzeNow('do-A.txt');
    repo.reset();
    expect(await repo.analyses()).toEqual({ items: [], page: 1, pageSize: 20, total: 0 });
  });
});

describe('limite de 20 por hora (simulado)', () => {
  it('a 21ª dá 429 MUITAS_ANALISES; depois de 1 h volta a aceitar', async () => {
    for (let i = 0; i < 20; i += 1) await analyzeNow(`x${i}.txt`);
    await expect(repo.analyzeFile(file('x21.txt'))).rejects.toMatchObject({
      status: 429,
      code: 'MUITAS_ANALISES',
    });
    jest.setSystemTime(Date.now() + 60 * 60 * 1000);
    await expect(analyzeNow('depois.txt')).resolves.toMatchObject({ name: 'depois.txt' });
  });

  it('envio cancelado não gasta o limite', async () => {
    for (let i = 0; i < 19; i += 1) await analyzeNow(`x${i}.txt`);
    const controller = new AbortController();
    const canceled = repo.analyzeFile(file('c.txt'), { signal: controller.signal }).catch(() => undefined);
    controller.abort();
    await canceled;
    await expect(analyzeNow('vigesima.txt')).resolves.toMatchObject({ name: 'vigesima.txt' });
  });
});
