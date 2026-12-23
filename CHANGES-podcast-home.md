# Podcast: Apple-Podcasts-style home

New: src/components/pod/PodHome.tsx
Changed: src/views/PodcastView.tsx, src/components/pod/PodPlayer.tsx

- Search, text-only checkbox and category buttons are docked above the main tabs (desktop: bottom of the section). The mini player sits above the dock.
- "Weiter" is now a row of artwork tiles; its separate tab is gone.
- Abos / Favoriten / Neu / Gemerkt: compact two-column, horizontally scrolling cards (max 30 each); the menu button and the heading open the full list.
