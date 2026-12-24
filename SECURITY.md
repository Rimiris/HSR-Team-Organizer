# Bezpieczeństwo

- Wersja Free nie odczytuje kluczy OpenAI ani nie wywołuje zewnętrznego API generowania AI.
- Backend Organizera binduje wyłącznie 127.0.0.1:8765, sprawdza Host/Origin oraz typ treści
  dla operacji POST i nie udostępnia CORS. Nie wystawiaj portu w internecie.
- Opcjonalne AI komunikuje się tylko z lokalną Ollama 127.0.0.1:11434, bez proxy, bez
  przekierowań, bez kluczy i bez narzędzi internetowych. Dozwolone są zainstalowane lokalne
  GGUF; metadane zdalnych aliasów są odrzucane. Włącz OLLAMA_NO_CLOUD=1 lub wyłącz chmurę
  w konfiguracji Ollama. Organizer nie zarządza konfiguracją zewnętrznego procesu.
- Publiczne dane Fribbels pobierane są ze źródła HTTPS przez frontend. Własne profile,
  dane HoYoLAB i notatki pozostają w przeglądarce. Nie publikuj prywatnych eksportów ani portretów.
- Launcher weryfikuje SHA-256 oficjalnego runtime przed rozpakowaniem. Nie wyłącza zabezpieczeń TLS.
- Jeśli znajdziesz lukę, skontaktuj się prywatnie z opiekunem repozytorium i nie publikuj sekretów.
