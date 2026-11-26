import { Text, View } from 'react-native';
import { RESULT_BADGE, RESULT_TONE, type ResultKind } from './result';
import { styles } from './styles';

/** Selo do veredito (histórico e cartão do resultado). */
export function VerdictBadge({ kind }: { kind: ResultKind }) {
  const tone = RESULT_TONE[kind];
  const label = RESULT_BADGE[kind];
  return (
    <View
      style={[styles.badge, { backgroundColor: tone.background, borderColor: tone.border }]}
      accessible
      accessibilityLabel={`Resultado: ${label}`}
    >
      <View style={[styles.badgeDot, { backgroundColor: tone.dot }]} />
      <Text style={[styles.badgeLabel, { color: tone.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}
