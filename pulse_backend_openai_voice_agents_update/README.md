# Pulse Backend — OpenAI Voice + Agent Operator Update

This backend update makes Pulse OpenAI-dependent and backend-operated.

## What changed

- `PulseSessionOperator` owns the session flow.
- OpenAI generates the next step, text, tone, captures, exercise, and completion logic.
- OpenAI TTS generates AI voice audio with tone presets.
- OpenAI STT transcribes uploaded voice.
- Agents added/strengthened:
  - SessionExperienceAgent
  - VoiceRelaxationAgent
  - ResourceRoutingAgent
  - BadgeAgent
  - DeckAgent
- DB tables added:
  - `pulse_sessions`
  - `session_turns`
  - `badges`
  - `deck_jobs`
  - `actions`

## Run

```bash
cp .env.example .env
# add OPENAI_API_KEY
pip install -r requirements.txt
uvicorn main:app --reload
```

## Check OpenAI

```bash
curl http://localhost:8000/debug/openai
```

You should see:

```json
{
  "openai_key_loaded": true,
  "strict_openai": true,
  "text_model": "gpt-4.1-mini",
  "tts_model": "gpt-4o-mini-tts",
  "stt_model": "gpt-4o-mini-transcribe"
}
```

## Session flow

1. `POST /pulse/session/start`
2. `POST /pulse/session/next`
3. `POST /pulse/session/finish`

The first step should be an audio/emotional check, not breathing.

## Audio

- `POST /audio/tts`
- `POST /audio/stt`
- `POST /audio/stt-and-next`

TTS response includes `audio_base64` and `ai_runtime.used_openai`.
