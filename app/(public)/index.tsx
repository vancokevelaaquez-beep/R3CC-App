import { Link } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";
import { hasSupabaseConfig, supabase } from "@/lib/supabase";

type LandingStats = {
  memberCount: number;
};

const fallbackStats: LandingStats = {
  memberCount: 128,
};

export default function PublicLandingScreen() {
  const [stats, setStats] = useState<LandingStats>(fallbackStats);

  useEffect(() => {
    let isActive = true;

    async function loadStats() {
      if (!hasSupabaseConfig) {
        if (isActive) {
          setStats(fallbackStats);
        }
        return;
      }

      try {
        const { count: memberCount, error: memberError } = await supabase
          .from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "member")
          .eq("status", "approved");

        if (!isActive) {
          return;
        }

        if (memberError) {
          throw memberError;
        }

        setStats({
          memberCount: memberCount ?? 0,
        });
      } catch (error) {
        console.warn("Failed to load landing stats", error);
        if (isActive) {
          setStats(fallbackStats);
        }
      }
    }

    loadStats();

    return () => {
      isActive = false;
    };
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.nav}>
        <Text style={styles.logo}>R3CC</Text>
        <Text style={styles.pill}>Private Group</Text>
      </View>
      <Text style={styles.headline}>Members Only.</Text>
      <Text style={styles.tagline}>Ride. Record. Connect. Conquer.</Text>

      <View style={styles.logoCard}>
        <View style={styles.logoMark}>
          <Text style={styles.logoMarkText}>R3CC</Text>
        </View>
      </View>

      <View style={styles.stats}>
        <Text style={styles.stat}>{stats.memberCount} Members</Text>
      </View>
      <Link href="/apply" asChild>
        <Pressable style={styles.cta}><Text style={styles.ctaText}>Apply to Join R3CC</Text></Pressable>
      </Link>
      <Link href="/login" asChild><Text style={styles.smallLink}>Sign in</Text></Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, gap: spacing.lg, minHeight: "100%" },
  nav: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  logo: { color: colors.text, fontSize: 28, fontWeight: "900" },
  pill: { color: colors.text, backgroundColor: colors.surfaceHigh, paddingHorizontal: 12, paddingVertical: 7, borderRadius: radii.pill, overflow: "hidden" },
  headline: { color: colors.text, fontSize: typography.title, fontWeight: "900", textAlign: "center" },
  tagline: { color: colors.muted, textAlign: "center", fontSize: 16 },
  logoCard: { alignItems: "center", marginTop: spacing.xs },
  logoMark: { width: 220, height: 220, borderRadius: 110, backgroundColor: colors.primary, justifyContent: "center", alignItems: "center", borderWidth: 8, borderColor: colors.surfaceHigh },
  logoMarkText: { color: colors.text, fontSize: 52, fontWeight: "900", letterSpacing: 2 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm, justifyContent: "center" },
  stat: { color: colors.text, backgroundColor: colors.surface, paddingHorizontal: 12, paddingVertical: 10, borderRadius: radii.pill, overflow: "hidden", fontWeight: "800" },
  cta: { alignItems: "center", padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.primary },
  ctaText: { color: colors.text, fontWeight: "900", fontSize: 16 },
  smallLink: { color: colors.muted, textAlign: "center" },
});
