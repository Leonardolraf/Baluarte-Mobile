// Esqueleto do passo 0: a sessão de Dados substitui pela implementação do modo API.
import type { CollaboratorRepository } from '../../data/repository';

const pendente = () => Promise.reject(new Error('apiCollaboratorRepository: ainda não implementado'));

export const apiCollaboratorRepository: CollaboratorRepository = {
  analyzeFile: pendente,
  analyses: pendente,
};
