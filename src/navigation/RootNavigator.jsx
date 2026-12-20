import { View } from "react-native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { ChartColumn, Ellipsis, LayoutDashboard, Tag, Ticket, UserRound } from "lucide-react-native";

import AppHeader from "../components/AppHeader";
import Button from "../components/ui/Button";
import Text from "../components/ui/Text";
import { FullPageSpinner } from "../components/Feedback";
import { useSellerAuth } from "../context/SellerAuthContext";
import { accessLevel, tabsFor, canOpenScreen } from "../lib/access";

import LoginScreen from "../screens/auth/LoginScreen";
import SignupScreen from "../screens/auth/SignupScreen";
import StatusScreen from "../screens/shared/StatusScreen";
import AccountScreen from "../screens/shared/AccountScreen";
import MoreScreen from "../screens/shared/MoreScreen";
import OnboardingScreen from "../screens/onboarding/OnboardingScreen";
import AgreementScreen from "../screens/account/AgreementScreen";
import ProfileScreen from "../screens/account/ProfileScreen";
import DashboardScreen from "../screens/dashboard/DashboardScreen";
import RedeemScreen from "../screens/redeem/RedeemScreen";
import ReportsScreen from "../screens/reports/ReportsScreen";
import OffersScreen from "../screens/offers/OffersScreen";
import PlansScreen from "../screens/plans/PlansScreen";
import InvoicesScreen from "../screens/invoices/InvoicesScreen";
import RemindersScreen from "../screens/reminders/RemindersScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_SCREENS = {
  Dashboard: { component: DashboardScreen, icon: LayoutDashboard, label: "Dashboard" },
  Redeem: { component: RedeemScreen, icon: Ticket, label: "Redeem" },
  Reports: { component: ReportsScreen, icon: ChartColumn, label: "Reports" },
  Offers: { component: OffersScreen, icon: Tag, label: "Offers" },
  More: { component: MoreScreen, icon: Ellipsis, label: "More" },
  Account: { component: AccountScreen, icon: UserRound, label: "My account" },
};

const stackHeader = {
  headerTintColor: "#23180E",
  headerTitleStyle: { fontFamily: "Inter_600SemiBold", fontSize: 17 },
  headerStyle: { backgroundColor: "#FFFFFF" },
  headerShadowVisible: true,
  contentStyle: { backgroundColor: "#FFF8F5" },
};

/** The signed-in app: the website's bottom bar (phones) — tabs per role, from lib/access.js. */
function Tabs() {
  const { session } = useSellerAuth();
  const tabs = tabsFor(session);
  return (
    <Tab.Navigator
      screenOptions={({ route }) => {
        const t = TAB_SCREENS[route.name];
        return {
          header: () => <AppHeader />,
          tabBarActiveTintColor: "#A4161A",
          tabBarInactiveTintColor: "#8a8a8a",
          tabBarLabelStyle: { fontFamily: "Inter_500Medium", fontSize: 11 },
          tabBarLabel: t.label,
          tabBarIcon: ({ color, size }) => <t.icon size={size - 2} color={color} />,
          sceneStyle: { backgroundColor: "#FFF8F5" },
        };
      }}
    >
      {tabs.map((name) => (
        <Tab.Screen key={name} name={name} component={TAB_SCREENS[name].component} />
      ))}
    </Tab.Navigator>
  );
}

function RestoreFailed() {
  const { retryRestore } = useSellerAuth();
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-brand-page px-6">
      <Text className="text-center text-muted-foreground">We couldn&apos;t reach Yulo to restore your session. Check your connection.</Text>
      <Button onPress={retryRestore}>Try again</Button>
    </View>
  );
}

/**
 * Which screens exist depends on who is signed in (routes/access.js on the website): changing the
 * session — signing in, approval, signing out — swaps the whole set, and React Navigation lands on
 * the new set's first screen.
 */
export default function RootNavigator() {
  const { session, state } = useSellerAuth();
  if (state === "loading") return <FullPageSpinner label="Signing you in…" />;
  if (state === "error") return <RestoreFailed />;
  const level = accessLevel(session);

  return (
    <Stack.Navigator screenOptions={stackHeader}>
      {level === "anonymous" ? (
        <Stack.Group screenOptions={{ headerShown: false }}>
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Signup" component={SignupScreen} />
        </Stack.Group>
      ) : level === "unapproved" || level === "suspended" ? (
        <>
          <Stack.Screen name="Status" component={StatusScreen} options={{ headerShown: false }} />
          {level === "unapproved" ? (
            <>
              <Stack.Screen name="Onboarding" component={OnboardingScreen} options={{ title: "Your business application" }} />
              <Stack.Screen name="Agreement" component={AgreementScreen} options={{ title: "Partner agreement" }} />
            </>
          ) : null}
        </>
      ) : (
        <>
          <Stack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          {level === "full" ? (
            <>
              {/* Plans, invoices and the agreement are the owner's alone — a manager never gets them. */}
              {canOpenScreen(session, "Plans") ? <Stack.Screen name="Plans" component={PlansScreen} options={{ title: "Plans" }} /> : null}
              {canOpenScreen(session, "Invoices") ? <Stack.Screen name="Invoices" component={InvoicesScreen} options={{ title: "Invoices" }} /> : null}
              <Stack.Screen name="Reminders" component={RemindersScreen} options={{ title: "Reminder SMS" }} />
              {canOpenScreen(session, "Agreement") ? (
                <Stack.Screen name="Agreement" component={AgreementScreen} options={{ title: "Partner agreement" }} />
              ) : null}
              <Stack.Screen name="Profile" component={ProfileScreen} options={{ title: "Profile" }} />
            </>
          ) : null}
        </>
      )}
    </Stack.Navigator>
  );
}
