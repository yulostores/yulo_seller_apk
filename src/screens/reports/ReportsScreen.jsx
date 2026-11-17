import { useState } from "react";
import { View } from "react-native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { DateField, Segmented, SelectField } from "../../components/Field";
import { Empty, FormError, formatCount, formatRate, LoadState, StatTile } from "../../components/Feedback";
import { AGE_BAND_LABELS, COUPON_STATUS, CouponList, GENDER_LABELS } from "../../components/CouponRows";
import { BarList } from "../../components/charts/BarList";
import { TrendChart } from "../../components/charts/TrendChart";
import { reportsApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { downloadFromApi, shareFile } from "../../lib/files";
import { reportQuery } from "../../lib/reportQuery";

const PAGE_SIZE = 25;
const AGE_ORDER = ["under-18", "18-24", "25-34", "35-44", "45-54", "55+", "not-given"];
const GENDER_ORDER = ["female", "male", "other", "not_given"];
const INTERVALS = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];
const STATUS_OPTIONS = Object.entries(COUPON_STATUS).map(([value, [label]]) => ({ value, label }));

/**
 * Reports: one set of filters (date range, status) drives everything — gender, age bands, the
 * issued-vs-redeemed chart and the customer list (and the CSV). Customers appear as a masked name,
 * gender and age band; never a phone number.
 */
export default function ReportsScreen() {
  const blank = { from: "", to: "", status: "" };
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState(blank);
  const [interval, setTrendInterval] = useState("day");
  const [page, setPage] = useState(1);
  const [filterError, setFilterError] = useState("");
  const [csv, setCsv] = useState({ busy: false, error: "" });
  const q = reportQuery(filters);

  const demographics = useQuery({ queryKey: ["demographics", q], queryFn: () => reportsApi.demographics(q) });
  const trends = useQuery({ queryKey: ["trends", { ...q, interval }], queryFn: () => reportsApi.trends({ ...q, interval }) });
  const coupons = useQuery({
    queryKey: ["report-coupons", q, page],
    queryFn: () => reportsApi.coupons({ ...q, page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });

  function apply() {
    if (draft.from && draft.to && draft.from > draft.to) return setFilterError("The start date is after the end date.");
    setFilterError("");
    setFilters(draft);
    setPage(1);
  }

  async function downloadCsv() {
    setCsv({ busy: true, error: "" });
    try {
      const name = `coupons${q.from ? `-from-${q.from}` : ""}${q.to ? `-to-${q.to}` : ""}${q.status ? `-${q.status}` : ""}.csv`;
      const file = await downloadFromApi(reportsApi.couponsCsvPath(q), name);
      await shareFile({ uri: file.uri, mimeType: "text/csv" }, "Save or send the coupons CSV");
      setCsv({ busy: false, error: "" });
    } catch (err) {
      setCsv({ busy: false, error: errorMessage(err, "Could not download the file.") });
    }
  }

  const filtered = filters.from || filters.to || filters.status;

  return (
    <Screen title="Reports" onRefresh={() => Promise.all([demographics.refetch(), trends.refetch(), coupons.refetch()])}>
      <Card>
        <CardContent className="gap-4 p-4" accessibilityLabel="Report filters">
          <View className="flex-row gap-3">
            <DateField className="flex-1" label="From" placeholder="Any" optional value={draft.from} maximumDate={new Date()} onChange={(v) => setDraft((d) => ({ ...d, from: v }))} />
            <DateField className="flex-1" label="To" placeholder="Any" optional value={draft.to} maximumDate={new Date()} onChange={(v) => setDraft((d) => ({ ...d, to: v }))} />
          </View>
          <SelectField label="Status" value={draft.status} onChange={(v) => setDraft((d) => ({ ...d, status: v }))} placeholder="All" options={STATUS_OPTIONS} />
          {filterError ? <Text className="text-sm text-red-600">{filterError}</Text> : null}
          <View className="flex-row gap-2">
            <Button className="flex-1" onPress={apply}>
              Apply
            </Button>
            {filtered ? (
              <Button
                variant="ghost"
                onPress={() => {
                  setDraft(blank);
                  setFilters(blank);
                  setPage(1);
                }}
              >
                Clear
              </Button>
            ) : null}
          </View>
          <Button variant="outline" icon={Download} busy={csv.busy} onPress={downloadCsv}>
            {csv.busy ? "Preparing…" : "Download CSV"}
          </Button>
        </CardContent>
      </Card>
      <FormError message={csv.error} />

      <LoadState query={demographics} errorText="Could not load the report.">
        {(d) => (
          <View className="gap-5">
            <View className="gap-3">
              <View className="flex-row gap-3">
                <StatTile className="flex-1" testID="r-issued" label="Issued" value={formatCount(d.counts.issued)} />
                <StatTile className="flex-1" testID="r-redeemed" label="Redeemed" value={formatCount(d.counts.redeemed)} />
              </View>
              <View className="flex-row gap-3">
                <StatTile className="flex-1" testID="r-expired" label="Expired" value={formatCount(d.counts.expired)} />
                <StatTile className="flex-1" testID="r-rate" label="Redemption rate" value={formatRate(d.counts.redemptionRate)} />
              </View>
            </View>
            <Card>
              <CardHeader>
                <CardTitle>Gender</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList
                  label="Customers by gender"
                  sort
                  items={GENDER_ORDER.map((k) => ({ key: k, label: GENDER_LABELS[k] ?? "Not given", value: d.gender[k] ?? 0 }))}
                />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Age</CardTitle>
              </CardHeader>
              <CardContent>
                <BarList label="Customers by age band" items={AGE_ORDER.map((k) => ({ key: k, label: AGE_BAND_LABELS[k], value: d.ageBands[k] ?? 0 }))} />
                <Text className="mt-3 text-xs text-muted-foreground">Age on the day the coupon was issued.</Text>
              </CardContent>
            </Card>
          </View>
        )}
      </LoadState>

      <Card>
        <CardHeader className="gap-3">
          <CardTitle>Issued vs redeemed</CardTitle>
          <Segmented options={INTERVALS} value={interval} onChange={setTrendInterval} />
        </CardHeader>
        <CardContent>
          <LoadState query={trends} errorText="Could not load the chart.">
            {(t) => <TrendChart series={t.series} interval={t.interval} />}
          </LoadState>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Customers</CardTitle>
        </CardHeader>
        <CardContent className="gap-3">
          <LoadState query={coupons} errorText="Could not load the customers.">
            {(c) =>
              c.total === 0 ? (
                <Empty>No coupons match these filters.</Empty>
              ) : (
                <>
                  <CouponList rows={c.coupons} columns={["customer", "ageBand", "gender", "issuedAt", "expiresAt", "status"]} label="Customers" />
                  <Pager page={c.page} total={c.total} limit={c.limit} onPage={setPage} />
                </>
              )
            }
          </LoadState>
        </CardContent>
      </Card>
    </Screen>
  );
}

function Pager({ page, total, limit, onPage }) {
  const pages = Math.max(1, Math.ceil(total / limit));
  const first = (page - 1) * limit + 1;
  const last = Math.min(total, page * limit);
  return (
    <View accessibilityLabel="Pages" className="flex-row items-center justify-between">
      <Text className="text-muted-foreground">
        {first}–{last} of {total.toLocaleString("en-IN")}
      </Text>
      <View className="flex-row gap-2">
        <Button size="sm" variant="outline" disabled={page <= 1} onPress={() => onPage(page - 1)}>
          Previous
        </Button>
        <Button size="sm" variant="outline" disabled={page >= pages} onPress={() => onPage(page + 1)}>
          Next
        </Button>
      </View>
    </View>
  );
}
