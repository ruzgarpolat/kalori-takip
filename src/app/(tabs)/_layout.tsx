import Ionicons from "@expo/vector-icons/Ionicons";
import { Tabs } from "expo-router";
import { useColors } from "../../components/ui";

export default function TabsLayout() {
  const c = useColors();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.text,
        tabBarInactiveTintColor: c.muted,
        tabBarStyle: { backgroundColor: c.background, borderTopColor: c.border },
        sceneStyle: { backgroundColor: c.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{ title: "Beslenme", tabBarIcon: ({ color, size }) => <Ionicons name="restaurant-outline" color={color as string} size={size} /> }}
      />
      <Tabs.Screen
        name="training"
        options={{ title: "Antrenman", tabBarIcon: ({ color, size }) => <Ionicons name="pulse-outline" color={color as string} size={size} /> }}
      />
    </Tabs>
  );
}
