# VoiceCraft — 3D Text to Speech Studio

A static, GitHub Pages-ready text-to-speech app with a premium 3D interface, multilingual voices, chunked playback, pause/resume, presets, theme toggle, accessibility improvements, and PWA support.

## Added improvements

- Premium 3D glassmorphism interface with animated hologram, depth shadows, glowing controls, and subtle tilt effects
- Chunked playback for long text
- Pause, resume, and stop controls
- Clear Text and Paste Sample buttons
- Voice search/filter
- Saved voice presets using localStorage
- Dark/light theme toggle
- Word count and estimated speech duration
- Better accessibility with labels, focus states, and aria-live status
- PWA support with manifest and service worker

## Files

- `index.html`
- `style.css`
- `script.js`
- `manifest.json`
- `service-worker.js`
- `icon.svg`

## Notes about audio download

Browser speech synthesis is controlled by the browser/OS, so direct recording may not work reliably everywhere. VoiceCraft still attempts browser recording and falls back to a short Google TTS MP3 link for text up to about 200 characters.
