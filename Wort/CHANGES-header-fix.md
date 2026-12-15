# Header-Vereinheitlichung (Übungen)

Alle Dateien unter denselben Pfaden wie im Repo ersetzen (Ordnerstruktur beibehalten).

- src/components/ExerciseHeader.tsx — einziger Standard-Header (Titel rechts, ✕ links außen, Hilfe, optionale Tools), einheitlicher Abstand oben
- src/views/ExercisesView.tsx — äußerer Header nutzt ExerciseHeader; nvv, Redemittel, „Freies Wiederholen“ ebenfalls
- src/components/GameTab.tsx, src/App.tsx — GramPanel nutzt denselben Header; ✨-Button als Icon im App-Stil
- src/components/SynAntTrainer.tsx — innerer Titel + ✕ entfernt (war doppelt)
- src/components/FullExam.tsx — innerer Titel + „Zurück“ entfernt; „خروج“ im laufenden Test heißt jetzt „رها کردن آزمون“
- src/components/HoerenTrainer.tsx, WordFamilyTrainer.tsx, WordwallHub.tsx, ExamHub.tsx — gleicher Header
