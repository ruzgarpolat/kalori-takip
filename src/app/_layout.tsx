import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "react-native";

// Açık gri zemin, beyaz kartlar, turkuaz/mavi vurgular; koyu temada lacivertimsi siyah
const light = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, primary: "#1A8CDB", background: "#F5F6F8", card: "#FFFFFF", text: "#2C3A4B", border: "#ECEEF2" },
};
const dark = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, primary: "#4AB0F5", background: "#0E1318", card: "#18202A", text: "#E8EDF2", border: "#25303B" },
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
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="add" options={{ title: "Ekle" }} />
        <Stack.Screen name="result" options={{ title: "Hesaplama" }} />
        <Stack.Screen name="history" options={{ title: "Geçmiş" }} />
        <Stack.Screen name="settings" options={{ title: "Bilgilerim ve Hedef" }} />
      </Stack>
    </ThemeProvider>
  );
}
