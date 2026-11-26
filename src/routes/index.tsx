import { NavigationContainer } from '@react-navigation/native';
import { ActivityIndicator, Platform, View } from 'react-native';
import { Screen } from '../components';
import { useAuth } from '../contexts';
import { canAccessCampaigns } from '../lib/auth';
import { colors } from '../theme';
import { AppRoutes } from './app.routes';
import { AuthRoutes } from './auth.routes';
import { CollaboratorRoutes } from './collaborator.routes';
import { webLinking } from './linking';
import { NoticeRoutes } from './notice.routes';
import { documentTitle, navigationTheme } from './options';

/**
 * Troca de pilha pela sessão: sem usuário, só as rotas públicas existem;
 * enquanto falta a ciência, só o aviso de monitoramento (qualquer perfil);
 * depois, Administrador e Analista ficam com as campanhas e o Colaborador com
 * a pilha dele. Não há como "voltar" para o login com o gesto de voltar depois de entrar.
 * Na web, cada tela tem URL própria (histórico do navegador) e título de aba em português.
 */
export function Routes() {
  const { user, restoring, noticeRequired } = useAuth();

  // Modo API: enquanto verifica se há sessão salva, não pisca o Login.
  if (restoring) {
    return (
      <Screen>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <ActivityIndicator color={colors.text.secondary} />
        </View>
      </Screen>
    );
  }

  return (
    <NavigationContainer
      theme={navigationTheme}
      documentTitle={documentTitle}
      linking={Platform.OS === 'web' ? webLinking : undefined}
    >
      {/* Sem a ciência do aviso, só a tela do aviso; depois dela, o app volta pela tela inicial do perfil. */}
      {!user ? (
        <AuthRoutes />
      ) : noticeRequired ? (
        <NoticeRoutes />
      ) : canAccessCampaigns(user.role) ? (
        <AppRoutes />
      ) : (
        // Intencional: perfil desconhecido já chega aqui como Colaborador (`roleFromPerfil`),
        // a pilha de menos privilégio. O servidor decide cada rota com 403.
        <CollaboratorRoutes />
      )}
    </NavigationContainer>
  );
}
