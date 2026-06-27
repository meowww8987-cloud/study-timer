# 📱 StudyForge APK Build Guide

This guide shows you how to build an offline Android APK from StudyForge.

## Architecture

StudyForge uses a **hybrid data layer**:
- **Web mode**: Uses server-side API + Prisma/SQLite (when server is available)
- **Offline/Capacitor mode**: Uses client-side IndexedDB (no server needed)

When you build the APK, the app automatically uses IndexedDB for all data storage —
no server required. The app works fully offline.

## Prerequisites (on your local machine)

1. **Node.js 18+** and **Bun**
2. **Android Studio** (for Android SDK + build tools)
3. **Java JDK 17**

## Step-by-Step Build

### 1. Clone & Install

```bash
git clone <your-repo> studyforge
cd studyforge
bun install
```

### 2. Install Capacitor

```bash
bun add @capacitor/core @capacitor/cli @capacitor/android @capacitor/splash-screen
```

### 3. Build the Static Export

```bash
bun run build:static
```

This creates an `out/` folder with static HTML/JS/CSS — no server needed.

### 4. Add Android Platform

```bash
npx cap add android
```

### 5. Sync the Web Build

```bash
npx cap sync android
```

### 6. Open in Android Studio

```bash
npx cap open android
```

### 7. Build the APK

In Android Studio:
1. Wait for Gradle sync to complete
2. Go to **Build → Build Bundle(s) / APK(s) → Build APK(s)**
3. Find the APK at: `android/app/build/outputs/apk/debug/app-debug.apk`

### 8. Install on Your Phone

```bash
adb install android/app/build/outputs/apk/debug/app-debug.apk
```

Or copy the APK file to your phone and install it.

## One-Command Build

```bash
bun run apk:build
```

This runs: `build:static → cap sync → cap open android`

## Features in Offline Mode

✅ All data stored locally (IndexedDB) — no internet needed
✅ Full syllabus seeded on first launch (NEET, JEE, Foundation)
✅ All features work: study timer, lectures, DPPs, practice, tests, analytics
✅ Service worker caches the app shell for instant loading
✅ Dark/light theme
✅ Export/import data as JSON

## Differences from Web Version

| Feature | Web (Server) | APK (Offline) |
|---------|-------------|---------------|
| Data storage | Prisma/SQLite | IndexedDB |
| API routes | Server-side | Client-side |
| Offline | Partial (cached) | Full offline |
| Multi-device sync | ❌ (single device) | ❌ (single device) |
| Install | Browser | Native app |

## Troubleshooting

**Build fails with "export" error**: Make sure no API routes are being used in the static export. The app auto-detects and uses IndexedDB when running in Capacitor.

**White screen on launch**: Check that `out/` folder exists and `cap sync` was run.

**Data not saving**: The app uses IndexedDB — check browser console for errors. Make sure `seedLocalDB()` runs on first launch (it does automatically).
