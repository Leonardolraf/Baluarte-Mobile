import { StyleSheet, Text, View } from 'react-native';
import { Header, Screen } from '../../components';
import { colors, layout, typography } from '../../theme';
import type { CollaboratorScreenProps } from '../../types/navigation';

/** Provisório (sessão de rotas): só para a pilha do Colaborador compilar. */
export function AnalysesScreen({ navigation }: CollaboratorScreenProps<'Analyses'>) {
  return (
    <Screen edges={['bottom']}>
      <Header title="Histórico" onBack={() => navigation.goBack()} />
      <View style={styles.content}>
        <Text style={styles.text}>Histórico das minhas análises</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: layout.screenPadding,
  },
  text: {
    ...typography.body,
    color: colors.text.primary,
  },
});
