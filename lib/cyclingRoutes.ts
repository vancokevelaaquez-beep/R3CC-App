import Constants from "expo-constants";
import { LatLngPoint, RideRouteOption } from "@/lib/types";

const expoConfig = Constants.expoConfig;
const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY
  ?? expoConfig?.android?.config?.googleMaps?.apiKey
  ?? expoConfig?.ios?.config?.googleMapsApiKey
  ?? "";

export async function getCyclingRouteOptions(start: LatLngPoint, destination: LatLngPoint): Promise<RideRouteOption[]> {
  if (!googleMapsApiKey) {
    throw new Error("Cycling route suggestions need EXPO_PUBLIC_GOOGLE_MAPS_API_KEY.");
  }

  const params = new URLSearchParams({
    origin: `${start.latitude},${start.longitude}`,
    destination: `${destination.latitude},${destination.longitude}`,
    mode: "bicycling",
    alternatives: "true",
    key: googleMapsApiKey
  });
  const response = await fetch(`https://maps.googleapis.com/maps/api/directions/json?${params.toString()}`);
  if (!response.ok) throw new Error("Unable to load cycling route suggestions.");

  const result = await response.json();
  if (result.status !== "OK" || !Array.isArray(result.routes) || !result.routes.length) {
    throw new Error(result.error_message ?? "No cycling routes were found for those locations.");
  }

  return result.routes.map((route: any) => {
    const legs = route.legs ?? [];
    return {
      coords: decodePolyline(route.overview_polyline?.points ?? ""),
      distance_km: legs.reduce((total: number, leg: any) => total + Number(leg.distance?.value ?? 0), 0) / 1000,
      duration_sec: legs.reduce((total: number, leg: any) => total + Number(leg.duration?.value ?? 0), 0)
    };
  }).filter((route: RideRouteOption) => route.coords.length > 1);
}

function decodePolyline(encoded: string): LatLngPoint[] {
  const points: LatLngPoint[] = [];
  let index = 0;
  let latitude = 0;
  let longitude = 0;

  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    latitude += result & 1 ? ~(result >> 1) : result >> 1;

    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20 && index < encoded.length);
    longitude += result & 1 ? ~(result >> 1) : result >> 1;

    points.push({ latitude: latitude / 1e5, longitude: longitude / 1e5 });
  }

  return points;
}
