import { useState } from "react";
import { Pressable, View } from "react-native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Pencil, Plus } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { TextAreaField, TextField } from "../../components/Field";
import { Empty, FormError, LoadState } from "../../components/Feedback";
import { offersApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { formatDate } from "../../lib/dates";
import { AUDIENCES, COUPON_VALIDITY_DAYS, OFFER_STATUS, audienceLabel, offerBody, validateOffer } from "../../lib/offers";

const KEY = ["offers"];

/**
 * Offers: what a coupon gives the customer. Written here, approved by Yulo before customers
 * receive it. Editing a live or paused offer sends it back to review.
 */
export default function OffersScreen() {
  const queryClient = useQueryClient();
  const offers = useQuery({ queryKey: KEY, queryFn: offersApi.list });
  const [editing, setEditing] = useState(null); // null | 'new' | offer

  const replace = (offer) =>
    queryClient.setQueryData(KEY, (list = []) =>
      list.some((o) => o._id === offer._id) ? list.map((o) => (o._id === offer._id ? offer : o)) : [offer, ...list],
    );

  return (
    <Screen onRefresh={offers.refetch}>
      <View className="flex-row items-center justify-between gap-3">
        <Text className="text-2xl font-bold text-brand-dark">Offers</Text>
        {editing === null ? (
          <Button icon={Plus} onPress={() => setEditing("new")}>
            New offer
          </Button>
        ) : null}
      </View>
      <Text className="text-muted-foreground">
        Customers get your live offer as a coupon after ordering food on Yulo. Every new or changed offer is checked by Yulo before customers see it.
      </Text>

      {editing !== null ? (
        <OfferForm
          key={editing === "new" ? "new" : editing._id}
          offer={editing === "new" ? null : editing}
          onSaved={(offer) => {
            replace(offer);
            setEditing(null);
          }}
          onCancel={() => setEditing(null)}
        />
      ) : null}

      <LoadState query={offers} errorText="Could not load your offers.">
        {(list) =>
          list.length === 0 ? (
            <Empty>No offers yet. Create one to start reaching customers.</Empty>
          ) : (
            <View className="gap-3">
              {list.map((o) => (
                <OfferCard key={o._id} offer={o} onEdit={() => setEditing(o)} onChanged={replace} />
              ))}
            </View>
          )
        }
      </LoadState>
    </Screen>
  );
}

function OfferCard({ offer, onEdit, onChanged }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [label, variant] = OFFER_STATUS[offer.status] ?? [offer.status, "muted"];

  const act = (fn) => async () => {
    setBusy(true);
    setError("");
    try {
      onChanged(await fn(offer._id));
    } catch (err) {
      setError(errorMessage(err, "Could not update the offer."));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card testID={`offer-${offer._id}`}>
      <CardContent className="gap-3 p-4">
        <View className="flex-row items-start gap-3">
          <View className="min-w-0 flex-1 gap-1">
            <Text className="font-semibold">{offer.title}</Text>
            {offer.terms ? <Text className="text-muted-foreground">{offer.terms}</Text> : null}
            <Text className="text-xs font-medium text-[#8a3a0a]">For: {audienceLabel(offer)}</Text>
            <Text className="text-xs text-muted-foreground">
              {`Valid ${offer.validityDays ?? COUPON_VALIDITY_DAYS} days from when the customer gets it · updated ${formatDate(offer.updatedAt)}`}
            </Text>
          </View>
          <Badge variant={variant}>{label}</Badge>
        </View>
        {offer.status === "rejected" && offer.rejectionReason ? (
          <View className="rounded-lg bg-[#FCE9E4] p-2.5">
            <Text className="text-brand-maroon">Yulo&apos;s note: {offer.rejectionReason}</Text>
          </View>
        ) : null}
        {offer.status === "pending_review" ? <Text className="text-muted-foreground">Yulo is checking this offer. It goes live once approved.</Text> : null}
        <View className="flex-row flex-wrap gap-2">
          <Button size="sm" variant="outline" icon={Pencil} onPress={onEdit} disabled={busy}>
            Edit
          </Button>
          {offer.status === "draft" || offer.status === "rejected" ? (
            <Button size="sm" onPress={act(offersApi.submit)} busy={busy}>
              Submit for review
            </Button>
          ) : null}
          {offer.status === "approved" ? (
            <Button size="sm" variant="outline" onPress={act(offersApi.pause)} busy={busy}>
              Pause
            </Button>
          ) : null}
          {offer.status === "paused" ? (
            <Button size="sm" onPress={act(offersApi.resume)} busy={busy}>
              Resume
            </Button>
          ) : null}
        </View>
        <FormError message={error} />
      </CardContent>
    </Card>
  );
}

function OfferForm({ offer, onSaved, onCancel }) {
  const [f, setF] = useState({
    title: offer?.title ?? "",
    terms: offer?.terms ?? "",
    targetGender: offer?.targetGender ?? "all",
    ageMin: offer?.ageMin != null ? String(offer.ageMin) : "",
    ageMax: offer?.ageMax != null ? String(offer.ageMax) : "",
  });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const live = offer && (offer.status === "approved" || offer.status === "paused");
  const set = (k) => (value) => {
    setF((x) => ({ ...x, [k]: value }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };

  async function save() {
    const found = validateOffer(f);
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError("");
    try {
      onSaved(offer ? await offersApi.update(offer._id, offerBody(f)) : await offersApi.create(offerBody(f)));
    } catch (err) {
      setError(errorMessage(err, "Could not save the offer."));
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{offer ? "Edit offer" : "New offer"}</CardTitle>
      </CardHeader>
      <CardContent className="gap-4">
        <TextField label="Title" placeholder="20% off any haircut" value={f.title} onChangeText={set("title")} error={errors.title} maxLength={120} />
        <TextAreaField
          label="Terms (optional)"
          rows={4}
          maxLength={2000}
          value={f.terms}
          onChangeText={set("terms")}
          placeholder="Weekdays only. One coupon per visit."
          error={errors.terms}
        />
        <View className="gap-2">
          <Text className="font-medium">Who is this offer for?</Text>
          <View className="flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
            {AUDIENCES.map((a) => {
              const on = f.targetGender === a.value;
              return (
                <Pressable
                  key={a.value}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setF((x) => ({ ...x, targetGender: a.value }))}
                  className={on ? "rounded-full border border-[#D9480F] bg-[#FFF3E0] px-4 py-2" : "rounded-full border border-input bg-white px-4 py-2"}
                >
                  <Text className={on ? "font-semibold text-[#D9480F]" : ""}>{a.label}</Text>
                </Pressable>
              );
            })}
          </View>
          <View className="flex-row gap-3">
            <View className="flex-1">
              <TextField label="Min age (optional)" placeholder="Any" keyboardType="number-pad" value={f.ageMin} onChangeText={set("ageMin")} error={errors.ageMin} maxLength={3} />
            </View>
            <View className="flex-1">
              <TextField label="Max age (optional)" placeholder="Any" keyboardType="number-pad" value={f.ageMax} onChangeText={set("ageMax")} error={errors.ageMax} maxLength={3} />
            </View>
          </View>
          <Text className="text-xs text-muted-foreground">
            Only customers who match get this offer. Customers who haven&apos;t told us their gender or age only get offers for everyone, at any age.
          </Text>
        </View>
        <Text className="text-muted-foreground">Customers can use each coupon for {COUPON_VALIDITY_DAYS} days from when they get it.</Text>
        {live ? (
          <View accessibilityRole="alert" className="rounded-lg bg-[#FFF3E0] p-3">
            <Text className="text-[#8a3a0a]">
              Saving changes sends this offer back to Yulo for review. Customers won&apos;t get it until it&apos;s approved again.
            </Text>
          </View>
        ) : null}
        <FormError message={error} />
        <View className="flex-row justify-end gap-2">
          <Button variant="ghost" onPress={onCancel}>
            Cancel
          </Button>
          <Button onPress={save} busy={busy}>
            {busy ? "Saving…" : offer ? "Save changes" : "Save as draft"}
          </Button>
        </View>
      </CardContent>
    </Card>
  );
}
