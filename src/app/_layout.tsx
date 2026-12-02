import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";

const light = { ...DefaultTheme, colors: { ...DefaultTheme.colors, primary: "#16a34a" } };
const dark = { ...DarkTheme, colors: { ...DarkTheme.colors, primary: "#22c55e" } };

export default function RootLayout() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider value={scheme === "dark" ? dark : light}>
      <StatusBar style="auto" />
      <Stack>
        <Stack.Screen name="index" options={{ title: "Bugün" }} />
        <Stack.Screen name="result" options={{ title: "Hesaplama" }} />
        <Stack.Screen name="history" options={{ title: "Geçmiş" }} />
        <Stack.Screen name="settings" options={{ title: "Bilgilerim ve Hedef" }} />
      </Stack>
    </ThemeProvider>
  );
}
