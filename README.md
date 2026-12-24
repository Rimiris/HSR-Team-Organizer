## Dlaczego pierwsza publiczna wersja ma numer 11.0?

Pewnie zastanawiasz się, dlaczego pierwsze publiczne wydanie ma numer 11.0 zamiast 1.0.

Projekt początkowo tworzyłem na własny użytek. Przeszedł przez wiele prywatnych wersji, ulepszeń, poprawek błędów i eksperymentów, zanim zdecydowałem się go publicznie udostępnić.

Wersja 11.0 jest po prostu pierwszą wersją, którą postanowiłem podzielić się ze społecznością, a nie pierwszą wersją samego projektu.

Mam nadzieję, że korzystanie z niego sprawi Wam tyle frajdy, ile mi sprawiło jego tworzenie! :3
# HSR Team Organizer 11.0 Free — open source

Nieoficjalny organizer Honkai: Star Rail. Profile, notatki, motywy, darmowe buildy online,
porównanie reliców HoYoLAB i opcjonalne AI lokalne. Kod na licencji MIT.

## Windows (najszybszy start)

1. Zamknij poprzedni Organizer. Rozpakuj cały ZIP do jednego folderu (możesz zastąpić pliki wcześniejszej wersji).
2. Kliknij `START_WINDOWS.bat`. Przy pierwszym starcie launcher pobiera oficjalny portable Python,
   weryfikuje SHA-256 z manifestu i zapisuje lokalną kopię. Jeśli używałeś 10.1.2–10.1.4,
   sprawdzona kopia runtime powinna zostać użyta ponownie. Nie trzeba administratora ani instalacji systemowej.
3. Przeglądarka otworzy `http://127.0.0.1:8765/`. Zostaw konsolę otwartą.
4. Wybierz team i kliknij **Analizuj cały team za darmo → Pobierz i zastosuj darmowe buildy**.
   Nie potrzebujesz żadnego klucza, konta API ani środków na API.

Wybór i porównanie buildów to publiczne konfiguracje Fribbels i wbudowane, opisane
źródłowo rekomendacje poradnikowe. Aplikacja odświeża konfiguracje, wskazuje priorytety
substatów oraz wspólne zestawy i planary. Jeżeli źródło jest niedostępne, używa zapisanej
kopii (jeśli ją ma) i oznacza ją. Brak danych nie jest uzupełniany zgadywaniem.
Konfiguracje Fribbels nie są gwarantowanym najlepszym buildem konkretnego teamu;
nie są też pełną symulacją rotacji ani filtrem rarity wszystkich Light Cone.

## Opcjonalne AI lokalne — bez płatnego API

Zwykły Organizer działa bez AI. Jeżeli chcesz dodatkowo dopasowywać rekomendacje do
synergii i opcjonalnych wymagań, możesz użyć zainstalowanego na TWOIM komputerze
modelu obsługiwanego przez Ollama:

1. Zainstaluj Ollama: <https://ollama.com/download>. Sprawdź wymagania systemowe i wolne miejsce.
2. W terminalu wykonaj np. `ollama pull qwen2.5:7b` (model Qwen2.5 7B, około 4,7 GB;
   <https://ollama.com/library/qwen2.5:7b>). To jednorazowe pobranie własnych wag,
   a nie abonament. Nie jest ono wykonywane automatycznie przez Organizer.
3. Włącz tryb tylko lokalny zgodnie z <https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features>:
   ustaw `OLLAMA_NO_CLOUD=1` w środowisku Ollama lub `disable_ollama_cloud: true` w jej konfiguracji,
   i zrestartuj Ollama. Nie musisz logować się do usług chmurowych. Przy słabszym GPU/RAM wybierz mniejszy model.
4. W Organizerze znajdź **Opcjonalnie: dopasuj z lokalnym AI (Ollama)**, kliknij **Sprawdź Ollama**,
   wybierz zainstalowany model i opcjonalnie wpisz wymagania (np. 4★ Light Cone, E0).
5. Kliknij **Dopasuj buildy z lokalnym AI**. Program pobiera publiczne dane, przekazuje je do
   lokalnego modelu na 127.0.0.1:11434 i po weryfikacji nazw oraz statystyk zapisuje rekomendacje osobno.
   Jeśli wynik zawiera nieznaną statystykę lub brak danych, wymaga ręcznej korekty.

Ollama działa lokalnie i nie wymaga klucza przy lokalnych modelach. Organizer nie udostępnia narzędzi
wyszukiwania modelowi, nie używa chmurowych endpointów i odrzuca modele bez potwierdzonych lokalnych wag
GGUF, zdalne aliasy oraz przekierowania. Użytkownik odpowiada za konfigurację własnego serwera Ollama;
wyłączenie jego chmury jest dodatkowym zabezpieczeniem. Model analizuje dostarczone źródła, nie ma
samodzielnego wyszukiwania web. Rekomendacje AI mogą się mylić, nawet przy źródłach w kontekście.
Stare buildy AI i ich źródła pozostają w profilach; stare klucze nie są odczytywane ani potrzebne.

**Ollama nie jest wymagana.** Przy braku modelu, słabym GPU czy błędzie lokalnego serwera użyj
pierwszego przycisku darmowej analizy. Praca lokalnego modelu zużywa zasoby i energię komputera,
ale Organizer nie nalicza kredytów ani opłat za wywołania.

## Mac/Linux, alternatywy i bezpieczeństwo

`sh start_macos_linux.sh` lub `python3 server.py` (Python 3.10+). Nie trzeba pip.
`START_WINDOWS.bat -Repair` naprawia sprawdzony runtime, `-Offline` blokuje opcjonalne lokalne AI.
`START_WINDOWS.bat -PythonPath "C:\\ścieżka\\python.exe"` używa własnego interpretera.
Można otworzyć frontend statycznie (np. GitHub Pages); pobieranie buildów zależy od publicznych źródeł i CORS.
Lokalne AI wymaga lokalnego serwera Organizera i Ollama; nie udostępniaj ich portów w internecie.

## Zachowanie wcześniejszych danych

Przy tym samym adresie 127.0.0.1:8765 oraz tej samej przeglądarce profile, motywy,
HoYoLAB, zapisane buildy i notatki pozostają w localStorage. Przed aktualizacją zrób kopię JSON
w **Wygląd i profile**. Dla wcześniejszego pliku samodzielnego wyeksportuj i wczytaj profile.
Darmowa analiza zmienia aktywne źródło na pobrane rekomendacje; poprzedni opis i zapisany build AI
są nadal dostępne jako osobne źródła. Nie usuwa notatek ani porównań reliców.

## Struktura

- `index.html`, `styles.css`, `app.js`, `data.js` — frontend, parsery, motywy, profile, catalog i źródła.
- `server.py` — lokalny serwer plików i opcjonalna integracja Ollama.
- `START_WINDOWS.bat`, `start_windows.ps1`, `start_macos_linux.sh` — launchery.
- `test_server.py`, `test_launcher_probe.py` — testy bez płatnych zapytań.
- `LICENSE`, `THIRD_PARTY_NOTICES.md`, `CONTRIBUTING.md`, `SECURITY.md` — licencje i dokumentacja.
- `portraits/` — opcjonalne prywatne grafiki, ignorowane przez Git.

Testy: `python test_server.py`, `python test_launcher_probe.py`. Integrację Ollama testuje się
z symulowanym lokalnym API; prawdziwa jakość i szybkość zależą od zainstalowanego modelu i sprzętu.
Kod aplikacji MIT, zewnętrzne źródła i modele mają odrębne licencje. Paczka nie zawiera wag modeli,
pobranych portretów, prywatnych profili ani kluczy. Dołączone źródła Fribbels mają swoją licencję MIT.

Źródła: <https://github.com/fribbels/hsr-optimizer>, <https://docs.ollama.com/api/tags>,
<https://docs.ollama.com/api/chat>, <https://www.python.org/ftp/python/index-windows.json>.
