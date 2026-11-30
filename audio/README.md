# Engine sound slot

The homepage sound toggle (`[data-sound]` in `index.html`) plays two files from
this folder:

- `engine-rev.mp3`
- `engine-rev.ogg`

Neither file is in the repo yet. The source is the blue car's exhaust audio
from the November 2026 shoot (Drive clips MVI_3377 to MVI_3381 and MVI_3389 to
MVI_3392). Use the audio only. That car is never shown.

To finish it:

1. Trim the best few seconds of revving, with a short fade in and out.
2. Export a compressed mp3 and an ogg with the two names above.
3. Remove the `hidden` attribute from the `.hero__sound` button in `index.html`.

The toggle is off by default and never autoplays. The `<audio>` element uses
`preload="none"`, so nothing downloads until a visitor clicks.
