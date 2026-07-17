import { router } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { palette } from "@/constants/puntualmed";
import { useAuth } from "@/contexts/auth";
import { createFamilyContact, getProfile, updateProfile } from "@/lib/api";

export default function OnboardingScreen() {
  const { session, signOut } = useAuth();
  const token = session?.access_token ?? "";

  const [step, setStep] = useState<"name" | "contact" | "done">("name");
  const [fullName, setFullName] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSaveName() {
    if (!fullName.trim()) {
      setError("Por favor ingresa tu nombre.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await updateProfile(token, { full_name: fullName.trim() });
      setStep("contact");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el nombre.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveContact() {
    if (!contactName.trim() || !contactPhone.trim()) {
      setError("Por favor ingresa el nombre y telefono del familiar.");
      return;
    }
    setError("");
    setSaving(true);
    try {
      await createFamilyContact(token, {
        display_name: contactName.trim(),
        phone_number: contactPhone.trim(),
      });
      setStep("done");
      setTimeout(() => router.replace("/"), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el contacto.");
    } finally {
      setSaving(false);
    }
  }

  function handleSkip() {
    router.replace("/");
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.brandMark}>
          <Image
            source={require("../assets/images/PuntualMed.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.brand}>PuntualMed</Text>

        {step === "name" && (
          <>
            <Text style={styles.title}>Bienvenido</Text>
            <Text style={styles.subtitle}>
              Antes de empezar, cuentanos como te llamas.
            </Text>
            <View style={styles.form}>
              <Text style={styles.label}>Tu nombre</Text>
              <TextInput
                autoCapitalize="words"
                onChangeText={setFullName}
                placeholder="Ej: Maria Garcia"
                placeholderTextColor={palette.grayLight}
                style={styles.input}
                value={fullName}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              <Pressable
                style={[styles.primaryButton, saving && styles.buttonDisabled]}
                onPress={handleSaveName}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={palette.white} />
                ) : (
                  <Text style={styles.primaryText}>Continuar</Text>
                )}
              </Pressable>
              <Pressable onPress={handleSkip} style={styles.linkPress}>
                <Text style={styles.link}>Omitir por ahora</Text>
              </Pressable>
            </View>
          </>
        )}

        {step === "contact" && (
          <>
            <Text style={styles.title}>Contacto de emergencia</Text>
            <Text style={styles.subtitle}>
              Registra un familiar para alertarlo si olvidas tomar tu medicamento.
            </Text>
            <View style={styles.form}>
              <Text style={styles.label}>Nombre del familiar</Text>
              <TextInput
                autoCapitalize="words"
                onChangeText={setContactName}
                placeholder="Ej: Juan Garcia"
                placeholderTextColor={palette.grayLight}
                style={styles.input}
                value={contactName}
              />
              <Text style={styles.label}>Numero de telefono</Text>
              <TextInput
                keyboardType="phone-pad"
                onChangeText={setContactPhone}
                placeholder="Ej: +52 5512345678"
                placeholderTextColor={palette.grayLight}
                style={styles.input}
                value={contactPhone}
              />
              {error ? <Text style={styles.errorText}>{error}</Text> : null}
              <Pressable
                style={[styles.primaryButton, saving && styles.buttonDisabled]}
                onPress={handleSaveContact}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color={palette.white} />
                ) : (
                  <Text style={styles.primaryText}>Guardar y continuar</Text>
                )}
              </Pressable>
              <Pressable onPress={handleSkip} style={styles.linkPress}>
                <Text style={styles.link}>Omitir por ahora</Text>
              </Pressable>
            </View>
          </>
        )}

        {step === "done" && (
          <View style={styles.doneContainer}>
            <Text style={styles.doneIcon}>✓</Text>
            <Text style={styles.title}>Todo listo</Text>
            <Text style={styles.subtitle}>Bienvenido a PuntualMed</Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg },
  content: { flexGrow: 1, justifyContent: "center", padding: 24 },
  brandMark: {
    alignItems: "center",
    alignSelf: "center",
    borderRadius: 24,
    height: 72,
    justifyContent: "center",
    marginBottom: 18,
    width: 72,
  },
  brand: { color: palette.slate, fontSize: 34, fontWeight: "900", textAlign: "center" },
  title: { color: palette.slate, fontSize: 24, fontWeight: "900", marginTop: 20, textAlign: "center" },
  subtitle: { color: palette.gray, fontSize: 15, lineHeight: 21, marginTop: 8, textAlign: "center" },
  form: { backgroundColor: palette.white, borderRadius: 22, gap: 10, marginTop: 28, padding: 18 },
  label: { color: palette.slate, fontSize: 13, fontWeight: "800", marginTop: 4 },
  input: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E5E7EB",
    borderRadius: 14,
    borderWidth: 1,
    color: palette.slate,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  errorText: { color: palette.red, fontSize: 12, fontWeight: "700", marginTop: -4 },
  primaryButton: {
    alignItems: "center",
    backgroundColor: palette.navy,
    borderRadius: 15,
    marginTop: 10,
    paddingVertical: 14,
  },
  buttonDisabled: { opacity: 0.6 },
  primaryText: { color: palette.white, fontSize: 15, fontWeight: "900" },
  logo: { height: 100, width: 100 },
  linkPress: { marginTop: 12, alignItems: "center" },
  link: { color: palette.sky, fontSize: 14, fontWeight: "600" },
  doneContainer: { alignItems: "center", marginTop: 40 },
  doneIcon: {
    backgroundColor: palette.mint,
    borderRadius: 50,
    color: palette.white,
    fontSize: 36,
    fontWeight: "900",
    height: 80,
    lineHeight: 80,
    marginBottom: 16,
    overflow: "hidden",
    textAlign: "center",
    width: 80,
  },
});
