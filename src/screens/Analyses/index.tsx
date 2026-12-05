import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, ErrorBanner, Header, ListHeader, Screen } from '../../components';
import { useCollaborator } from '../../contexts';
import { EMPTY_VALUE, formatDateTime } from '../../lib/format';
import { colors, spacing } from '../../theme';
import type { FileAnalysis } from '../../types';
import type { CollaboratorScreenProps } from '../../types/navigation';
import { RESULT_BADGE, resultKind } from '../AnalyzeFile/result';
import { VerdictBadge } from '../AnalyzeFile/VerdictBadge';
import { styles } from './styles';

const LOAD_ERROR = 'Não foi possível carregar o histórico.';

function AnalysisRow({ analysis }: { analysis: FileAnalysis }) {
  const kind = resultKind(analysis);
  const date = analysis.analyzedAt ? formatDateTime(analysis.analyzedAt) : EMPTY_VALUE;
  const showThreat = (kind === 'threat' || kind === 'incomplete') && Boolean(analysis.threat);
  const label = [analysis.name, date, RESULT_BADGE[kind], showThreat ? `Detecção ${analysis.threat}` : null]
    .filter(Boolean)
    .join('. ');

  return (
    <View>
      <View style={styles.row} accessible accessibilityLabel={label} testID={`analysis-item-${analysis.id}`}>
        <View style={styles.line}>
          <Text style={styles.name} numberOfLines={1}>
            {analysis.name || EMPTY_VALUE}
          </Text>
          <Text style={styles.date}>{date}</Text>
        </View>
        <VerdictBadge kind={kind} />
        {showThreat ? (
          <Text style={styles.threat} numberOfLines={1}>
            {analysis.threat}
          </Text>
        ) : null}
      </View>
      <View style={styles.divider} />
    </View>
  );
}

/** Histórico das análises do próprio Colaborador (GET /arquivos/analises), mais recente primeiro. */
export function AnalysesScreen({ navigation }: CollaboratorScreenProps<'Analyses'>) {
  const insets = useSafeAreaInsets();
  const { history, loadHistory, loadMoreHistory } = useCollaborator();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    void loadHistory();
    // Só ao abrir a tela; atualizar é pelo gesto de puxar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadHistory();
    } finally {
      setRefreshing(false);
    }
  }, [loadHistory]);

  const ready = history.status === 'ready';
  // Depois de uma falha, só o "Tentar de novo" pede de novo (sem laço do onEndReached offline ou no 429).
  const canLoadMore = ready && history.hasMore && !history.loadingMore && !history.error;
  const loadMore = () => {
    if (canLoadMore) void loadMoreHistory();
  };

  const empty =
    history.status === 'error' ? (
      <View style={styles.emptyBox}>
        <Text style={styles.empty}>{history.error?.message ?? LOAD_ERROR}</Text>
        <Pressable
          onPress={() => void loadHistory()}
          accessibilityRole="button"
          hitSlop={8}
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Text style={styles.retry}>Tentar de novo</Text>
        </Pressable>
      </View>
    ) : !ready ? (
      <View style={styles.emptyBox}>
        <ActivityIndicator color={colors.text.primary} />
        <Text style={styles.empty}>Carregando análises…</Text>
      </View>
    ) : (
      <View style={styles.emptyBox}>
        <Text style={styles.empty}>Você ainda não analisou nenhum arquivo.</Text>
        <Button title="Analisar um arquivo" onPress={() => navigation.navigate('AnalyzeFile')} />
      </View>
    );

  // Ao recarregar, a lista que já estava na tela fica até a resposta chegar.
  const showList = history.items.length > 0 && (ready || history.status === 'loading');

  const footer = !showList ? null : history.loadingMore ? (
    <View style={styles.footer}>
      <ActivityIndicator color={colors.text.primary} accessibilityLabel="Carregando mais" />
    </View>
  ) : history.error ? (
    <View style={styles.footer}>
      <ErrorBanner message={history.error.message} />
      <Button
        title="Tentar de novo"
        variant="outline"
        onPress={() => void (history.hasMore ? loadMoreHistory() : loadHistory())}
      />
    </View>
  ) : history.hasMore ? (
    <View style={styles.footer}>
      <Button title="Carregar mais" variant="outline" onPress={loadMore} />
    </View>
  ) : null;

  return (
    <Screen edges={['bottom']}>
      <Header title="Histórico" onBack={() => navigation.goBack()} />
      <FlatList
        testID="analyses-list"
        data={showList ? history.items : []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <AnalysisRow analysis={item} />}
        ListHeaderComponent={
          <ListHeader
            title="Histórico das minhas análises"
            subtitle={showList && history.total !== undefined ? `Total ${history.total}` : undefined}
            style={styles.listHeader}
          />
        }
        ListEmptyComponent={empty}
        ListFooterComponent={footer}
        onEndReached={loadMore}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.text.primary} />
        }
        contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}
