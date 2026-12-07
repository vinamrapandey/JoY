# JoY — Personal AI-Guided Journal (Web & Android)

![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react) ![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat&logo=vite) ![Capacitor](https://img.shields.io/badge/Capacitor-Android_APK-119EFF?style=flat&logo=capacitor) ![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?style=flat&logo=fastapi)

> **JoY** is a calm, private-by-default personal journaling app designed with a warm Hygge aesthetic. Write freely with distraction-free editing, check in with your mood, reflect with adaptive prompts, scan handwritten pages, and explore your own thoughts with Bring-Your-Own-Key (BYOK) AI.

---

## 📱 Mobile Screenshots

<table>
  <tr>
    <td align="center">
      <img src="screenshots/mobile-welcome.png" alt="JoY Welcome Cover" width="240" /><br />
      <strong>Welcome Cover</strong><br />
      <sub>Hygge entry card on launch</sub>
    </td>
    <td align="center">
      <img src="screenshots/mobile-write.png" alt="Write Today" width="240" /><br />
      <strong>Write Today</strong><br />
      <sub>Mood check-in, prompt card &amp; floating pill toolbar</sub>
    </td>
    <td align="center">
      <img src="screenshots/mobile-journal.png" alt="Journal Timeline" width="240" /><br />
      <strong>Journal Timeline</strong><br />
      <sub>Chronological entries, search &amp; mood filters</sub>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img src="screenshots/mobile-insights.png" alt="Reflections & Insights" width="240" /><br />
      <strong>Insights</strong><br />
      <sub>Mood trends, streaks &amp; calendar view</sub>
    </td>
    <td align="center">
      <img src="screenshots/mobile-ask.png" alt="Ask Your Journal" width="240" /><br />
      <strong>Ask (Journal Chat)</strong><br />
      <sub>Private RAG chat over opt-in entries</sub>
    </td>
    <td align="center">
      <img src="screenshots/mobile-more.png" alt="More Tools Sheet" width="240" /><br />
      <strong>More Tools</strong><br />
      <sub>Idea Boards, Paper Scan, Preferences &amp; BYOK</sub>
    </td>
  </tr>
</table>

---

## ✨ Key Features

- **Hygge Writing Space** — Distraction-free TipTap editor with clean formatting, image attachments, and voice-note recording via Groq Whisper.
- **Mood Check-in & Adaptive Prompts** — Log how you arrive (`Calm`, `Grateful`, `Hopeful`, `Energized`, `Tired`, `Anxious`, `Overwhelmed`, `Sad`), choose time (`2m`, `5m`, `15m+`) and depth (`Gentle`, `Reflective`, `Deep`), and swap curated or AI-tailored prompts.
- **Journal Timeline** — Browse past entries grouped by date with mood indicators, photo previews, search, and mood filtering.
- **Insights & Reflections** — Track writing consistency, mood distribution, and monthly calendar activity.
- **Ask Your Journal (BYOK RAG)** — Ask questions across entries where you explicitly opt in to AI indexing; keys stay in `localStorage` and are never stored in the journal database.
- **Scan Paper Journal** — Capture handwritten journal pages with your camera and transcribe them via OCR.
- **Idea Boards** — Organize visual notes and thought clusters on an interactive `@xyflow/react` canvas.
- **Android APK (Capacitor)** — Packaged as a native Android wrapper (`com.joy.journal`) with configurable backend Server URL in **Settings → AI Keys (BYOK)**.

---

## 🏗️ Project Structure

```text
├── backend/
│   ├── main.py                # FastAPI entrypoint & CORS setup
│   ├── routes/                # auth, profile, prompts, entries, media,
│   │                          # reflections, journal_chat, ideas, scans
│   └── tests/                 # pytest integration & privacy tests
├── frontend/
│   ├── capacitor.config.json  # Capacitor Android config (com.joy.journal)
│   ├── android/               # Native Android Gradle project
│   └── src/
│       ├── api.js             # Axios client + dynamic APK/web base URL & BYOK headers
│       ├── pages/             # WritePage, TimelinePage, ReflectionsPage,
│       │                      # JournalChatPage, IdeaBoardsPage, ScanJournalPage, OnboardingPage
│       └── components/        # Floating nav, RichTextEditor, SettingsModal, MoreSheet
└── screenshots/               # Mobile UI screenshots
```

---

## 🚀 Running Locally

### 1. Backend (FastAPI)

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --host 127.0.0.1 --port 8000
```

Run backend tests:

```powershell
backend\.venv\Scripts\python.exe -m pytest backend\tests\test_journaling.py -v
```

### 2. Frontend (React + Vite)

```powershell
cd frontend
npm install
npm run dev -- --host 127.0.0.1 --port 5173
```

---

## 📦 Building the Android APK

Prerequisites: Node.js, Android SDK, and **JDK 21**.

```powershell
cd frontend
npm run build
npx cap sync android
cd android
.\gradlew.bat assembleDebug
```

The debug APK is generated at:

```text
frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

- **Android Emulator:** Connects automatically to `http://10.0.2.2:8000`.
- **Physical Device:** Start the backend with `--host 0.0.0.0 --port 8000` and set `http://<your-PC-LAN-IP>:8000` under **Settings → AI Keys (BYOK) → Server URL**.
