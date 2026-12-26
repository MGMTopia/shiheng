import { useEffect, useState } from 'react';
import { Alert, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, radii, spacing } from '@/constants/theme';
import { currentAppLanguage } from '@/i18n/locale';
import { t } from '@/i18n/messages';

export type AppAlertButton = {
  text: string;
  style?: 'default' | 'cancel' | 'destructive';
  onPress?: () => void;
};

type AlertRequest = {
  title: string;
  message?: string;
  buttons: AppAlertButton[];
};

let present: ((request: AlertRequest) => void) | null = null;

export function appAlert(title: string, message?: string, buttons?: AppAlertButton[]) {
  const resolved = buttons?.length ? buttons : [{ text: t(currentAppLanguage(), 'ok') }];
  if (Platform.OS !== 'web') {
    // The system back key (or a tap outside) acts as the cancel button, as on web; without one the alert stays modal.
    const cancel = resolved.find((button) => button.style === 'cancel');
    Alert.alert(title, message, resolved, cancel ? { cancelable: true, onDismiss: cancel.onPress } : undefined);
    return;
  }
  present?.({ title, message, buttons: resolved });
}

export function AppAlertHost() {
  const [request, setRequest] = useState<AlertRequest | null>(null);

  useEffect(() => {
    present = setRequest;
    return () => {
      if (present === setRequest) present = null;
    };
  }, []);

  if (Platform.OS !== 'web') return null;

  const close = (button?: AppAlertButton) => {
    setRequest(null);
    button?.onPress?.();
  };

  return <Modal visible={Boolean(request)} transparent animationType="fade" onRequestClose={() => close(request?.buttons.find((button) => button.style === 'cancel'))}>
    <View style={styles.backdrop}>
      <View style={styles.card} accessibilityRole="alert">
        <Text style={styles.title}>{request?.title}</Text>
        {request?.message ? <Text style={styles.body}>{request.message}</Text> : null}
        <View style={styles.actions}>
          {request?.buttons.map((button) => (
            <Pressable
              key={button.text}
              onPress={() => close(button)}
              style={[styles.button, button.style === 'destructive' && styles.danger, button.style === 'cancel' && styles.cancel]}
            >
              <Text style={[styles.buttonText, button.style === 'destructive' && styles.dangerText, button.style === 'cancel' && styles.cancelText]}>{button.text}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(31,45,38,0.45)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  card: { width: '100%', maxWidth: 420, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.lg, gap: spacing.sm },
  title: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  body: { color: colors.ink, fontSize: 14, lineHeight: 21 },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  button: { backgroundColor: colors.brand, borderRadius: radii.pill, paddingHorizontal: 14, paddingVertical: 10, alignItems: 'center' },
  buttonText: { color: colors.white, fontSize: 14, fontWeight: '700' },
  danger: { backgroundColor: colors.redSoft },
  dangerText: { color: colors.red },
  cancel: { backgroundColor: colors.surfaceMuted },
  cancelText: { color: colors.ink },
});
