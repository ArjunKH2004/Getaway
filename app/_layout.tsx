// Background location task must be registered at module scope, before anything renders.
import '../src/tasks/location';

import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold, useFonts } from '@expo-google-fonts/inter';
import { PowerSyncContext } from '@powersync/react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { db } from '../src/db/powersync';
import { SyncStateProvider } from '../src/db/sync-state';
import { AuthProvider } from '../src/features/auth/AuthProvider';
import { ConsentEffects } from '../src/features/auth/ConsentEffects';
import { initMonitoring, Sentry } from '../src/lib/monitoring';
import { ThemeProvider, useTheme } from '../src/ui';

initMonitoring();
void SplashScreen.preventAutoHideAsync();

function Navigator() {
  const { colors, isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }} />
    </>
  );
}

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({ Inter_400Regular, Inter_500Medium, Inter_600SemiBold, Inter_700Bold });
  const ready = fontsLoaded || !!fontError;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);
  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <ThemeProvider>
          <PowerSyncContext.Provider value={db}>
            <SyncStateProvider>
              <AuthProvider>
                <ConsentEffects />
                <Navigator />
              </AuthProvider>
            </SyncStateProvider>
          </PowerSyncContext.Provider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
