import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useOnboardingColors } from '@/hooks/useOnboardingColors';
import { useAppPreferences } from '@/providers/AppPreferencesProvider';

export type GuestNavigationTab = 'home' | 'categories' | 'cart' | 'account';

type GuestBottomNavigationProps = {
  activeTab: GuestNavigationTab;
  locale: 'ar' | 'en';
  bottomInset: number;
  onNavigate: (tab: GuestNavigationTab) => void;
};

const tabs: Array<{
  id: GuestNavigationTab;
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  activeIcon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  labelAr: string;
  labelEn: string;
}> = [
  {
    id: 'home',
    icon: 'home-variant-outline',
    activeIcon: 'home',
    labelAr: 'الرئيسية',
    labelEn: 'Home',
  },
  {
    id: 'categories',
    icon: 'view-grid-outline',
    activeIcon: 'view-grid',
    labelAr: 'التصنيفات',
    labelEn: 'Categories',
  },
  {
    id: 'cart',
    icon: 'shopping-outline',
    activeIcon: 'shopping',
    labelAr: 'السلة',
    labelEn: 'Cart',
  },
  {
    id: 'account',
    icon: 'account-outline',
    activeIcon: 'account',
    labelAr: 'حسابي',
    labelEn: 'Account',
  },
];

export function GuestBottomNavigation({
  activeTab,
  locale,
  bottomInset,
  onNavigate,
}: GuestBottomNavigationProps) {
  const colors = useOnboardingColors();
  const isArabic = locale === 'ar';
  const { automaticDirection, layoutDirection } = useAppPreferences();
  const isRtl = automaticDirection ? isArabic : layoutDirection === 'rtl';

  return (
    <View
      style={[
        styles.bottomBar,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          paddingBottom: bottomInset,
          flexDirection: isRtl ? 'row-reverse' : 'row',
        },
      ]}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            key={tab.id}
            onPress={() => tab.id === 'account'
              ? router.push({ pathname: '/account' })
              : onNavigate(tab.id)}
            style={styles.tabButton}
            testID={`guest-tab-${tab.id}`}
          >
            <MaterialCommunityIcons
              name={active ? tab.activeIcon : tab.icon}
              size={19}
              color={active ? colors.primary : colors.mutedForeground}
            />
            <Text
              style={[
                styles.tabLabel,
                {
                  color: active ? colors.primary : colors.mutedForeground,
                  writingDirection: isArabic ? 'rtl' : 'ltr',
                },
              ]}
            >
              {isArabic ? tab.labelAr : tab.labelEn}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bottomBar: {
    minHeight: 50,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 6,
  },
  tabButton: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabLabel: {
    fontFamily: 'Inter_400Regular',
    fontSize: 9,
    lineHeight: 13,
  },
});
