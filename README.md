## Why does the first public release start at version 11.0?

You might be wondering why the first public release is version 11.0 instead of 1.0.

This project was originally developed for my personal use. It went through multiple private versions, improvements, bug fixes and experiments before I decided to make it publicly available.

Version 11.0 is simply the first version I decided to share with the community, not the first version of the project itself.

I hope you enjoy using it as much as I enjoyed developing it! :3
# HSR Team Organizer 11.0 Free — open source

An unofficial Honkai: Star Rail organizer with profiles, notes, themes, free online builds, HoYoLAB relic comparisons and optional local AI. MIT-licensed code.

## Windows (quick start)

1. Close the previous Organizer. Extract the entire ZIP into one folder (you can replace files from an earlier version).
2. Run `START_WINDOWS.bat`. On first launch, it downloads official portable Python, verifies SHA-256 against the manifest and caches a local copy. If you used 10.1.2–10.1.4, the verified runtime should be reused. No administrator privileges or system installation are required.
3. Your browser opens `http://127.0.0.1:8765/`. Keep the console open.
4. Select a team and use the free team analysis and build download/apply controls. No API key, API account or API credits are required.

Build selection and comparison use public Fribbels configurations and built-in, source-attributed guide recommendations. The app refreshes configurations, highlights substat priorities and common relic and planar sets. If a source is unavailable, it uses and labels a cached copy when available. Missing data is not guessed. Fribbels configurations are not guaranteed optimal builds for a specific team, full rotation simulations or rarity filters for every Light Cone.

## Optional local AI — no paid API

The regular Organizer works without AI. To further tailor recommendations to synergy and optional requirements, you can use an Ollama-supported model installed on your own computer:

1. Install Ollama: <https://ollama.com/download>. Check system requirements and disk space.
2. Run `ollama pull qwen2.5:7b` in a terminal, for example (Qwen2.5 7B, about 4.7 GB; <https://ollama.com/library/qwen2.5:7b>). This is a one-time download of model weights, not a subscription. The Organizer does not download them automatically.
3. Enable local-only mode as described at <https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features>: set `OLLAMA_NO_CLOUD=1` in the Ollama environment or `disable_ollama_cloud: true` in its configuration, then restart Ollama. No cloud login is needed. Choose a smaller model for limited GPU/RAM.
4. Find the optional local AI (Ollama) section, check Ollama, select an installed model and optionally enter requirements (e.g. 4-star Light Cone, E0).
5. Use the local AI build adjustment control. The app retrieves public data, sends it to the local model at 127.0.0.1:11434 and saves recommendations separately after validating names and stats. Unknown stats or missing data require manual correction.

Ollama runs locally and requires no key for local models. The Organizer does not give the model search tools, use cloud endpoints or accept models without verified local GGUF weights, remote aliases or redirects. Users are responsible for configuring their Ollama server; disabling its cloud features adds protection. The model analyzes supplied sources and cannot independently search the web. AI recommendations may be wrong even with sources in context. Older AI builds and their sources remain in profiles; old keys are neither read nor required.

**Ollama is optional.** If no model is installed, hardware is limited or the local server fails, use the free analysis control. Local inference consumes computer resources and energy, but the Organizer charges no credits or per-request fees.

## Mac/Linux, alternatives and security

Run `sh start_macos_linux.sh` or `python3 server.py` (Python 3.10+). No pip installation is required.
`START_WINDOWS.bat -Repair` repairs the verified runtime; `-Offline` disables optional local AI.
`START_WINDOWS.bat -PythonPath "C:\path\python.exe"` uses your own interpreter.
The frontend can be hosted statically (e.g. GitHub Pages); build retrieval depends on public sources and CORS. Local AI requires the local Organizer server and Ollama. Do not expose their ports to the internet.

## Preserving existing data

Using the same address (127.0.0.1:8765) and browser preserves profiles, themes, HoYoLAB data, saved builds and notes in localStorage. Before updating, export a JSON backup in the appearance and profiles section. For an earlier standalone file, export and import profiles. Free analysis switches the active source to downloaded recommendations; the previous description and saved AI build remain available as separate sources. Notes and relic comparisons are not deleted.

## Project structure

- `index.html`, `styles.css`, `app.js`, `data.js` — frontend, parsers, themes, profiles, catalog and sources.
- `server.py` — local file server and optional Ollama integration.
- `START_WINDOWS.bat`, `start_windows.ps1`, `start_macos_linux.sh` — launchers.
- `test_server.py`, `test_launcher_probe.py` — tests without paid requests.
- `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md` — licenses and documentation.
- `portraits/` — optional private artwork, ignored by Git.

Tests: `python test_server.py`, `python test_launcher_probe.py`. Ollama integration is tested with a simulated local API; actual quality and speed depend on the installed model and hardware.
Application code is MIT-licensed; external sources and models have separate licenses. This package contains no model weights, downloaded portraits, private profiles or keys. Included Fribbels sources have their own MIT license.

Sources: <https://github.com/fribbels/hsr-optimizer>, <https://docs.ollama.com/api/tags>, <https://docs.ollama.com/api/chat>, <https://www.python.org/ftp/python/index-windows.json>.
