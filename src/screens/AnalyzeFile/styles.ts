import { StyleSheet } from 'react-native';
import { colors, layout, radius, spacing, typography } from '../../theme';

export const styles = StyleSheet.create({
  scroll: {
    paddingTop: spacing.md,
    paddingHorizontal: layout.screenPadding,
    gap: spacing.xxl,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  pressed: {
    opacity: 0.7,
  },
  greetingBox: {
    flex: 1,
  },
  title: {
    ...typography.greetingStrong,
    color: colors.text.primary,
  },
  greeting: {
    ...typography.bodySmall,
    marginTop: spacing.xxs,
    color: colors.text.secondary,
  },
  note: {
    marginTop: -spacing.xs,
  },
  block: {
    gap: spacing.lg,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  caption: {
    ...typography.caption,
    color: colors.text.muted,
    textAlign: 'center',
  },
  fileName: {
    ...typography.label,
    color: colors.text.primary,
    textAlign: 'center',
  },
  // ----- Enviando -----
  sendingCard: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border.default,
    borderRadius: radius.md,
    backgroundColor: colors.bg.surface,
  },
  sendingTitle: {
    ...typography.cardTitle,
    color: colors.text.primary,
  },
  sendingText: {
    ...typography.bodySmall,
    color: colors.text.secondary,
    textAlign: 'center',
  },
  // ----- Resultado -----
  resultCard: {
    gap: spacing.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  resultTitle: {
    ...typography.sectionTitle,
    flex: 1,
  },
  resultMessage: {
    ...typography.body,
    color: colors.text.primary,
  },
  threat: {
    ...typography.mono,
    color: colors.text.primary,
  },
  resultWarning: {
    ...typography.label,
    color: colors.text.primary,
  },
  resultGuidance: {
    ...typography.paragraph,
    color: colors.text.secondary,
  },
  field: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.lg,
    paddingVertical: spacing.xs,
  },
  fieldLabel: {
    ...typography.bodySmall,
    color: colors.text.secondary,
  },
  fieldValue: {
    ...typography.label,
    flexShrink: 1,
    color: colors.text.primary,
    textAlign: 'right',
  },
  fieldValueAlert: {
    color: colors.danger.text,
  },
  hashBlock: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
  },
  hash: {
    ...typography.mono,
    color: colors.text.primary,
  },
  opinionMessage: {
    ...typography.paragraph,
    marginTop: spacing.xs,
    color: colors.text.secondary,
  },
  // ----- Selo do veredito -----
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs,
    borderWidth: 1,
    borderRadius: radius.pill,
  },
  badgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeLabel: {
    ...typography.badge,
  },
});
