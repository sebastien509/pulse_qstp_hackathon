import base64
import json
import os
import re
import time
from typing import Any, Dict, Optional

import httpx
from dotenv import load_dotenv

load_dotenv()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()

OPENAI_TEXT_MODEL = os.getenv("OPENAI_TEXT_MODEL", "gpt-4o-mini")
OPENAI_TTS_MODEL = os.getenv("OPENAI_TTS_MODEL", "tts-1")
OPENAI_STT_MODEL = os.getenv("OPENAI_STT_MODEL", "gpt-4o-mini-transcribe")

STRICT_OPENAI = os.getenv("PULSE_STRICT_OPENAI", "true").lower() == "true"

ELEVENLABS_API_KEY = os.getenv("ELEVENLABS_API_KEY", "").strip()
ELEVENLABS_VOICE_ID = os.getenv(
    "ELEVENLABS_VOICE_ID",
    "JBFqnCBsd6RMkjVDRZzb",
).strip()
ELEVENLABS_MODEL_ID = os.getenv(
    "ELEVENLABS_MODEL_ID",
    "eleven_multilingual_v2",
).strip()
ELEVENLABS_OUTPUT_FORMAT = os.getenv(
    "ELEVENLABS_OUTPUT_FORMAT",
    "mp3_44100_128",
).strip()

TTS_PROVIDER = os.getenv("TTS_PROVIDER", "elevenlabs").strip().lower()

OPENAI_RESPONSE_FORMAT_MODE = os.getenv(
    "OPENAI_RESPONSE_FORMAT_MODE",
    "json_object",
).strip()

OPENAI_BASE_URL = "https://api.openai.com/v1"
ELEVENLABS_BASE_URL = "https://api.elevenlabs.io/v1"


class OpenAIUnavailable(RuntimeError):
    pass


class OpenAIRequestError(RuntimeError):
    pass


def _headers() -> Dict[str, str]:
    if not OPENAI_API_KEY:
        raise OpenAIUnavailable(
            "OPENAI_API_KEY is missing. Set it in .env or environment variables."
        )
    return {"Authorization": f"Bearer {OPENAI_API_KEY}"}


def _safe_json_loads(content: str) -> Dict[str, Any]:
    if not content:
        return {}

    cleaned = content.strip()

    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?", "", cleaned, flags=re.IGNORECASE).strip()
        cleaned = re.sub(r"```$", "", cleaned).strip()

    try:
        return json.loads(cleaned)
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", cleaned, flags=re.DOTALL)
        if match:
            return json.loads(match.group(0))
        raise


def _json_mode_system_prompt(system: str) -> str:
    return (
        f"{system.strip()}\n\n"
        "Return only valid JSON. Do not include markdown, code fences, commentary, "
        "or explanatory text outside the JSON object."
    )


def _schema_instruction(schema: Dict[str, Any]) -> str:
    return (
        "Return a JSON object that follows this target shape as closely as possible:\n"
        f"{json.dumps(schema, ensure_ascii=False)}"
    )


VOICE_STYLE_DESCRIPTIONS = {
    "arrival_guide": (
        "Speak like a calm AI session guide welcoming a founder into a reflective check-in. "
        "Warm, slow, grounded, and reassuring."
    ),
    "calm_guide": (
        "Speak softly, slowly, and spaciously, like a calm meditation guide for founders. "
        "Use gentle pacing and reassuring warmth."
    ),
    "warm_partner": (
        "Speak like a supportive startup partner: human, warm, clear, and founder-centered. "
        "Avoid sounding robotic or clinical."
    ),
    "curious_partner": (
        "Speak naturally and conversationally, like a thoughtful partner asking a helpful follow-up. "
        "Do not sound like a survey. Use short sentences and gentle curiosity."
    ),
    "focus_coach": (
        "Speak with calm clarity and a little more energy. Be concise, tactical, and motivating "
        "without pressure."
    ),
    "impact_listener": (
        "Speak with thoughtful attention. Help the founder reflect on social, economic, or environmental impact "
        "without making it feel like reporting."
    ),
    "celebration": (
        "Speak brighter and warmer, like celebrating a founder win. Keep it grounded, not exaggerated."
    ),
    "restore": (
        "Speak slowly and softly, helping the founder feel complete and settled before ending the session."
    ),
    "breath_counter": (
        "Use very slow rhythm with natural pauses. Count clearly and gently. Leave space between words "
        "and numbers."
    ),
}


def build_voice_instructions(voice_style: str, tone: str) -> str:
    base = VOICE_STYLE_DESCRIPTIONS.get(
        voice_style,
        VOICE_STYLE_DESCRIPTIONS["warm_partner"],
    )

    return (
        f"{base}\n"
        f"Tone: {tone}.\n"
        "The listener is a startup founder. Make them feel respected, calm, capable, and not judged. "
        "Do not sound like a form, questionnaire, or call center. Speak as a thoughtful AI partner. "
        "Use natural pauses. For breathing guidance, make timing slow and spacious. "
        "Avoid clinical or medical language."
    )


def prepare_tts_text(text: str, voice_style: str = "warm_partner") -> str:
    text = (text or "").strip()

    if voice_style in {"breath_counter", "calm_guide", "restore", "arrival_guide"}:
        text = text.replace(". ", ".\n\n")
        text = text.replace("? ", "?\n\n")

    if voice_style == "curious_partner":
        text = text.replace(". To understand", ".\n\nTo understand")
        text = text.replace("? Also,", "?\n\nAlso,")
        text = text.replace("? And", "?\n\nAnd")

    return text[:2500]


class OpenAIEngine:
    def __init__(self) -> None:
        self.text_model = OPENAI_TEXT_MODEL
        self.tts_model = OPENAI_TTS_MODEL
        self.stt_model = OPENAI_STT_MODEL
        self.response_format_mode = OPENAI_RESPONSE_FORMAT_MODE
        self.last_success: Optional[Dict[str, Any]] = None
        self.last_error: Optional[str] = None
        self.last_error_body: Optional[str] = None

    def status(self) -> Dict[str, Any]:
        return {
            "openai_key_loaded": bool(OPENAI_API_KEY),
            "strict_openai": STRICT_OPENAI,
            "text_model": self.text_model,
            "tts_model": self.tts_model,
            "stt_model": self.stt_model,
            "tts_provider": TTS_PROVIDER,
            "elevenlabs_key_loaded": bool(ELEVENLABS_API_KEY),
            "elevenlabs_voice_id_loaded": bool(ELEVENLABS_VOICE_ID),
            "elevenlabs_model_id": ELEVENLABS_MODEL_ID,
            "elevenlabs_output_format": ELEVENLABS_OUTPUT_FORMAT,
            "response_format_mode": self.response_format_mode,
            "last_openai_call_success": bool(self.last_success),
            "last_error": self.last_error,
            "last_error_body": self.last_error_body,
        }

    async def structured_json(
        self,
        *,
        system: str,
        user: str,
        schema: Dict[str, Any],
        temperature: float = 0.35,
        purpose: str = "pulse",
    ) -> Dict[str, Any]:
        started = time.perf_counter()

        system_prompt = _json_mode_system_prompt(system)
        user_prompt = f"{user.strip()}\n\n{_schema_instruction(schema)}"

        payload: Dict[str, Any] = {
            "model": self.text_model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "temperature": temperature,
        }

        if self.response_format_mode == "json_schema":
            payload["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": f"{purpose}_schema",
                    "strict": True,
                    "schema": schema,
                },
            }
        else:
            payload["response_format"] = {"type": "json_object"}

        async with httpx.AsyncClient(timeout=75) as client:
            response = await client.post(
                f"{OPENAI_BASE_URL}/chat/completions",
                headers={**_headers(), "Content-Type": "application/json"},
                json=payload,
            )

            if response.status_code >= 400:
                self.last_error = f"OpenAI HTTP {response.status_code}"
                self.last_error_body = response.text
                print("OPENAI STATUS:", response.status_code)
                print("OPENAI BODY:", response.text)
                print("OPENAI PAYLOAD PURPOSE:", purpose)
                print("OPENAI MODEL:", self.text_model)
                raise OpenAIRequestError(
                    f"OpenAI request failed with {response.status_code}: {response.text}"
                )

            data = response.json()

        content = data["choices"][0]["message"]["content"]
        parsed = _safe_json_loads(content)

        runtime = {
            "mode": "live",
            "provider": "openai",
            "model": self.text_model,
            "used_openai": True,
            "fallback_used": False,
            "latency_ms": round((time.perf_counter() - started) * 1000),
            "prompt_version": purpose,
            "response_format_mode": self.response_format_mode,
            "usage": data.get("usage", {}),
            "request_id": data.get("id"),
        }

        parsed["ai_runtime"] = runtime
        self.last_success = runtime
        self.last_error = None
        self.last_error_body = None
        return parsed

    async def freeform_text(
        self,
        *,
        system: str,
        user: str,
        temperature: float = 0.55,
        purpose: str = "text",
    ) -> Dict[str, Any]:
        started = time.perf_counter()

        payload = {
            "model": self.text_model,
            "messages": [
                {"role": "system", "content": system},
                {"role": "user", "content": user},
            ],
            "temperature": temperature,
        }

        async with httpx.AsyncClient(timeout=75) as client:
            response = await client.post(
                f"{OPENAI_BASE_URL}/chat/completions",
                headers={**_headers(), "Content-Type": "application/json"},
                json=payload,
            )

            if response.status_code >= 400:
                self.last_error = f"OpenAI HTTP {response.status_code}"
                self.last_error_body = response.text
                print("OPENAI STATUS:", response.status_code)
                print("OPENAI BODY:", response.text)
                print("OPENAI PAYLOAD PURPOSE:", purpose)
                print("OPENAI MODEL:", self.text_model)
                raise OpenAIRequestError(
                    f"OpenAI request failed with {response.status_code}: {response.text}"
                )

            data = response.json()

        runtime = {
            "mode": "live",
            "provider": "openai",
            "model": self.text_model,
            "used_openai": True,
            "fallback_used": False,
            "latency_ms": round((time.perf_counter() - started) * 1000),
            "prompt_version": purpose,
            "usage": data.get("usage", {}),
            "request_id": data.get("id"),
        }

        self.last_success = runtime
        self.last_error = None
        self.last_error_body = None

        return {
            "text": data["choices"][0]["message"]["content"],
            "ai_runtime": runtime,
        }

    async def tts_audio(
        self,
        *,
        text: str,
        voice_style: str = "warm_partner",
        tone: str = "warm",
        response_format: str = "mp3",
    ) -> Dict[str, Any]:
        started = time.perf_counter()
        clean_text = prepare_tts_text(text, voice_style)

        if TTS_PROVIDER == "elevenlabs":
            providers = ["elevenlabs", "openai"]
        elif TTS_PROVIDER == "openai":
            providers = ["openai", "elevenlabs"]
        else:
            providers = ["elevenlabs", "openai"]

        last_error = None

        for provider in providers:
            try:
                if provider == "elevenlabs":
                    result = await self._elevenlabs_tts(
                        text=clean_text,
                        voice_style=voice_style,
                        tone=tone,
                        started=started,
                    )
                    if result:
                        return result

                if provider == "openai":
                    result = await self._openai_tts(
                        text=clean_text,
                        voice_style=voice_style,
                        tone=tone,
                        response_format=response_format,
                        started=started,
                    )
                    if result:
                        return result

            except Exception as exc:
                last_error = str(exc)
                print(f"{provider.upper()} TTS FAILED:", last_error)

        self.last_error = last_error or "All TTS providers failed"
        self.last_error_body = last_error

        return {
            "audio_base64": None,
            "mime_type": "audio/mp3",
            "fallback_required": True,
            "ai_runtime": {
                "mode": "fallback",
                "provider": "browser",
                "model": "speechSynthesis",
                "used_openai": False,
                "used_elevenlabs": False,
                "fallback_used": True,
                "reason": self.last_error,
                "voice_style": voice_style,
                "tone": tone,
                "latency_ms": round((time.perf_counter() - started) * 1000),
            },
        }

    async def _elevenlabs_tts(
        self,
        *,
        text: str,
        voice_style: str,
        tone: str,
        started: float,
    ) -> Optional[Dict[str, Any]]:
        if not ELEVENLABS_API_KEY:
            raise OpenAIUnavailable("ELEVENLABS_API_KEY is missing.")

        voice_settings = self._elevenlabs_voice_settings(voice_style, tone)

        payload = {
            "text": text[:2500],
            "model_id": ELEVENLABS_MODEL_ID,
            "voice_settings": voice_settings,
        }

        async with httpx.AsyncClient(timeout=75) as client:
            response = await client.post(
                f"{ELEVENLABS_BASE_URL}/text-to-speech/{ELEVENLABS_VOICE_ID}",
                headers={
                    "xi-api-key": ELEVENLABS_API_KEY,
                    "Content-Type": "application/json",
                    "Accept": "audio/mpeg",
                },
                params={"output_format": ELEVENLABS_OUTPUT_FORMAT},
                json=payload,
            )

        if response.status_code >= 400:
            self.last_error = f"ElevenLabs TTS HTTP {response.status_code}"
            self.last_error_body = response.text
            print("ELEVENLABS TTS STATUS:", response.status_code)
            print("ELEVENLABS TTS BODY:", response.text)
            raise OpenAIRequestError(
                f"ElevenLabs TTS request failed with {response.status_code}: {response.text}"
            )

        runtime = {
            "mode": "live",
            "provider": "elevenlabs",
            "model": ELEVENLABS_MODEL_ID,
            "voice_id": ELEVENLABS_VOICE_ID,
            "used_openai": False,
            "used_elevenlabs": True,
            "fallback_used": False,
            "latency_ms": round((time.perf_counter() - started) * 1000),
            "voice_style": voice_style,
            "tone": tone,
            "format": "mp3",
            "voice_settings": voice_settings,
        }

        self.last_success = runtime
        self.last_error = None
        self.last_error_body = None

        return {
            "audio_base64": base64.b64encode(response.content).decode("utf-8"),
            "mime_type": "audio/mp3",
            "fallback_required": False,
            "ai_runtime": runtime,
        }

    async def _openai_tts(
        self,
        *,
        text: str,
        voice_style: str,
        tone: str,
        response_format: str,
        started: float,
    ) -> Optional[Dict[str, Any]]:
        voice_map = {
            "arrival_guide": "alloy",
            "calm_guide": "nova",
            "warm_partner": "alloy",
            "curious_partner": "echo",
            "focus_coach": "onyx",
            "impact_listener": "fable",
            "celebration": "shimmer",
            "restore": "nova",
            "breath_counter": "nova",
        }

        voice = voice_map.get(voice_style, "alloy")
        selected_model = os.getenv(
            "OPENAI_TTS_MODEL",
            self.tts_model or "tts-1",
        ).strip()

        fallback_models = (
            [selected_model, "tts-1"]
            if selected_model in {"gpt-4o-mini-tts", "tts-1-hd"}
            else [selected_model]
        )

        last_error_body = None
        last_status = None

        async with httpx.AsyncClient(timeout=75) as client:
            for model in fallback_models:
                payload = {
                    "model": model,
                    "voice": voice,
                    "input": text[:1900],
                    "response_format": response_format,
                }

                if model.startswith("gpt-4o"):
                    payload["instructions"] = build_voice_instructions(
                        voice_style,
                        tone,
                    )

                response = await client.post(
                    f"{OPENAI_BASE_URL}/audio/speech",
                    headers={**_headers(), "Content-Type": "application/json"},
                    json=payload,
                )

                if response.status_code < 400:
                    runtime = {
                        "mode": "live",
                        "provider": "openai",
                        "model": model,
                        "voice": voice,
                        "used_openai": True,
                        "used_elevenlabs": False,
                        "fallback_used": model != selected_model,
                        "latency_ms": round((time.perf_counter() - started) * 1000),
                        "voice_style": voice_style,
                        "tone": tone,
                        "format": response_format,
                    }

                    self.last_success = runtime
                    self.last_error = None
                    self.last_error_body = None

                    return {
                        "audio_base64": base64.b64encode(response.content).decode(
                            "utf-8"
                        ),
                        "mime_type": f"audio/{response_format}",
                        "fallback_required": False,
                        "ai_runtime": runtime,
                    }

                last_status = response.status_code
                last_error_body = response.text

                print("OPENAI TTS STATUS:", response.status_code)
                print("OPENAI TTS BODY:", response.text)
                print("OPENAI TTS MODEL:", model)

                if response.status_code not in (400, 403):
                    break

        raise OpenAIRequestError(
            f"OpenAI TTS request failed with {last_status}: {last_error_body}"
        )

    def _elevenlabs_voice_settings(
        self,
        voice_style: str,
        tone: str,
    ) -> Dict[str, Any]:
        base = {
            "stability": 0.62,
            "similarity_boost": 0.82,
            "style": 0.28,
            "use_speaker_boost": True,
        }

        if voice_style in {
            "calm_guide",
            "breath_counter",
            "restore",
            "arrival_guide",
        }:
            base.update(
                {
                    "stability": 0.78,
                    "similarity_boost": 0.86,
                    "style": 0.18,
                    "use_speaker_boost": True,
                }
            )

        if voice_style in {"curious_partner", "warm_partner"}:
            base.update(
                {
                    "stability": 0.58,
                    "similarity_boost": 0.84,
                    "style": 0.34,
                    "use_speaker_boost": True,
                }
            )

        if voice_style in {"focus_coach", "impact_listener"}:
            base.update(
                {
                    "stability": 0.54,
                    "similarity_boost": 0.8,
                    "style": 0.42,
                    "use_speaker_boost": True,
                }
            )

        if voice_style == "celebration":
            base.update(
                {
                    "stability": 0.48,
                    "similarity_boost": 0.78,
                    "style": 0.55,
                    "use_speaker_boost": True,
                }
            )

        if tone in {"calm", "restore", "care"}:
            base["stability"] = max(base["stability"], 0.72)
            base["style"] = min(base["style"], 0.28)

        return base

    async def transcribe_audio(
        self,
        *,
        audio_bytes: bytes,
        filename: str,
        content_type: str = "audio/webm",
    ) -> Dict[str, Any]:
        started = time.perf_counter()

        files = {"file": (filename or "audio.webm", audio_bytes, content_type)}
        data = {"model": self.stt_model, "response_format": "json"}

        async with httpx.AsyncClient(timeout=90) as client:
            response = await client.post(
                f"{OPENAI_BASE_URL}/audio/transcriptions",
                headers=_headers(),
                data=data,
                files=files,
            )

            if response.status_code >= 400:
                self.last_error = f"OpenAI STT HTTP {response.status_code}"
                self.last_error_body = response.text
                print("OPENAI STT STATUS:", response.status_code)
                print("OPENAI STT BODY:", response.text)
                print("OPENAI STT MODEL:", self.stt_model)
                raise OpenAIRequestError(
                    f"OpenAI STT request failed with {response.status_code}: {response.text}"
                )

            payload = response.json()

        runtime = {
            "mode": "live",
            "provider": "openai",
            "model": self.stt_model,
            "used_openai": True,
            "fallback_used": False,
            "latency_ms": round((time.perf_counter() - started) * 1000),
        }

        self.last_success = runtime
        self.last_error = None
        self.last_error_body = None

        return {
            "text": payload.get("text", ""),
            "ai_runtime": runtime,
        }


openai_engine = OpenAIEngine()