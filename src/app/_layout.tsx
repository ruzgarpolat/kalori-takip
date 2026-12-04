import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";

// Sıcak kırık beyaz zemin + koyu yeşil vurgu; koyu temada yeşilimsi siyah
const light = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: "#2F7D4F", background: "#F6F4EF", card: "#FFFFFF", text: "#1C1F1A", border: "#E5E1D8" },
};
const dark = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: "#5CC489", background: "#0F1210", card: "#181C19", text: "#ECEFEA", border: "#2A2F2B" },
};

export default function RootLayout() {
  const theme = useColorScheme() === "dark" ? dark : light;
  return (
    <ThemeProvider value={theme}>
      <StatusBar style="auto" />
      <Stack
        screenOptions={{
          headerShadowVisible: false,
          headerStyle: { backgroundColor: theme.colors.background },
          headerTitleStyle: { fontWeight: "700" },
          contentStyle: { backgroundColor: theme.colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ title: "Bugün", headerLargeTitle: true }} />
        <Stack.Screen name="result" options={{ title: "Hesaplama" }} />
        <Stack.Screen name="history" options={{ title: "Geçmiş" }} />
        <Stack.Screen name="settings" options={{ title: "Bilgilerim ve Hedef" }} />
      </Stack>
    </ThemeProvider>
  );
}
