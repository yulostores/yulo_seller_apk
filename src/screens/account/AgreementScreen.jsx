import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Checkbox } from "../../components/Field";
import { FormError, LoadState } from "../../components/Feedback";
import { accountApi } from "../../api/seller.api";
import { useSellerAuth } from "../../context/SellerAuthContext";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/dates";

const KEY = ["agreement"];

/** The partner agreement: its text and version, who accepted it and when; the owner accepts. */
export default function AgreementScreen() {
  const { session } = useSellerAuth();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: KEY, queryFn: accountApi.agreement });
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const isOwner = session?.user?.role === "owner";

  async function accept() {
    setBusy(true);
    setError("");
    try {
      queryClient.setQueryData(KEY, await accountApi.acceptAgreement(query.data.version));
    } catch (err) {
      if (err?.code === "AGREEMENT_CHANGED") {
        setError("The agreement was just updated. Please read the new version.");
        setAgreed(false);
        await query.refetch();
      } else setError(errorMessage(err, "Could not record your acceptance."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen onRefresh={query.refetch}>
      <LoadState query={query} errorText="Could not load the agreement.">
        {(a) =>
          !a.published ? (
            <Card>
              <CardContent className="p-5">
                <Text className="text-muted-foreground">
                  Yulo hasn&apos;t published the partner agreement yet. You&apos;ll find it here once it&apos;s ready.
                </Text>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader className="flex-row items-center justify-between gap-3">
                <CardTitle>
                  {a.scope === "category" && a.categoryName ? `${a.categoryName} partner agreement · ` : ""}Version {a.version}
                </CardTitle>
                {a.upToDate ? (
                  <Badge variant="ok">Accepted</Badge>
                ) : (
                  <Badge variant="warn">{a.acceptance ? "New version — not accepted yet" : "Not accepted yet"}</Badge>
                )}
              </CardHeader>
              <CardContent className="gap-5">
                <ScrollView nestedScrollEnabled style={{ maxHeight: 420 }} className="rounded-xl border border-border bg-secondary/40">
                  <Text selectable className="p-4 text-sm leading-6" testID="agreement-text">
                    {a.text}
                  </Text>
                </ScrollView>
                {a.acceptance ? (
                  <View className="flex-row items-start gap-2">
                    <CheckCircle2 size={16} color="#2E7D32" style={{ marginTop: 2 }} />
                    <Text className="flex-1">
                      Version {a.acceptance.version} accepted on {formatDate(a.acceptance.acceptedAt)}
                      {a.acceptance.acceptedByName ? ` by ${a.acceptance.acceptedByName}` : ""}.
                    </Text>
                  </View>
                ) : null}
                {!a.upToDate && isOwner ? (
                  <View className="gap-3 rounded-xl border border-border p-4">
                    <Checkbox checked={agreed} onChange={setAgreed}>
                      I have read version {a.version} of the partner agreement and accept it on behalf of {session?.seller?.businessName}.
                    </Checkbox>
                    <FormError message={error} />
                    <Button onPress={accept} disabled={!agreed} busy={busy}>
                      {busy ? "Saving…" : "Accept agreement"}
                    </Button>
                  </View>
                ) : null}
                {!a.upToDate && !isOwner ? (
                  <Text className="text-muted-foreground">The owner of the business accepts the agreement.</Text>
                ) : null}
              </CardContent>
            </Card>
          )
        }
      </LoadState>
    </Screen>
  );
}
