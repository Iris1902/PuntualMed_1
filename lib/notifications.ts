import { Platform } from "react-native";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";

import { updateProfile } from "./api";

try {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
} catch {
  // expo-notifications no disponible en Expo Go
}

export async function registerForPushNotifications(token: string): Promise<void> {
  try {
    if (!Device.isDevice) {
      return;
    }

    const { status: existing } = await Notifications.getPermissionsAsync();
    let finalStatus = existing;

    if (existing !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      return;
    }

    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "Recordatorios",
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
      });
    }

    const pushTokenData = await Notifications.getExpoPushTokenAsync();
    await updateProfile(token, { expo_push_token: pushTokenData.data });
  } catch {
    console.warn("Push notifications no disponibles en Expo Go. Usa development build para recibirlas.");
  }
}
