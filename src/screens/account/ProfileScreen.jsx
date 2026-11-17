import { useState } from "react";

import Screen from "../../components/Screen";
import { Segmented } from "../../components/Field";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { BusinessProfile } from "./BusinessProfile";
import { PasswordCard } from "./PasswordCard";
import { TeamPanel } from "./TeamPanel";

const TABS = [
  { value: "business", label: "Business" },
  { value: "team", label: "Team" },
];

/** Profile: the business (contact details editable), the owner's sign-in password, and the Team tab. */
export default function ProfileScreen({ route }) {
  const { session } = useSellerAuth();
  const isOwner = session?.user?.role === "owner";
  const [tab, setTab] = useState(route.params?.tab === "team" ? "team" : "business");
  return (
    <Screen>
      <Segmented options={TABS} value={tab} onChange={setTab} />
      {tab === "business" ? (
        <>
          <BusinessProfile />
          {isOwner ? <PasswordCard /> : null}
        </>
      ) : (
        <TeamPanel />
      )}
    </Screen>
  );
}
