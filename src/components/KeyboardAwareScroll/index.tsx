import type { ReactNode } from 'react';
import { KeyboardAvoidingView, ScrollView, type StyleProp, type ViewStyle } from 'react-native';
import { styles } from './styles';

interface KeyboardAwareScrollProps {
  children: ReactNode;
  contentContainerStyle?: StyleProp<ViewStyle>;
  testID?: string;
}

/**
 * Conteúdo rolável de tela com campo de texto. `padding` também no Android: no
 * SDK 57 o app roda em edge-to-edge e a janela não encolhe quando o teclado abre
 * (o `adjustResize` não vale), então sem isso o teclado cobre os campos.
 */
export function KeyboardAwareScroll({ children, contentContainerStyle, testID }: KeyboardAwareScrollProps) {
  return (
    <KeyboardAvoidingView style={styles.flex} behavior="padding" testID={testID}>
      <ScrollView
        contentContainerStyle={contentContainerStyle}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
