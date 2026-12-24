# Security

- The Free edition does not read OpenAI keys or call external AI generation APIs.
- The backend binds only to 127.0.0.1:8765, validates Host/Origin and POST content types, and does not enable CORS. Do not expose the port to the internet.
- Optional AI communicates only with local Ollama at 127.0.0.1:11434, without proxies, redirects, keys or web tools. Installed local GGUF models are allowed; remote alias metadata is rejected. Set OLLAMA_NO_CLOUD=1 or disable cloud features in Ollama configuration. The organizer does not manage external process configuration.
- Public Fribbels data is fetched by the frontend over HTTPS. Personal profiles, HoYoLAB data and notes remain in the browser. Do not publish private exports or portraits.
- The launcher verifies the official runtime SHA-256 before extraction and does not disable TLS security.
- Report vulnerabilities privately to the repository maintainer and do not publish secrets.
