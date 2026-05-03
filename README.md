Certainly! Below is the **complete markdown file** as you requested – no code fences around the whole document, just pure markdown that you can save as `README.md` or any `.md` file.

---

# Pulse by QSTP – Founder Intelligence Demo

Pulse is a founder intelligence demo built for QSTP. It turns a short founder session into structured startup KPIs, impact signals, wellbeing insights, badges, and next-step actions for both founders and QSTP teams.

The project has two main apps:

```
pulse/
├── pulse-backend/
└── pulse-frontend/
```

---

## 1. Backend Setup

The backend powers:
- Pulse Session Operator
- AI‑driven session flow
- KPI and impact extraction
- Founder badges
- QSTP action agents (email, report, booking, document, deck generation demos)
- Voice/TTS integration hooks
- Local SQLite demo database

### Steps

```bash
# Go to backend folder
cd pulse-backend

# Create virtual environment
python -m venv venv
source venv/bin/activate   # On Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt
```

### Environment Variables

Create a `.env` file inside `pulse-backend/`:

```
OPENAI_API_KEY=your_openai_key_here
ELEVENLABS_API_KEY=your_elevenlabs_key_here
ELEVENLABS_VOICE_ID=your_voice_id_here
DATABASE_URL=sqlite+aiosqlite:///./pulse.db
```

> **Note:** If you are only testing the UI demo, the app can still run with fallback/demo data – no keys required.

### Run Backend

```bash
uvicorn main:app --reload
```

Backend runs at: **http://127.0.0.1:8000**

---

## 2. Frontend Setup

The frontend includes:
- Founder Session screen
- Founder Dashboard
- QSTP Dashboard
- Startup Detail page
- Badges UI
- Journey flow
- Agent action modals
- KPI tables
- Demo‑ready fallback data

### Steps

```bash
# Go to frontend folder
cd ../pulse-frontend

# Install dependencies
npm install
```

### Environment Variables

Create a `.env` file inside `pulse-frontend/`:

```
VITE_API_URL=http://127.0.0.1:8000
```

> If `VITE_API_URL` is empty, the frontend uses local mock/demo data.

### Run Frontend

```bash
npm run dev
```

Frontend runs at: **http://localhost:5173**

---

## 3. Recommended Local Run Order

Open **two terminals**.

**Terminal 1 – Backend**
```bash
cd pulse-backend
source venv/bin/activate
uvicorn main:app --reload
```

**Terminal 2 – Frontend**
```bash
cd pulse-frontend
npm run dev
```

Then open **http://localhost:5173**

---

## 4. Demo Flow

Use this flow when reviewing:

1. Start on the **Pulse Session** screen.
2. Complete the founder check‑in.
3. View the **Founder Dashboard** – wellbeing, growth, impact, support, badges, actions.
4. Open agent action modals for email, booking, reports, and deck generation.
5. Go to the **QSTP Dashboard** – portfolio KPIs, startup triage, sector filters, download‑ready tables.
6. Open a **Startup Detail** page – startup‑level KPIs, impact, wellbeing, risk, and QSTP action outputs.

---

## 5. Main Demo Concept

Pulse replaces **weekly founder reporting** with a **5‑minute founder session**.

**Founders get:**
- Calm check‑in
- Progress clarity
- Badges
- Goals
- Support actions
- Drafted outputs

**QSTP gets:**
- Structured KPI data
- Impact reporting
- Founder wellbeing signals
- Startup triage
- Sector insights
- Actionable next steps

---

## 6. Git & Security Best Practices

To avoid pushing secrets (API keys, passwords) to GitHub, always use a `.gitignore` file **before** your first commit.

### ✅ Create a `.gitignore` file in the project root

Add at least these entries:

```
.env
.env.*
*.log
node_modules/
dist/
__pycache__/
*.pyc
.pytest_cache/
```

### 🔐 If you already committed secrets (like OpenAI keys)

1. **Revoke the leaked key** immediately on the OpenAI dashboard.
2. **Remove the secret from Git history** – use BFG Repo‑Cleaner or interactive rebase:

   ```bash
   # Example using BFG
   bfg --delete-files .env --delete-files .env.example
   git reflog expire --expire=now --all && git gc --prune=now --aggressive
   git push --force-with-lease
   ```

3. **Update your `.gitignore`** and commit it.
4. **Create a fresh `.env` locally** (never commit it again).

> GitHub’s **Push Protection** will block any push that contains known secret patterns. This is a safety feature – respect it and clean your history.

---

## 7. Notes

- This is a **Phase 1** demo build.
- Some outputs use fallback/demo data when backend APIs or AI credentials are unavailable.  
- The UI is designed to remain demo‑ready even if external services fail.
- Always keep `.env` files out of version control – use `.env.example` with dummy values as a template.

---

**Happy building!** 🚀

---

Now you can copy the entire text above, save it as `README.md` (or any `.md` file), and it will render as a proper markdown document. No extra code fences around the whole content.