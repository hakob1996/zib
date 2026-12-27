# Test pages

These pages are for testing Zib. They are not part of the website and search engines are told to skip them.
They live here, and not with the source code, because Zib's server only answers pages opened from heyzib.com.

| Page | What it checks |
| --- | --- |
| `businesses.html` | Runs a scripted talk with Zib on 17 made-up businesses (shop, restaurant, dentist, garage, hotel, law office and more) and prints every answer and action. Voice by default, `?mode=type` for typed talks, `?mode=greet` to see the first line he chooses for each business (`&set=traps` for pages where one section shouts louder than the business), `?b=hotel,vet` to pick businesses, `&runs=3` to repeat. The products he is told about when he brings something are the ones the page tells him: the other products that match the visitor's own words are named to him. At the end it counts the praise words of his own that he used ("best fit", "best way", "best time" and "it is best to" are not praise and are not counted); `&brief=1` prints only those lines and the count; `&ears=1` speaks the visitor's lines to him through an open microphone line instead of sending text (the visitor's voice is made on the spot, by a second talk that only says the line); `&note=1` sends the quiet reminder to keep to facts before each line, as the page does in a real spoken talk; `&echo=0.2` (with ears) lets his own voice leak back into the microphone line at that loudness, as real speakers do; `&x=first line|second line` replaces a business's lines with your own; it also counts the answers in which he says again, after an action, what he said before it; `&site=test-auto` runs the businesses on another site row; `&vt=0.6` tries how freely his voice picks its words (works only while the server is in testing mode). |
| `mscorpio/` | A copy of the MScorpio page with Zib on it, served at https://zib-mscorpio-test.heyzib.workers.dev. `bench.html` runs a scripted talk for that site. |
| `voice-timing.html` | Shows where Zib's words fall against his sound, to check that a sentence can be cut cleanly. |
| `voice-connection.html` | Checks that the voice connection opens and answers. No sound is played. |
| `voices.html` | Plays each voice so one can be chosen. |
