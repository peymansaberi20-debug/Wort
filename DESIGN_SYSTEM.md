# Wort — Design System

Alle Werte leben in `src/styles/tokens.css`. Komponenten nutzen nur Token-Klassen, nie Hex-Werte.

## Farben (Tailwind-Klassen)
| Rolle | Klassen |
|---|---|
| Seite / Karte / vertieft | `bg-page` / `bg-card` / `bg-sunken` |
| Text / gedämpft / schwach | `text-ink` / `text-muted` / `text-subtle` |
| Linien | `border-line` |
| Primär (Text, Rahmen, Icons) | `text-primary`, `border-primary` |
| Primär gefüllt (mit weißer Schrift) | `bg-primary-solid` (hover: `bg-primary-strong`) |
| Primär getönt | `bg-primary-soft`, `bg-primary/10`, Rampe `primary-50…950` |
| Akzent (nur wichtig: Review-Button, schwere Wörter, „dringend“) | `bg-accent-solid text-on-accent`, `text-accent`, `bg-accent-soft` |
| Gefahr | `text-danger`, `bg-danger-soft` |

`dark:`-Varianten sind für Token-Klassen unnötig – die Variablen wechseln automatisch.

## Paletten
`paper` (Standard), `forest`, `anthracite`, `nordsee` – gesetzt per `<html data-palette>`; Auswahl in Einstellungen → Darstellung. Neue Palette: Variablenblock in `tokens.css` + Eintrag in `src/utils/palettes.ts`.

## Nicht themisierbar (bewusst fest)
der/die/das-Badges (blue / pink-rose / emerald) und Kasusfarben `.vp-case-a/d/g`.

## Radius · Schatten · Schrift · Abstand
- Radius: `rounded-lg` 8px (Chips) · `rounded-xl` 12px (Buttons, Inputs, Karten) · `rounded-2xl` 16px (Modals, Hero) · `rounded-full`
- Schatten: `shadow-sm` Karten · `shadow-md` angehoben · `shadow-lg` Overlays
- Schrift: `text-2xs` 11 (nur Badges) · `xs` 12 · `sm` 14 · `base` 16 · `lg` 18 · `xl` 20 · `2xl` 24 · `3xl` 30
- Abstand: Tailwind-4px-Raster (`1`=4px … `4`=16px, `6`=24px); keine freien px-Werte für Padding/Margin.

## Gemeinsame Bausteine (immer diese verwenden)
| Zweck | Baustein |
|---|---|
| Karte / Input / Chip / Button | `src/components/ui.ts` |
| Meldung / Bestätigung | `showToast`, `askConfirm` (`src/utils/feedback.ts`) – nie `window.alert/confirm` |
| Niveau A1–C2 | `LevelChips` |
| Kategorie (einfach/mehrfach) | `CategoryMultiSelect` (`single`) |
| Suche | `SearchInput` + `norm` / `matches` (`src/utils/text.ts`) |
| Sortierung | `SortSelect` + `SORT_LABELS` |
