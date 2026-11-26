// Esqueleto do passo 0: a sessão de Dados substitui pela implementação do modo demo.
import type { CollaboratorRepository } from './repository';

const pendente = () => Promise.reject(new Error('mockCollaboratorRepository: ainda não implementado'));

export const mockCollaboratorRepository: CollaboratorRepository = {
  analyzeFile: pendente,
  analyses: pendente,
};
