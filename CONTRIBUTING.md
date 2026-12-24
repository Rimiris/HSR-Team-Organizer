# Jak rozwijać projekt / Contributing

1. Rozpakuj projekt lub sklonuj swoje repozytorium.
2. Wprowadź zmiany w odpowiednim pliku:
   - `index.html` — struktura i elementy UI;
   - `styles.css` — motywy, layout, kolory;
   - `data.js` — katalog postaci, aliasy, kopie rekomendacji i źródła;
   - `app.js` — filtrowanie, profile, parser HoYoLAB, wybór i walidacja buildów, UI AI;
   - `server.py` — lokalny serwer i opcjonalna integracja Ollama;
   - `start_windows.ps1` — bootstrap Pythona dla Windows.
3. Uruchom aplikację lokalnie z `START_WINDOWS.bat` lub `python3 server.py --offline`.
4. Przejdź `python test_server.py` i wykonaj ręczny test bieżącej funkcji.
5. Otwórz pull request z opisem zmiany i krokami odtworzenia. Nie dodawaj kluczy
   API, prywatnych profili, zrzutów HoYoLAB ani cudzych grafik bez zgody.

Nie ma obowiązkowych frameworków, kompilatora JS ani zewnętrznych bibliotek
Pythona. Zmiany w frontendzie można sprawdzić przez odświeżenie przeglądarki.
Launcher odczytuje oficjalny manifest przez HTTPS, wybiera wyłącznie
zgodne stabilne wydanie i sprawdza jego SHA-256 przed rozpakowaniem.
Sprawdź dozwolone rodziny wersji i manifest awaryjny przy aktualizacji.
Nigdy nie usuwaj kontroli sumy dla wygody.

Kod projektu jest dostępny na MIT (LICENSE). Źródła osób trzecich są opisane
w THIRD_PARTY_NOTICES.md.
