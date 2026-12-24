# Third-party notices / Źródła i prawa osób trzecich

The project's original code and documentation are offered under the MIT license
in LICENSE. That license does not grant rights to third-party game assets,
trademarks, website content or services.

## Fribbels HSR Optimizer

<https://github.com/fribbels/hsr-optimizer>

Copyright (c) 2024 Fribbels. MIT license reproduced in
`licenses/Fribbels-MIT.txt`. The catalog snapshot and some reference scoring
configurations in `data.js` are derived from public game_data.json and
character configuration files of that project; the organizer also reads
those files at runtime, without executing the downloaded TypeScript.
Fribbels is a separate project, not the publisher of this organizer.

## Game assets and names

Honkai: Star Rail and Zenless Zone Zero, their characters, names, imagery and
related marks are associated with HoYoverse and their respective rights
holders. This is an unofficial fan tool, not affiliated with or endorsed by
HoYoverse. The MIT license for the code does not license game artwork.
The open-source archive intentionally contains no embedded character portraits.
The application may reference externally hosted avatar URLs at runtime or use
local, user-supplied files in `portraits/`. Missing images show initials.
The owner of a repository should check applicable fan-content and asset-use
rules before publishing. Local personal assets are ignored by Git.

## Guide sources

The hand-prepared build recommendations are summarized factual game information
from public guides (Icy Veins and HoyoBuild), with source links in data.js and
the application. No full guide articles or screenshots are included. Guide
authors and site owners retain rights to their material. Do not treat the
MIT license for original code as a license to copy third-party guide content.

## Python / Windows bootstrap

The Windows launcher can obtain a stable Python 3.13 or 3.14 embeddable
distribution directly from the Python Software Foundation. It uses the official
install-manager index (<https://www.python.org/ftp/python/index-windows.json>)
or the version-specific release manifest as a fallback. The runtime is
downloaded separately, SHA-256 verified against that HTTPS manifest,
and cached locally. It is not included in this archive. Python is
subject to its own licensing and bundled notices:
<https://docs.python.org/3/license.html>.

## Optional Ollama / local models

<https://ollama.com/> – separately installed software; not bundled. The
local model's license applies to its weights. Qwen2.5:7b is one optional
example (<https://ollama.com/library/qwen2.5:7b>); no model weights are
distributed in this archive. The organizer does not use a paid inference API.
