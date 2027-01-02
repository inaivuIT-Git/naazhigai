# நாழிகை clock

A Tamil analogue clock. One turn of the dial is a full day: 60 நாழிகை, one slice each.

- 1 நாழிகை = 24 நிமிடம், so 1 hour = 2.5 நாழிகை
- 1 நிமிடம் = 60 நொடி (ordinary minutes and seconds)
- 1 நாழிகை = 60 விநாடி (traditional), so 1 விநாடி = 24 நொடி
- 1 ஜாமம் = 7.5 நாழிகை = 3 hours: four by day (பகல்), four by night (இரவு)

Four faces, all showing நாழிகை, நிமிடம் and நொடி:

- **சக்கரம்** (wheel): the day as 60 slices, with a நிமிடம் dial inside
- **முள்** (classic): an ordinary clock with நாழிகை, நிமிடம் and நொடி hands
- **வளையம்** (rings): three rings that fill up
- **வட்டில்** (water clock): a vessel that fills once every நாழிகை

Users can also choose colours, light or dark, numerals, which units show, and a line of their own text.
Choices are saved on the device only (`localStorage`).

The day starts at 6:00 AM, or at the real sunrise for a chosen city or your location. Counting from sunrise,
day and night ஜாமம் are quarters of the real day and the real night. Location stays on the device.

**இன்று** shows the Tamil date, திதி, நட்சத்திரம், ராகு காலம், எமகண்டம், குளிகை, sunrise and sunset. It uses the
திருக்கணித method with Lahiri ayanamsa, the same as the Muttram app; astronomy by
[astronomy-engine](https://github.com/cosinekitty/astronomy) (MIT, in `vendor/`).

`birth.html` makes a shareable **பிறந்த நாழிகை** card: the நாழிகை someone was born in, counted from that day's
sunrise at their birthplace, using the clock rules in force there that year. Nothing typed is sent or saved.

`jathagam.html` draws a birth or passing chart (`chart.js`), with what tradition says of it (`palan.js`) and, for a passing, the next days of remembrance.
`porutham.html` compares two birth stars by the ten பொருத்தம் (`porutham.js`). Where books differ on a rule it gives ½ and says so.

There is also a time converter, a bell, conch or parai drum (while the clock is open; silent from sunset to sunrise unless changed), sharing as a picture, and a page explaining the units.

Run: `python3 -m http.server 4173`, then open http://localhost:4173
Test: `node --test`

No build step. To install it on a phone, host the folder on any HTTPS static host and choose "Add to Home Screen".

Code: `nazhigai.js` time maths, `panchang.js` Tamil calendar, `places.js` cities, `settings.js` choices and palettes,
`faces.js` the drawings, `extras.js` bell, picture and sharing, `birth.js` birth card maths, `birth-page.js` the birth card, `app.js` ties them together.
To add a face, write one function in `faces.js`, list it in `FACES`, and add its name in `settings.js` and `index.html`.

## Android app

`android/` packs these same web files into an app that works offline, and adds, in native code:

- four home-screen widgets: the dial with its times, a small dial, the Tamil date, and the next ராகு காலம்
- **ஐந்திணை**, a live wallpaper: the Sangam landscape of each சிறுபொழுது, with the sun or moon (in its real phase) moving
  across. `scenes.mjs` draws the shapes; `scenes.html` shows them in a browser
- the bell while the app is closed, and a warning before ராகு காலம், both as notifications

GitHub Actions ("Android app") builds it and tries it on an emulator; the APK is a download on the run page.
After changing the maths in `nazhigai.js`, run `node android/make-fixture.mjs` so the native copy is checked against it.
The three sounds are made by `sounds/make.mjs`, not recorded.

Fonts, in `fonts/`, both SIL Open Font License: [Google Sans](https://github.com/googlefonts/googlesans) for Tamil,
[Lora](https://github.com/cyrealtype/Lora-Cyrillic) for English and digits.
