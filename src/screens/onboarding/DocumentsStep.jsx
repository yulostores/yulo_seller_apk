import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { CheckCircle2, ChevronDown, ChevronUp, Eye, FileUp, Trash2 } from "lucide-react-native";

import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Text from "../../components/ui/Text";
import { FormError } from "../../components/Feedback";
import { onboardingApi } from "../../api/seller.api";
import { errorMessage } from "../../lib/errors";
import { downloadFromApi, openFile } from "../../lib/files";
import { pickDocument } from "../../lib/pickFile";
import { DOCUMENT_TYPES, fileError, requiredDocuments } from "../../lib/validate";

const OPTIONAL = ["shop_photo", "business_registration", "other"];

/** ID documents: upload (camera or file), view (streamed through the API), remove. */
export function DocumentsStep({ form, onChanged, onNext }) {
  const required = requiredDocuments(form);
  const docs = form.documents ?? [];
  const [busyType, setBusyType] = useState(null);
  const [viewing, setViewing] = useState(null);
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const missing = required.filter((t) => !docs.some((d) => d.type === t));

  async function upload(type) {
    const file = await pickDocument(DOCUMENT_TYPES[type], type);
    if (!file) return;
    const problem = fileError(file);
    if (problem) return setErrors((x) => ({ ...x, [type]: problem }));
    setErrors((x) => ({ ...x, [type]: "" }));
    setBusyType(type);
    setError("");
    try {
      const { documents } = await onboardingApi.uploadDocument(type, file);
      onChanged({ ...form, documents, missing: (form.missing ?? []).filter((m) => m !== `document:${type}`) });
    } catch (err) {
      setErrors((x) => ({ ...x, [type]: errorMessage(err, "Upload failed. Please try again.") }));
    } finally {
      setBusyType(null);
    }
  }

  async function remove(doc) {
    setError("");
    try {
      const { documents } = await onboardingApi.deleteDocument(doc._id);
      const stillThere = documents.some((d) => d.type === doc.type);
      onChanged({
        ...form,
        documents,
        missing: !stillThere && required.includes(doc.type) ? [...(form.missing ?? []), `document:${doc.type}`] : form.missing,
      });
    } catch (err) {
      setError(errorMessage(err, "Could not remove the document."));
    }
  }

  async function view(doc) {
    setError("");
    setViewing(doc._id);
    try {
      await openFile(await downloadFromApi(onboardingApi.documentPath(doc._id), doc.name ?? `${doc.type}`));
    } catch (err) {
      setError(errorMessage(err, "Could not open the document."));
    } finally {
      setViewing(null);
    }
  }

  const row = (type, isRequired) => {
    const mine = docs.filter((d) => d.type === type);
    return (
      <View key={type} className="gap-3 rounded-xl border border-border bg-white p-4" testID={`doc-${type}`}>
        <View className="flex-row flex-wrap items-center gap-2">
          <Text className="font-medium">{DOCUMENT_TYPES[type]}</Text>
          {isRequired ? (
            <Badge variant={mine.length ? "ok" : "warn"}>{mine.length ? "Uploaded" : "Required"}</Badge>
          ) : (
            <Badge variant="muted">Optional</Badge>
          )}
          <View className="flex-1" />
          <Button variant="outline" size="sm" icon={FileUp} busy={busyType === type} disabled={Boolean(busyType)} onPress={() => upload(type)}>
            {busyType === type ? "Uploading…" : "Upload"}
          </Button>
        </View>
        {mine.map((d) => (
          <View key={d._id} className="flex-row items-center gap-2">
            <CheckCircle2 size={16} color="#2E7D32" />
            <Text className="flex-1" numberOfLines={1}>
              {d.name ?? DOCUMENT_TYPES[type]}
            </Text>
            <Pressable accessibilityRole="button" accessibilityLabel={`View ${DOCUMENT_TYPES[type]}`} hitSlop={8} onPress={() => view(d)} className="p-1.5">
              {viewing === d._id ? <ActivityIndicator size="small" color="#A4161A" /> : <Eye size={18} color="#555" />}
            </Pressable>
            {d.status !== "verified" ? (
              <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${DOCUMENT_TYPES[type]}`} hitSlop={8} onPress={() => remove(d)} className="p-1.5">
                <Trash2 size={18} color="#555" />
              </Pressable>
            ) : null}
          </View>
        ))}
        {errors[type] ? <Text className="text-xs text-red-600">{errors[type]}</Text> : null}
      </View>
    );
  };

  return (
    <View className="gap-4">
      <Text className="text-sm text-muted-foreground">Clear photos or PDFs, up to 5 MB each. Yulo checks each number against its document.</Text>
      {required.map((t) => row(t, true))}
      <View className="rounded-xl border border-border bg-white">
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: more }} onPress={() => setMore((m) => !m)} className="flex-row items-center p-4">
          <Text className="flex-1 font-medium">More documents (optional)</Text>
          {more ? <ChevronUp size={18} color="#555" /> : <ChevronDown size={18} color="#555" />}
        </Pressable>
        {more ? <View className="gap-3 px-3 pb-3">{OPTIONAL.map((t) => row(t, false))}</View> : null}
      </View>
      <FormError message={error} />
      {missing.length ? (
        <Text className="text-xs text-muted-foreground">Still needed: {missing.map((t) => DOCUMENT_TYPES[t]).join(", ")}</Text>
      ) : null}
      <Button onPress={onNext}>Continue</Button>
    </View>
  );
}
