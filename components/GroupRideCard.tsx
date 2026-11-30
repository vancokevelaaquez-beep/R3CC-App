import { Image, StyleSheet, Text, View } from "react-native";
import { RouteMap } from "@/components/RouteMap";
import { colors, radii, spacing } from "@/constants/theme";
import { GroupRide } from "@/lib/types";

export function GroupRideCard({ ride }: { ride: GroupRide }) {
  const date = new Date(ride.scheduled_at).toLocaleString();

  return (
    <View style={styles.card}>
      {ride.banner_url ? <Image source={{ uri: ride.banner_url }} style={styles.banner} /> : null}
      <View style={styles.heading}>
        <View style={styles.icon}><Text style={styles.iconText}>R</Text></View>
        <View style={styles.copy}>
        <Text style={styles.title}>{ride.title}</Text>
          <Text style={styles.meta}>{date} | {ride.rsvp_count ?? 0} going{ride.distance_km > 0 ? ` | ${ride.distance_km.toFixed(1)} km` : ""}</Text>
        </View>
      </View>
      {ride.route_coords && ride.route_coords.length > 1 ? <RouteMap coords={ride.route_coords} height={150} /> : null}
      <Text style={styles.location}>Start: {ride.meet_location}</Text>
      {ride.destination_location ? <Text style={styles.location}>Finish: {ride.destination_location}</Text> : null}
      {ride.description ? <Text style={styles.description}>{ride.description}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  banner: { width: "100%", aspectRatio: 16 / 7, borderRadius: radii.md, backgroundColor: colors.surfaceHigh },
  heading: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  icon: { width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  iconText: { color: colors.text, fontWeight: "900" },
  copy: { flex: 1 },
  title: { color: colors.text, fontWeight: "900" },
  meta: { marginTop: 4, color: colors.muted },
  location: { color: colors.muted, fontSize: 13 },
  description: { color: colors.text, lineHeight: 20 }
});
