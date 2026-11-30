import { router } from "expo-router";
import { useEffect, useMemo } from "react";
import { Alert, Dimensions, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RouteMap } from "@/components/RouteMap";
import { colors, radii, spacing } from "@/constants/theme";
import { formatDuration, haversineKm } from "@/lib/haversine";
import { useGPS } from "@/hooks/useGPS";
import { useRideStore } from "@/store/rideStore";

export default function RideRecordingScreen() {
  const insets = useSafeAreaInsets();
  const { permissionGranted } = useGPS();
  const ride = useRideStore();
  const plannedDistanceKm = useMemo(() => ride.navigationRoute.reduce((distance, point, index, coords) => {
    return index ? distance + haversineKm(coords[index - 1], point) : distance;
  }, 0), [ride.navigationRoute]);

  useEffect(() => {
    const timer = setInterval(() => ride.tick(), 1000);
    return () => clearInterval(timer);
  }, []);

  function endRide() {
    ride.stop();
    router.replace("/(member)/summary");
  }

  function leaveNavigation() {
    if (!ride.isRecording) {
      router.replace("/(member)/routes");
      return;
    }

    Alert.alert("Stop recording?", "Leaving navigation will stop and discard this ride.", [
      { text: "Keep riding", style: "cancel" },
      { text: "Stop and leave", style: "destructive", onPress: () => { ride.stop(); router.replace("/(member)/routes"); } }
    ]);
  }

  return (
    <View style={styles.screen}>
      <View style={styles.mapLayer}>
        <RouteMap
          coords={ride.coords.length ? ride.coords : ride.navigationRoute}
          height={Dimensions.get("window").height}
        />
      </View>

      <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
        <Pressable style={styles.backButton} onPress={leaveNavigation} accessibilityRole="button" accessibilityLabel="Back to routes">
          <Text style={styles.backText}>‹</Text>
        </Pressable>
        <View style={styles.topTitle}>
          <Text style={styles.brand}>R3CC / NAVIGATION</Text>
          <Text style={styles.mode}>{ride.isRecording ? "RIDE IN PROGRESS" : "ROUTE PREVIEW"}</Text>
        </View>
        <View style={[styles.gpsPill, permissionGranted ? styles.gpsReady : styles.gpsOff]}>
          <View style={[styles.gpsDot, permissionGranted ? styles.gpsDotReady : styles.gpsDotOff]} />
          <Text style={styles.gpsText}>{permissionGranted ? "GPS" : "GPS OFF"}</Text>
        </View>
      </View>

      {ride.navigationRoute.length ? (
        <View style={[styles.routePill, { top: insets.top + 68 }]}>
          <Text style={styles.routePillText}>
            {ride.isRecording ? "FOLLOWING PLANNED ROUTE" : `${plannedDistanceKm.toFixed(1)} KM ROUTE READY`}
          </Text>
        </View>
      ) : null}

      <View style={[styles.bottomSheet, { bottom: Math.max(insets.bottom, spacing.md) }]}>
        <View style={styles.handle} />
        {ride.isRecording ? (
          <>
            <View style={styles.sheetHeading}>
              <View>
                <Text style={styles.sheetEyebrow}>{ride.isPaused ? "RIDE PAUSED" : "LIVE RIDE"}</Text>
                <Text style={styles.sheetTitle}>{ride.isPaused ? "Take your time." : "Keep moving."}</Text>
              </View>
              <View style={styles.recordingIndicator}>
                <View style={[styles.recordingDot, ride.isPaused && styles.pausedDot]} />
                <Text style={styles.recordingText}>{ride.isPaused ? "PAUSED" : "REC"}</Text>
              </View>
            </View>
            <View style={styles.primaryMetric}>
              <Text style={styles.primaryValue}>{ride.distanceKm.toFixed(1)}</Text>
              <Text style={styles.primaryUnit}>KM</Text>
              <View style={styles.speedMetric}>
                <Text style={styles.speedValue}>{ride.currentSpeedKph.toFixed(1)}</Text>
                <Text style={styles.speedUnit}>KPH</Text>
              </View>
            </View>
            <View style={styles.statsRow}>
              <Metric label="Elapsed" value={formatDuration(ride.elapsedSec)} />
              <Metric label="Average" value={`${(ride.distanceKm / Math.max(ride.elapsedSec / 3600, 1 / 3600)).toFixed(1)} km/h`} />
              <Metric label="Top speed" value={`${ride.topSpeedKph.toFixed(1)} km/h`} />
            </View>
          </>
        ) : (
          <>
            <Text style={styles.sheetEyebrow}>{ride.navigationRoute.length ? "YOUR ROUTE" : "RIDE TRACKING"}</Text>
            <Text style={styles.sheetTitle}>{ride.navigationRoute.length ? "Ready when you are." : "Make this ride count."}</Text>
            <Text style={styles.sheetCopy}>
              {ride.navigationRoute.length
                ? `${plannedDistanceKm.toFixed(1)} km planned · your route is ready to follow.`
                : "GPS tracking will begin when you start your ride."}
            </Text>
            {ride.navigationRoute.length ? (
              <View style={styles.previewStats}>
                <Metric label="Route distance" value={`${plannedDistanceKm.toFixed(1)} km`} />
                <Metric label="Route points" value={String(ride.navigationRoute.length)} />
              </View>
            ) : null}
          </>
        )}

        {!permissionGranted ? <Text style={styles.warning}>Location permission is needed for live tracking.</Text> : null}
        <View style={styles.controls}>
          {!ride.isRecording ? (
            <Pressable style={[styles.control, styles.start]} onPress={ride.start}>
              <Text style={styles.controlText}>Start ride</Text>
              <Text style={styles.controlMeta}>Begin GPS recording</Text>
            </Pressable>
          ) : (
            <>
              <Pressable style={[styles.control, styles.secondary]} onPress={ride.isPaused ? ride.resume : ride.pause}>
                <Text style={styles.controlText}>{ride.isPaused ? "Resume" : "Pause"}</Text>
              </Pressable>
              <Pressable style={[styles.control, styles.stop]} onPress={endRide}>
                <Text style={styles.controlText}>Finish ride</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  mapLayer: { ...StyleSheet.absoluteFillObject },
  topBar: { position: "absolute", left: spacing.md, right: spacing.md, maxWidth: 448, alignSelf: "center", flexDirection: "row", alignItems: "center", gap: spacing.sm },
  backButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: "rgba(6,11,20,0.88)", borderWidth: 1, borderColor: colors.border },
  backText: { color: colors.text, fontSize: 32, lineHeight: 36, marginTop: -4 },
  topTitle: { flex: 1, gap: 2, paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radii.md, backgroundColor: "rgba(6,11,20,0.82)" },
  brand: { color: colors.text, fontSize: 11, fontWeight: "900", letterSpacing: 1 },
  mode: { color: colors.muted, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  gpsPill: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 9, borderRadius: radii.pill, backgroundColor: "rgba(6,11,20,0.88)", borderWidth: 1, borderColor: colors.border },
  gpsReady: { borderColor: colors.success },
  gpsOff: { borderColor: colors.warning },
  gpsDot: { width: 7, height: 7, borderRadius: 4 },
  gpsDotReady: { backgroundColor: colors.success },
  gpsDotOff: { backgroundColor: colors.warning },
  gpsText: { color: colors.text, fontSize: 10, fontWeight: "900" },
  routePill: { position: "absolute", alignSelf: "center", paddingHorizontal: spacing.md, paddingVertical: 8, borderRadius: radii.pill, backgroundColor: "rgba(6,11,20,0.84)", borderWidth: 1, borderColor: colors.border },
  routePillText: { color: colors.primary, fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  bottomSheet: { position: "absolute", left: spacing.md, right: spacing.md, maxWidth: 448, alignSelf: "center", gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, backgroundColor: "rgba(15,23,42,0.96)", borderWidth: 1, borderColor: colors.border, shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  handle: { alignSelf: "center", width: 42, height: 4, borderRadius: radii.pill, backgroundColor: colors.dim },
  sheetHeading: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sheetEyebrow: { color: colors.primary, fontSize: 10, fontWeight: "900", letterSpacing: 1.4 },
  sheetTitle: { color: colors.text, fontSize: 22, fontWeight: "900", marginTop: 3 },
  sheetCopy: { color: colors.muted, fontSize: 13, lineHeight: 19 },
  recordingIndicator: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: spacing.sm, paddingVertical: 7, borderRadius: radii.pill, backgroundColor: colors.surfaceHigh },
  recordingDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.warning },
  pausedDot: { backgroundColor: colors.dim },
  recordingText: { color: colors.text, fontSize: 10, fontWeight: "900" },
  primaryMetric: { flexDirection: "row", alignItems: "flex-end", gap: spacing.xs },
  primaryValue: { color: colors.text, fontSize: 52, lineHeight: 56, fontWeight: "900" },
  primaryUnit: { color: colors.primary, fontSize: 13, fontWeight: "900", marginBottom: 8 },
  speedMetric: { flexDirection: "row", alignItems: "baseline", gap: 4, marginLeft: "auto", marginBottom: 8 },
  speedValue: { color: colors.text, fontSize: 22, fontWeight: "900" },
  speedUnit: { color: colors.muted, fontSize: 10, fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: spacing.sm },
  previewStats: { flexDirection: "row", gap: spacing.sm },
  metric: { flex: 1, gap: 4, padding: spacing.sm, borderRadius: radii.md, backgroundColor: "rgba(20,33,61,0.88)" },
  metricValue: { color: colors.text, fontSize: 14, fontWeight: "900" },
  metricLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" },
  warning: { color: colors.warning, fontSize: 12, textAlign: "center" },
  controls: { flexDirection: "row", gap: spacing.sm },
  control: { flex: 1, minHeight: 52, borderRadius: radii.md, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceHigh },
  start: { backgroundColor: colors.primary },
  stop: { backgroundColor: colors.primaryDark },
  secondary: { backgroundColor: colors.surfaceHigh },
  controlText: { color: colors.text, fontWeight: "900", textTransform: "uppercase", fontSize: 13 },
  controlMeta: { color: "rgba(248,250,252,0.75)", fontSize: 10, marginTop: 2 }
});
