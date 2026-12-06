import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Link, router, Slot, usePathname } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, radius, space } from '@/src/theme/tokens';
import { authService, wisdenDataService } from '@/src/services';

const nav = [
  { label: 'Overview', href: '/owner', icon: { ios: 'square.grid.2x2', android: 'grid_view', web: 'grid_view' } },
  { label: 'Orders', href: '/owner/orders', icon: { ios: 'receipt', android: 'receipt_long', web: 'receipt_long' } },
  { label: 'Customers', href: '/owner/customers', icon: { ios: 'person.2.fill', android: 'groups', web: 'groups' } },
  { label: 'Measurements', href: '/owner/measurements', icon: { ios: 'ruler', android: 'straighten', web: 'straighten' } },
  { label: 'Price catalogue', href: '/owner/catalogue', icon: { ios: 'hanger', android: 'checkroom', web: 'checkroom' } },
  { label: 'Materials', href: '/owner/materials', icon: { ios: 'archivebox', android: 'inventory_2', web: 'inventory_2' } },
  { label: 'Payments', href: '/owner/payments', icon: { ios: 'creditcard', android: 'payments', web: 'payments' } },
  { label: 'Reports', href: '/owner/reports', icon: { ios: 'chart.bar', android: 'analytics', web: 'analytics' } },
  { label: 'Notifications', href: '/owner/notifications', icon: { ios: 'bell', android: 'notifications', web: 'notifications' } },
  { label: 'Settings', href: '/owner/settings', icon: { ios: 'gearshape', android: 'settings', web: 'settings' } },
] as const;

export default function OwnerLayout() {
  const { width } = useWindowDimensions();
  const pathname = usePathname();
  const wide = width >= 960;
  const [checking, setChecking] = useState(authService.isConfigured);
  const [setupError, setSetupError] = useState('');
  const [accountName, setAccountName] = useState('Wisden Owner');
  const accountInitials = accountName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'W';

  useEffect(() => {
    if (!authService.isConfigured) return;
    let active = true;
    authService.getSession().then(async ({ signedIn, displayName, error }) => {
      if (!active) return;
      if (displayName) setAccountName(displayName);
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
            return <Link key={item.href} href={item.href} asChild><Pressable style={StyleSheet.flatten([styles.navItem, active && styles.navItemActive])}><SymbolView name={item.icon} size={19} weight="regular" tintColor={active ? colors.wine : colors.muted} style={styles.navIcon} /><Text style={[styles.navLabel, active && styles.navActiveText]}>{item.label}</Text></Pressable></Link>;
          })}
        </ScrollView>
        <View style={styles.sidebarFoot}>
          <View style={styles.accountAvatar} accessibilityLabel={`${accountName} profile`}><Text style={styles.accountInitial}>{accountInitials}</Text></View>
          <View style={styles.ownerCopy}><Text numberOfLines={1} style={styles.ownerLabel}>{accountName}</Text><Text numberOfLines={1} style={styles.ownerHint}>Owner workspace</Text></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => void authService.signOut()} style={styles.iconSignOut}><Text style={styles.iconSignOutText}>⇥</Text></Pressable>
        </View>
      </View>}
      <View style={styles.main}>
        {!wide && <View style={styles.mobileHeader}><View><Text style={styles.mobileBrand}>WISDEN</Text><Text style={styles.mobileTagline}>OWNER WORKSPACE</Text></View><Pressable accessibilityRole="button" accessibilityLabel="Sign out" onPress={() => void authService.signOut()} style={styles.signOut}><Text style={styles.signOutText}>Sign out</Text></Pressable></View>}
        <View style={styles.route}><Slot /></View>
        {!wide && <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bottomNavViewport} contentContainerStyle={styles.bottomNav}>
          {nav.slice(0, 6).map((item) => {
            const active = pathname === item.href || (item.href !== '/owner' && pathname.startsWith(item.href));
            return <Link key={item.href} href={item.href} asChild><Pressable style={styles.bottomNavItem}><SymbolView name={item.icon} size={17} weight="regular" tintColor={active ? colors.wine : colors.muted} style={styles.bottomIcon} /><Text numberOfLines={1} style={[styles.bottomLabel, active && styles.navActiveText]}>{item.label}</Text></Pressable></Link>;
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
  navItem: { flexDirection: 'row', alignItems: 'center', gap: 11, minHeight: 42, paddingHorizontal: 10, borderRadius: radius.control },
  navItemActive: { backgroundColor: colors.wineSoft },
  navIcon: { width: 20, height: 20, flexShrink: 0 },
  navLabel: { color: colors.ink, fontSize: 13, fontWeight: '400' },
  navActiveText: { color: colors.wine, fontWeight: '600' },
  sidebarFoot: { borderTopColor: colors.line, borderTopWidth: 1, paddingHorizontal: 4, paddingTop: 14, marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 8 },
  accountAvatar: { width: 40, height: 40, flexShrink: 0, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.wineSoft },
  accountInitial: { color: colors.wine, fontFamily: 'Georgia', fontSize: 16, fontWeight: '600' },
  ownerCopy: { flex: 1, minWidth: 0, gap: 3 },
  ownerLabel: { color: colors.ink, fontSize: 13, fontWeight: '500' }, ownerHint: { color: colors.muted, fontSize: 11 },
  main: { flex: 1, minWidth: 0, minHeight: 0 },
  route: { flex: 1, minHeight: 0, minWidth: 0 },
  signOut: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.control, paddingHorizontal: 11, paddingVertical: 7 },
  signOutText: { color: colors.wine, fontWeight: '500', fontSize: 12 },
  iconSignOut: { width: 40, height: 40, flexShrink: 0, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, borderRadius: 12, backgroundColor: colors.surface },
  iconSignOutText: { color: colors.muted, fontSize: 22, lineHeight: 25, fontWeight: '500' },
  mobileHeader: { minHeight: 57, backgroundColor: colors.surface, borderBottomColor: colors.line, borderBottomWidth: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.lg },
  mobileBrand: { color: colors.wine, fontFamily: 'Georgia', fontSize: 17, letterSpacing: 2.2 }, mobileTagline: { color: colors.muted, fontSize: 8, letterSpacing: 1.1, marginTop: 2 },
  bottomNavViewport: { flexGrow: 0, flexShrink: 0 },
  bottomNav: { width: '100%', flexShrink: 0, backgroundColor: colors.surface, borderTopColor: colors.line, borderTopWidth: 1, paddingHorizontal: 3, paddingTop: 7, paddingBottom: 7, justifyContent: 'space-around' },
  bottomNavItem: { flex: 1, minWidth: 0, alignItems: 'center', gap: 2, paddingHorizontal: 1 }, bottomIcon: { width: 18, height: 18 }, bottomLabel: { color: colors.muted, fontSize: 9.5 },
  loading: { flex: 1, minHeight: '100%', alignItems: 'center', justifyContent: 'center', gap: 10, backgroundColor: colors.canvas }, loadingText: { color: colors.muted, fontSize: 12 },
  setupErrorTitle: { color: colors.ink, fontFamily: 'Georgia', fontSize: 23, textAlign: 'center' }, setupErrorBody: { maxWidth: 400, color: colors.muted, fontSize: 12, lineHeight: 18, textAlign: 'center', paddingHorizontal: 20 },
});
