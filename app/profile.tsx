import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { palette } from "@/constants/puntualmed";
import { useAuth } from "@/contexts/auth";
import {
  createFamilyContact,
  deleteFamilyContact,
  getProfile,
  listFamilyContacts,
  updateFamilyContact,
  updateProfile,
  type FamilyContact,
  type Profile,
} from "@/lib/api";
import { changePassword } from "@/lib/supabase-auth";

const ALERT_TIMES = [5, 10, 15, 30, 60];

export default function ProfileScreen() {
  const { session, signOut } = useAuth();
  const token = session?.access_token ?? "";

  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [fullName, setFullName] = useState("");
  const [remindersEnabled, setRemindersEnabled] = useState(true);
  const [vibrationEnabled, setVibrationEnabled] = useState(true);
  const [alertFamilyMinutes, setAlertFamilyMinutes] = useState(10);
  const [hasChanges, setHasChanges] = useState(false);

  const fetchProfile = useCallback(async () => {
    if (!token) return;
    try {
      const p = await getProfile(token);
      setProfile(p);
      setFullName(p.full_name ?? "");
      setRemindersEnabled(p.reminders_enabled);
      setVibrationEnabled(p.vibration_enabled);
      setAlertFamilyMinutes(p.alert_family_minutes);
    } catch {
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const fetchContacts = useCallback(async () => {
    if (!token) return;
    setContactsLoading(true);
    try {
      const data = await listFamilyContacts(token);
      setContacts(data);
    } catch {
    } finally {
      setContactsLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchContacts();
  }, [fetchContacts]);

  function openNewContact() {
    setEditingContact(null);
    setContactName("");
    setContactPhone("");
    setShowContactModal(true);
  }

  function openEditContact(contact: FamilyContact) {
    setEditingContact(contact);
    setContactName(contact.display_name ?? "");
    setContactPhone(contact.phone_number ?? "");
    setShowContactModal(true);
  }

  async function handleSaveContact() {
    if (!contactName.trim()) {
      Alert.alert("Error", "El nombre del familiar es obligatorio.");
      return;
    }
    setSavingContact(true);
    try {
      if (editingContact) {
        await updateFamilyContact(token, editingContact.id, {
          display_name: contactName.trim(),
          phone_number: contactPhone.trim() || null,
        });
      } else {
        await createFamilyContact(token, {
          display_name: contactName.trim(),
          phone_number: contactPhone.trim() || null,
        });
      }
      setShowContactModal(false);
      fetchContacts();
    } catch (error) {
      Alert.alert("Error", error instanceof Error ? error.message : "No se pudo guardar el contacto.");
    } finally {
      setSavingContact(false);
    }
  }

  function handleDeleteContact(contact: FamilyContact) {
    Alert.alert("Eliminar contacto", `¿Eliminar a ${contact.display_name || "este familiar"}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteFamilyContact(token, contact.id);
            fetchContacts();
          } catch {
            Alert.alert("Error", "No se pudo eliminar el contacto.");
          }
        },
      },
    ]);
  }

  function markChanged() {
    setHasChanges(true);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const updated = await updateProfile(token, {
        full_name: fullName.trim() || null,
        reminders_enabled: remindersEnabled,
        vibration_enabled: vibrationEnabled,
        alert_family_minutes: alertFamilyMinutes,
      });
      setProfile(updated);
      setHasChanges(false);
      Alert.alert("Guardado", "Cambios guardados correctamente.");
    } catch {
      Alert.alert("Error", "No se pudieron guardar los cambios.");
    } finally {
      setSaving(false);
    }
  }

  const [showChangePassword, setShowChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);

  const [contacts, setContacts] = useState<FamilyContact[]>([]);
  const [contactsLoading, setContactsLoading] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [editingContact, setEditingContact] = useState<FamilyContact | null>(null);
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [savingContact, setSavingContact] = useState(false);

  async function handleChangePassword() {
    if (!newPassword || newPassword.length < 8) {
      Alert.alert("Error", "La contrasena debe tener al menos 8 caracteres.");
      return;
    }
    if (newPassword !== confirmPassword) {
      Alert.alert("Error", "Las contrasenas no coinciden.");
      return;
    }
    setChangingPassword(true);
    try {
      await changePassword(token, newPassword);
      Alert.alert("Exito", "Contrasena cambiada correctamente.");
      setShowChangePassword(false);
      setNewPassword("");
      setConfirmPassword("");
    } catch (error) {
      Alert.alert(
        "Error",
        error instanceof Error
          ? error.message
          : "No se pudo cambiar la contrasena.",
      );
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleLogout() {
    signOut();
    router.replace("/login");
  }

  if (loading || !token) {
    return (
      <SafeAreaView
        style={[
          styles.safe,
          { justifyContent: "center", alignItems: "center" },
        ]}
      >
        <ActivityIndicator size="large" color={palette.navy} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color={palette.slate} />
        </Pressable>
        <Text style={styles.headerTitle}>Perfil</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.avatarSection}>
          <View style={styles.avatar}>
            <Ionicons name="person" size={40} color={palette.white} />
          </View>
          <Text style={styles.email}>{session?.user?.email ?? ""}</Text>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Informacion personal</Text>

          <Text style={styles.label}>Nombre</Text>
          <TextInput
            autoCapitalize="words"
            onChangeText={(t) => {
              setFullName(t);
              markChanged();
            }}
            placeholder="Tu nombre"
            placeholderTextColor={palette.grayLight}
            style={styles.input}
            value={fullName}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Notificaciones</Text>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="notifications" size={20} color={palette.navy} />
              <Text style={styles.settingLabel}>
                Recordatorios de medicamentos
              </Text>
            </View>
            <Switch
              value={remindersEnabled}
              onValueChange={(v) => {
                setRemindersEnabled(v);
                markChanged();
              }}
              trackColor={{ false: "#D1D5DB", true: palette.mint }}
              thumbColor={palette.white}
            />
          </View>

          <View style={styles.settingRow}>
            <View style={styles.settingInfo}>
              <Ionicons name="phone-portrait" size={20} color={palette.navy} />
              <Text style={styles.settingLabel}>Vibracion en alertas</Text>
            </View>
            <Switch
              value={vibrationEnabled}
              onValueChange={(v) => {
                setVibrationEnabled(v);
                markChanged();
              }}
              trackColor={{ false: "#D1D5DB", true: palette.mint }}
              thumbColor={palette.white}
            />
          </View>

          <Text style={styles.label}>Tiempo antes de alertar al familiar</Text>
          <View style={styles.timeOptions}>
            {ALERT_TIMES.map((t) => (
              <Pressable
                key={t}
                style={[
                  styles.timeOption,
                  alertFamilyMinutes === t && styles.timeOptionActive,
                ]}
                onPress={() => {
                  setAlertFamilyMinutes(t);
                  markChanged();
                }}
              >
                <Text
                  style={[
                    styles.timeOptionText,
                    alertFamilyMinutes === t && styles.timeOptionTextActive,
                  ]}
                >
                  {t} min
                </Text>
              </Pressable>
            ))}
          </View>

          {hasChanges && (
            <Pressable
              style={[styles.saveButton, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color={palette.white} size="small" />
              ) : (
                <Text style={styles.saveText}>Guardar cambios</Text>
              )}
            </Pressable>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Seguridad</Text>

          {showChangePassword ? (
            <View>
              <Text style={styles.label}>Nueva contrasena</Text>
              <TextInput
                onChangeText={setNewPassword}
                placeholder="Minimo 8 caracteres"
                placeholderTextColor={palette.grayLight}
                secureTextEntry
                style={styles.input}
                value={newPassword}
              />
              <Text style={styles.label}>Confirmar contrasena</Text>
              <TextInput
                onChangeText={setConfirmPassword}
                placeholder="Repite la contrasena"
                placeholderTextColor={palette.grayLight}
                secureTextEntry
                style={styles.input}
                value={confirmPassword}
              />
              <View style={styles.passwordButtons}>
                <Pressable
                  style={[styles.cancelButton]}
                  onPress={() => {
                    setShowChangePassword(false);
                    setNewPassword("");
                    setConfirmPassword("");
                  }}
                >
                  <Text style={styles.cancelText}>Cancelar</Text>
                </Pressable>
                <Pressable
                  style={[
                    styles.saveButton,
                    changingPassword && { opacity: 0.6 },
                  ]}
                  onPress={handleChangePassword}
                  disabled={changingPassword}
                >
                  {changingPassword ? (
                    <ActivityIndicator color={palette.white} size="small" />
                  ) : (
                    <Text style={styles.saveText}>Cambiar</Text>
                  )}
                </Pressable>
              </View>
            </View>
          ) : (
            <Pressable
              style={styles.optionRow}
              onPress={() => setShowChangePassword(true)}
            >
              <View style={styles.settingInfo}>
                <Ionicons name="lock-closed" size={20} color={palette.navy} />
                <Text style={styles.settingLabel}>Cambiar contrasena</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={palette.gray} />
            </Pressable>
          )}
        </View>

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Contactos de emergencia</Text>
            <Pressable onPress={openNewContact} style={styles.addContactBtn}>
              <Ionicons name="add" size={20} color={palette.white} />
            </Pressable>
          </View>
          {contactsLoading ? (
            <ActivityIndicator color={palette.navy} style={{ marginVertical: 12 }} />
          ) : contacts.length === 0 ? (
            <Text style={styles.emptyContactsText}>
              No hay contactos registrados. Agrega un familiar para alertarlo si olvidas tu medicamento.
            </Text>
          ) : (
            contacts.map((contact) => (
              <View key={contact.id} style={styles.contactRow}>
                <View style={styles.contactInfo}>
                  <Ionicons name="person-circle" size={32} color={palette.navy} />
                  <View>
                    <Text style={styles.contactName}>{contact.display_name || "Sin nombre"}</Text>
                    {contact.phone_number ? (
                      <Text style={styles.contactPhone}>{contact.phone_number}</Text>
                    ) : null}
                  </View>
                </View>
                <View style={styles.contactActions}>
                  <Pressable onPress={() => openEditContact(contact)} style={styles.contactActionBtn}>
                    <Ionicons name="pencil" size={18} color={palette.navy} />
                  </Pressable>
                  <Pressable onPress={() => handleDeleteContact(contact)} style={styles.contactActionBtn}>
                    <Ionicons name="trash-outline" size={18} color={palette.red} />
                  </Pressable>
                </View>
              </View>
            ))
          )}
        </View>

        <Pressable style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out" size={20} color={palette.red} />
          <Text style={styles.logoutText}>Cerrar sesion</Text>
        </Pressable>
      </ScrollView>
      <Modal visible={showContactModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <ScrollView style={styles.modalContent} keyboardShouldPersistTaps="handled">
            <Text style={styles.modalTitle}>
              {editingContact ? "Editar contacto" : "Nuevo contacto"}
            </Text>

            <Text style={styles.label}>Nombre del familiar</Text>
            <TextInput
              autoCapitalize="words"
              style={styles.input}
              placeholder="Ej: Juan Garcia"
              placeholderTextColor={palette.grayLight}
              value={contactName}
              onChangeText={setContactName}
            />

            <Text style={styles.label}>Numero de telefono</Text>
            <TextInput
              keyboardType="phone-pad"
              style={styles.input}
              placeholder="Ej: +52 5512345678"
              placeholderTextColor={palette.grayLight}
              value={contactPhone}
              onChangeText={setContactPhone}
            />

            <View style={styles.modalButtons}>
              <Pressable
                style={[styles.modalButton, styles.modalCancelButton]}
                onPress={() => setShowContactModal(false)}
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <Pressable
                style={[styles.modalButton, styles.modalSaveButton, savingContact && { opacity: 0.6 }]}
                onPress={handleSaveContact}
                disabled={savingContact}
              >
                {savingContact ? (
                  <ActivityIndicator color={palette.white} size="small" />
                ) : (
                  <Text style={styles.saveText}>{editingContact ? "Actualizar" : "Guardar"}</Text>
                )}
              </Pressable>
            </View>
          </ScrollView>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: palette.bg },
  header: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: { height: 44, justifyContent: "center", width: 44 },
  headerTitle: { color: palette.slate, fontSize: 18, fontWeight: "900" },
  content: { padding: 20, gap: 20, paddingBottom: 40 },
  avatarSection: { alignItems: "center", gap: 8 },
  avatar: {
    alignItems: "center",
    backgroundColor: palette.navy,
    borderRadius: 40,
    height: 80,
    justifyContent: "center",
    width: 80,
  },
  email: { color: palette.gray, fontSize: 14 },
  section: {
    backgroundColor: palette.white,
    borderRadius: 18,
    padding: 16,
  },
  sectionTitle: {
    color: palette.slate,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 14,
  },
  label: {
    color: palette.slate,
    fontSize: 13,
    fontWeight: "800",
    marginTop: 8,
    marginBottom: 6,
  },
  input: {
    backgroundColor: "#F8FAFC",
    borderColor: "#E5E7EB",
    borderRadius: 14,
    borderWidth: 1,
    color: palette.slate,
    fontSize: 15,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  settingRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  settingInfo: { alignItems: "center", flexDirection: "row", flex: 1, gap: 10 },
  settingLabel: { color: palette.slate, fontSize: 14, fontWeight: "700" },
  timeOptions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 4 },
  timeOption: {
    borderColor: "#E5E7EB",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  timeOptionActive: {
    backgroundColor: palette.navy,
    borderColor: palette.navy,
  },
  timeOptionText: { color: palette.slate, fontSize: 14, fontWeight: "700" },
  timeOptionTextActive: { color: palette.white },
  saveButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.navy,
    borderRadius: 14,
    paddingVertical: 15,
    flex: 1,
  },
  saveText: { color: palette.white, fontSize: 14, fontWeight: "900" },
  optionRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
  },
  passwordButtons: { flexDirection: "row", gap: 10, marginTop: 10 },
  cancelButton: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#F3F4F6",
    borderRadius: 14,
    flex: 1,
  },
  cancelText: { color: palette.slate, fontSize: 14, fontWeight: "900" },
  logoutButton: {
    alignItems: "center",
    backgroundColor: palette.white,
    borderRadius: 18,
    flexDirection: "row",
    gap: 10,
    justifyContent: "center",
    padding: 16,
  },
  logoutText: { color: palette.red, fontSize: 15, fontWeight: "900" },
  sectionHeader: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  addContactBtn: {
    alignItems: "center",
    backgroundColor: palette.navy,
    borderRadius: 12,
    height: 32,
    justifyContent: "center",
    width: 32,
  },
  emptyContactsText: {
    color: palette.gray,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    paddingVertical: 8,
  },
  contactRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
  },
  contactInfo: {
    alignItems: "center",
    flexDirection: "row",
    flex: 1,
    gap: 10,
  },
  contactName: {
    color: palette.slate,
    fontSize: 14,
    fontWeight: "800",
  },
  contactPhone: {
    color: palette.gray,
    fontSize: 12,
    marginTop: 2,
  },
  contactActions: {
    flexDirection: "row",
    gap: 8,
  },
  contactActionBtn: {
    padding: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  modalContent: {
    backgroundColor: palette.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "70%",
    padding: 24,
  },
  modalTitle: {
    color: palette.slate,
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: "row",
    gap: 12,
    marginTop: 24,
    marginBottom: 40,
  },
  modalButton: {
    alignItems: "center",
    borderRadius: 15,
    flex: 1,
    paddingVertical: 14,
  },
  modalCancelButton: { backgroundColor: "#F3F4F6" },
  modalSaveButton: { backgroundColor: palette.navy },
});
