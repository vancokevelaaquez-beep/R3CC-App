import { LatLngPoint, RideRouteOption } from "@/lib/types";

const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

declare global {
  interface Window {
    google?: any;
  }
}

function loadDirectionsService(): Promise<any> {
  if (window.google?.maps?.DirectionsService) return Promise.resolve(window.google);
  if (!googleMapsApiKey) {
    return Promise.reject(new Error("Cycling route suggestions need EXPO_PUBLIC_GOOGLE_MAPS_API_KEY."));
  }

  const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]');
  if (existing) {
    return new Promise((resolve, reject) => {
      existing.addEventListener("load", () => window.google?.maps?.DirectionsService
        ? resolve(window.google)
        : reject(new Error("Google Maps directions are unavailable.")), { once: true });
      existing.addEventListener("error", () => reject(new Error("Unable to load Google Maps directions.")), { once: true });
    });
  }

  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMaps = "true";
    script.onload = () => window.google?.maps?.DirectionsService
      ? resolve(window.google)
      : reject(new Error("Google Maps directions are unavailable."));
    script.onerror = () => reject(new Error("Unable to load Google Maps directions."));
    document.head.appendChild(script);
  });
}

export async function getCyclingRouteOptions(start: LatLngPoint, destination: LatLngPoint): Promise<RideRouteOption[]> {
  const google = await loadDirectionsService();
  const service = new google.maps.DirectionsService();
  const result = await service.route({
    origin: { lat: start.latitude, lng: start.longitude },
    destination: { lat: destination.latitude, lng: destination.longitude },
    travelMode: google.maps.TravelMode.BICYCLING,
    provideRouteAlternatives: true
  });

  return (result.routes ?? []).map((route: any) => {
    const legs = route.legs ?? [];
    return {
      coords: (route.overview_path ?? []).map((point: any) => ({ latitude: point.lat(), longitude: point.lng() })),
      distance_km: legs.reduce((total: number, leg: any) => total + Number(leg.distance?.value ?? 0), 0) / 1000,
      duration_sec: legs.reduce((total: number, leg: any) => total + Number(leg.duration?.value ?? 0), 0)
    };
  }).filter((route: RideRouteOption) => route.coords.length > 1);
}
