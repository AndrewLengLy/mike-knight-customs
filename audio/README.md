# Engine sound

`engine-rev.mp3` and `engine-rev.ogg` play from the "Hear it roar" player in
the homepage section "The Sound of MKC" (`[data-roar]` in `index.html`), under
the recent work gallery. The hero film is silent and has no sound control. Mike
asked for that in December 2026 because engine audio did not fit footage of the
paint booth.

Source: the audio track of MVI_3389.MP4 from the November 2026 shoot, the blue
car's cold start. Audio only. That car is never shown.

The cut is ten seconds. It opens on the starter, catches the engine firing, and
holds on the idle. The low end is lifted and the level evened out so the idle
hum carries, then it fades out over the last second and a half. The moment the engine
fires is the loudest point, about 6 dB over the starter, and the idle sits
about 2 dB up.

The player never autoplays. The `<audio>` element uses `preload="none"`, so
nothing downloads until a visitor presses Play. Only one sound plays at a time.
Without JS the browser's native audio controls show in place of the button.
