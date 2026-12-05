import type { NativeStackScreenProps } from '@react-navigation/native-stack';
/** Rotas públicas (antes do login). */
export type AuthStackParamList = {
  Login: undefined;
};

/** Rotas autenticadas (Administrador e Analista). */
export type AppStackParamList = {
  Home: undefined;
  NewCampaign: undefined;
  CampaignDetails: { campaignId: string };
  Assets: undefined;
  AssetDetails: { assetId: string };
};

/** Rotas do Colaborador: analisar um anexo e o histórico das próprias análises. */
export type CollaboratorStackParamList = {
  AnalyzeFile: undefined;
  Analyses: undefined;
};

/** Todas as pilhas juntas (configuração das URLs na web). */
export type RootStackParamList = AuthStackParamList &
  AppStackParamList &
  CollaboratorStackParamList;

export type AuthScreenProps<T extends keyof AuthStackParamList> = NativeStackScreenProps<
  AuthStackParamList,
  T
>;

export type AppScreenProps<T extends keyof AppStackParamList> = NativeStackScreenProps<
  AppStackParamList,
  T
>;

export type CollaboratorScreenProps<T extends keyof CollaboratorStackParamList> =
  NativeStackScreenProps<CollaboratorStackParamList, T>;
