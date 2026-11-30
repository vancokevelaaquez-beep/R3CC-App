import { useEffect, useState } from "react";
import * as Location from "expo-location";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radii, spacing } from "@/constants/theme";
import { PlaceSearchResult } from "@/lib/types";

type Props = {
  value: string;
  placeholder: string;
  onChangeText: (value: string) => void;
  onSelect: (place: PlaceSearchResult) => void;
};

export function PlaceAutocomplete({ value, placeholder, onChangeText, onSelect }: Props) {
  const [suggestions, setSuggestions] = useState<PlaceSearchResult[]>([]);
  const [selectedAddress, setSelectedAddress] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  useEffect(() => {
    const query = value.trim();
    if (query.length < 3 || query === selectedAddress) {
      setSuggestions([]);
      setSearchError("");
      return;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError("");
      try {
        const results = await Location.geocodeAsync(query);
        if (!active) return;
        const suggestions = await Promise.all(results.slice(0, 4).map(async (result) => {
          let address = query;
          try {
            const [detail] = await Location.reverseGeocodeAsync({
              latitude: result.latitude,
              longitude: result.longitude
            });
            const parts = [detail?.name, detail?.street, detail?.district, detail?.city, detail?.region, detail?.country]
              .filter((part): part is string => Boolean(part));
            if (parts.length) address = [...new Set(parts)].join(", ");
          } catch {
            address = query;
          }
          return {
            address,
            point: { latitude: result.latitude, longitude: result.longitude }
          };
        }));
        const uniqueSuggestions = [...new Map(suggestions.map((suggestion) => [`${suggestion.point.latitude},${suggestion.point.longitude}`, suggestion])).values()];
        setSuggestions(uniqueSuggestions);
        if (!uniqueSuggestions.length) setSearchError("No matching places found.");
      } catch (error) {
        if (active) {
          setSuggestions([]);
          setSearchError(error instanceof Error ? error.message : "Unable to search locations.");
        }
      } finally {
        if (active) setSearching(false);
      }
    }, 450);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [value, selectedAddress]);

  function chooseSuggestion(suggestion: PlaceSearchResult) {
    setSelectedAddress(suggestion.address);
    setSuggestions([]);
    onChangeText(suggestion.address);
    onSelect(suggestion);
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
      {searching ? <Text style={styles.status}>Searching locations…</Text> : null}
      {searchError ? <Text style={styles.error}>{searchError}</Text> : null}
      {suggestions.length ? (
        <View style={styles.suggestions}>
          {suggestions.map((suggestion, index) => (
            <Pressable key={`${suggestion.address}-${suggestion.point.latitude}-${index}`} style={styles.suggestion} onPress={() => chooseSuggestion(suggestion)}>
              <Text style={styles.suggestionTitle}>{suggestion.address}</Text>
              <Text style={styles.suggestionMeta}>Tap to pin this location</Text>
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
