# Lyric Stage

Follow each word in Spotify Desktop with a [Spicetify](https://spicetify.app/) extension that runs inside the player. Open the center panel for everyday listening or switch to full screen for a sing-along.

![Silk Ribbon with cream lettering on a burgundy background](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/preview.png)

*Merry Christmas, Please Don’t Call* by Bleachers · Silk Ribbon · Simulated playback

| Ink Stroke | Still Water | Vinyl |
| :---: | :---: | :---: |
| [![Ink Stroke](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/ink.png)](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/ink.png) | [![Still Water](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/water.png)](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/water.png) | [![Vinyl](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/vinyl.png)](https://raw.githubusercontent.com/IKI-AJA/lyric-stage/6a289d2d5a3329ce6eaa8161074143eee7c3d52e/vinyl.png) |

## Install from Spicetify Marketplace

1. Open **Marketplace → Extensions** in Spotify Desktop.
2. Search for **Lyric Stage** by **IKI-AJA** and select **Install**.
3. Reload Spotify if prompted, play a track and click **Lyric Stage** in the playback bar.

Choose only one installation method to avoid duplicate controls. If you already installed the extension manually, use the disable commands below before installing the Marketplace version. If the listing has not reached your catalog yet, use the manual instructions.

## Manual installation on Windows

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

When a provider supplies only line timestamps, word timing is estimated. Lookups may send track IDs or song metadata to Spotify, LRCLIB, AMLL, LyricsDB and Better Lyrics. Romanization runs locally. The Marketplace build includes both readers. Japanese romanization downloads Kuromoji 0.1.2 dictionary data from this repository on demand (about 15 MB), with UNPKG as a fallback. No lyrics are sent to the dictionary host. For offline use, install manually with the readings archive.

## Project files

- [Extension](panggung-lirik.js) contains the player integration, lyric parsers and visual styles.
- [Offline readings](readings.zip) includes the optional language modules and Japanese dictionary. The bundled modules include notices for Aromanize, Kuroshiro, Kuromoji, IPADIC and doublearray. Skip the Expand-Archive step if you do not need the offline dictionary.
- [Optional theme CSS](user.css) styles the Spotify navigation bar. Merge it into your Marketplace theme manually if desired. The extension works independently of it.

## Run checks

From the project root, use Node.js to check the syntax, simulated player controls and lyric timing.

```sh
node --check panggung-lirik.js
node test-player.cjs
node test-sync.cjs
```

## Disable

For Marketplace installs, select **Remove** on the extension card. For manual installs, run the following commands.

```powershell
spicetify config extensions panggung-lirik.js-
spicetify apply
```
