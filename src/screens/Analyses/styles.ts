import { StyleSheet } from 'react-native';
import { colors, layout, spacing, typography } from '../../theme';

export const styles = StyleSheet.create({
  list: {
    paddingTop: spacing.xxl,
    paddingHorizontal: layout.screenPadding,
  },
  listHeader: {
    marginBottom: spacing.lg,
  },
  row: {
    gap: spacing.xs,
    paddingVertical: spacing.md,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  name: {
    ...typography.strong,
    flex: 1,
    color: colors.text.primary,
  },
  date: {
    ...typography.bodySmall,
    color: colors.text.secondary,
  },
  threat: {
    ...typography.mono,
    color: colors.text.secondary,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border.default,
  },
  footer: {
    gap: spacing.md,
    paddingTop: spacing.lg,
  },
  pressed: {
    opacity: 0.7,
  },
  empty: {
    ...typography.body,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  emptyBox: {
    paddingVertical: spacing.xxl,
    alignItems: 'center',
    gap: spacing.md,
  },
  retry: {
    ...typography.body,
    fontFamily: typography.greetingStrong.fontFamily,
    color: colors.text.primary,
  },
});
