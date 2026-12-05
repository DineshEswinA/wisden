import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router } from 'expo-router';
import { colors, radius, space } from '@/src/theme/tokens';
import { authService } from '@/src/services';

export default function SignInScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!authService.isConfigured) return;
    let active = true;
    authService.getSession().then(({ signedIn }) => {
      if (active && signedIn) router.replace('/owner');
    });
    return () => { active = false; };
  }, []);

  async function signIn() {
    if (!authService.isConfigured) return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const { error: signInError } = await authService.signIn(email.trim(), password);
      if (signInError) setError(signInError);
      else router.replace('/owner');
    } catch {
      setError('We couldn’t reach Wisden. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>
      <View style={styles.card}>
        <View style={styles.brandMark}><Image source={require('../../assets/images/wisden-wordmark.png')} accessibilityLabel="Wisden — Wear, Stitch, Shine" resizeMode="contain" style={styles.brandLogo} /></View>
        <Text style={styles.kicker}>OWNER WORKSPACE</Text>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to manage your boutique.</Text>
        {!authService.isConfigured ? (
          <View style={styles.setupNotice}>
            <Text style={styles.noticeTitle}>Supabase connection not configured</Text>
            <Text style={styles.noticeText}>The app needs the Wisden project URL and publishable key in its local environment before account access can start.</Text>
            {__DEV__ && <Pressable onPress={() => router.push('/owner')} style={styles.previewButton}><Text style={styles.previewText}>Preview owner workspace</Text></Pressable>}
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.label}>Email</Text>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" style={styles.input} placeholder="owner@example.com" placeholderTextColor={colors.muted} />
            <Text style={styles.label}>Password</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" style={styles.input} placeholder="Enter password" placeholderTextColor={colors.muted} onSubmitEditing={signIn} />
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            {!!notice && <Text style={styles.noticeText}>{notice}</Text>}
            <Pressable disabled={busy || !email || !password} onPress={signIn} style={({ pressed }) => [styles.primaryButton, (pressed || busy) && styles.pressed, (!email || !password) && styles.disabled]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Sign in</Text>}
            </Pressable>
            <View style={styles.switchRow}><Text style={styles.switchText}>New to Wisden?</Text><Link href="/sign-up" style={styles.switchLink}>Create an owner account</Link></View>
          </View>
        )}
        <Text style={styles.footer}>Private owner access · Customer sign-in is planned for a later phase</Text>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  page: { flexGrow: 1, minHeight: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, paddingVertical: space.xxl, backgroundColor: colors.canvas },
  card: { width: '100%', maxWidth: 430, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.section, padding: 30, gap: 9, shadowColor: '#29181C', shadowOpacity: 0.06, shadowRadius: 24, shadowOffset: { width: 0, height: 8 } },
  brandMark: { alignItems: 'center', marginBottom: 23 },
  brandLogo: { width: 260, height: 88 },
  kicker: { color: colors.wine, fontWeight: '700', fontSize: 10, letterSpacing: 1.6, marginTop: 6 },
  title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 29, marginTop: 3 },
  subtitle: { color: colors.muted, fontSize: 13, marginBottom: 12 },
  form: { gap: 9 },
  label: { color: colors.ink, fontSize: 12, fontWeight: '600', marginTop: 4 },
  input: { borderWidth: 1, borderColor: '#DED8D6', borderRadius: radius.control, paddingHorizontal: 13, paddingVertical: 12, backgroundColor: '#fff', color: colors.ink, fontSize: 14, outlineStyle: 'none' } as any,
  primaryButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wine, borderRadius: radius.control, marginTop: 10, paddingHorizontal: 16 },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  pressed: { opacity: 0.88 },
  disabled: { opacity: 0.5 },
  setupNotice: { backgroundColor: colors.wineSoft, borderRadius: radius.card, padding: 15, gap: 8, marginTop: 4 },
  noticeTitle: { color: colors.wine, fontWeight: '700', fontSize: 12 },
  noticeText: { color: colors.muted, fontSize: 11, lineHeight: 17 },
  previewButton: { backgroundColor: colors.wine, borderRadius: radius.control, paddingVertical: 11, alignItems: 'center', marginTop: 5 },
  previewText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  error: { color: colors.red, fontSize: 11 },
  footer: { color: colors.muted, fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 19 },
  switchRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 4, marginTop: 10 },
  switchText: { color: colors.muted, fontSize: 11 },
  switchLink: { color: colors.wine, fontSize: 11, fontWeight: '700' },
});
