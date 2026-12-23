import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { appAlert } from '@/components/app-alert';
import { Card, LoadingScreen, PrimaryButton, Screen, SectionTitle, TextButton, Title } from '@/components/ui';
import { colors, radii, spacing } from '@/constants/theme';
import { useFoodPacks } from '@/data/food-pack-provider';
import { enabledPackAttributions } from '@/domain/food-pack';
import { useI18n } from '@/i18n/use-i18n';
import { useSession } from '@/store/nutrition-store';
import { chromeStyles } from '@/components/chrome';

export default function FoodPacksScreen() {
  const { hydrated } = useSession();
  const { available, state, busy, message, remote, download, enable, disable, uninstall, checkRemote } = useFoodPacks();
  const { t, language } = useI18n();
  const copy = language === 'en' ? {
    subtitle: 'Optional offline packaged-food library. You start every download and update, and only on Wi-Fi. Packs are not written into the APK and are not updated silently in the background.',
    webTitle: 'Not available on the web',
    webBody: 'Pack download and enable work only in the phone app. The web app still uses the built-in library.',
    busy: 'Working…',
    check: 'Check for remote updates',
    downloadable: 'Available to download',
    meta: '{count} foods · remote v{remote} · {licence}',
    installed: ' · on this device v{version}{state}',
    enabled: ' enabled',
    disabled: ' disabled',
    notInstalled: ' · not installed',
    replaced: 'The remote list replaced the files for v{version}. You can download and verify again.',
    found: 'Found v{remote} (this device has v{local}).',
    downloadEnable: 'Download on Wi-Fi and enable',
    downloadTitle: 'Download this food pack?',
    downloadBody: 'Confirm you are on Wi-Fi. After download the app checks SHA-256 and refuses to enable a mismatch. Data comes from Open Food Facts (ODbL).',
    downloadAction: 'Download',
    updateTo: 'Update on Wi-Fi to v{version}',
    updateTitle: 'Update this food pack?',
    updateBody: 'Confirm you are on Wi-Fi. The app downloads foods.db from the new list and checks it again. Diary records stay.',
    updateAction: 'Update',
    disable: 'Disable',
    reenable: 'Enable again',
    uninstall: 'Remove',
    uninstallTitle: 'Remove this food pack?',
    uninstallBody: 'This deletes the pack files on this device. Diary records stay. Later searches use the built-in library and custom foods only.',
    attribution: 'Data attribution (ODbL)',
    noneInstalled: 'With no pack installed, search and barcodes work as they do now, using the built-in library and custom foods only.',
  } : {
    subtitle: '可选离线包装食品库。下载和更新都要你手动点，且仅在 Wi‑Fi 下进行。不会写入 APK，也不会在后台静默更新。',
    webTitle: '网页版不可用',
    webBody: '资料包下载与启用仅支持手机应用。网页仍使用随包底库。',
    busy: '处理中…',
    check: '检查远程更新',
    downloadable: '可下载',
    meta: '{count} 条 · 远程 v{remote} · {licence}',
    installed: ' · 本机 v{version}{state}',
    enabled: ' 已启用',
    disabled: ' 已停用',
    notInstalled: ' · 未安装',
    replaced: '远程清单替换了 v{version} 的文件，可重新下载校验。',
    found: '发现 v{remote}（本机 v{local}）。',
    downloadEnable: 'Wi‑Fi 下载并启用',
    downloadTitle: '下载食品资料包？',
    downloadBody: '请确认已连接 Wi‑Fi。下载后会校验 SHA-256，不符则拒绝启用。数据来自 Open Food Facts（ODbL）。',
    downloadAction: '下载',
    updateTo: 'Wi‑Fi 更新到 v{version}',
    updateTitle: '更新食品资料包？',
    updateBody: '请确认已连接 Wi‑Fi。会下载新清单中的 foods.db 并重新校验。日记记录不会删除。',
    updateAction: '更新',
    disable: '停用',
    reenable: '重新启用',
    uninstall: '卸载',
    uninstallTitle: '卸载资料包？',
    uninstallBody: '会删除本机资料包文件。日记记录不会删除；之后新查找只使用底库和自定义食品。',
    attribution: '数据署名（ODbL）',
    noneInstalled: '未安装任何资料包时，搜索与条码行为与现在一致，只使用随包底库和自定义食品。',
  };
  const fill = (template: string, params: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
  if (!hydrated) return <LoadingScreen />;

  const installedIds = new Set(state.packs.map((pack) => pack.id));
  const enabledAttribution = enabledPackAttributions(state);
  const packTitle = (title: string, titleEn?: string) => language === 'en' ? (titleEn || title) : title;
  const packBody = (description: string, descriptionEn?: string) => language === 'en' ? (descriptionEn || description) : description;
  const shownMessage = language === 'en' ? localizePackMessage(message) : message;

  return <Screen>
    <View>
      <Title style={styles.title}>{t('stackFoodPacks')}</Title>
      <Text style={styles.subtitle}>{copy.subtitle}</Text>
    </View>

    {Platform.OS === 'web' ? (
      <Card style={styles.notice}>
        <Text style={styles.noticeTitle}>{copy.webTitle}</Text>
        <Text style={styles.noticeText}>{copy.webBody}</Text>
      </Card>
    ) : (
      <View style={styles.checkRow}>
        <PrimaryButton
          label={busy ? copy.busy : copy.check}
          onPress={() => { void checkRemote(); }}
          disabled={busy}
        />
      </View>
    )}

    <SectionTitle>{copy.downloadable}</SectionTitle>
    {available.map((pack) => {
      const installed = state.packs.find((row) => row.id === pack.id);
      const remoteStatus = remote[pack.id];
      const remoteManifest = remoteStatus && remoteStatus.status !== 'missing' ? remoteStatus.remote : undefined;
      const manifest = remoteManifest ?? pack.manifest;
      const canUpdate = Boolean(installed) && (remoteStatus?.status === 'update' || remoteStatus?.status === 'replaced');
      return <Card key={pack.id} style={styles.packCard}>
        <Text style={styles.packTitle}>{packTitle(manifest.title, manifest.titleEn)}</Text>
        {language !== 'en' && manifest.titleEn ? <Text style={styles.packTitleEn}>{manifest.titleEn}</Text> : null}
        {language === 'en' && manifest.title !== packTitle(manifest.title, manifest.titleEn) ? <Text style={styles.packTitleEn}>{manifest.title}</Text> : null}
        <Text style={styles.packBody}>{packBody(manifest.description, manifest.descriptionEn)}</Text>
        <Text style={styles.packMeta}>
          {fill(copy.meta, { count: manifest.foodCount, remote: manifest.version, licence: manifest.licence })}
          {installed ? fill(copy.installed, { version: installed.version, state: installed.enabled ? copy.enabled : copy.disabled }) : copy.notInstalled}
        </Text>
        {canUpdate ? (
          <Text style={styles.updateHint}>
            {remoteStatus.status === 'replaced'
              ? fill(copy.replaced, { version: remoteStatus.remote.version })
              : fill(copy.found, { remote: remoteStatus.remote.version, local: installed?.version ?? '—' })}
          </Text>
        ) : null}
        <View style={styles.actions}>
          {!installed ? (
            <PrimaryButton
              label={busy ? copy.busy : copy.downloadEnable}
              onPress={() => {
                appAlert(
                  copy.downloadTitle,
                  copy.downloadBody,
                  [
                    { text: t('cancel'), style: 'cancel' },
                    { text: copy.downloadAction, onPress: () => { void download(pack.id); } },
                  ],
                );
              }}
              disabled={busy || Platform.OS === 'web'}
            />
          ) : (
            <>
              {canUpdate ? (
                <PrimaryButton
                  label={busy ? copy.busy : fill(copy.updateTo, { version: remoteStatus.remote.version })}
                  onPress={() => {
                    appAlert(
                      copy.updateTitle,
                      copy.updateBody,
                      [
                        { text: t('cancel'), style: 'cancel' },
                        { text: copy.updateAction, onPress: () => { void download(pack.id); } },
                      ],
                    );
                  }}
                  disabled={busy || Platform.OS === 'web'}
                />
              ) : null}
              {installed.enabled ? (
                <Pressable disabled={busy} onPress={() => { void disable(pack.id); }} style={styles.secondaryBtn}>
                  <Text style={styles.secondaryBtnText}>{copy.disable}</Text>
                </Pressable>
              ) : (
                <PrimaryButton label={busy ? copy.busy : copy.reenable} onPress={() => { void enable(pack.id); }} disabled={busy} />
              )}
              <TextButton
                label={copy.uninstall}
                tone="danger"
                onPress={() => appAlert(
                  copy.uninstallTitle,
                  copy.uninstallBody,
                  [
                    { text: t('cancel'), style: 'cancel' },
                    { text: copy.uninstall, style: 'destructive', onPress: () => { void uninstall(pack.id); } },
                  ],
                )}
              />
            </>
          )}
        </View>
      </Card>;
    })}

    {enabledAttribution.length ? (
      <>
        <SectionTitle>{copy.attribution}</SectionTitle>
        <Card style={styles.attribution}>
          {enabledAttribution.map((pack) => (
            <View key={pack.id} style={styles.attrBlock}>
              <Text style={styles.attrTitle}>{packTitle(pack.title, pack.titleEn)}</Text>
              <Text style={styles.attrBody}>{pack.attribution}</Text>
            </View>
          ))}
        </Card>
      </>
    ) : null}

    {!installedIds.size ? (
      <Card>
        <Text style={styles.packBody}>{copy.noneInstalled}</Text>
      </Card>
    ) : null}

    {shownMessage ? <Text style={styles.message}>{shownMessage}</Text> : null}
  </Screen>;
}

function localizePackMessage(message: string): string {
  if (!message) return message;
  const exact: Record<string, string> = {
    '食品资料包仅支持手机应用。网页使用随包底库。': 'Food packs work only in the phone app. The web app uses the built-in library.',
    '食品资料包下载仅支持手机应用，网页版请使用随包底库。': 'Food-pack download works only in the phone app. Use the built-in library on the web.',
    '请连接 Wi‑Fi 后再下载食品资料包（不使用移动数据）。': 'Connect to Wi-Fi before downloading a food pack. Mobile data is not used.',
    '未知资料包。': 'Unknown food pack.',
    '暂时无法读取远程资料包清单。': 'The remote pack list could not be read right now.',
    '下载失败。': 'Download failed.',
    '下载后未找到 foods.db。': 'foods.db was not found after download.',
    '校验失败：文件 SHA-256 与清单不符，已拒绝启用。': 'Check failed: the file SHA-256 does not match the list, so enable was refused.',
    '校验失败：清单缺少 foods.db 的 SHA-256。': 'Check failed: the list is missing the foods.db SHA-256.',
    '尚未安装该资料包。': 'This pack is not installed yet.',
    '本地 foods.db 已丢失，请重新下载。': 'The local foods.db is missing. Download it again.',
    '校验失败：文件 SHA-256 与记录不符，已拒绝启用。': 'Check failed: the file SHA-256 does not match the saved record, so enable was refused.',
    '启用失败。': 'Could not enable the pack.',
    '资料包已是远程清单中的版本。': 'Packs already match the remote list.',
    '已停用资料包。日记记录仍保留。': 'Pack disabled. Diary records stay.',
    '已卸载资料包。日记记录不会删除。': 'Pack removed. Diary records stay.',
  };
  if (exact[message]) return exact[message];
  const updates = message.match(/^发现 (\d+) 个可更新资料包。请连接 Wi‑Fi 后下载。$/);
  if (updates) return `${updates[1]} pack${updates[1] === '1' ? '' : 's'} can be updated. Connect to Wi-Fi, then download.`;
  const installed = message.match(/^已安装并启用「(.+)」（(\d+) 条 · v(.+)）。$/);
  if (installed) return `Installed and enabled “${installed[1]}” (${installed[2]} foods · v${installed[3]}).`;
  const enabled = message.match(/^已启用「(.+)」。$/);
  if (enabled) return `Enabled “${enabled[1]}”.`;
  const http = message.match(/^下载失败（HTTP (\d+)）。$/);
  if (http) return `Download failed (HTTP ${http[1]}).`;
  return message.replaceAll('澳洲超市包装食品包', 'AU supermarket packaged foods');
}

const styles = chromeStyles(StyleSheet.create({
  title: { color: colors.ink, fontSize: 28, fontWeight: '800', letterSpacing: -0.7 },
  subtitle: { color: colors.inkMuted, fontSize: 13, marginTop: 5, lineHeight: 19 },
  checkRow: { marginTop: spacing.sm },
  notice: { backgroundColor: colors.amberSoft, borderColor: '#E9CF9E' },
  noticeTitle: { color: colors.amber, fontSize: 14, fontWeight: '800', marginBottom: spacing.sm },
  noticeText: { color: colors.ink, fontSize: 13, lineHeight: 21 },
  packCard: { gap: spacing.sm },
  packTitle: { color: colors.ink, fontSize: 16, fontWeight: '800' },
  packTitleEn: { color: colors.inkMuted, fontSize: 12 },
  packBody: { color: colors.inkMuted, fontSize: 13, lineHeight: 20 },
  packMeta: { color: colors.inkMuted, fontSize: 12 },
  updateHint: { color: colors.brandDark, fontSize: 13, lineHeight: 20, fontWeight: '700' },
  actions: { gap: spacing.sm, marginTop: spacing.sm },
  secondaryBtn: {
    minHeight: 44, borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border,
    backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center', paddingHorizontal: spacing.lg,
  },
  secondaryBtnText: { color: colors.ink, fontSize: 14, fontWeight: '700' },
  attribution: { gap: spacing.md, backgroundColor: colors.brandSoft, borderColor: '#C1DBC8' },
  attrBlock: { gap: 4 },
  attrTitle: { color: colors.brandDark, fontSize: 13, fontWeight: '800' },
  attrBody: { color: colors.ink, fontSize: 12, lineHeight: 19 },
  message: { color: colors.brandDark, fontSize: 13, lineHeight: 20, textAlign: 'center' },
}));
