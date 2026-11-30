import { ScrollView, StyleSheet, Text, View } from "react-native";
import { colors, radii, spacing } from "@/constants/theme";
import { useEffect, useState } from "react";
import { hasSupabaseConfig, supabase } from "@/lib/supabase";

type PendingApplication = {
  id: string;
  full_name: string;
  riding_level: string | null;
  weekly_km: string | null;
  referred_by: string | null;
};

export default function AdminDashboardScreen() {
  const [memberCount, setMemberCount] = useState<number | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [paidCount, setPaidCount] = useState<number | null>(null);
  const [pendingApplications, setPendingApplications] = useState<PendingApplication[]>([]);

  useEffect(() => {
    async function loadCounts() {
      if (!hasSupabaseConfig) {
        setMemberCount(128);
        setPendingCount(7);
        setPaidCount(84);
        setPendingApplications([]);
        return;
      }

      const { count: members } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("status", "approved");
      const { count: pending } = await supabase.from("applications").select("id", { count: "exact", head: true }).eq("status", "pending");
      const { count: paid } = await supabase.from("profiles").select("id", { count: "exact", head: true }).eq("membership_paid", true);
      const { data: pendingApps } = await supabase
        .from("applications")
        .select("id, full_name, riding_level, weekly_km, referred_by")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(3);

      setMemberCount(members ?? 0);
      setPendingCount(pending ?? 0);
      setPaidCount(paid ?? 0);
      setPendingApplications(pendingApps ?? []);
    }

    loadCounts();
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.header}><Text style={styles.title}>Admin Panel</Text><Text style={styles.badge}>SHIELD</Text></View>
      <View style={styles.grid}>
        <Stat label="Members" value={memberCount !== null ? String(memberCount) : "…"} />
        <Stat label="Pending" value={pendingCount !== null ? String(pendingCount) : "…"} hot />
        <Stat label="Paid" value={paidCount !== null ? String(paidCount) : "…"} />
        <Stat label="Routes" value="24" />
      </View>
      <Text style={styles.section}>Pending Applications</Text>
      {pendingApplications.length ? (
        pendingApplications.map((application) => (
          <View key={application.id} style={styles.pendingItem}>
            <Text style={styles.pendingName}>{application.full_name}</Text>
            <Text style={styles.pendingMeta}>{application.riding_level ?? "Unknown"} · {application.weekly_km ?? "0"} km/wk</Text>
          </View>
        ))
      ) : (
        <Text style={styles.emptyText}>No pending applicants at the moment.</Text>
      )}
      <Text style={styles.section}>Recently Decided</Text>
      {['Noah Cruz approved', 'Tala Kim declined', 'Jo Ramos approved'].map((item) => <Text key={item} style={styles.decided}>{item}</Text>)}
    </ScrollView>
  );
}

function Stat({ label, value, hot }: { label: string; value: string; hot?: boolean }) {
  return <View style={[styles.stat, hot && styles.hot]}><Text style={styles.statValue}>{value}</Text><Text style={styles.statLabel}>{label}</Text></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: spacing.lg, paddingVertical: spacing.xl, gap: spacing.lg, paddingBottom: 96 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  title: { color: colors.text, fontSize: 30, fontWeight: "900" },
  badge: { color: colors.primary, borderWidth: 1, borderColor: colors.primary, borderRadius: radii.pill, paddingHorizontal: 10, paddingVertical: 6, overflow: "hidden", fontWeight: "900" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  stat: { width: "48%", padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  hot: { borderColor: colors.primary },
  statValue: { color: colors.text, fontSize: 28, fontWeight: "900" },
  statLabel: { color: colors.muted },
  section: { color: colors.text, fontSize: 18, fontWeight: "900" },
  emptyText: { color: colors.muted, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  decided: { color: colors.muted, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface },
  pendingItem: { gap: spacing.xs, padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  pendingName: { color: colors.text, fontWeight: "900" },
  pendingMeta: { color: colors.muted }
});
