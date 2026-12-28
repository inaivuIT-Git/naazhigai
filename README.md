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

The day starts at 6:00 AM, or at sunrise for your location or a city you choose. The location stays on the device.

Run: `python3 -m http.server 4173`, then open http://localhost:4173
Test: `node --test`

No build step. To install it on a phone, host the folder on any HTTPS static host and choose "Add to Home Screen".

Code: `nazhigai.js` time maths, `settings.js` choices and palettes, `faces.js` the drawings, `app.js` ties them together.
To add a face, write one function in `faces.js`, list it in `FACES`, and add its name in `settings.js` and `index.html`.
