import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Avatar,
  Button,
  ConfirmDialog,
  ErrorBanner,
  InfoNote,
  Screen,
  SectionCard,
  SquareButton,
  Tag,
} from '../../components';
import { useAuth, useCollaborator } from '../../contexts';
import { EMPTY_VALUE, firstName, formatDateTime } from '../../lib/format';
import { ROLE_LABEL } from '../../lib/labels';
import { MAX_UPLOAD_MB } from '../../lib/upload';
import { colors, iconStroke, icons, spacing } from '../../theme';
import type { FileAnalysis } from '../../types';
import type { CollaboratorScreenProps } from '../../types/navigation';
import { pickFile, tooLargeMessage } from './picker';
import {
  RESULT_GUIDANCE,
  RESULT_TITLE,
  RESULT_TONE,
  formatBytes,
  resultKind,
  secondOpinionCount,
  secondOpinionFlags,
  secondOpinionLabel,
  threatLabel,
} from './result';
import { styles } from './styles';

const PICKER_ERROR = 'Não foi possível abrir o seletor de arquivos. Tente de novo.';
const ANALYSIS_ERROR = 'Não foi possível analisar o arquivo.';

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <Text style={styles.fieldValue}>{value}</Text>
    </View>
  );
}

function ResultCard({ result }: { result: FileAnalysis }) {
  const kind = resultKind(result);
  // Antivírus sem detecção (ou sem veredito), mas o VirusTotal apontou: nunca o verde.
  const flagged = (kind === 'noThreat' || kind === 'unknown') && secondOpinionFlags(result.secondOpinion);
  const tone = flagged ? RESULT_TONE.incomplete : RESULT_TONE[kind];
  const Icon = kind === 'threat' || kind === 'incomplete' || flagged ? icons.TriangleAlert : icons.Info;
  const showThreat = (kind === 'threat' || kind === 'incomplete') && Boolean(result.threat);

  return (
    <View
      style={[styles.resultCard, { backgroundColor: tone.background, borderColor: tone.border }]}
      accessibilityLiveRegion="polite"
      testID={`result-${kind}`}
    >
      <View style={styles.resultHead}>
        <Icon size={22} color={tone.dot} strokeWidth={iconStroke} />
        <Text style={[styles.resultTitle, { color: tone.text }]} accessibilityRole="header">
          {RESULT_TITLE[kind]}
        </Text>
      </View>

      {result.message ? <Text style={styles.resultMessage}>{result.message}</Text> : null}

      {showThreat ? (
        <Text style={styles.threat} selectable>
          {result.threat}
        </Text>
      ) : null}

      {result.ownRule === true ? <Tag label="Regra própria do Baluarte" /> : null}

      {flagged ? (
        <Text style={styles.resultWarning}>
          O VirusTotal marcou este arquivo como {secondOpinionLabel(result.secondOpinion).toLowerCase()}. Trate
          como ameaça: não abra.
        </Text>
      ) : null}

      <Text style={styles.resultGuidance}>{RESULT_GUIDANCE[kind]}</Text>
    </View>
  );
}

function Details({ result }: { result: FileAnalysis }) {
  return (
    <SectionCard title="Detalhes">
      <Field label="Arquivo" value={result.name || EMPTY_VALUE} />
      <Field label="Detecção" value={threatLabel(result.threat)} />
      <Field label="Tamanho" value={formatBytes(result.size)} />
      <Field label="Analisado em" value={result.analyzedAt ? formatDateTime(result.analyzedAt) : EMPTY_VALUE} />
      <View style={styles.hashBlock}>
        <Text style={styles.fieldLabel}>SHA-256</Text>
        <Text style={styles.hash} selectable accessibilityLabel={`SHA-256: ${result.sha256 ?? EMPTY_VALUE}`}>
          {result.sha256 ?? EMPTY_VALUE}
        </Text>
      </View>
    </SectionCard>
  );
}

function SecondOpinionCard({ result }: { result: FileAnalysis }) {
  const opinion = result.secondOpinion;
  const count = secondOpinionCount(opinion);
  const flagged = secondOpinionFlags(opinion);

  return (
    <SectionCard
      title="Segunda opinião: VirusTotal"
      subtitle="Consultado só pelo SHA-256; o arquivo não é enviado ao VirusTotal."
    >
      <View style={styles.field} accessible accessibilityLabel={`Situação no VirusTotal: ${secondOpinionLabel(opinion)}`}>
        <Text style={styles.fieldLabel}>Situação</Text>
        <Text style={[styles.fieldValue, flagged && styles.fieldValueAlert]}>{secondOpinionLabel(opinion)}</Text>
      </View>
      {count ? <Field label="Detecções" value={count} /> : null}
      {opinion?.checkedAt ? <Field label="Consultado em" value={formatDateTime(opinion.checkedAt)} /> : null}
      {opinion === null ? (
        <Text style={styles.opinionMessage}>Esta análise não tem segunda opinião registrada.</Text>
      ) : opinion?.message ? (
        <Text style={styles.opinionMessage}>{opinion.message}</Text>
      ) : null}
    </SectionCard>
  );
}

/** Tela inicial do Colaborador: escolher um anexo salvo no aparelho e ver o resultado. */
export function AnalyzeFileScreen({ navigation }: CollaboratorScreenProps<'AnalyzeFile'>) {
  const { user, signOut } = useAuth();
  const { analysis, analyze, cancelAnalysis, resetAnalysis } = useCollaborator();
  const insets = useSafeAreaInsets();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [picking, setPicking] = useState(false);
  // O estado só muda no próximo render: dois toques rápidos passariam pela guarda.
  const pickingRef = useRef(false);
  const [localError, setLocalError] = useState<string | null>(null);

  if (!user) return null;

  const sending = analysis.status === 'sending';

  const choose = async () => {
    if (sending || pickingRef.current) return;
    pickingRef.current = true;
    setPicking(true);
    let file;
    try {
      file = await pickFile();
    } catch {
      setLocalError(PICKER_ERROR);
      return;
    } finally {
      pickingRef.current = false;
      setPicking(false);
    }
    if (!file) {
      setLocalError(null);
      return;
    }

    const tooLarge = tooLargeMessage(file);
    if (tooLarge) {
      if (analysis.status !== 'idle') resetAnalysis();
      setLocalError(tooLarge);
      return;
    }
    setLocalError(null);
    await analyze(file);
  };

  const retry = () => {
    if (analysis.file && !sending) void analyze(analysis.file);
  };

  let body;
  if (sending) {
    body = (
      <View style={styles.sendingCard} accessibilityLiveRegion="polite">
        <ActivityIndicator color={colors.text.primary} accessibilityLabel="Analisando" />
        <Text style={styles.sendingTitle}>Analisando o arquivo</Text>
        {analysis.file ? (
          <Text style={styles.fileName} numberOfLines={2}>
            {analysis.file.name}
            {analysis.file.size !== undefined ? ` · ${formatBytes(analysis.file.size)}` : ''}
          </Text>
        ) : null}
        <Text style={styles.sendingText}>
          Enviando e analisando no servidor. Arquivos grandes podem levar alguns minutos.
        </Text>
        <Button title="Cancelar" variant="outline" onPress={cancelAnalysis} style={styles.fullWidth} />
      </View>
    );
  } else if (analysis.status === 'done') {
    const result: FileAnalysis = analysis.result ?? { id: '', name: analysis.file?.name ?? '' };
    body = (
      <View style={styles.block}>
        <ResultCard result={result} />
        <Details result={result} />
        <SecondOpinionCard result={result} />
        <Button title="Analisar outro arquivo" onPress={choose} disabled={picking} />
        <Button title="Ver histórico" variant="outline" onPress={() => navigation.navigate('Analyses')} />
      </View>
    );
  } else if (analysis.status === 'error') {
    body = (
      <View style={styles.block}>
        <ErrorBanner message={analysis.error?.message ?? ANALYSIS_ERROR} />
        {analysis.file ? (
          <Text style={styles.fileName} numberOfLines={2}>
            {analysis.file.name}
          </Text>
        ) : null}
        {analysis.error?.retryable && analysis.file ? <Button title="Tentar de novo" onPress={retry} /> : null}
        <Button title="Escolher outro arquivo" variant="outline" onPress={choose} disabled={picking} />
      </View>
    );
  } else {
    body = (
      <View style={styles.block}>
        <Button
          title={localError ? 'Escolher outro arquivo' : 'Escolher arquivo'}
          onPress={choose}
          disabled={picking}
        />
        <Text style={styles.caption}>Um arquivo por vez, de até {MAX_UPLOAD_MB} MB.</Text>
      </View>
    );
  }

  return (
    <Screen edges={['top']}>
      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + spacing.xxl }]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profile}>
          <Pressable
            onPress={() => setConfirmingSignOut(true)}
            accessibilityRole="button"
            accessibilityLabel={`${user.name}, ${ROLE_LABEL[user.role]}. Sair da conta`}
            style={({ pressed }) => pressed && styles.pressed}
          >
            <Avatar name={user.name} />
          </Pressable>
          <View style={styles.greetingBox}>
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              Analisar anexo
            </Text>
            <Text style={styles.greeting} numberOfLines={1}>
              Olá, {firstName(user.name)}
            </Text>
          </View>
          <SquareButton
            icon={icons.Clock}
            accessibilityLabel="Histórico"
            onPress={() => navigation.navigate('Analyses')}
          />
        </View>

        <InfoNote style={styles.note}>
          Recebeu um anexo estranho? Salve o arquivo no aparelho sem abrir e escolha aqui. O Baluarte confere
          antes de você abrir.
        </InfoNote>

        {localError && !sending ? <ErrorBanner message={localError} /> : null}

        {body}
      </ScrollView>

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
