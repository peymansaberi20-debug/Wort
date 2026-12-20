# Unregelmäßige Verben – Änderungen

Dateien (Pfade wie im Repo, einfach ersetzen):
- src/views/IrregularVerbsTrainer.tsx
- src/App.tsx (nur 1 Zeile: onSaveWord={handleSaveWord} beim IrregularVerbsTrainer)

1. Tab-Reihenfolge: آموزش · جدول مرور · تمرین
2. Niveauwahl im Jadval unabhängig von der im Training (eigener State)
3. Training: alle Beschreibungstexte entfernt – nur Niveau + Anzahl
4. Jadval: unbekanntes Verb -> automatisch de.wiktionary als Zeile (Markierung W); ➕ öffnet das Fenster Kategorie + schnell/halb/komplett
5. Gleiche Schriftgröße (13px) in allen 4 Spalten
