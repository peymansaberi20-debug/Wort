# Flashcard skin (Vorder- und Rückseite einheitlich)

Geänderte Dateien (Pfade wie im Repo, einfach ersetzen):
- src/index.css  -> neue Klasse .fc-skin (Relief, Verlauf aus Theme-Farben, Glanz nur beim Umdrehen)
- src/views/ExercisesView.tsx -> beide Flashcard-Seiten nutzen .fc-skin statt bg-card / bg-primary-soft

Performance: nur transform/opacity animiert, kein Dauer-Loop, keine neuen Assets.
Alle Themes: Farben kommen aus --c-card / --c-primary-soft / --c-line / --c-primary.
