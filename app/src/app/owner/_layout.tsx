import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Link, router, Slot, usePathname } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/src/theme/tokens';
import { authService, wisdenDataService } from '@/src/services';

const nav = [
  { label: 'Overview', href: '/owner', icon: '⌂' },
  { label: 'Orders', href: '/owner/orders', icon: '◇' },
  { label: 'Customers', href: '/owner/customers', icon: '◌' },
  { label: 'Measurements', href: '/owner/measurements', icon: '⌁' },
  { label: 'Price catalogue', href: '/owner/catalogue', icon: '✦' },
  { label: 'Materials', href: '/owner/materials', icon: '▤' },
  { label: 'Payments', href: '/owner/payments', icon: '₹' },
  { label: 'Reports', href: '/owner/reports', icon: '▥' },
  { label: 'Notifications', href: '/owner/notifications', icon: '♧' },
  { label: 'Settings', href: '/owner/settings', icon: '⚙' },
] as const;

export default function OwnerLayout() {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const wide = width >= 960;
  const [checking, setChecking] = useState(authService.isConfigured);
  const [setupError, setSetupError] = useState('');

  useEffect(() => {
    if (!authService.isConfigured) return;
    let active = true;
    authService.getSession().then(async ({ signedIn, error }) => {
      if (!active) return;
      if (error) {
        setSetupError('We couldn’t confirm your sign-in. Please return to the sign-in page and try again.');
      } else if (!signedIn) {
        router.replace('/');
      } else {
        const { error: workspaceError } = await wisdenDataService.bootstrapOwnerWorkspace('Wisden');
        if (active && workspaceError) setSetupError(workspaceError);
      }
      if (active) setChecking(false);
    });
    const unsubscribe = authService.onSessionChange((signedIn) => {
      if (!signedIn) router.replace('/');
    });
    return () => { active = false; unsubscribe(); };
  }, []);

  if (checking) return <View style={styles.loading}><ActivityIndicator color={colors.wine} /><Text style={styles.loadingText}>Opening your workspace…</Text></View>;
  if (setupError) return <View style={styles.loading}><Text style={styles.setupErrorTitle}>Workspace setup needs attention</Text><Text style={styles.setupErrorBody}>{setupError}</Text><Pressable onPress={() => void authService.signOut()} style={styles.signOut}><Text style={styles.signOutText}>Return to sign in</Text></Pressable></View>;

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
    <View style={styles.shell}>
      {wide && <View style={styles.sidebar}>
        <View style={styles.brandBlock}><Image source={require('../../../assets/images/wisden-wordmark.png')} accessibilityLabel="Wisden — Wear, Stitch, Shine" resizeMode="contain" style={styles.sidebarLogo} /></View>
        <Text style={styles.workspaceLabel}>WORKSPACE</Text>
        <ScrollView contentContainerStyle={styles.navList}>
          {nav.map((item) => {
            const active = pathname === item.href || (item.href !== '/owner' && pathname.startsWith(item.href));
            return <Link key={item.href} href={item.href} asChild><Pressable style={StyleSheet.flatten([styles.navItem, active && styles.navItemActive])}><Text style={[styles.navIcon, active && styles.navActiveText]}>{item.icon}</Text><Text style={[styles.navLabel, active && styles.navActiveText]}>{item.label}</Text></Pressable></Link>;
          })}
        </ScrollView>
        <View style={styles.sidebarFoot}><Text style={styles.ownerLabel}>Owner workspace</Text><Text style={styles.ownerHint}>Private boutique account</Text></View>
      </View>}
      <View style={styles.main}>
        {!wide && <View style={styles.mobileHeader}><View><Text style={styles.mobileBrand}>WISDEN</Text><Text style={styles.mobileTagline}>OWNER WORKSPACE</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => void authService.signOut()} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable></View>}
        {wide && <View style={styles.topbar}><Text style={styles.topbarTitle}>Boutique workspace</Text><Pressable accessibilityRole="button" onPress={() => void authService.signOut()} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable></View>}
        <View style={styles.route}><Slot /></View>
        {!wide && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bottomNavViewport} contentContainerStyle={styles.bottomNav}>
          {nav.slice(0, 6).map((item) => {
            const active = pathname === item.href || (item.href !== '/owner' && pathname.startsWith(item.href));
            return <Link key={item.href} href={item.href} asChild><Pressable style={styles.bottomNavItem}><Text style={[styles.bottomIcon, active && styles.navActiveText]}>{item.icon}</Text><Text numberOfLines={1} style={[styles.bottomLabel, active && styles.navActiveText]}>{item.label}</Text></Pressable></Link>;
          })}
        </ScrollView>}
      </View>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.canvas },
  shell: { flex: 1, minWidth: 0, flexDirection: 'row', backgroundColor: colors.canvas },
  sidebar: { width: 248, backgroundColor: colors.surface, borderRightColor: colors.line, borderRightWidth: 1, paddingHorizontal: 17, paddingTop: 24, paddingBottom: 14 },
  brandBlock: { paddingHorizontal: 10, paddingBottom: 24 },
  sidebarLogo: { width: 204, height: 68 },
  workspaceLabel: { paddingHorizontal: 10, color: colors.muted, fontSize: 9, fontWeight: '700', letterSpacing: 1.3, marginBottom: 8 },
  navList: { gap: 4 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 39, paddingHorizontal: 10, borderRadius: radius.control },
  navItemActive: { backgroundColor: colors.wineSoft },
  navIcon: { width: 18, color: colors.muted, fontSize: 15, textAlign: 'center' },
  navLabel: { color: colors.ink, fontSize: 11, fontWeight: '500' },
  navActiveText: { color: colors.wine, fontWeight: '700' },
  sidebarFoot: { borderTopColor: colors.line, borderTopWidth: 1, paddingHorizontal: 10, paddingTop: 14, marginTop: 12 },
  ownerLabel: { color: colors.ink, fontSize: 10, fontWeight: '700' }, ownerHint: { color: colors.muted, fontSize: 9, marginTop: 3 },
  main: { flex: 1, minWidth: 0, minHeight: 0 },
  topbar: { height: 57, backgroundColor: colors.surface, borderBottomColor: colors.line, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 25 },
  topbarTitle: { color: colors.muted, fontSize: 11 },
  route: { flex: 1, minHeight: 0, minWidth: 0 },
  signOut: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 12, paddingVertical: 8 },
  signOutText: { color: colors.wine, fontWeight: '600', fontSize: 10 },
  mobileHeader: { minHeight: 57, backgroundColor: colors.surface, borderBottomColor: colors.line, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg },
  mobileBrand: { color: colors.wine, fontFamily: 'Georgia', fontSize: 17, letterSpacing: 2.2 }, mobileTagline: { color: colors.muted, fontSize: 8, letterSpacing: 1.1, marginTop: 2 },
  bottomNavViewport: { flexGrow: 0, flexShrink: 0 },
  bottomNav: { width: '100%', flexShrink: 0, backgroundColor: colors.surface, borderTopColor: colors.line, borderTopWidth: 1, paddingHorizontal: 3, paddingTop: 7, paddingBottom: 7, justifyContent: 'space-around' },
  bottomNavItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingHorizontal: 1 }, bottomIcon: { color: colors.muted, fontSize: 14 }, bottomLabel: { color: colors.muted, fontSize: 8 },
  loading: { flex: 1, minHeight: '100%', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.canvas }, loadingText: { color: colors.muted, fontSize: 12 },
  setupErrorTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 23, textAlign: 'center' }, setupErrorBody: { maxWidth: 400, color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', paddingHorizontal: 20 },
});
