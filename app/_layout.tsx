import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { OfflineBanner } from '../src/components/OfflineBanner';
import { colors } from '../src/components/ui';
import { FirebaseProvider } from '../src/firebase/FirebaseProvider';

export default function RootLayout() {
  return (
    <FirebaseProvider>
      <StatusBar style="dark" />
      <OfflineBanner />
      <Stack screenOptions={{ headerTitleStyle: { fontWeight: '600' }, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="index" options={{ title: 'PageTeacher' }} />
        <Stack.Screen name="capture" options={{ title: 'Capture a page' }} />
        <Stack.Screen name="page/[id]" options={{ title: 'Page' }} />
        <Stack.Screen name="shelf" options={{ title: 'Bookshelf' }} />
        <Stack.Screen name="lesson/[id]" options={{ title: 'Lesson' }} />
        <Stack.Screen name="explain/index" options={{ title: 'Explain a topic' }} />
        <Stack.Screen name="explain/[id]" options={{ title: 'Explainer' }} />
        <Stack.Screen name="review" options={{ title: 'Review' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="activity" options={{ title: 'AI activity' }} />
        <Stack.Screen name="ondevice" options={{ title: 'On-device AI' }} />
        <Stack.Screen name="teacher/new" options={{ title: 'New chapter lesson' }} />
        <Stack.Screen name="teacher/edit/[id]" options={{ title: 'Chapter lesson' }} />
      </Stack>
    </FirebaseProvider>
  );
}
