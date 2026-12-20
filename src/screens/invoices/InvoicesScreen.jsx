import { useState } from "react";
import { Pressable, View } from "react-native";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, FileDown } from "lucide-react-native";

import Screen from "../../components/Screen";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import { Card, CardContent } from "../../components/ui/Card";
import Text from "../../components/ui/Text";
import { Empty, Facts, FormError, LoadState } from "../../components/Feedback";
import { invoicesApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { downloadFromApi, openFile } from "../../lib/files";
import { formatPaise } from "../../lib/money";

export const INVOICES_KEY = ["invoices"];

const dateTime = (value) =>
  new Date(value).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

/**
 * Invoices: a tax invoice for everything the business bought from Yulo (plans, SMS credits, anything
 * Yulo billed it for), newest first; each opens as a PDF. The owner's alone (lib/access.js).
 */
export default function InvoicesScreen() {
  const [page, setPage] = useState(1);
  const query = useQuery({ queryKey: [...INVOICES_KEY, page], queryFn: () => invoicesApi.list({ page, limit: 20 }), placeholderData: keepPreviousData,
    // A purchase made a moment ago must show: always ask again when the page opens.
    staleTime: 0,
    refetchOnMount: "always" });

  return (
    <Screen title="Invoices" onRefresh={() => query.refetch()}>
      <Text className="-mt-3 text-sm text-muted-foreground">Tax invoices for everything you bought from Yulo.</Text>
      <LoadState query={query} errorText="Could not load your invoices.">
        {(data) =>
          data.invoices.length === 0 ? (
            <Empty>No invoices yet. When you buy a plan or SMS credits, its invoice appears here.</Empty>
          ) : (
            <View className="gap-3">
              {data.invoices.map((inv) => (
                <InvoiceCard key={inv._id} invoice={inv} />
              ))}
              {data.pages > 1 ? (
                <View className="flex-row items-center justify-between">
                  <Button variant="outline" size="sm" disabled={page <= 1} onPress={() => setPage((p) => p - 1)}>
                    Newer
                  </Button>
                  <Text className="text-sm text-muted-foreground">
                    Page {data.page} of {data.pages}
                  </Text>
                  <Button variant="outline" size="sm" disabled={page >= data.pages} onPress={() => setPage((p) => p + 1)}>
                    Older
                  </Button>
                </View>
              ) : null}
            </View>
          )
        }
      </LoadState>
    </Screen>
  );
}

function InvoiceCard({ invoice: i }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function openPdf() {
    setBusy(true);
    setError("");
    try {
      await openFile(await downloadFromApi(invoicesApi.pdfPath(i._id), `invoice-${i.invoiceNumber.replace(/\//g, "-")}.pdf`));
    } catch (err) {
      setError(errorMessage(err, "Could not open the invoice."));
    } finally {
      setBusy(false);
    }
  }

  const cancelled = i.status === "cancelled";
  const gst = i.cgstPaise + i.sgstPaise + i.igstPaise;
  return (
    <Card>
      <CardContent className="gap-3 p-4">
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Invoice ${i.invoiceNumber}`} onPress={() => setOpen((o) => !o)} className="flex-row items-start gap-3">
          <View className="flex-1 gap-1">
            <Text className="font-semibold">{i.invoiceNumber}</Text>
            <Text className="text-xs text-muted-foreground" numberOfLines={2}>
              {i.lines.map((l) => l.name).join(", ")}
            </Text>
            <Text className="text-xs text-muted-foreground">{dateTime(i.issuedAt)}</Text>
          </View>
          <View className="items-end gap-1">
            <Text className="text-base font-bold">{formatPaise(i.totalPaise)}</Text>
            {cancelled ? <Badge variant="danger">Cancelled</Badge> : i.payment?.status === "unpaid" ? <Badge variant="warn">Unpaid</Badge> : <Badge variant="ok">Paid</Badge>}
          </View>
          {open ? <ChevronUp size={18} color="#555" /> : <ChevronDown size={18} color="#555" />}
        </Pressable>
        {open ? (
          <View className="gap-2 border-t border-border pt-2">
            {i.lines.map((l, idx) => (
              <View key={idx} className="gap-0.5 py-1">
                <Text className="font-medium">{l.name}</Text>
                {l.description ? <Text className="text-xs text-muted-foreground">{l.description}</Text> : null}
                <Text className="text-xs text-muted-foreground">
                  {l.quantity} {l.unit} · HSN/SAC {l.hsnSac || "—"} · GST {l.gstPercent}% · {formatPaise(l.totalPaise)}
                </Text>
              </View>
            ))}
            <Facts
              rows={[
                ["Taxable amount", formatPaise(i.taxablePaise)],
                ...(i.intraState ? [["CGST", formatPaise(i.cgstPaise)], ["SGST", formatPaise(i.sgstPaise)]] : [["IGST", formatPaise(i.igstPaise)]]),
                ["Total GST", formatPaise(gst)],
                ["Total", formatPaise(i.totalPaise)],
                ["Sold by", i.supplier.legalName],
                ...(i.supplier.gstin ? [["Yulo GSTIN", i.supplier.gstin]] : []),
                ...(i.buyer.gstin ? [["Your GSTIN", i.buyer.gstin]] : []),
                ...(i.payment?.reference ? [["Payment ref.", i.payment.reference]] : []),
              ]}
            />
          </View>
        ) : null}
        <FormError message={error} />
        <Button variant="outline" size="sm" icon={FileDown} busy={busy} onPress={openPdf} accessibilityLabel={`Open invoice ${i.invoiceNumber} as PDF`}>
          Open PDF
        </Button>
      </CardContent>
    </Card>
  );
}
