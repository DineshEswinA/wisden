import { useState } from 'react';
import { ActivityIndicator, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link, router } from 'expo-router';
import { colors, radius, space } from '@/src/theme/tokens';
import { authService } from '@/src/services';

export default function SignUpScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function createAccount() {
    if (!authService.isConfigured) return;
    setError('');
    setSent(false);
    if (password.length < 8) {
      setError('Choose a password with at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('The passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const { hasSession, error: signUpError } = await authService.signUp(email.trim(), password);
      if (signUpError) {
        setError(signUpError.toLowerCase().includes('email rate limit')
          ? 'Account creation is temporarily rate-limited because the confirmation email service has reached its send limit. Please wait and try again.'
          : signUpError);
      } else if (hasSession) {
        router.replace('/owner');
      } else {
        setSent(true);
      }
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
        <Text style={styles.title}>Create your account</Text>
        <Text style={styles.subtitle}>Set up private owner access to your boutique workspace.</Text>
        {!authService.isConfigured ? (
          <View style={styles.setupNotice}><Text style={styles.noticeTitle}>Supabase connection not configured</Text><Text style={styles.noticeText}>Add the Wisden project URL and publishable key to the app’s local environment before creating an account.</Text></View>
        ) : sent ? (
          <View style={styles.successNotice}>
            <Text style={styles.noticeTitle}>Check your email</Text>
            <Text style={styles.noticeText}>If email confirmation is enabled, use the link Supabase sent, then return here and sign in. Your Wisden owner workspace will be prepared on your first sign-in.</Text>
            <Link href="/" asChild><Pressable style={styles.secondaryButton}><Text style={styles.secondaryText}>Go to sign in</Text></Pressable></Link>
          </View>
        ) : (
          <View style={styles.form}>
            <Text style={styles.label}>Email</Text>
            <TextInput value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress" style={styles.input} placeholder="owner@example.com" placeholderTextColor={colors.muted} />
            <Text style={styles.label}>Password</Text>
            <TextInput value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" style={styles.input} placeholder="At least 8 characters" placeholderTextColor={colors.muted} />
            <Text style={styles.label}>Confirm password</Text>
            <TextInput value={confirmPassword} onChangeText={setConfirmPassword} secureTextEntry autoComplete="new-password" textContentType="newPassword" style={styles.input} placeholder="Enter the password again" placeholderTextColor={colors.muted} onSubmitEditing={createAccount} />
            {!!error && <Text accessibilityRole="alert" style={styles.error}>{error}</Text>}
            <Pressable disabled={busy || !email || !password || !confirmPassword} onPress={createAccount} style={({ pressed }) => [styles.primaryButton, (pressed || busy) && styles.pressed, (!email || !password || !confirmPassword) && styles.disabled]}>
              {busy ? <ActivityIndicator color="#fff" /> : <Text style={styles.primaryText}>Create owner account</Text>}
            </Pressable>
            <View style={styles.switchRow}><Text style={styles.switchText}>Already have an account?</Text><Link href="/" style={styles.switchLink}>Sign in</Link></View>
          </View>
        )}
        <Text style={styles.footer}>One owner account · Customer access is planned for a later phase</Text>
      </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.canvas },
  page: { flexGrow: 1, minHeight: '100%', alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xl, paddingVertical: space.xxl, backgroundColor: colors.canvas },
  card: { width: '100%', maxWidth: 430, backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1, borderRadius: radius.section, padding: 30, gap: 9, shadowColor: '#29181C', shadowOpacity: 0.06, shadowRadius: 24, shadowOffset: { width: 0, height: 8 } },
  brandMark: { alignItems: 'center', marginBottom: 23 }, brandLogo: { width: 260, height: 88 },
  kicker: { color: colors.wine, fontWeight: '700', fontSize: 10, letterSpacing: 1.6, marginTop: 6 }, title: { color: colors.ink, fontFamily: 'Georgia', fontSize: 29, marginTop: 3 }, subtitle: { color: colors.muted, fontSize: 13, lineHeight: 19, marginBottom: 12 },
  form: { gap: 9 }, label: { color: colors.ink, fontSize: 12, fontWeight: '600', marginTop: 4 }, input: { borderWidth: 1, borderColor: '#DED8D6', borderRadius: radius.control, paddingHorizontal: 13, paddingVertical: 12, backgroundColor: '#fff', color: colors.ink, fontSize: 14, outlineStyle: 'none' } as any,
  primaryButton: { minHeight: 46, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wine, borderRadius: radius.control, marginTop: 10, paddingHorizontal: 16 }, primaryText: { color: '#fff', fontWeight: '700', fontSize: 13 }, pressed: { opacity: 0.88 }, disabled: { opacity: 0.5 },
  setupNotice: { backgroundColor: colors.wineSoft, borderRadius: radius.card, padding: 15, gap: 8 }, successNotice: { backgroundColor: colors.sageSoft, borderRadius: radius.card, padding: 15, gap: 8 }, noticeTitle: { color: colors.wine, fontWeight: '700', fontSize: 12 }, noticeText: { color: colors.muted, fontSize: 11, lineHeight: 17 }, error: { color: colors.red, fontSize: 11, lineHeight: 16 },
  secondaryButton: { alignSelf: 'flex-start', paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, marginTop: 5 }, secondaryText: { color: colors.wine, fontSize: 11, fontWeight: '700' },
  switchRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', columnGap: 4, marginTop: 10 }, switchText: { color: colors.muted, fontSize: 11 }, switchLink: { color: colors.wine, fontSize: 11, fontWeight: '700' }, footer: { color: colors.muted, fontSize: 10, lineHeight: 15, textAlign: 'center', marginTop: 19 },
});
