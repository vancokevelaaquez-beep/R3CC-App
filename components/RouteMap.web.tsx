import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";
import { darkMapStyle } from "@/lib/mapStyle";
import { LatLngPoint } from "@/lib/types";

type Props = {
  coords: LatLngPoint[];
  dashed?: boolean;
  showMarkers?: boolean;
  height?: number;
};

const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";
const googleMapsScriptUrl = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places`;

declare global {
  interface Window {
    google?: any;
  }
}

function loadGoogleMaps(): Promise<any> {
  if (window.google?.maps) {
    return Promise.resolve(window.google);
  }

  const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]');
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => resolve(window.google), { once: true });
      existing.addEventListener("error", reject, { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = googleMapsScriptUrl;
    script.async = true;
    script.defer = true;
    script.dataset.googleMaps = "true";
    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google);
      } else {
        reject(new Error("Google Maps failed to load."));
      }
    };
    script.onerror = () => reject(new Error("Unable to load Google Maps."));
    document.head.appendChild(script);
  });
}

export function RouteMap({ coords, dashed, showMarkers = true, height = 220 }: Props) {
  const containerRef = useRef<any>(null);
  const mapRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  const polylineRef = useRef<any>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;

    async function initializeMap() {
      if (!googleMapsApiKey) {
        setUnavailable(true);
        return;
      }

      try {
        const google = await loadGoogleMaps();
        if (!active || !containerRef.current || !google?.maps) return;

        const points = coords.length ? coords : [{ latitude: 10.3157, longitude: 123.8854 }];
        const first = points[0];
        const path = points.map(({ latitude, longitude }) => ({ lat: latitude, lng: longitude }));

        const map = new google.maps.Map(containerRef.current, {
          center: path[0],
          zoom: coords.length > 1 ? 12 : 13,
          mapTypeId: "roadmap",
          styles: darkMapStyle
        });

        const polyline = new google.maps.Polyline({
          path,
          strokeColor: colors.primary,
          strokeOpacity: 1,
          strokeWeight: 4,
          map,
          icons: dashed
            ? [
                {
                  icon: {
                    path: "M 0,-1 0,1",
                    strokeOpacity: 1,
                    scale: 4
                  },
                  offset: "0",
                  repeat: "10px"
                }
              ]
            : undefined
        });

        markersRef.current.forEach((marker) => marker.setMap(null));
        markersRef.current = [];

        if (showMarkers) {
          markersRef.current.push(
            new google.maps.Marker({
              position: path[0],
              map,
              title: "Route start"
            })
          );

          if (path.length > 1) {
            markersRef.current.push(
              new google.maps.Marker({
                position: path[path.length - 1],
                map,
                title: "Route finish"
              })
            );
          }
        }

        if (path.length > 1) {
          const bounds = new google.maps.LatLngBounds();
          path.forEach((point) => bounds.extend(point));
          map.fitBounds(bounds, 24);
        }

        mapRef.current = map;
        polylineRef.current = polyline;
      } catch (error) {
        console.error(error);
        if (active) setUnavailable(true);
      }
    }

    initializeMap();

    return () => {
      active = false;
      markersRef.current.forEach((marker) => marker.setMap(null));
      markersRef.current = [];
      polylineRef.current?.setMap(null);
      mapRef.current = null;
    };
  }, [coords, dashed, showMarkers]);

  if (unavailable) {
    return (
      <View style={[styles.fallback, { height }]}> 
        <Text style={styles.fallbackText}>Map preview is unavailable.</Text>
      </View>
    );
  }

  return <View ref={containerRef} style={[styles.map, { height }]} />;
}

const styles = StyleSheet.create({
  map: {
    width: "100%",
    overflow: "hidden",
    backgroundColor: colors.surfaceHigh
  },
  fallback: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surfaceHigh,
    paddingHorizontal: 16
  },
  fallbackText: {
    color: colors.muted,
    textAlign: "center"
  }
});
