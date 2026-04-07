# Mobile App, Seed Data, and Sync Guide

This guide describes how to ship ChineseLearningGame as a mobile app, manage seed data, and sync progress between phone and web/PC.

## 1) Goals

- Run as an installable app on Android (Samsung A35) with standalone UI.
- Work offline after install and seed import.
- Keep user progress on-device by default.
- Enable sync between mobile and web/PC with conflict-safe merges.

## 2) Current State (Repository)

- Static app shell exists: app.html.
- PWA manifest and service worker exist for install and caching.
- Seed import/export exists in Settings.
- Local storage is primary runtime persistence.
- Legacy PHP endpoints still exist but are no longer required for offline-first runtime.

## 3) Recommended Product Direction

Use a local-first PWA as the primary app, then add optional sync.

Why:
- Fastest route to production behavior on mobile.
- Lowest operational cost.
- Strong offline behavior.
- No Play Store dependency unless desired later.

## 4) Seed Data Strategy

### 4.1 Seed File Types

- Baseline seed: full vocabulary/game dataset.
- Progress snapshot: user state (scores, level stats, playtime, settings).
- Optional combined backup: baseline + progress for full restore.

### 4.2 Source of Truth

- Baseline seed source of truth: data/gameData.seed.json in repo.
- User progress source of truth: device local storage.

### 4.3 Seed Lifecycle

1. Build/update baseline from PC/web backend once.
2. Import baseline in app Settings on phone.
3. App runs offline from cached baseline + local progress.
4. Export snapshot regularly for backup/sync.

## 5) Mobile App Installation Plan (Samsung A35)

1. Host static app over HTTPS (required for installability).
2. Open app.html in Chrome on Samsung.
3. Tap menu and Add to Home screen / Install app.
4. Launch from icon and verify standalone mode (no browser chrome).
5. In Settings, import seed JSON.
6. Enable airplane mode and verify gameplay works.

## 6) Sync Design (Phone <-> Web/PC)

There are three levels. Start with Level A and grow to B/C.

### Level A: Manual File Sync (Already close to ready)

- Export seed/progress JSON from phone.
- Transfer file to PC (cloud drive, USB, message app).
- Import on web/PC app.

Pros:
- No backend required.
- Private and simple.

Cons:
- Manual process.
- User can forget to sync.

### Level B: Same-WiFi Local Sync (No public cloud)

- PC hosts a small sync endpoint on local network.
- Phone discovers endpoint via QR code or typed LAN URL.
- Phone uploads progress snapshot and can download latest merged snapshot.

Pros:
- No public server.
- Convenient at home.

Cons:
- Requires PC online on same network.

### Level C: Cloud Sync (Best UX)

- Add lightweight sync API with user identity.
- Phone/web push and pull encrypted snapshots.
- Merge on server or client with conflict metadata.

Pros:
- Automatic, cross-device, cross-network.

Cons:
- Requires backend hosting and auth.

## 7) Data Contract for Sync

Use a stable JSON schema with versioning.

Top-level fields:
- schemaVersion
- deviceId
- userId
- exportedAt
- baselineHash
- settings
- progress
- optional eventLog

Progress fields:
- playtime
- wordStats by wordId
- levelStats by mode:level

Each mutable record should include:
- updatedAt
- updatedByDevice

## 8) Conflict Resolution Policy

Use deterministic merges:

- Word score: keep max score.
- Level score/perfect: keep max.
- Playtime: sum deltas when possible.
- Last entered timestamp: keep newest.
- Settings: last-writer-wins by updatedAt.

If baselineHash differs:
- Run migration map if available.
- Otherwise preserve progress keys that still exist and report skipped ids.

## 9) Security and Privacy

- Do not store sensitive secrets in exported files.
- Add optional PIN-based encryption for exported snapshots.
- If cloud sync is enabled, require auth and HTTPS.
- Keep audit metadata (deviceId, exportedAt, import result).

## 10) Implementation Roadmap

### Phase 1 (Now)

- Keep local-first runtime as default.
- Maintain import/export in Settings.
- Add schemaVersion and metadata to exports.
- Add import validation errors shown in UI.

Exit criteria:
- Fresh install + seed import works offline end-to-end.

### Phase 2

- Separate baseline export and progress export actions.
- Add auto-backup reminder in app.
- Add import preview (counts, version, last update).

Exit criteria:
- Non-technical user can backup/restore without docs.

### Phase 3

- Implement Level B local sync endpoint and QR pairing.
- Add sync status indicator.

Exit criteria:
- Phone and PC sync in under 30 seconds on same WiFi.

### Phase 4

- Implement Level C cloud sync with authentication.
- Add background sync with retry/backoff.

Exit criteria:
- Cross-network, multi-device sync with deterministic merges.

## 11) QA Checklist

- Installability passes in Chrome (Manifest + SW + HTTPS).
- Offline launch works after first cache.
- Seed import success with full dataset.
- Export file can be re-imported on another device.
- Settings changes persist and apply mode constraints.
- Merge logic produces expected outcomes for conflicting edits.

## 12) Recommended Next Tasks in This Repo

1. Add export metadata fields: schemaVersion, exportedAt, deviceId.
2. Add import validation panel in Settings (not just alerts).
3. Split export into Baseline Export and Progress Export.
4. Add optional combined Backup Export.
5. Add simple local sync prototype endpoint for same-WiFi pairing.
