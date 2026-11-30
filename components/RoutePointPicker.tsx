import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from "react-native-maps";
import { StyleSheet, Text, View } from "react-native";
import { colors, spacing } from "@/constants/theme";
import { LatLngPoint } from "@/lib/types";

type Props = {
  coords: LatLngPoint[];
  onChange: (coords: LatLngPoint[]) => void;
};

const defaultRegion = {
  latitude: 10.3157,
  longitude: 123.8854,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08
};

export function RoutePointPicker({ coords, onChange }: Props) {
  function addPoint(latitude: number, longitude: number) {
    const point = { latitude, longitude };
    onChange(coords.length >= 2 ? [point] : [...coords, point]);
  }

  return (
    <View style={styles.container}>
      <MapView
        provider={PROVIDER_GOOGLE}
        style={styles.map}
        initialRegion={coords[0]
          ? { ...coords[0], latitudeDelta: 0.08, longitudeDelta: 0.08 }
          : defaultRegion}
        onPress={({ nativeEvent }) => addPoint(nativeEvent.coordinate.latitude, nativeEvent.coordinate.longitude)}
      >
        {coords.length > 1 ? <Polyline coordinates={coords} strokeColor={colors.primary} strokeWidth={4} /> : null}
        {[coords[0], coords.length > 1 ? coords[coords.length - 1] : undefined].filter((point): point is LatLngPoint => Boolean(point)).map((point, index) => (
          <Marker
            key={`${point.latitude}-${point.longitude}-${index}`}
            coordinate={point}
            pinColor={index === 0 ? colors.success : colors.primary}
            title={index === 0 ? "Start" : "Destination"}
          />
        ))}
      </MapView>
      <Text style={styles.hint}>
        {coords.length === 0
          ? "Tap the map to pin the starting point."
          : coords.length === 1
            ? "Tap again to pin the destination."
            : "Tap again to start a new route."}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs, overflow: "hidden", borderRadius: 12 },
  map: { width: "100%", height: 220 },
  hint: { color: colors.muted, fontSize: 12, paddingHorizontal: spacing.xs }
});
