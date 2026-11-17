import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import { Facts } from "../../components/Feedback";
import { useConfirmSignOut } from "../../components/confirm";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { ROLE_LABELS } from "../../lib/access";

// The signed-in person's own account (every role).
export default function AccountScreen() {
  const { session } = useSellerAuth();
  const askSignOut = useConfirmSignOut();
  return (
    <Screen>
      <Card>
        <CardHeader>
          <CardTitle>My account</CardTitle>
        </CardHeader>
        <CardContent>
          <Facts
            rows={[
              ["Name", session?.user?.name],
              ["Mobile", session?.user?.phone ? `+91 ${session.user.phone}` : "—"],
              ["Role", ROLE_LABELS[session?.user?.role] ?? session?.user?.role],
              ["Business", session?.seller?.businessName],
            ]}
          />
          <Button variant="outline" className="mt-5" onPress={askSignOut}>
            Sign out
          </Button>
        </CardContent>
      </Card>
    </Screen>
  );
}
