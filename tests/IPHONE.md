# iPhone checklist

Automated tests cannot stand in for a real phone, so these are done by hand. Most have passed on an iPhone 17. Still open: repeating the locked-screen, interruption and heavy-song checks now that iPhones play through a media element, and the two-hour session in section 4. Please note the iPhone model and iOS version.

| Date | iPhone and iOS | Section | Result |
| --- | --- | --- | --- |
| December 2026 | Not recorded | 1, step 4 | Passed |
| 24 December 2026 | iPhone 17, Safari 27.2 | 1, step 7 | Lock-screen pause and play passed. Next and previous were grayed out |
| 24 December 2026 | iPhone 17, Safari 27.2 | 1, step 7 | Next and previous passed when playing through a media element, which is now the default on iPhone and iPad. Playing directly, the buttons were white but did nothing. **Sections 1, 2 and 5 are to be repeated, because the results below were all with direct output** |
| 24 December 2026 | iPhone 17, Safari 27.2 | 5 | Failed before stored notes: audio fell to 10% of real time at 320 BPM |
| 24 December 2026 | iPhone 17, Safari 27.2 | 5 | Passed with stored notes: 100% of real time for 8 minutes, 62 notes in 50 MB, no hits skipped |
| 24 December 2026 | iPhone 17, Safari 27.2 | 1, step 2 | Passed, turned sideways and back |
| 24 December 2026 | iPhone 17, Safari 27.2 | 1, step 3 | Passed, tapping and dragging planets |
| 24 December 2026 | iPhone 17, Safari 27.2 | 1, steps 4 to 6 | Passed, locked and in another app, up to 4 minutes at a time. A normal song and the heavy arrangement both played throughout, with no burst of notes on return |
| 24 December 2026 | iPhone 17, Safari 27.2 | 2 | Bluetooth disconnecting paused the music, and a timer paused and resumed it, both as expected. After Siri it stayed silent until Play was pressed. |
| 24 December 2026 | iPhone 17, Safari 27.2 | 2, step 2 | Passed, repeated with Siri. The music resumed by itself within a second, three times. iOS announced each interruption, so the check for a silent freeze was not needed |
| 24 December 2026 | iPhone 17, Safari 27.2 | 2, step 1 and all of 3 | Passed. Opened, played and opened a saved song in Airplane Mode, and resumed by itself 3 seconds after a timer, in the background |

If anything fails, open **Help → Playback report → Copy report** straight away and send it. The report stays on the phone unless you share it.

## 1. Quick check (10 minutes)

1. Open the HTTPS test address in Safari. Tap **Share → Add to Home Screen**, keep **Open as Web App** on, and open Meridian from the Home Screen.
2. Turn the phone sideways and back. Play, tempo, volume and the galaxy names should all stay reachable.
3. Tap a planet. It should sound without moving. Then drag one.
4. Press Play, wait 10 seconds, and lock the phone for 2 minutes. **Does the music continue?**
5. Unlock. The planets should be moving, with no burst of notes.
6. Open another app for 2 minutes. **Does the music continue?**
7. Use the lock-screen or headphone pause and play buttons, if they appear.

**If step 4 or 6 fails:** turn on **Help → Playback report → Play through a media element**, press Play and repeat both. Note which setting works.

## 2. Interruptions (5 minutes)

1. While playing, set a 1-minute timer and let it ring. Stop it. Music should resume, or show **Tap play to resume** and then continue from the same place.
2. Repeat with an incoming call or Siri.
3. Connect and disconnect Bluetooth headphones.

## 3. Offline (3 minutes)

1. Save a song. Close Meridian, turn on Airplane Mode, and open it from the Home Screen.
2. Play, and open the saved song.

## 4. Work session (2 hours)

1. Charge to a known level and note the battery percentage.
2. Play with the phone locked for at least 2 hours, using your usual headphones.
3. Note the battery percentage, whether the phone got warm, and any gaps.
4. Copy the report.

## 5. Heavy arrangement (5 minutes)

Set every galaxy to **Acoustic piano** with an arpeggio, then hold **+** on each galaxy toward 320 BPM. Note the tempo where the sound starts to crackle, if it does. Then copy the report. It says whether the audio fell behind real time, and by how much.
