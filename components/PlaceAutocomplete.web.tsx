import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radii, spacing } from "@/constants/theme";
import { PlaceSearchResult } from "@/lib/types";

type Props = {
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  onSelect: (place: PlaceSearchResult) => void;
};

const googleMapsApiKey = process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY ?? "";

declare global {
  interface Window {
    google?: any;
  }
}

function loadPlacesLibrary(): Promise<any> {
  if (window.google?.maps?.places) return Promise.resolve(window.google);
  if (window.google?.maps?.importLibrary) {
    return window.google.maps.importLibrary("places").then(() => window.google);
  }
  if (!googleMapsApiKey) return Promise.reject(new Error("Place search needs EXPO_PUBLIC_GOOGLE_MAPS_API_KEY."));

  const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="true"]');
  const scriptLoaded = existing
    ? new Promise<void>((resolve, reject) => {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Unable to load place search.")), { once: true });
      })
    : new Promise<void>((resolve, reject) => {
        const script = document.createElement("script");
        script.src = `https://maps.googleapis.com/maps/api/js?key=${googleMapsApiKey}&libraries=places`;
        script.async = true;
        script.defer = true;
        script.dataset.googleMaps = "true";
        script.onload = () => resolve();
        script.onerror = () => reject(new Error("Unable to load place search."));
        document.head.appendChild(script);
      });

  return scriptLoaded.then(async () => {
    const google = window.google;
    if (google?.maps?.places) return google;
    if (google?.maps?.importLibrary) {
      await google.maps.importLibrary("places");
      return google;
    }
    throw new Error("Google Places search is unavailable.");
  });
}

export function PlaceAutocomplete({ value, placeholder, onChangeText, onSelect }: Props) {
  const serviceRef = useRef<any>(null);
  const detailsRef = useRef<any>(null);
  const sessionTokenRef = useRef<any>(null);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    if (value.trim().length < 3 || value.trim() === selectedAddress) {
      setSuggestions([]);
      setError("");
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      setError("");
      try {
        const google = await loadPlacesLibrary();
        if (!active) return;
        serviceRef.current ??= new google.maps.places.AutocompleteService();
        sessionTokenRef.current ??= new google.maps.places.AutocompleteSessionToken();
        const predictions = await new Promise<any[]>((resolve, reject) => {
          serviceRef.current.getPlacePredictions({ input: value.trim(), sessionToken: sessionTokenRef.current }, (items: any[] | null, status: string) => {
            if (status === "OK") resolve(items ?? []);
            else if (status === "ZERO_RESULTS") resolve([]);
            else reject(new Error(`Place search failed (${status}).`));
          });
        });
        if (active) setSuggestions(predictions.slice(0, 5));
      } catch (searchError) {
        if (active) setError(searchError instanceof Error ? searchError.message : "Unable to search places.");
      } finally {
        if (active) setSearching(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [value, selectedAddress]);

  function selectPrediction(prediction: any) {
    const google = window.google;
    if (!google?.maps?.places) {
      setError("Google Places search is unavailable.");
      return;
    }
    detailsRef.current ??= new google.maps.places.PlacesService(document.createElement("div"));
    detailsRef.current.getDetails(
      { placeId: prediction.place_id, fields: ["place_id", "formatted_address", "geometry", "name"], sessionToken: sessionTokenRef.current },
      (place: any, status: string) => {
        if (status !== "OK" || !place?.geometry?.location) {
          setError("Unable to load the selected place.");
          return;
        }
        const address = place.formatted_address ?? place.name ?? prediction.description;
        const selected: PlaceSearchResult = {
          address,
          placeId: place.place_id,
          point: { latitude: place.geometry.location.lat(), longitude: place.geometry.location.lng() }
        };
        setSelectedAddress(address);
        setSuggestions([]);
        setError("");
        sessionTokenRef.current = null;
        onChangeText(address);
        onSelect(selected);
      }
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        value={value}
        onChangeText={(text) => { setSelectedAddress(""); onChangeText(text); }}
        placeholder={placeholder}
        placeholderTextColor={colors.dim}
        style={styles.input}
        autoCapitalize="words"
      />
      {searching ? <Text style={styles.status}>Searching places…</Text> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {suggestions.length ? (
        <View style={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <Pressable key={suggestion.place_id} style={styles.suggestion} onPress={() => selectPrediction(suggestion)}>
              <Text style={styles.suggestionTitle}>{suggestion.structured_formatting?.main_text ?? suggestion.description}</Text>
              <Text style={styles.suggestionMeta}>{suggestion.structured_formatting?.secondary_text ?? "Tap to pin this location"}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  input: { flex: 1, minHeight: 48, borderRadius: radii.sm, paddingHorizontal: spacing.md, color: colors.text, backgroundColor: colors.surfaceHigh, borderWidth: 1, borderColor: colors.border },
  status: { color: colors.muted, fontSize: 12, paddingHorizontal: spacing.xs },
  error: { color: colors.warning, fontSize: 12, paddingHorizontal: spacing.xs },
  suggestions: { overflow: "hidden", borderRadius: radii.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  suggestion: { gap: 3, padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  suggestionTitle: { color: colors.text, fontWeight: "800" },
  suggestionMeta: { color: colors.muted, fontSize: 12 }
});
