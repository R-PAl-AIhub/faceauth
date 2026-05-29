# Offline Face Recognition + Liveness — Solo Build Plan (→ June 5)

**Reality baseline:** 1 person, from zero, ~4–5 hrs/day × 7 days ≈ 30 hrs. Plan is scoped to ship a *flawless vertical slice*, not the full spec. Every "extra" hour hardens the slice; it does not widen scope.

---

## 1. Project Overview (what you are actually building)

A React Native app that authenticates field personnel **with no internet**:

1. **Enroll** a person once: capture face → run on-device model → store a 128/512-dim *embedding vector* (never the raw image) in encrypted local storage.
2. **Verify** later, offline: capture face → embedding → compare to stored vector by cosine similarity → match/no-match.
3. **Liveness gate** before verify counts: app issues a *random challenge sequence* (blink, then turn head) that must be completed live → defeats photo and pre-recorded-video replay.
4. **Sync & purge**: when network returns, push the embedding + attendance record to the cloud (AWS), then delete the local biometric row.

The "AI" is two small TFLite models running on the phone CPU. No server inference. No training from scratch.

---

## 2. Literature Synthesis (focused — the papers that drive decisions)

40-paper reviews are for theses; they earn 0 hackathon marks and cost you build days. Below are the 12 that actually change a technical decision. Each weakness column tells you what NOT to repeat.

| # | Paper / Work | Key idea | Method | Weakness / Gap | What you take from it |
|---|---|---|---|---|---|
| 1 | MobileFaceNets (Chen et al., 2018) | High-accuracy FR in <1M params | MobileNetV2 + Global Depthwise Conv, ArcFace loss | Trained on MS-Celeb-1M (dataset license baggage); no liveness | Your recognition core. ~4MB, 99.55% LFW. Use pretrained, don't train. |
| 2 | ArcFace (Deng et al., 2019) | Additive angular margin loss | Margin on hypersphere | Heavy backbones in original; not edge-first | Use as the *loss the pretrained MobileFaceNet already used*; gives clean cosine-distance matching |
| 3 | FaceNet (Schroff et al., 2015) | Embeddings + triplet loss | Euclidean embedding space | Large model | Justifies the "store a vector, compare by distance" architecture |
| 4 | MobileNetV2 (Sandler et al., 2018) | Inverted residuals, linear bottleneck | Depthwise separable conv | Generic backbone, not face-tuned | Why MobileFaceNet is small + fast |
| 5 | MTCNN (Zhang et al., 2016) | Joint face detect + align | Cascaded CNN | Slower than single-shot detectors on mobile | Alternative aligner; prefer BlazeFace for speed |
| 6 | BlazeFace (Bazarevsky et al., 2019) | Sub-ms face detection on mobile | Single-shot, GPU-friendly | Detection only, no recognition/liveness | Open-source detector + landmarks for cropping & blink |
| 7 | Improved MobileFaceNet / MMobileFaceNet (Hassanpour et al., 2023) | Better cross-ethnicity accuracy | SAM optimization, WebFace42M subset | Still needs fine-tune for niche demographics | Cite as your path to the "Indian demographics" claim (future work) |
| 8 | Deep Learning for Face Anti-Spoofing: A Survey (Yu/Qin/Zhao, 2021) | Taxonomy of PAD | Survey of handcrafted→DL→rPPG | Passive cues need long video; rPPG impractical on mid-range | Justifies choosing *active challenge-response* over passive CNN PAD |
| 9 | LwFLNeT (Shinde et al., 2025) | Lightweight dual-stream PAD CNN | Parallel dropout | Strong within-dataset, **degrades cross-dataset** | Evidence that trained PAD won't generalize to judge's lighting → avoid relying on it |
| 10 | SpecDiff (Ebihara et al., 2022) | Flash specular-reflection liveness | Specular + diffuse reflection | Needs controlled flash; fails in harsh sunlight | Why outdoor lighting breaks reflection-based liveness |
| 11 | SqueezeFacePoseNet (2020) | Cross-pose FR at 4.4MB | Adapted SqueezeNet | Lower accuracy than MobileFaceNet on deployment | Confirms MobileFaceNet as best size/accuracy pick |
| 12 | rPPG liveness works (multiple) | Pulse from skin color change | Remote photoplethysmography | Needs stable long video, fails on motion/light | Explicitly out-of-scope; name as a rejected option (shows you knew it) |

### Five cross-field gaps (your Gap Analysis)
- **G1 — Cross-dataset / real-world generalization collapse.** PAD models that score >99% in-lab fail outdoors. → You sidestep with active liveness.
- **G2 — Demographic bias.** Most FR/PAD trained on Western/East-Asian sets; Indian-demographic robustness underreported. → Your honest benchmarking + roadmap addresses this.
- **G3 — Liveness usability vs. security tradeoff.** Strong liveness (rPPG, multi-frame CNN) is slow/heavy; fast liveness (single blink) is spoofable by video. → Your *randomized multi-challenge* hits both.
- **G4 — End-to-end offline deployment is rarely shown.** Papers benchmark accuracy, not a working offline app with secure storage + sync/purge. → That whole pipeline IS your contribution.
- **G5 — Biometric privacy at the edge.** Few store only embeddings + encrypt + purge. → Privacy-by-design is a free differentiator.

---

## 3. Gap → Your Differentiator (Innovation Opportunities)

| Gap | What most teams will do | Your move (award-winning) |
|---|---|---|
| G3 liveness | One blink check (spoofable by a video) | **Randomized challenge sequence** (order shuffles each attempt) → replay-resistant. Demo an attack *failing* on stage. |
| G4 offline | Fake "sync" = console log | **Real offline→online cycle**: enroll in airplane mode, restore network, watch upload + local purge. |
| G1 generalization | Claim 95%+ with no proof | **Live on-device benchmark readout** (model MB, inference ms) shown in-app. Measured > claimed. |
| G5 privacy | Store face images | **Embeddings only, AES-encrypted, auto-purged.** State it explicitly in docs + UI. |
| G2 demographics | Silent | Honest: "benchmarked on N diverse faces, fine-tune roadmap defined." Judges reward honesty over inflated numbers. |

**The one-line pitch:** "A fully offline, privacy-by-design face auth that resists video replay via randomized liveness, with a real sync-and-purge to AWS — benchmarked live on a mid-range phone."

---

## 4. Constraint Compliance Matrix (do not break these)

| # | Constraint | How the plan meets it | Risk |
|---|---|---|---|
| 1 | React Native, Android + iOS | Expo + RN: one codebase, genuinely cross-platform. iOS binary via EAS cloud build (no Mac needed). Demo Android. | iOS *testing* needs a Mac/iPhone — borrow one if a live iOS demo is required. |
| 2 | Model ≤ ~20MB | MobileFaceNet int8 ≈ 4MB + face detector ≈ 1–2MB. Total well under. | None. |
| 3 | < 1s recognize + liveness, mid-range | int8 TFLite inference ~40–100ms; liveness is a few frames. | Keep frame size small (112×112 for FR, downscaled for detect). |
| 4 | Android 8+ / iOS 12+, 3GB RAM, no GPU | TFLite CPU (XNNPACK) path. No GPU dependency. | Test on your actual phone, not just emulator. |
| 5 | >95% accuracy, Indian demographics, varied light | Pretrained MobileFaceNet >95% on standard sets; report measured numbers honestly; demographic fine-tune = roadmap. | Don't *claim* Indian-demographic accuracy you haven't measured — judges may probe. |
| 6 | Open-source only, share source, no license | Expo, RN, VisionCamera, fast-tflite (MIT). Use **MIT/Apache MobileFaceNet weights** + **MediaPipe/BlazeFace (Apache-2.0)** for detection. | ML Kit is free+offline but not open-weight → prefer the open detector to be safe. Verify model license before submitting. |
| D1 | Working prototype + source | GitHub repo, public, README with build steps. | Commit daily. |
| D1a | Offline liveness anti-spoof | Randomized blink + head-turn challenge. | — |
| D1b | Sync + purge to AWS | Queue → AWS (S3/DynamoDB via free tier or Amplify) on reconnect → delete local. | If AWS setup stalls, ship the cycle to any cloud and label AWS as the target; but try AWS since spec names it. |
| D2 | PPTX/PDF + technical docs | Architecture diagram, integration steps, real benchmarks. | Build it Day 6, not deadline night. |

---

## 5. Locked Tech Stack

- **App:** Expo (dev client, NOT Expo Go — you need native modules) + React Native.
- **Camera + frames:** `react-native-vision-camera` (v4) + `react-native-worklets-core`.
- **Frame resize:** `vision-camera-resize-plugin` (frame → model input bytes).
- **Inference:** `react-native-fast-tflite` (int8 TFLite, XNNPACK CPU).
- **Recognition model:** MobileFaceNet `.tflite` (int8), MIT/Apache-licensed weights. Input 112×112×3, output embedding vector.
- **Face detect + landmarks (for crop + blink + yaw):** open-source — BlazeFace/MediaPipe TFLite, OR `react-native-vision-camera-face-detector` (easier; ML Kit-backed, free/offline — note the open-source caveat in §4).
- **Local storage:** `expo-sqlite` for records + `expo-secure-store` (or `react-native-mmkv` encrypted) for the encryption key / embeddings. AES via `expo-crypto`.
- **Sync target:** AWS — Amplify or direct S3/DynamoDB with temporary creds. Fallback: Supabase/Firebase if AWS auth eats too long.
- **Build/deploy:** EAS Build (Android APK for demo; iOS build artifact for compliance).
- **Repo:** GitHub, public, MIT license file.

---

## 6. Architecture

```
┌─────────────────────────── React Native (Expo dev client) ───────────────────────────┐
│                                                                                        │
│  VisionCamera ──frame──► Frame Processor (worklet)                                      │
│                              │                                                          │
│            ┌─────────────────┼──────────────────┐                                      │
│            ▼                 ▼                   ▼                                      │
│   Face Detector        Liveness FSM        Resize plugin                               │
│   (bbox, eyes, yaw)   (blink→turn, random)  (crop→112×112)                             │
│            │                 │                   │                                      │
│            └─────────────────┴──────────┬────────┘                                     │
│                                          ▼                                              │
│                              MobileFaceNet TFLite (int8, CPU)                           │
│                                          │  embedding[ ]                                │
│                                          ▼                                              │
│   Enroll: store           Cosine-similarity match ◄── encrypted SQLite (embeddings)    │
│           encrypted   ─────────────────────────────────────────┐                       │
│                                          │ match/no-match       │                       │
│                                          ▼                      ▼                       │
│                                   Attendance record       Sync Queue                    │
│                                                                 │ (on network up)       │
│                                                                 ▼                       │
│                                                        AWS (S3/DynamoDB) ─► purge local │
└────────────────────────────────────────────────────────────────────────────────────┘
```

Liveness FSM (finite state machine): `IDLE → CHALLENGE_1 (e.g. BLINK) → CHALLENGE_2 (e.g. TURN_LEFT) → LIVE_CONFIRMED → run recognition`. Challenge order randomized per attempt. Each state validated from detector outputs (eye-open probability crossing low→high for blink; yaw angle exceeding threshold for turn) within a timeout.

---

## 7. Atomic Roadmap (Day 0 → Day 7)

Each day ends with a **GATE** — do not move on until it passes. If a gate slips, cut scope, don't add days.

### DAY 0 — Tonight (1–2 hrs): environment, no app logic
1. Install Node LTS, then: `npm i -g eas-cli`
2. `npx create-expo-app@latest faceauth --template blank-typescript`
3. `cd faceauth && npx expo install expo-dev-client`
4. Create free Expo account: `eas login`
5. Init git, push empty repo to GitHub (public, add MIT LICENSE).
6. **GATE:** repo exists, `npx expo start --dev-client` launches the bundler with no errors.

### DAY 1 — Camera on your phone (live feed only)
1. `npx expo install react-native-vision-camera react-native-worklets-core`
2. Add worklets plugin to `babel.config.js` plugins: `'react-native-worklets-core/plugin'`.
3. Add camera permissions to `app.json` (Expo VisionCamera config plugin).
4. `eas build --profile development --platform android` → install the dev build APK on your phone (this is the step that lets native modules run; Expo Go cannot).
5. Render `<Camera>` full screen with front device; request permission on mount.
6. **GATE:** live front-camera feed on your physical phone. Nothing else. (This step breaks most solo devs — protect the buffer hours for it.)

### DAY 2 — Get an embedding out of one frame
1. `npx expo install react-native-fast-tflite vision-camera-resize-plugin`
2. Add `'tflite'` to `assetExts` in `metro.config.js`.
3. Drop `mobilefacenet.tflite` (int8, 112×112 input) into `assets/`. Verify input/output tensor shapes (log them).
4. Write a frame processor: resize frame → 112×112×3 uint8 → `model.runSync([input])` → log the output vector.
5. **GATE:** console prints a fixed-length numeric embedding from a live frame, ~tens of ms per run.

### DAY 3 — Enroll + Verify (the core)
1. `npx expo install expo-sqlite expo-secure-store expo-crypto`
2. Implement `enroll(name)`: capture 1 good frame → embedding → store `{name, vector, createdAt}` in SQLite. (Store vector as JSON or base64 float array.)
3. Implement `cosineSimilarity(a, b)`; threshold ≈ 0.5–0.6 (tune on yourself).
4. Implement `verify()`: live embedding → max similarity over stored → match if ≥ threshold; show name + score.
5. Minimal 2-screen UI: Enroll, Verify. Plain, functional.
6. **GATE:** you enroll yourself, verify = match; a different face = no-match. Screenshot/log the scores.

### DAY 4 — Liveness gate (the differentiator)
1. Add face detector (eye-open probability L/R + head yaw). Easiest: `react-native-vision-camera-face-detector` (note open-source caveat) or BlazeFace TFLite for full compliance.
2. Implement blink: eye-open prob goes high→low→high within ~1.5s.
3. Implement head-turn: |yaw| exceeds ~20° then returns.
4. Build the liveness FSM with **randomized 2-step challenge**; on-screen instructions ("Blink", then "Turn left"); timeout = fail.
5. Recognition only runs *after* `LIVE_CONFIRMED`.
6. **GATE:** holding a photo/your laptop showing your face → liveness fails (no blink/turn). Live you → passes. This is your headline demo moment — rehearse it.

### DAY 5 — Encryption + Sync & Purge
1. Encrypt embeddings at rest: generate an AES key in secure-store; encrypt vector blobs before SQLite insert.
2. Build a `pendingSync` queue table.
3. Network listener (`@react-native-community/netinfo`): on reconnect, upload pending records to **AWS** (S3 putObject or DynamoDB putItem via Amplify or pre-signed endpoint), mark synced, then **delete local biometric rows** (purge).
4. Fallback if AWS auth stalls >90 min: point sync at Supabase/Firebase, keep AWS as documented target.
5. **GATE:** airplane mode → enroll/verify works + record queued. Turn network on → record appears in cloud console → local row gone. Record this full cycle on video now (backup demo).

### DAY 6 — Benchmarks, demo, docs
1. Add in-app readout: model size (MB), measured inference time (ms, averaged over 20 runs), liveness pass time. Real numbers from your phone.
2. Run a small honest accuracy check (you + a few faces); log match scores. Report as measured, with sample size stated.
3. Record the primary demo video: **airplane mode ON** → enroll → liveness blocks a photo → verify live → network on → sync → purge. Under 2 minutes.
4. Build the PPTX/PDF: problem, architecture (use §6 diagram), liveness design rationale (cite the survey: passive PAD fails cross-dataset → active challenge), constraint-compliance table (§4), benchmarks, roadmap (§8).
5. Clean README: setup, build, run, model license note.
6. **GATE:** deck done, demo video saved, repo builds from a clean clone.

### DAY 7 — Buffer + submit early
1. Fix the one thing that broke. Add nothing new.
2. If (and only if) everything is solid: add a third liveness option (smile) to randomize from 3 — extra robustness points.
3. Final pass on docs and benchmarks.
4. **Submit by midday, not deadline night.** Servers crash near deadlines.
5. **GATE:** submission confirmed received.

---

## 8. Scalability Roadmap (for the deck — 20 marks)

- Demographic fine-tune of MobileFaceNet on an Indian-demographic set (cite MMobileFaceNet/SAM approach).
- iOS parity: full device testing + CoreML delegate.
- Liveness upgrade: add passive depth/texture cue as a second factor (defense in depth).
- Server side: AWS Cognito identities, S3 + DynamoDB at scale, batch sync, conflict resolution.
- Federated enrollment: multiple field devices, central de-dup.

---

## 9. Research-Grade Extensions (for the "academic reviewer" lens)

- **Experiments:** cross-lighting accuracy (sun/shade/low-light) curves; latency vs. RAM on 3–4 device tiers.
- **Ablations:** int8 vs fp16 (size/accuracy/speed); 1-challenge vs randomized 2-challenge liveness (spoof success rate vs replay video).
- **Benchmarks:** your model vs SqueezeFacePoseNet / MobileNetV2-FR on size/speed/accuracy.
- **Novel metric:** "Replay Resistance Rate" — % of pre-recorded-video attacks defeated by randomized challenge ordering.
- **Open questions:** can active-challenge liveness + light passive cue beat cross-dataset HTER collapse on a $150 phone? Demographic fairness gap of int8-quantized FR.
- **Publication venue fit:** workshop paper on *practical offline edge biometrics with privacy-by-design* (the under-covered G4/G5 gaps).

---

## 10. Risk Register

| Risk | Likelihood | Mitigation |
|---|---|---|
| Day 1 native build fails | High | Use EAS dev build, not bare RN; your buffer hours live here |
| TFLite tensor shape mismatch | Med | Log shapes Day 2; pick a model with documented 112×112 I/O |
| iOS not testable | High | EAS iOS artifact + Android demo + honest docs; borrow a Mac if live iOS required |
| Liveness flaky in your room's light | Med | Tune thresholds on your phone; test near a window |
| AWS auth rabbit-hole | Med | 90-min timebox, then Supabase fallback, AWS as documented target |
| Model license unclear | Med | Verify MIT/Apache before submit; swap if needed |
| Submit-night server crash | Low/High impact | Submit Day 7 midday |

---

**Single most important rule:** a solo dev who ships a narrow demo that works *flawlessly with airplane mode on* beats any team that shipped a broad demo that half-works. Protect the slice.
