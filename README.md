# Lyric Stage

Follow each word in Spotify Desktop with a [Spicetify](https://spicetify.app/) extension that runs inside the player. Open the center panel for everyday listening or switch to full screen for a sing-along.

![Silk Ribbon with sample lyrics and cover-based controls](preview.png)

## Install on Windows

1. Make sure Spotify Desktop and Spicetify are working.
2. Select **Code → Download ZIP**, extract the archive, and open PowerShell in the folder containing `panggung-lirik.js`.
3. Run the commands below. The final command reloads Spotify.

```powershell
$folder = Join-Path (spicetify path userdata).Trim() 'Extensions'
New-Item -ItemType Directory -Force -Path $folder | Out-Null
Copy-Item .\panggung-lirik.js -Destination $folder -Force
Expand-Archive .\readings.zip -DestinationPath (Join-Path $folder 'node_modules') -Force
spicetify config extensions panggung-lirik.js
spicetify apply
```

4. Play a track and select **Lyric Stage** in the playback bar. Choose **Automatic** or pick a single style. Open **Styles** to customize the rotation.

The original filename keeps existing preferences, imported lyrics and per-track offsets compatible with earlier versions.

## Explore 13 styles

| Styles | What to expect |
| --- | --- |
| Silk Ribbon · Ink Stroke | A flowing underline or a moving brush mark follows the vocal |
| Book Page | A paper texture with the active word centered vertically among the surrounding lyrics |
| Black Mirror · Still Water | Soft glass reflections or rippling water |
| Monochrome · Red Pulse · Neon Stack | High contrast and rhythmic emphasis |
| Vinyl · Vertical Slide · Word Pattern · Word by Word · Breath | Record motion, shifting text and individual word animations |

**Dynamic Palette** colors the controls and supported scenes from the cover art. Adjust film grain, kinetic typography and chorus emphasis from **Styles**. Duet positioning depends on singer metadata.

## Timing and controls

- Hover over the status light to see the source. Green indicates word timing, purple indicates estimates, and amber means a lookup is in progress.
- Adjust timing in 50 ms steps with **− / +**. Select **↻** to search again or **Import LRC/TTML** to use a local file.
- Press **F** for full screen or **Esc** to leave it while the stage has focus.
- **Romanize** displays Korean and Japanese lyrics in Latin script. It preserves the original language.

When a provider supplies only line timestamps, word timing is estimated. Lookups may send track IDs or song metadata to Spotify, LRCLIB, AMLL, LyricsDB and Better Lyrics. Romanization runs locally.

## Project files

- [Extension](panggung-lirik.js) contains the player integration, lyric parsers and visual styles.
- [Offline readings](readings.zip) includes the optional language modules and Japanese dictionary. The bundled modules include notices for Aromanize, Kuroshiro, Kuromoji, IPADIC and doublearray. Skip the Expand-Archive step if you do not need romanization.
- [Optional theme CSS](user.css) styles the Spotify navigation bar. Merge it into your Marketplace theme manually if desired. The extension works independently of it.

## Run checks

From the project root, use Node.js to check the syntax, simulated player controls and lyric timing.

```sh
node --check panggung-lirik.js
node test-player.cjs
node test-sync.cjs
```

## Disable

```powershell
spicetify config extensions panggung-lirik.js-
spicetify apply
```
