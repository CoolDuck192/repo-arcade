# Disposable app trials

The [Render launcher](https://repo-arcade-play.onrender.com/) shares one invite, one active trial and one launch budget across the four projects. See the [GNM setup](gnm-pilot.md) for the common controls. Configure secrets only on [repo-arcade-play](https://dashboard.render.com/web/srv-dcjitvt6e07s73d55gng/env). Do not enter them in the catalog, GitHub, a trial window or an image build.

Each of the three additional trials uses 2 CPUs, 4 GiB memory and a 10 GiB disk in the US. Trial containers have no outbound network access. Their private snapshots remain stored between launches and may incur storage costs. Keep one launcher instance. Each process defaults to three starts in total, with a 30-minute deadline per trial and automatic cleanup after three minutes without a heartbeat. Restarting the process resets its budget. Provider limits are important.

## VoiceStudio

[Start VoiceStudio](https://repo-arcade-play.onrender.com/try/voicestudio) with the shared invite. The dedicated trial runs the upstream CPU server and exposes its normalization, gallery upload and gallery playback features. It avoids installing weights and accepting model terms. The chime is synthesized locally without an external service. Select a peak level, process a sample and use the gallery player or Download WAV. Ending a trial clears the gallery. Files you download stay on your device.

To turn on speech, create a dedicated [ElevenLabs key](https://elevenlabs.io/app/settings/api-keys) with Text to Speech access and a low credit limit. Set `ELEVENLABS_API_KEY` on the launcher and choose Save and deploy. This is optional. An empty value keeps the chime available. A nonempty value displays the speech controls without a billable probe. A successful speech generation is required to confirm the key works.

Only an explicit Generate speech request sends the script to [ElevenLabs](https://elevenlabs.io/docs/api-reference/text-to-speech/convert). Render requests a single stock voice (George) with Flash v2.5 and wraps the 24 kHz PCM audio in a WAV header. VoiceStudio receives the audio and selected peak level. Its session credential is generated separately and stays server-side. There are three speech attempts per trial, at most 240 characters each, six chime attempts and one request at a time. Failures count toward these limits. No retries are automatic. Provider retention and billing are separate from sandbox deletion. Use fictional data.

## Immich and Twenty

[Immich](https://repo-arcade-play.onrender.com/try/immich) and [Twenty](https://repo-arcade-play.onrender.com/try/twenty) open a private, expiring app link in a new tab. Keep the launcher open. Close either tab or click End session to request deletion. The link grants access to one application port. Keep it private. The Immich session serves a same-origin frame on the sandbox so the outer tab can report closure while the application retains its opener policy. Both apps have their own temporary Postgres and Redis, using only loopback. Initial account setup is part of the trial. Choose a fictional address and a password you have never used. Upload only disposable material.

Immich includes VectorChord and photo management. No separate machine-learning service runs in this pilot. Twenty runs database migrations and a worker. First startup can take several minutes. External email, calendar and third-party sync require network access and are outside these trials.

## Operations

Check `/trial-config?project=gnm`, `/trial-config?project=voicestudio`, `/trial-config?project=immich` and `/trial-config?project=twenty` on the launcher. These are read-only readiness checks. Each project is enabled independently by its snapshot. The `speech` field reflects presence of a key, without testing it. End any running sessions before deploying.

For new pins, update the catalog and the versioned snapshot names in `pilot/config.mjs`. Review the VoiceStudio digest in `pilot/build-app.mjs` or the corresponding Dockerfile in `deploy/daytona`. Use a separate build credential and run `npm ci --prefix pilot`, then `node pilot/build-app.mjs voicestudio`, replacing the final argument with the project ID. This creates billable storage. Never rebuild from a visitor session. Use the [GNM build instructions](gnm-pilot.md) for that model. Test launching, an in-app action, closing and provider deletion before publishing. Check for orphaned trials by labels `app=repo-arcade` and `role=trial`. Keep the launcher key scoped to sandbox operations.
