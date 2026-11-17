import { useState } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";

import Text from "../ui/Text";
import { Empty } from "../Feedback";
import { AXIS_TEXT, GRID, SERIES } from "./palette";

const bucketLabel = (bucket, interval) => {
  if (interval === "month") {
    const [y, m] = bucket.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" });
  }
  return new Date(`${bucket}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
};

const niceMax = (n) => {
  if (n <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(n));
  return Math.ceil(n / step) * step;
};

/**
 * Coupons issued vs redeemed over time — two 2px lines on one axis with a legend, as on the
 * website. Tap the chart to read a period's numbers.
 */
export function TrendChart({ series, interval = "day", height = 220 }) {
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState(null);
  const rows = series.map((s) => ({ ...s, label: bucketLabel(s.bucket, interval) }));
  if (rows.every((r) => r.issued === 0 && r.redeemed === 0)) {
    return (
      <View style={{ height }} className="justify-center">
        <Empty>No coupons in this period yet.</Empty>
      </View>
    );
  }
  const left = 34;
  const right = 10;
  const top = 10;
  const bottom = 24;
  const plotW = Math.max(1, width - left - right);
  const plotH = height - top - bottom;
  const max = niceMax(Math.max(...rows.map((r) => Math.max(r.issued, r.redeemed))));
  const x = (i) => left + (rows.length === 1 ? plotW / 2 : (i / (rows.length - 1)) * plotW);
  const y = (v) => top + plotH - (v / max) * plotH;
  const path = (key) => rows.map((r, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(r[key]).toFixed(1)}`).join(" ");
  const ticks = [0, max / 2, max];
  const labelEvery = Math.max(1, Math.ceil(rows.length / Math.max(1, Math.floor(plotW / 56))));
  const pick = (px) => {
    if (!width || rows.length === 0) return;
    const i = rows.length === 1 ? 0 : Math.round(((px - left) / plotW) * (rows.length - 1));
    setActive(Math.min(rows.length - 1, Math.max(0, i)));
  };
  const a = active != null ? rows[active] : null;
  return (
    <View>
      <View className="mb-2 flex-row flex-wrap items-center gap-4">
        {[["issued", "Issued"], ["redeemed", "Redeemed"]].map(([k, l]) => (
          <View key={k} className="flex-row items-center gap-1.5">
            <View style={{ width: 14, height: 2, backgroundColor: SERIES[k] }} />
            <Text className="text-xs text-muted-foreground">{l}</Text>
          </View>
        ))}
        <Text className="flex-1 text-right text-xs text-muted-foreground" numberOfLines={1}>
          {a ? `${a.label}: ${a.issued} issued · ${a.redeemed} redeemed` : "Tap the chart for numbers"}
        </Text>
      </View>
      <View
        style={{ height }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true}
        onResponderGrant={(e) => pick(e.nativeEvent.locationX)}
        onResponderMove={(e) => pick(e.nativeEvent.locationX)}
        accessibilityLabel={`Issued and redeemed: ${rows.map((r) => `${r.label} ${r.issued} issued ${r.redeemed} redeemed`).join(", ")}`}
      >
        {width ? (
          <Svg width={width} height={height}>
            {ticks.map((t) => (
              <Line key={`g${t}`} x1={left} x2={width - right} y1={y(t)} y2={y(t)} stroke={GRID} strokeWidth={1} />
            ))}
            {ticks.map((t) => (
              <SvgText key={`t${t}`} x={left - 6} y={y(t) + 4} fontSize={10} fill={AXIS_TEXT} textAnchor="end">
                {Math.round(t)}
              </SvgText>
            ))}
            {rows.map((r, i) =>
              i % labelEvery === 0 ? (
                <SvgText key={`x${r.bucket}`} x={x(i)} y={height - 6} fontSize={10} fill={AXIS_TEXT} textAnchor="middle">
                  {r.label}
                </SvgText>
              ) : null,
            )}
            {a ? <Line x1={x(active)} x2={x(active)} y1={top} y2={top + plotH} stroke={AXIS_TEXT} strokeWidth={1} /> : null}
            <Path d={path("issued")} stroke={SERIES.issued} strokeWidth={2} fill="none" strokeLinejoin="round" />
            <Path d={path("redeemed")} stroke={SERIES.redeemed} strokeWidth={2} fill="none" strokeLinejoin="round" />
            {a
              ? ["issued", "redeemed"].map((k) => (
                  <Circle key={k} cx={x(active)} cy={y(a[k])} r={4} fill={SERIES[k]} stroke="#fff" strokeWidth={2} />
                ))
              : null}
          </Svg>
        ) : null}
      </View>
    </View>
  );
}
