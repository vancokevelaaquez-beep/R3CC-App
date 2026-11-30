import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from "react-native";
import { RouteMap } from "@/components/RouteMap";
import { colors, radii, spacing } from "@/constants/theme";
import { routes as fallbackRoutes } from "@/lib/mockData";
import { hasSupabaseConfig, supabase } from "@/lib/supabase";
import { RoutePlan } from "@/lib/types";
import { useRideStore } from "@/store/rideStore";

export default function RoutePlanningScreen() {
  const [localRoutes, setLocalRoutes] = useState(fallbackRoutes);
  const [query, setQuery] = useState("");
  const [selectedRouteId, setSelectedRouteId] = useState<string | null>(fallbackRoutes[0]?.id ?? null);
  const setNavigationRoute = useRideStore((state) => state.setNavigationRoute);
  const featured = localRoutes.find((route) => route.id === selectedRouteId) ?? localRoutes[0] ?? {
    id: "fallback-route",
    title: "Sample Route",
    description: "Loading route details...",
    distance_km: 0,
    elevation_m: 0,
    difficulty: "easy",
    coords: [],
    is_shared: false
  };
  const filteredRoutes = useMemo(() => {
    const search = query.trim().toLowerCase();
    if (!search) return localRoutes;
    return localRoutes.filter((route) => `${route.title} ${route.description}`.toLowerCase().includes(search));
  }, [localRoutes, query]);

  useEffect(() => {
    if (!hasSupabaseConfig) {
      return;
    }

    async function loadRoutes() {
      const { data } = await supabase.from("routes").select("*");
      if (data) {
        setLocalRoutes(data);
      }
    }

    loadRoutes();
  }, []);

  async function toggleShare(routeId: string, share: boolean) {
    setLocalRoutes((current) => current.map((route) => route.id === routeId ? { ...route, is_shared: share } : route));

    if (!hasSupabaseConfig) {
      return;
    }

    const { error } = await supabase.from("routes").update({ is_shared: share }).eq("id", routeId);
    if (error) {
      console.error("Failed to update shared state:", error);
      setLocalRoutes((current) => current.map((route) => route.id === routeId ? { ...route, is_shared: !share } : route));
    }
  }

  function selectRoute(route: RoutePlan) {
    setSelectedRouteId(route.id);
    setQuery(route.title);
  }

  function startNavigation() {
    // Navigation should always open the recorder. A route without coordinates can
    // still be recorded; it simply starts without a route overlay.
    setNavigationRoute(featured.coords ?? []);
    router.navigate("/record");
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.titleRow}>
        <View>
          <Text style={styles.eyebrow}>R3CC / EXPLORE</Text>
          <Text style={styles.title}>Routes</Text>
        </View>
        <Pressable style={styles.savedRidesButton} onPress={() => router.navigate("/(member)/saved-rides")}>
          <Text style={styles.savedRidesText}>Saved Rides</Text>
        </Pressable>
      </View>

      <View style={styles.storyCard}>
        <RouteMap key={featured.id} coords={featured.coords ?? []} height={420} />
        <View pointerEvents="none" style={styles.storyOverlay} />
        <View pointerEvents="none" style={styles.storyTop}>
          <Text style={styles.storyBadge}>ROUTE STORY</Text>
          <Text style={styles.difficultyBadge}>{featured.difficulty.toUpperCase()}</Text>
        </View>
        <View pointerEvents="none" style={styles.storyDetails}>
          <Text style={styles.storyDistance}>{featured.distance_km.toFixed(1)}<Text style={styles.storyUnit}> km</Text></Text>
          <Text style={styles.storyTitle}>{featured.title}</Text>
          <Text style={styles.storyDescription}>{featured.description}</Text>
        </View>
      </View>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{featured.distance_km.toFixed(1)} km</Text>
          <Text style={styles.statLabel}>Distance</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{featured.elevation_m} m</Text>
          <Text style={styles.statLabel}>Climb</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.statValue}>{featured.difficulty}</Text>
          <Text style={styles.statLabel}>Effort</Text>
        </View>
      </View>

      <Pressable style={styles.startButton} onPress={startNavigation}>
        <Text style={styles.startButtonText}>Ride this route</Text>
        <Text style={styles.startButtonMeta}>Open navigation and start recording</Text>
      </Pressable>

      <View style={styles.routeBrowser}>
        <Text style={styles.section}>Find a route</Text>
        <TextInput value={query} onChangeText={setQuery} placeholder="Search destination or route name" placeholderTextColor={colors.dim} style={styles.search} />
        <Text style={styles.sectionHint}>Suggested routes</Text>
        {[...filteredRoutes].sort((a, b) => Number(b.is_shared) - Number(a.is_shared) || a.distance_km - b.distance_km).map((route) => (
          <View key={route.id} style={[styles.routeRow, route.id === featured.id && styles.routeSelected]}>
            <Pressable style={styles.routeInfo} onPress={() => selectRoute(route)}>
              <Text style={styles.routeTitle}>{route.title}</Text>
              <Text style={styles.routeMeta}>{route.distance_km} km · {route.difficulty} · {route.elevation_m} m climb</Text>
            </Pressable>
            <Pressable style={[styles.shareButton, route.is_shared ? styles.sharedButton : null]} onPress={() => toggleShare(route.id, !route.is_shared)}>
              <Text style={styles.shareButtonText}>{route.is_shared ? "Shared" : "Share"}</Text>
            </Pressable>
          </View>
        ))}
        {!filteredRoutes.length ? <Text style={styles.empty}>No routes match that destination or name.</Text> : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: 112, gap: spacing.lg },
  titleRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.sm },
  eyebrow: { color: colors.primary, fontSize: 11, fontWeight: "900", letterSpacing: 1.5 },
  title: { color: colors.text, fontSize: 30, fontWeight: "900", marginTop: 3 },
  savedRidesButton: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.surfaceHigh },
  savedRidesText: { color: colors.text, fontWeight: "900", fontSize: 12 },
  storyCard: { height: 420, overflow: "hidden", borderRadius: radii.lg, backgroundColor: colors.surfaceHigh },
  storyOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "rgba(6,11,20,0.24)" },
  storyTop: { position: "absolute", top: spacing.md, left: spacing.md, right: spacing.md, flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  storyBadge: { color: colors.text, backgroundColor: "rgba(6,11,20,0.78)", paddingHorizontal: spacing.sm, paddingVertical: 7, borderRadius: radii.pill, overflow: "hidden", fontSize: 10, fontWeight: "900", letterSpacing: 1 },
  difficultyBadge: { color: colors.text, backgroundColor: colors.primary, paddingHorizontal: spacing.sm, paddingVertical: 7, borderRadius: radii.pill, overflow: "hidden", fontSize: 10, fontWeight: "900" },
  storyDetails: { position: "absolute", left: spacing.md, right: spacing.md, bottom: spacing.md, padding: spacing.md, borderRadius: radii.md, backgroundColor: "rgba(6,11,20,0.86)" },
  storyDistance: { color: colors.text, fontSize: 42, fontWeight: "900" },
  storyUnit: { color: colors.primary, fontSize: 22 },
  storyTitle: { color: colors.text, fontSize: 21, fontWeight: "900", marginTop: spacing.xs },
  storyDescription: { color: colors.muted, marginTop: 4, lineHeight: 19 },
  stats: { flexDirection: "row", gap: spacing.sm },
  stat: { flex: 1, gap: 5, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  statValue: { color: colors.text, fontSize: 16, fontWeight: "900", textTransform: "capitalize" },
  statLabel: { color: colors.muted, fontSize: 10, fontWeight: "800", textTransform: "uppercase", letterSpacing: 1 },
  startButton: { alignItems: "center", gap: 4, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.primary },
  startButtonText: { color: colors.text, fontSize: 16, fontWeight: "900" },
  startButtonMeta: { color: "rgba(248,250,252,0.78)", fontSize: 12 },
  routeBrowser: { gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  search: { color: colors.text, backgroundColor: colors.surfaceHigh, padding: spacing.md, borderRadius: radii.md },
  section: { color: colors.text, fontSize: 18, fontWeight: "900" },
  sectionHint: { color: colors.muted, fontSize: 12, textTransform: "uppercase", fontWeight: "800", letterSpacing: 1 },
  routeRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.sm, borderRadius: radii.md, borderWidth: 1, borderColor: "transparent" },
  routeSelected: { borderColor: colors.primary, backgroundColor: colors.surfaceHigh },
  routeInfo: { flex: 1, gap: 4 },
  routeTitle: { color: colors.text, fontWeight: "900" },
  routeMeta: { color: colors.muted, fontSize: 12 },
  shareButton: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.pill, backgroundColor: colors.primary },
  sharedButton: { backgroundColor: colors.surface },
  shareButtonText: { color: colors.text, fontWeight: "900", fontSize: 12 },
  empty: { color: colors.muted, textAlign: "center", paddingVertical: spacing.md }
});
