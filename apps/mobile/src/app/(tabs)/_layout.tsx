import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from '@/i18n';
import { fonts, softShadow, spacing, useTheme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** Line icons; the open tab gets the filled one. */
const TABS: { name: string; titleKey: string; icon: IconName; active: IconName }[] = [
  { name: 'index', titleKey: 'tabs.home', icon: 'home-outline', active: 'home' },
  { name: 'spending', titleKey: 'tabs.spending', icon: 'pie-chart-outline', active: 'pie-chart' },
  { name: 'chances', titleKey: 'tabs.chances', icon: 'trending-up-outline', active: 'trending-up' },
  { name: 'goals', titleKey: 'tabs.goals', icon: 'flag-outline', active: 'flag' },
  { name: 'more', titleKey: 'tabs.more', icon: 'menu-outline', active: 'menu' },
];

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Give the bar room above the phone's home indicator.
  const { bottom } = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopWidth: 0,
          ...softShadow,
          height: 64 + bottom,
          paddingTop: spacing(1.5),
          paddingBottom: bottom + spacing(1.5),
        },
        tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11, lineHeight: 16, minHeight: 16, flexShrink: 0 },
      }}>
      {TABS.map((tab) => (
        <Tabs.Screen
          key={tab.name}
          name={tab.name}
          options={{
            title: t(tab.titleKey),
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? tab.active : tab.icon} color={typeof color === 'string' ? color : colors.textMuted} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
