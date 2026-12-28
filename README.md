# நாழிகை clock

A Tamil analogue clock. One turn of the dial is a full day: 60 நாழிகை, one slice each.

- 1 நாழிகை = 24 நிமிடம், so 1 hour = 2.5 நாழிகை
- 1 நிமிடம் = 60 நொடி (ordinary minutes and seconds)
- 1 நாழிகை = 60 விநாடி (traditional), so 1 விநாடி = 24 நொடி
- 1 ஜாமம் = 7.5 நாழிகை = 3 hours: four by day (பகல்), four by night (இரவு)

The outer pie shows நாழிகை with ordinary hours around it. The inner dial has a hand for the
24 நிமிடம் and a ring of 60 dots, where the current நொடி blinks. The
round tip in line with the நிமிடம் hand reads விநாடி on the outer 60 marks.
The day starts at 6:00 AM, or at sunrise for your location or a city you choose. The location stays on the device.

Run: `python3 -m http.server 4173`, then open http://localhost:4173
Test: `node --test`

No build step. To install it on a phone, host the folder on any HTTPS static host and choose "Add to Home Screen".
