import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { CollaboratorProvider } from '../contexts';
import { AnalysesScreen } from '../screens/Analyses';
import { AnalyzeFileScreen } from '../screens/AnalyzeFile';
import type { CollaboratorStackParamList } from '../types/navigation';
import { stackScreenOptions } from './options';

const Stack = createNativeStackNavigator<CollaboratorStackParamList>();

/**
 * Pilha do Colaborador: começa em Analisar anexo e vai para o Histórico das
 * próprias análises. Nenhuma tela de campanha ou de ativo existe aqui.
 */
export function CollaboratorRoutes() {
  return (
    <CollaboratorProvider>
      <Stack.Navigator initialRouteName="AnalyzeFile" screenOptions={stackScreenOptions}>
        <Stack.Screen name="AnalyzeFile" component={AnalyzeFileScreen} options={{ title: 'Analisar anexo' }} />
        <Stack.Screen name="Analyses" component={AnalysesScreen} options={{ title: 'Histórico' }} />
      </Stack.Navigator>
    </CollaboratorProvider>
  );
}
