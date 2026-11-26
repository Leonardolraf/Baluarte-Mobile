import { render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';

const mockBehaviors: (string | undefined)[] = [];
jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  const { View } = jest.requireActual('react-native');
  function MockKeyboardAvoidingView({ behavior, ...props }: { behavior?: string }) {
    mockBehaviors.push(behavior);
    return <View {...props} />;
  }
  return { __esModule: true, default: MockKeyboardAvoidingView };
});

import { Platform } from 'react-native';
import { KeyboardAwareScroll } from '../../components';

describe('KeyboardAwareScroll', () => {
  beforeEach(() => {
    mockBehaviors.length = 0;
  });

  it.each(['android', 'ios'] as const)('usa padding no %s (edge-to-edge: a janela não encolhe sozinha)', async (os) => {
    jest.replaceProperty(Platform, 'OS', os);
    await render(
      <KeyboardAwareScroll testID="kb">
        <Text>campo</Text>
      </KeyboardAwareScroll>,
    );
    expect(mockBehaviors).toContain('padding');
    expect(mockBehaviors).not.toContain(undefined);
    expect(screen.getByTestId('kb')).toBeOnTheScreen();
    expect(screen.getByText('campo')).toBeOnTheScreen();
  });
});
