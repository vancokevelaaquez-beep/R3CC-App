import { Link, router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { colors, radii, spacing, typography } from "@/constants/theme";

export default function ApplyScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [instagram, setInstagram] = useState("");
  const [rideFocus, setRideFocus] = useState("");
  const [error, setError] = useState("");

  function submit() {
    if (!name.trim() || !email.trim() || !rideFocus.trim()) {
      setError("Please complete your name, email, and riding goals.");
      return;
    }

    setError("");
    router.push("/pending");
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.container}>
      <Text style={styles.logo}>R3CC</Text>
      <Text style={styles.title}>Apply to Join</Text>
      <Text style={styles.subtitle}>Tell us about yourself and what you want from the club.</Text>

      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Full name"
        placeholderTextColor={colors.dim}
        style={styles.input}
        autoCapitalize="words"
      />

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="Email"
        placeholderTextColor={colors.dim}
        style={styles.input}
        autoCapitalize="none"
        keyboardType="email-address"
      />

      <TextInput
        value={instagram}
        onChangeText={setInstagram}
        placeholder="Instagram handle (optional)"
        placeholderTextColor={colors.dim}
        style={styles.input}
        autoCapitalize="none"
      />

      <TextInput
        value={rideFocus}
        onChangeText={setRideFocus}
        placeholder="What kind of rides are you looking for?"
        placeholderTextColor={colors.dim}
        style={[styles.input, styles.textArea]}
        multiline
        numberOfLines={5}
      />

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Pressable style={styles.primaryButton} onPress={submit}>
        <Text style={styles.primaryButtonText}>Submit application</Text>
      </Pressable>

      <Link href="/login" asChild>
        <Text style={styles.link}>Already a member? Sign in</Text>
      </Link>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { width: "100%", maxWidth: 480, alignSelf: "center", gap: spacing.md, paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xl },
  logo: { color: colors.text, fontSize: 32, fontWeight: "900", textAlign: "center" },
  title: { color: colors.text, fontSize: typography.title, fontWeight: "900", textAlign: "center" },
  subtitle: { color: colors.muted, textAlign: "center", marginBottom: spacing.sm },
  input: {
    minHeight: 54,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    color: colors.text,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border
  },
  textArea: {
    minHeight: 120,
    textAlignVertical: "top",
    paddingTop: spacing.md
  },
  primaryButton: { alignItems: "center", padding: spacing.md, borderRadius: radii.md, backgroundColor: colors.primary },
  primaryButtonText: { color: colors.text, fontWeight: "900" },
  error: { color: colors.warning, textAlign: "center" },
  link: { color: colors.muted, textAlign: "center", marginTop: spacing.sm }
});
