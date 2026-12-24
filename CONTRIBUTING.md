# Contributing

1. Extract the project or clone your repository.
2. Make changes in the appropriate file:
   - `index.html` — structure and UI elements;
   - `styles.css` — themes, layout and colors;
   - `data.js` — character catalog, aliases, cached recommendations and sources;
   - `app.js` — filtering, profiles, HoYoLAB parser, build selection and validation, AI UI;
   - `server.py` — local server and optional Ollama integration;
   - `start_windows.ps1` — Windows Python bootstrap.
3. Run locally using `START_WINDOWS.bat` or `python3 server.py --offline`.
4. Run `python test_server.py` and manually test the affected feature.
5. Open a pull request describing the change and reproduction steps. Do not include API keys, private profiles, HoYoLAB exports or third-party artwork without permission.

No frameworks, JS compiler or external Python libraries are required. Refresh the browser to test frontend changes. The launcher reads the official manifest over HTTPS, selects a compatible stable release and verifies its SHA-256 before extraction. Check allowed version families and the fallback manifest when updating. Never remove checksum verification for convenience.

Project code is MIT-licensed (LICENSE). Third-party sources are documented in THIRD_PARTY_NOTICES.md.
