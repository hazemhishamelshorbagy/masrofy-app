import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';

import { spacing, useTheme } from '@/theme';

type Props = {
  children: React.ReactNode;
  /** Forms need the keyboard to push content up. */
  keyboard?: boolean;
  edges?: Edge[];
};

/** Standard screen wrapper: safe area, background color, scrolling and keyboard handling. */
export function Screen({ children, keyboard = false, edges = ['top', 'bottom'] }: Props) {
  const { colors } = useTheme();
  const content = (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  );

  return (
    <SafeAreaView style={[styles.flex, { backgroundColor: colors.background }]} edges={edges}>
      {keyboard ? (
        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {content}
        </KeyboardAvoidingView>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { flexGrow: 1, padding: spacing(5), gap: spacing(4) },
});
