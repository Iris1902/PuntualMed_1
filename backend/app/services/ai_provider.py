import base64
import json
import re
from typing import Protocol

from openai import AsyncOpenAI

from app.core.config import get_settings
from app.schemas import PrescriptionOCR, PrescriptionMedication


class AIProvider(Protocol):
    async def ocr_prescription(self, image_bytes: bytes, mime_type: str) -> PrescriptionOCR: ...
    async def chat(self, message: str, context: str) -> str: ...
    async def analyze_symptom(self, description: str, severity: str | None, medication_name: str | None) -> str: ...


class OpenAIProvider:

    def _client(self) -> AsyncOpenAI:
        return AsyncOpenAI(api_key=get_settings().openai_api_key)

    async def ocr_prescription(self, image_bytes: bytes, mime_type: str) -> PrescriptionOCR:
        b64 = base64.b64encode(image_bytes).decode("utf-8")
        prompt = (
            "Extrae medicamentos, dosis, frecuencia e instrucciones de esta receta. "
            "Responde EXCLUSIVAMENTE con un JSON valido con esta forma:\n"
            '{"medications": [{"name": "...", "dose": "...", "frequency_hours": ..., '
            '"notes": "..."}]}\n'
            "frequency_hours debe ser un numero entero (horas entre cada toma) o null si no se especifica. "
            "No agregues texto fuera del JSON."
        )

        try:
            client = self._client()
            response = await client.chat.completions.create(
                model=get_settings().openai_model,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": prompt},
                            {"type": "image_url", "image_url": {"url": f"data:{mime_type};base64,{b64}"}},
                        ],
                    }
                ],
                max_tokens=4096,
            )
            raw_text = response.choices[0].message.content or ""
        except Exception as exc:
            raw_text = f"Error: {exc}"
        medications = self._parse_medications(raw_text)
        return PrescriptionOCR(raw_text=raw_text, medications=medications)

    def _parse_medications(self, raw_text: str) -> list[PrescriptionMedication]:
        try:
            match = re.search(r"\{.*\}", raw_text, re.DOTALL)
            json_str = match.group(0) if match else raw_text
            parsed = json.loads(json_str)
            return [
                PrescriptionMedication(
                    name=m.get("name", ""),
                    dose=m.get("dose", ""),
                    frequency_hours=m.get("frequency_hours"),
                    notes=m.get("notes"),
                )
                for m in parsed.get("medications", [])
            ]
        except (json.JSONDecodeError, AttributeError, KeyError):
            return []

    async def chat(self, message: str, context: str) -> str:
        try:
            client = self._client()
            response = await client.chat.completions.create(
                model=get_settings().openai_model,
                messages=[
                    {"role": "system", "content": (
                        "Eres un asistente clinico de apoyo para pacientes. "
                        "Ayudas a interpretar sintomas, revisar adherencia a medicamentos "
                        "y educar al paciente. Nunca das diagnosticos definitivos. "
                        "Si identificas signos de alarma, recomiendas acudir a un medico. "
                        "Responde en espanol, claro y directo."
                    )},
                    {"role": "user", "content": f"Contexto del paciente:\n{context}\n\nPregunta:\n{message}"},
                ],
                temperature=0.7,
                max_tokens=4096,
                top_p=0.95,
            )
            return response.choices[0].message.content or ""
        except Exception as exc:
            return f"Error del servicio de IA: {exc}"

    async def analyze_symptom(self, description: str, severity: str | None, medication_name: str | None) -> str:
        med_context = f"El paciente toma {medication_name}." if medication_name else "No esta vinculado a un medicamento especifico."
        prompt = (
            f"El paciente reporta el siguiente sintoma: \"{description}\".\n"
            f"Severidad: {severity or 'no especificada'}.\n"
            f"{med_context}\n\n"
            "Proporciona un analisis breve con:\n"
            "1. Posibles causas comunes\n"
            "2. Recomendacion inmediata\n"
            "3. Indica, según el síntoma descrito y su severidad, en cuánto tiempo sería prudente esperar una mejoría antes de recomendar el acudir a un médico. Si existen signos de alarma que requieran atención médica inmediata, indícalos claramente\n\n"
            "Responde en espanol, que la respuesta sea clara, directa y lo más breve posible, que sea en un solo parrafo dentro de lo posible. No des diagnosticos definitivos."
        )
        try:
            client = self._client()
            response = await client.chat.completions.create(
                model=get_settings().openai_model,
                messages=[
                    {"role": "system", "content": "Eres un asistente de salud que analiza sintomas de forma educativa y precautoria."},
                    {"role": "user", "content": prompt},
                ],
                temperature=0.7,
                max_tokens=1024,
            )
            return response.choices[0].message.content or ""
        except Exception:
            return None


def get_ai_provider() -> AIProvider:
    return OpenAIProvider()
