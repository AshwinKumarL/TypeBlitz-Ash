# TypeBlitz trailer

Run `npm ci` and `npm run prepare:assets` in this directory. The preparation step copies the 12 recordings from `promo-clips`, the game mark and soundtrack into Remotion's public directory and generates the impact sound. Finished Reel exports are kept outside Git.

Use `npm run studio` to preview HypeTrailer and `npm run render` to export the 1080 × 1920, 60 fps trailer. The composition lives in `trailer.jsx`. Run `node promo-video/analyze-beats.mjs` from the repository root to recalculate the soundtrack's estimated tempo.

The soundtrack defaults to `public/music/track2.mp3`. A root `music.mp3` takes precedence during preparation. Generated media and render outputs are excluded from Git.
