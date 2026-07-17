import { apiConfig } from '@/constants/puntualmed';

export type Profile = {
  id: string;
  full_name: string | null;
  expo_push_token: string | null;
  reminders_enabled: boolean;
  vibration_enabled: boolean;
  alert_family_minutes: number;
};

export type FamilyContact = {
  id: string;
  user_id: string;
  chat_id: string;
  display_name: string | null;
  phone_number: string | null;
  created_at: string;
};

export type MedicationSchedule = {
  id: string;
  medication_id: string;
  time_of_day: string;
};

export type Medication = {
  id: string;
  user_id: string;
  name: string;
  dose: string;
  frequency_hours: number | null;
  start_date: string;
  duration_days: number;
  end_date: string;
  notes: string | null;
  source: string;
  active: boolean;
  created_at: string;
  schedules: MedicationSchedule[];
  taken_count: number;
  missed_count: number;
};

export type Intake = {
  id: string;
  user_id: string;
  medication_id: string;
  scheduled_at: string;
  status: string;
  confirmed_at: string | null;
  photo_url: string | null;
  alert_sent: boolean;
  medication_name: string | null;
};

export type CalendarDay = {
  day: string;
  taken: number;
  missed: number;
  pending: number;
  symptoms: number;
  adherence: number;
};

export type Symptom = {
  id: string;
  user_id: string;
  medication_id: string | null;
  description: string;
  severity: string | null;
  ai_analysis: string | null;
  occurred_at: string;
  created_at: string;
};

type ApiOptions = RequestInit & { token?: string };

async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { token, headers, ...init } = options;
  const response = await fetch(`${apiConfig.baseUrl}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
  });

  if (!response.ok) {
    const body = await response.text();
    let message: string;
    try {
      const parsed = JSON.parse(body);
      message = parsed.detail || parsed.message || parsed.msg || body;
    } catch {
      message = body || `Error del servidor (${response.status})`;
    }
    throw new Error(message);
  }

  return response.json() as Promise<T>;
}

export function getProfile(token: string) {
  return apiFetch<Profile>('/api/v1/users/me', { token });
}

export function updateProfile(token: string, data: {
  full_name?: string | null;
  expo_push_token?: string | null;
  reminders_enabled?: boolean;
  vibration_enabled?: boolean;
  alert_family_minutes?: number;
}) {
  return apiFetch<Profile>('/api/v1/users/me', {
    method: 'PUT',
    body: JSON.stringify(data),
    token,
  });
}

export function listFamilyContacts(token: string) {
  return apiFetch<FamilyContact[]>('/api/v1/users/contacts', { token });
}

export function createFamilyContact(token: string, data: { display_name?: string | null; phone_number?: string | null }) {
  return apiFetch<FamilyContact>('/api/v1/users/contacts', {
    method: 'POST',
    body: JSON.stringify(data),
    token,
  });
}

export function updateFamilyContact(token: string, contactId: string, data: { display_name?: string | null; phone_number?: string | null }) {
  return apiFetch<FamilyContact>(`/api/v1/users/contacts/${contactId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
    token,
  });
}

export function deleteFamilyContact(token: string, contactId: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/users/contacts/${contactId}`, {
    method: 'DELETE',
    token,
  });
}

export function listMedications(token: string) {
  return apiFetch<Medication[]>('/api/v1/meds', { token });
}

export function createMedication(token: string, data: {
  name: string;
  dose: string;
  frequency_hours: number | null;
  start_date: string;
  duration_days: number;
  notes: string | null;
  schedules: { time_of_day: string }[];
}) {
  return apiFetch<Medication>('/api/v1/meds', {
    method: 'POST',
    body: JSON.stringify(data),
    token,
  });
}

export function updateMedication(token: string, medicationId: string, data: {
  name: string;
  dose: string;
  frequency_hours: number | null;
  start_date: string;
  duration_days: number;
  notes: string | null;
  schedules: { time_of_day: string }[];
}) {
  return apiFetch<Medication>(`/api/v1/meds/${medicationId}`, {
    method: 'PUT',
    body: JSON.stringify(data),
    token,
  });
}

export function toggleMedicationActive(token: string, medicationId: string) {
  return apiFetch<{ ok: boolean; active: boolean }>(`/api/v1/meds/${medicationId}/toggle`, {
    method: 'PATCH',
    token,
  });
}

export function deleteMedication(token: string, medicationId: string) {
  return apiFetch<{ ok: boolean }>(`/api/v1/meds/${medicationId}`, {
    method: 'DELETE',
    token,
  });
}

export function listIntakes(token: string) {
  return apiFetch<Intake[]>('/api/v1/reminders/intakes', { token });
}

export function todayIntakes(token: string) {
  return apiFetch<Intake[]>('/api/v1/reminders/intakes/today', { token });
}

export function confirmIntake(token: string, intakeId: string, photoUri: string) {
  const data = new FormData();
  data.append('photo', {
    uri: photoUri,
    name: `${intakeId}.jpg`,
    type: 'image/jpeg',
  } as unknown as Blob);

  return apiFetch<Intake>(`/api/v1/reminders/intakes/${intakeId}/confirm`, {
    method: 'POST',
    body: data,
    token,
  });
}

export function getCalendar(token: string, days = 14) {
  return apiFetch<CalendarDay[]>(`/api/v1/calendar?days=${days}`, { token });
}

export type CalendarDayDetail = {
  day: string;
  intakes: {
    id: string;
    medication_name: string | null;
    scheduled_at: string;
    status: string;
    confirmed_at: string | null;
  }[];
  symptoms: {
    id: string;
    description: string;
    severity: string | null;
    occurred_at: string;
  }[];
};

export function getCalendarDay(token: string, date: string) {
  return apiFetch<CalendarDayDetail>(`/api/v1/calendar/day?target_date=${date}`, { token });
}

export function listSymptoms(token: string) {
  return apiFetch<Symptom[]>('/api/v1/symptoms', { token });
}

export function createSymptom(token: string, data: {
  description: string;
  severity?: string | null;
  medication_id?: string | null;
  occurred_at?: string | null;
}) {
  return apiFetch<Symptom>('/api/v1/symptoms', {
    method: 'POST',
    body: JSON.stringify(data),
    token,
  });
}

export type PrescriptionMedication = {
  name: string;
  dose: string;
  frequency_hours: number | null;
  notes: string | null;
};

export type PrescriptionOCR = {
  medications: PrescriptionMedication[];
  raw_text: string;
};

export function ocrPrescription(token: string, photoUri: string) {
  const data = new FormData();
  data.append('photo', {
    uri: photoUri,
    name: 'prescription.jpg',
    type: 'image/jpeg',
  } as unknown as Blob);

  return apiFetch<PrescriptionOCR>('/api/v1/meds/ocr', {
    method: 'POST',
    body: data,
    token,
  });
}

export function aiChat(token: string, message: string) {
  return apiFetch<{ answer: string }>('/api/v1/ai/chat', {
    method: 'POST',
    body: JSON.stringify({ message }),
    token,
  });
}
