import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTranslation } from '@/i18n';
import { fonts, spacing, useTheme } from '@/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const TABS: { name: string; titleKey: string; icon: IconName }[] = [
  { name: 'index', titleKey: 'tabs.home', icon: 'home' },
  { name: 'spending', titleKey: 'tabs.spending', icon: 'pie-chart' },
  { name: 'chances', titleKey: 'tabs.chances', icon: 'trending-up' },
  { name: 'goals', titleKey: 'tabs.goals', icon: 'flag' },
  { name: 'more', titleKey: 'tabs.more', icon: 'menu' },
];

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  // Poppins is taller than the system font, so give the bar room above the phone's home indicator.
  const { bottom } = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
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
            tabBarIcon: ({ color, size }) => (
              <Ionicons name={tab.icon} color={typeof color === 'string' ? color : colors.textMuted} size={size} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
