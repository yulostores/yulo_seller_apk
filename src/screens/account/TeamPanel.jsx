import { useState } from "react";
import { Alert, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { UserPlus } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { DateField, GENDER_OPTIONS, SelectField, TextField } from "../../components/Field";
import { Empty, FormError, LoadState } from "../../components/Feedback";
import { teamApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { ROLE_LABELS, roleBadge } from "../../lib/access";
import { memberBody, validateMember } from "../../lib/validate";

const KEY = ["team"];
const ROLE_HELP = { owner: "Owner — everything", manager: "Manager — reports, offers, employees", employee: "Employee — redeems coupons" };
const blank = (role) => ({ name: "", phone: "", role, dateOfBirth: "", gender: "", experienceYears: "" });

/** The team. Owners manage anyone but themselves; managers see and manage employees only. */
export function TeamPanel() {
  const { session } = useSellerAuth();
  const isManager = session?.user?.role === "manager";
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: teamApi.list });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  return (
    <LoadState query={query} errorText="Could not load your team.">
      {({ members, manageableRoles }) => {
        const visible = isManager ? members.filter((m) => m.role === "employee") : members;
        return (
          <View className="gap-5">
            <Card>
              <CardHeader>
                <CardTitle>{isManager ? "Employees" : "Team"}</CardTitle>
              </CardHeader>
              <CardContent>
                {visible.length === 0 ? (
                  <Empty>No {isManager ? "employees" : "team members"} yet.</Empty>
                ) : (
                  visible.map((m, i) => <MemberRow key={m._id} first={i === 0} member={m} manageableRoles={manageableRoles} onChanged={refresh} />)
                )}
              </CardContent>
            </Card>
            {manageableRoles.length ? <AddMember manageableRoles={manageableRoles} onAdded={refresh} /> : null}
          </View>
        );
      }}
    </LoadState>
  );
}

function MemberRow({ member, manageableRoles, onChanged, first }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function changeRole(role) {
    if (role === member.role) return;
    setBusy(true);
    setError("");
    try {
      await teamApi.update(member._id, { role });
      onChanged();
    } catch (err) {
      setError(errorMessage(err, "Could not change the role."));
    } finally {
      setBusy(false);
    }
  }

  function deactivate() {
    Alert.alert(`Deactivate ${member.name}?`, `${member.name} will be signed out and can no longer sign in.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Yes, deactivate",
        style: "destructive",
        onPress: async () => {
          setBusy(true);
          setError("");
          try {
            await teamApi.remove(member._id);
            onChanged();
          } catch (err) {
            setError(errorMessage(err, "Could not remove this person."));
            setBusy(false);
          }
        },
      },
    ]);
  }

  return (
    <View className={`gap-2 py-3 ${first ? "" : "border-t border-border"}`} testID={`member-${member.phone}`}>
      <View className="flex-row items-center gap-3">
        <View className="min-w-0 flex-1">
          <Text className="font-medium">
            {member.name} {member.isYou ? <Text className="text-xs text-muted-foreground">(you)</Text> : null}
          </Text>
          <Text className="text-xs text-muted-foreground">+91 {member.phone}</Text>
        </View>
        {!member.canManage ? <Badge variant={roleBadge(member.role)}>{ROLE_LABELS[member.role]}</Badge> : null}
      </View>
      {member.canManage ? (
        <View className="flex-row items-end gap-2">
          <SelectField
            className="flex-1"
            label={`Role of ${member.name}`}
            value={member.role}
            disabled={busy}
            onChange={changeRole}
            options={[...new Set([member.role, ...manageableRoles])].map((r) => ({ value: r, label: ROLE_LABELS[r] }))}
          />
          <Button variant="ghost" disabled={busy} onPress={deactivate}>
            Deactivate
          </Button>
        </View>
      ) : null}
      <FormError message={error} />
    </View>
  );
}

function AddMember({ manageableRoles, onAdded }) {
  const defaultRole = manageableRoles.includes("employee") ? "employee" : manageableRoles[0];
  const [f, setF] = useState(() => blank(defaultRole));
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: "" }));
    setNotice("");
  };

  async function submit() {
    const found = validateMember(f);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError("");
    try {
      const member = await teamApi.add(memberBody(f));
      setF(blank(defaultRole));
      setNotice(`${member.name} can now sign in with +91 ${member.phone}.`);
      onAdded();
    } catch (err) {
      if (err?.code === "DUPLICATE_PHONE") setErrors({ phone: "Someone on your team already uses this number" });
      else setError(errorMessage(err, "Could not add this person."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <View className="flex-row items-center gap-2">
          <UserPlus size={16} color="#23180E" />
          <CardTitle>Add a person</CardTitle>
        </View>
      </CardHeader>
      <CardContent className="gap-4">
        <TextField label="Name" value={f.name} onChangeText={set("name")} error={errors.name} />
        <TextField label="Mobile" keyboardType="phone-pad" value={f.phone} onChangeText={set("phone")} error={errors.phone} />
        <SelectField label="Role" value={f.role} onChange={set("role")} error={errors.role} options={manageableRoles.map((r) => ({ value: r, label: ROLE_HELP[r] }))} />
        <DateField label="Date of birth (optional)" optional value={f.dateOfBirth} onChange={set("dateOfBirth")} error={errors.dateOfBirth} maximumDate={new Date()} />
        <SelectField label="Gender (optional)" value={f.gender} onChange={set("gender")} options={GENDER_OPTIONS} placeholder="—" />
        <TextField label="Experience, years (optional)" keyboardType="number-pad" value={f.experienceYears} onChangeText={set("experienceYears")} error={errors.experienceYears} />
        <FormError message={error} />
        {notice ? <Text className="text-brand-green">{notice}</Text> : null}
        <Button onPress={submit} busy={busy}>
          {busy ? "Adding…" : "Add"}
        </Button>
      </CardContent>
    </Card>
  );
}
