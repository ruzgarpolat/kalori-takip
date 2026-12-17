import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColors } from "../components/ui";

export default function RootLayout() {
  const c = useColors();
  const theme = {
    ...DarkTheme,
    colors: { ...DarkTheme.colors, primary: c.accent, background: c.background, card: c.background, text: c.text, border: c.border },
  };
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: c.background },
          headerTintColor: c.text,
          headerTitleStyle: { fontWeight: "600" },
          contentStyle: { backgroundColor: c.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="add" options={{ title: "Ekle" }} />
        <Stack.Screen name="result" options={{ title: "Hesaplama" }} />
        <Stack.Screen name="barcode" options={{ title: "Barkod" }} />
        <Stack.Screen name="report" options={{ title: "Haftalık rapor" }} />
        <Stack.Screen name="history" options={{ title: "Geçmiş" }} />
        <Stack.Screen name="settings" options={{ title: "Bilgilerim ve hedef" }} />
      </Stack>
    </ThemeProvider>
  );
}
