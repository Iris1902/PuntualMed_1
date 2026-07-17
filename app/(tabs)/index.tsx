import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useBottomTabBarHeight } from "@react-navigation/bottom-tabs";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";

import { apiConfig, palette } from "@/constants/puntualmed";
import { useAuth } from "@/contexts/auth";
import {
  confirmIntake,
  getCalendar,
  getProfile,
  todayIntakes,
  type CalendarDay,
  type Intake,
  type Profile,
} from "@/lib/api";

function greeting() {
  const h = new Date().getHours();
  if (h >= 6 && h < 12) return "Buenos dias";
  if (h >= 12 && h < 19) return "Buenas tardes";
  return "Buenas noches";
}

export default function HomeScreen() {
  const { session } = useAuth();
  const token = session?.access_token;
  const tabBarHeight = useBottomTabBarHeight();
  const checkedOnboarding = useRef(false);

  const [profile, setProfile] = useState<Profile | null>(null);
  const [intakes, setIntakes] = useState<Intake[]>([]);
  const [weekData, setWeekData] = useState<CalendarDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [apiError, setApiError] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const fetchData = useCallback(async (isRefresh = false) => {
    if (!token) {
      setLoading(false);
      return;
    }
    setApiError(false);
    let profileOk = false;
    try {
      const p = await getProfile(token).catch(() => null);
      if (p) {
        setProfile(p);
        profileOk = true;
      }
      const i = await todayIntakes(token).catch(() => [] as Intake[]);
      setIntakes(i);
      const c = await getCalendar(token, 7).catch(() => [] as CalendarDay[]);
      setWeekData(c);

      if (!profileOk) setApiError(true);

      if (!isRefresh && !checkedOnboarding.current) {
        checkedOnboarding.current = true;
        if (p && !p.full_name?.trim()) {
          router.replace("/onboarding");
        }
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  function onRefresh() {
    setRefreshing(true);
    fetchData(true);
  }

  async function handleConfirmIntake(intake: Intake) {
    if (intake.status !== "pending") return;
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      Alert.alert("Permiso requerido", "Necesitamos acceso a la camara para confirmar la toma.");
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (result.canceled || !result.assets?.[0]) return;

    setConfirming(true);
    try {
      await confirmIntake(token!, intake.id, result.assets[0].uri);
      Alert.alert("Toma registrada", `Has confirmado la toma de ${intake.medication_name ?? "tu medicamento"}.`);
      fetchData(true);
    } catch (error) {
      Alert.alert("Error", error instanceof Error ? error.message : "No se pudo confirmar la toma.");
    } finally {
      setConfirming(false);
    }
  }

  if (loading || !token) {
    return (
      <SafeAreaView style={[styles.safe, { justifyContent: "center", alignItems: "center" }]}>
        <ActivityIndicator size="large" color={palette.navy} />
      </SafeAreaView>
    );
  }

  if (apiError && !profile) {
    return (
      <SafeAreaView style={[styles.safe, { justifyContent: "center", alignItems: "center" }]}>
        <Ionicons name="cloud-offline" size={64} color={palette.gray} />
        <Text style={styles.errorTitle}>Sin conexion al servidor</Text>
        <Text style={styles.errorSubtitle}>
          No se puede conectar al servidor en {apiConfig.baseUrl}. Si usas un emulador o dispositivo fisico, cambia EXPO_PUBLIC_API_URL en el archivo .env por la IP de tu computadora.
        </Text>
        <Pressable style={styles.retryButton} onPress={() => { setLoading(true); fetchData(); }}>
          <Ionicons name="refresh" size={18} color={palette.white} />
          <Text style={styles.retryText}>Reintentar</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const displayName = profile?.full_name?.trim() || null;
  const pendingNext = intakes.find((i) => i.status === "pending") || intakes[0];
  const taken = intakes.filter((i) => i.status === "taken").length;
  const total = intakes.length;
  const adherence = total ? Math.round((taken / total) * 100) : 0;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarHeight + 20 }]}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.kicker}>{greeting()}</Text>
            <Text style={styles.title}>
              {displayName ? `Hola, ${displayName}` : "Cargando..."}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable style={styles.iconButton}>
              <Ionicons name="notifications" size={22} color={palette.slate} />
              <View style={styles.notificationDot} />
            </Pressable>
            <Pressable style={[styles.iconButton, styles.profileButton]} onPress={() => router.push("/profile")}>
              <Ionicons name="person" size={20} color={palette.white} />
            </Pressable>
          </View>
        </View>

        {pendingNext && (
          <View style={styles.hero}>
            <Text style={styles.heroLabel}>PROXIMA TOMA</Text>
            <Text style={styles.heroTitle}>{pendingNext.medication_name}</Text>
            <View style={styles.heroTimeRow}>
              <Ionicons name="time-outline" size={20} color="rgba(255,255,255,0.72)" />
              <Text style={styles.heroTime}>
                {new Date(pendingNext.scheduled_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
              </Text>
            </View>
            <Text style={styles.heroSubtitle}>Confirma la toma con una foto</Text>
            <View style={styles.heroRow}>
              <Text style={styles.heroCaption}>Plazo de gracia: 30 minutos</Text>
              <Pressable
                style={[styles.heroButton, confirming && { opacity: 0.6 }]}
                onPress={() => handleConfirmIntake(pendingNext)}
                disabled={confirming || pendingNext.status !== "pending"}
              >
                {confirming ? (
                  <ActivityIndicator color={palette.white} size="small" />
                ) : (
                  <>
                    <Ionicons name="camera" size={18} color={palette.white} />
                    <Text style={styles.heroButtonText}>Registrar</Text>
                  </>
                )}
              </Pressable>
            </View>
          </View>
        )}

        <Text style={styles.sectionTitle}>Hoy</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardsRow}
        >
          {intakes.length === 0 && (
            <View style={styles.intakeCard}>
              <Text style={styles.cardMeta}>No hay tomas programadas hoy</Text>
            </View>
          )}
          {intakes.map((intake) => (
            <View key={intake.id} style={styles.intakeCard}>
              <View style={styles.medIcon}>
                <Ionicons name="medical" size={18} color={palette.navy} />
              </View>
              <Text style={styles.cardTitle}>{intake.medication_name || "Medicamento"}</Text>
              <Text style={styles.cardMeta}>
                {new Date(intake.scheduled_at).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}
              </Text>
              <View style={[styles.pill, { backgroundColor: intake.status === "taken" ? "#ECFDF5" : "#FFF7ED" }]}>
                <Ionicons
                  name={intake.status === "taken" ? "checkmark-circle" : "time"}
                  size={13}
                  color={intake.status === "taken" ? "#047857" : "#92400E"}
                />
                <Text style={[styles.pillText, { color: intake.status === "taken" ? "#047857" : "#92400E" }]}>
                  {intake.status === "taken" ? "Tomado" : intake.status === "missed" ? "Omitido" : "Pendiente"}
                </Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <Text style={styles.sectionTitle}>Esta semana</Text>
        <View style={styles.weekCard}>
          <View style={styles.weekGrid}>
            {weekData.map((day) => {
              const today = new Date();
              const isToday = new Date(day.day).toDateString() === today.toDateString();
              return (
                <View key={day.day} style={[styles.dayCell, isToday && styles.dayCellActive]}>
                  <Text style={[styles.dayLabel, isToday && styles.dayTextActive]}>
                    {new Date(day.day).toLocaleDateString("es-ES", { weekday: "short" }).slice(0, 3)}
                  </Text>
                  <Text style={[styles.dayNumber, isToday && styles.dayTextActive]}>
                    {new Date(day.day).getDate()}
                  </Text>
                  <View style={styles.dots}>
                    {day.taken > 0 && <View style={[styles.dot, { backgroundColor: palette.mint }]} />}
                    {day.missed > 0 && <View style={[styles.dot, { backgroundColor: palette.red }]} />}
                    {day.symptoms > 0 && <View style={[styles.dot, { backgroundColor: palette.amberLight }]} />}
                  </View>
                </View>
              );
            })}
          </View>
          <View style={styles.legend}>
            <Text style={styles.legendText}>● Tomado</Text>
            <Text style={[styles.legendText, { color: palette.red }]}>● Omitido</Text>
            <Text style={[styles.legendText, { color: palette.amber }]}>● Sintoma</Text>
          </View>
        </View>

        <View style={styles.quickGrid}>
          <Pressable style={styles.quickCard} onPress={() => router.push("/(tabs)/sintomas")}>
            <Ionicons name="pulse" size={24} color={palette.mint} />
            <Text style={styles.quickTitle}>Registrar sintoma</Text>
          </Pressable>
          <Pressable style={styles.quickCard} onPress={() => router.push("/(tabs)/ia")}>
            <Ionicons name="sparkles" size={24} color={palette.sky} />
            <Text style={styles.quickTitle}>Consultar IA</Text>
          </Pressable>
        </View>

        <View style={styles.adherenceCard}>
          <View style={styles.adherenceHeader}>
            <Text style={styles.sectionTitleInline}>Adherencia semanal</Text>
            <Text style={styles.adherenceValue}>{adherence}%</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${adherence}%` }]} />
          </View>
          <Text style={styles.cardMeta}>
            {taken} de {total} tomas registradas hoy
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg },
  errorTitle: { color: palette.slate, fontSize: 20, fontWeight: "900", marginTop: 16 },
  errorSubtitle: { color: palette.gray, fontSize: 14, lineHeight: 20, marginTop: 8, textAlign: "center", paddingHorizontal: 40 },
  retryButton: {
    alignItems: "center",
    backgroundColor: palette.navy,
    borderRadius: 14,
    flexDirection: "row",
    gap: 8,
    marginTop: 24,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  retryText: { color: palette.white, fontSize: 15, fontWeight: "800" },
  content: { padding: 20, paddingBottom: 32, gap: 16 },
  header: { alignItems: "center", flexDirection: "row", justifyContent: "space-between" },
  kicker: { color: palette.gray, fontSize: 13 },
  title: { color: palette.slate, fontSize: 26, fontWeight: "800" },
  headerActions: { flexDirection: "row", gap: 10 },
  iconButton: {
    alignItems: "center",
    backgroundColor: palette.white,
    borderRadius: 18,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  profileButton: { backgroundColor: palette.navy },
  notificationDot: {
    backgroundColor: palette.red,
    borderRadius: 5,
    height: 9,
    position: "absolute",
    right: 9,
    top: 9,
    width: 9,
  },
  hero: { backgroundColor: palette.navy, borderRadius: 22, padding: 20 },
  heroLabel: { color: "rgba(255,255,255,0.72)", fontSize: 12, fontWeight: "800" },
  heroTitle: { color: palette.white, fontSize: 24, fontWeight: "800", marginTop: 6 },
  heroTimeRow: { alignItems: "center", flexDirection: "row", gap: 6, marginTop: 8 },
  heroTime: { color: palette.white, fontSize: 34, fontWeight: "900" },
  heroSubtitle: { color: "rgba(255,255,255,0.82)", fontSize: 15, marginTop: 6 },
  heroRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  heroCaption: { color: "rgba(255,255,255,0.72)", fontSize: 12 },
  heroButton: {
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.18)",
    borderColor: "rgba(255,255,255,0.34)",
    borderRadius: 16,
    borderWidth: 1,
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  heroButtonText: { color: palette.white, fontWeight: "800" },
  sectionTitle: { color: palette.slate, fontSize: 18, fontWeight: "800", marginTop: 4 },
  cardsRow: { gap: 12 },
  intakeCard: {
    backgroundColor: palette.white,
    borderRadius: 16,
    minWidth: 142,
    padding: 14,
  },
  medIcon: {
    alignItems: "center",
    backgroundColor: "#EFF6FF",
    borderRadius: 15,
    height: 32,
    justifyContent: "center",
    marginBottom: 10,
    width: 32,
  },
  cardTitle: { color: palette.slate, fontSize: 15, fontWeight: "800" },
  cardMeta: { color: palette.gray, fontSize: 12, marginTop: 4 },
  pill: {
    alignItems: "center",
    alignSelf: "flex-start",
    borderRadius: 999,
    flexDirection: "row",
    gap: 4,
    marginTop: 10,
    paddingHorizontal: 9,
    paddingVertical: 5,
  },
  pillText: { fontSize: 11, fontWeight: "800" },
  weekCard: { backgroundColor: palette.white, borderRadius: 18, padding: 14 },
  weekGrid: { flexDirection: "row", justifyContent: "space-between" },
  dayCell: {
    alignItems: "center",
    borderRadius: 14,
    minHeight: 78,
    paddingHorizontal: 7,
    paddingVertical: 9,
    width: "13.2%",
  },
  dayCellActive: { backgroundColor: palette.navy },
  dayLabel: { color: palette.gray, fontSize: 11, fontWeight: "700" },
  dayNumber: { color: palette.slate, fontSize: 17, fontWeight: "900", marginTop: 5 },
  dayTextActive: { color: palette.white },
  dots: { alignItems: "center", gap: 2, marginTop: 6 },
  dot: { borderRadius: 3, height: 6, width: 6 },
  legend: {
    borderTopColor: "#E5E7EB",
    borderTopWidth: 1,
    flexDirection: "row",
    gap: 14,
    justifyContent: "center",
    marginTop: 14,
    paddingTop: 12,
  },
  legendText: { color: palette.mint, fontSize: 12, fontWeight: "700" },
  quickGrid: { flexDirection: "row", gap: 12 },
  quickCard: {
    backgroundColor: palette.white,
    borderRadius: 18,
    flex: 1,
    gap: 10,
    padding: 16,
  },
  quickTitle: { color: palette.slate, fontSize: 15, fontWeight: "800" },
  adherenceCard: { backgroundColor: palette.white, borderRadius: 18, padding: 16 },
  adherenceHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sectionTitleInline: { color: palette.slate, fontSize: 16, fontWeight: "800" },
  adherenceValue: { color: palette.mint, fontSize: 18, fontWeight: "900" },
  progressTrack: {
    backgroundColor: "#E5E7EB",
    borderRadius: 999,
    height: 10,
    marginTop: 14,
    overflow: "hidden",
  },
  progressFill: { backgroundColor: palette.mint, height: 10 },
});
