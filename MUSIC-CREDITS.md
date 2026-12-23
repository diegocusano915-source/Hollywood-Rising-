# Music Credits & License Proof

## Vocal music pack (roadmap 4, added 2026-12-22)
8 full songs with vocals by **Josh Woodward** — https://www.joshwoodward.com/
Licensed **Creative Commons Attribution 4.0 (CC BY 4.0)**:
https://creativecommons.org/licenses/by/4.0/

Artist's own licensing statement (https://www.joshwoodward.com/faq, checked 2026-12-22):
- "all of my original music is licensed as Creative Commons 4.0 Attribution"
- Commercial projects: "Yes! I have no restrictions about using my music in
  commercial projects as long as proper attribution is given."
- Video games: attribution in starting credits or in-game as music plays;
  must show every session. Hollywood Rising shows title + artist + license
  by the player controls in the bottom bar, plus this file and in-game credits.
- Preferred attribution: Music - "SONG TITLE" by Josh Woodward.
  Free download: https://www.joshwoodward.com/

| Mood | Song | Source |
|---|---|---|
| menu | This Is Everything | joshwoodward.com (album The Wake) |
| red carpet | Little Tomcat | joshwoodward.com (album The Wake) |
| drama | Invisible Light | joshwoodward.com (album The Wake) |
| romance | Crazy Glue | https://www.joshwoodward.com/song/CrazyGlue |
| victory | I Will Not Let You Let Me Down | joshwoodward.com (album The Wake) |
| sad | Swansong | https://www.joshwoodward.com/song/Swansong |
| training | Let It In | https://www.joshwoodward.com/song/LetItIn |
| country | Border Blaster | https://freemusicarchive.org/music/Josh_Woodward/Breadcrumbs/JoshWoodward-Breadcrumbs-03-BorderBlaster/ (CC BY; country-western track from album Breadcrumbs, added Roadmap 3 #1, checked 2026-12-23) |

Files bundled offline in `public/audio/vocal/*.b64` (base64 AAC, re-encoded
from the artist's MP3s for app size; songs unedited otherwise). Decoded to a
blob URL by `src/services/soundService.ts` at runtime — no network needed.

## Previous instrumental pack
18 tracks by Kevin MacLeod (incompetech.com), CC BY 3.0, remain in
`public/audio/track_*.mp3` but are no longer in the active playlist.
