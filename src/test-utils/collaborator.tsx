import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { CollaboratorProvider, type CollaboratorContextValue } from '../contexts';
import { AuthProvider } from '../contexts/auth';
import { ToastProvider } from '../contexts/toast';
import { DEMO_USERS } from '../data/users';
import { AnalysesScreen } from '../screens/Analyses';
import { AnalyzeFileScreen } from '../screens/AnalyzeFile';
import { TEST_METRICS } from '.';
import type { FileAnalysis } from '../types';
import type { CollaboratorStackParamList } from '../types/navigation';

export const COLLABORATOR = DEMO_USERS[2];

export function fakeCollaborator(overrides: Partial<CollaboratorContextValue> = {}): CollaboratorContextValue {
  return {
    analysis: { status: 'idle' },
    analyze: jest.fn().mockResolvedValue(undefined),
    cancelAnalysis: jest.fn(),
    resetAnalysis: jest.fn(),
    history: { status: 'idle', items: [], page: 0, hasMore: false, loadingMore: false },
    loadHistory: jest.fn().mockResolvedValue(undefined),
    loadMoreHistory: jest.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

const Stack = createNativeStackNavigator<CollaboratorStackParamList>();

/** As duas telas do Colaborador numa pilha de verdade, com o context falso. */
export async function renderCollaborator(
  value: CollaboratorContextValue,
  initialRouteName: keyof CollaboratorStackParamList = 'AnalyzeFile',
) {
  return render(
    <SafeAreaProvider initialMetrics={TEST_METRICS}>
      <AuthProvider initialUser={COLLABORATOR}>
        <ToastProvider>
          <CollaboratorProvider value={value}>
            <NavigationContainer>
              <Stack.Navigator initialRouteName={initialRouteName} screenOptions={{ headerShown: false }}>
                <Stack.Screen name="AnalyzeFile" component={AnalyzeFileScreen} />
                <Stack.Screen name="Analyses" component={AnalysesScreen} />
              </Stack.Navigator>
            </NavigationContainer>
          </CollaboratorProvider>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>,
  );
}

export const SHA = '1225b3c164ca38cef4e582e89e66dd1c054158a7d7617f718e16b882244d7b49';

export function analysis(overrides: Partial<FileAnalysis> = {}): FileAnalysis {
  return {
    id: 'an-1',
    name: 'nota-fiscal.pdf',
    size: 83,
    sha256: SHA,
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
      link: `https://www.virustotal.com/gui/file/${SHA}`,
      message: 'O VirusTotal não tem relatório deste arquivo (consultado só pelo SHA-256; o arquivo não foi enviado)',
    },
    campaign: null,
    ...overrides,
  };
}
