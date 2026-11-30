import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";
import { colors, spacing } from "@/constants/theme";
import { LatLngPoint } from "@/lib/types";

type Props = {
  coords: LatLngPoint[];
  onChange: (coords: LatLngPoint[]) => void;
};

const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

declare global {
  interface Window {
    google?: any;
  }
}

function loadGoogleMaps(): Promise<any> {
  if (window.google?.maps) return Promise.resolve(window.google);

  const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]');
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(window.google), { once: true });
      existing.addEventListener("error", reject, { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMaps = "true";
    script.onload = () => window.google?.maps ? resolve(window.google) : reject(new Error("Google Maps failed to load."));
    script.onerror = () => reject(new Error("Unable to load Google Maps."));
    document.head.appendChild(script);
  });
}

export function RoutePointPicker({ coords, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const polylineRef = useRef<any>(null);
  const onChangeRef = useRef(onChange);
  const coordsRef = useRef(coords);
  const [unavailable, setUnavailable] = useState(false);
  const [startLatitude, setStartLatitude] = useState("");
  const [startLongitude, setStartLongitude] = useState("");
  const [destinationLatitude, setDestinationLatitude] = useState("");
  const [destinationLongitude, setDestinationLongitude] = useState("");
  onChangeRef.current = onChange;
  coordsRef.current = coords;

  useEffect(() => {
    let active = true;
    if (!googleMapsApiKey) {
      setUnavailable(true);
      return;
    }

    loadGoogleMaps().then((google) => {
      if (!active || !containerRef.current) return;
      const firstPoint = coords[0];
      const center = firstPoint
        ? { lat: firstPoint.latitude, lng: firstPoint.longitude }
        : { lat: 10.3157, lng: 123.8854 };
      const map = new google.maps.Map(containerRef.current, { center, zoom: 12, mapTypeControl: false });
      mapRef.current = map;
      map.addListener("click", (event: any) => {
        if (typeof event.latLng?.lat !== "function" || typeof event.latLng?.lng !== "function") return;
        const point = { latitude: event.latLng.lat(), longitude: event.latLng.lng() };
        const currentCoords = coordsRef.current;
        onChangeRef.current(currentCoords.length >= 2 ? [point] : [...currentCoords, point]);
      });
      renderRoutePoints(map, coordsRef.current, markersRef, polylineRef);
    }).catch((error) => {
      console.error("Unable to load route picker map:", error);
      if (active) setUnavailable(true);
    });

    return () => {
      active = false;
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      polylineRef.current?.setMap(null);
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (map) renderRoutePoints(map, coords, markersRef, polylineRef);
  }, [coords]);

  function updateCoordinates(values: [string, string, string, string]) {
    const start = parsePoint(values[0], values[1]);
    const destination = parsePoint(values[2], values[3]);
    onChange(start && destination ? [start, destination] : start ? [start] : []);
  }

  return (
    <View style={styles.container}>
      {unavailable ? (
        <View style={styles.fallback}>
          <Text style={styles.hint}>Map unavailable. Enter the start and destination coordinates manually.</Text>
          <Text style={styles.fieldLabel}>Starting point coordinates</Text>
          <View style={styles.coordinateRow}>
            <TextInput value={startLatitude} onChangeText={(value) => { setStartLatitude(value); updateCoordinates([value, startLongitude, destinationLatitude, destinationLongitude]); }} placeholder="Latitude" placeholderTextColor={colors.dim} keyboardType="decimal-pad" style={styles.coordinateInput} />
            <TextInput value={startLongitude} onChangeText={(value) => { setStartLongitude(value); updateCoordinates([startLatitude, value, destinationLatitude, destinationLongitude]); }} placeholder="Longitude" placeholderTextColor={colors.dim} keyboardType="decimal-pad" style={styles.coordinateInput} />
          </View>
          <Text style={styles.fieldLabel}>Destination coordinates</Text>
          <View style={styles.coordinateRow}>
            <TextInput value={destinationLatitude} onChangeText={(value) => { setDestinationLatitude(value); updateCoordinates([startLatitude, startLongitude, value, destinationLongitude]); }} placeholder="Latitude" placeholderTextColor={colors.dim} keyboardType="decimal-pad" style={styles.coordinateInput} />
            <TextInput value={destinationLongitude} onChangeText={(value) => { setDestinationLongitude(value); updateCoordinates([startLatitude, startLongitude, destinationLatitude, value]); }} placeholder="Longitude" placeholderTextColor={colors.dim} keyboardType="decimal-pad" style={styles.coordinateInput} />
          </View>
        </View>
      ) : (
        <View ref={containerRef as any} style={styles.map} />
      )}
      <Text style={styles.hint}>
        {unavailable
          ? "The route will connect the start and destination coordinates."
          : coords.length === 0
            ? "Tap the map to pin the starting point."
            : coords.length === 1
              ? "Tap again to pin the destination."
              : "Tap again to start a new route."}
      </Text>
    </View>
  );
}

function parsePoint(latitude: string, longitude: string): LatLngPoint | null {
  if (!latitude.trim() || !longitude.trim()) return null;
  const parsedLatitude = Number(latitude);
  const parsedLongitude = Number(longitude);
  if (!Number.isFinite(parsedLatitude) || !Number.isFinite(parsedLongitude)) return null;
  if (parsedLatitude < -90 || parsedLatitude > 90 || parsedLongitude < -180 || parsedLongitude > 180) return null;
  return { latitude: parsedLatitude, longitude: parsedLongitude };
}

function renderRoutePoints(
  map: any,
  coords: LatLngPoint[],
  markersRef: { current: any[] },
  polylineRef: { current: any }
) {
  const google = window.google;
  if (!google?.maps) return;

  markersRef.current.forEach((marker) => marker.setMap(null));
  const endpoints = coords.length > 1 ? [coords[0], coords[coords.length - 1]] : coords;
  markersRef.current = endpoints.map((point, index) => new google.maps.Marker({
    position: { lat: point.latitude, lng: point.longitude },
    map,
    title: index === 0 ? "Start" : "Destination",
    label: index === 0 ? "S" : "D"
  }));
  polylineRef.current?.setMap(null);
  polylineRef.current = coords.length > 1
    ? new google.maps.Polyline({
        path: coords.map((point) => ({ lat: point.latitude, lng: point.longitude })),
        strokeColor: colors.primary,
        strokeWeight: 4,
        map
      })
    : null;

  if (coords.length) {
    const bounds = new google.maps.LatLngBounds();
    coords.forEach((point) => bounds.extend({ lat: point.latitude, lng: point.longitude }));
    map.fitBounds(bounds, 32);
  }
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs, overflow: "hidden", borderRadius: 12 },
  map: { width: "100%", height: 220, backgroundColor: colors.surfaceHigh },
  fallback: { gap: spacing.sm, padding: spacing.md, backgroundColor: colors.surfaceHigh },
  hint: { color: colors.muted, fontSize: 12, paddingHorizontal: spacing.xs, textAlign: "center" },
  fieldLabel: { color: colors.muted, fontSize: 12, fontWeight: "800" },
  coordinateRow: { flexDirection: "row", gap: spacing.sm },
  coordinateInput: { flex: 1, minWidth: 0, minHeight: 44, paddingHorizontal: spacing.sm, borderRadius: 8, color: colors.text, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }
});
