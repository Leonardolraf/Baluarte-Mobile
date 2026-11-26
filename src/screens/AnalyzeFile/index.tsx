import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Avatar, Button, ConfirmDialog, Screen } from '../../components';
import { useAuth } from '../../contexts';
import { ROLE_LABEL } from '../../lib/labels';
import { colors, layout, spacing, typography } from '../../theme';
import type { CollaboratorScreenProps } from '../../types/navigation';

/**
 * Provisório (sessão de rotas): só para a pilha do Colaborador compilar.
 * A tela de verdade substitui este arquivo e precisa manter o "sair" pelo avatar.
 */
export function AnalyzeFileScreen({ navigation }: CollaboratorScreenProps<'AnalyzeFile'>) {
  const { user, signOut } = useAuth();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  if (!user) return null;

  return (
    <Screen edges={['top']}>
      <View style={styles.content}>
        <Pressable
          onPress={() => setConfirmingSignOut(true)}
          accessibilityRole="button"
          accessibilityLabel={`${user.name}, ${ROLE_LABEL[user.role]}. Sair da conta`}
        >
          <Avatar name={user.name} />
        </Pressable>
        <Text style={styles.title} accessibilityRole="header">
          Analisar anexo
        </Text>
        <Button title="Histórico" variant="outline" onPress={() => navigation.navigate('Analyses')} />
      </View>

      <ConfirmDialog
        visible={confirmingSignOut}
        title="Deseja sair do Baluarte?"
        message="Você volta para a tela de login."
        cancelLabel="Não"
        confirmLabel="Sim, sair"
        onCancel={() => setConfirmingSignOut(false)}
        onConfirm={() => {
          setConfirmingSignOut(false);
          signOut();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: layout.screenPadding,
    gap: spacing.lg,
  },
  title: {
    ...typography.greeting,
    color: colors.text.primary,
  },
});
