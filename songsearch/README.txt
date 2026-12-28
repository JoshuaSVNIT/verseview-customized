VerseVIEW Phonetic Song Search (Read-Only Companion)
====================================================

This tool lets you search your VerseVIEW songs from your phone or PC using
approximate Romanized (phonetic) lyrics. It NEVER modifies VerseVIEW's data.

1. HOW TO START THE SEARCH
   - Double-click start_search.bat
   - Keep the black command window open while searching.
   - To stop the server, press Ctrl+C in that window (or close it).

2. HOW TO OPEN IT ON YOUR PHONE
   - Connect your phone to the same Wi-Fi network as this PC.
   - Open the URL printed by start_search.bat, e.g.:
       http://<PC-IP-ADDRESS>:8765
   - Type phonetic lyrics (e.g., "vishuddharude samsargam" or "swarga raajya").
   - Tap "Copy title" on any result to copy the song name.
   - Note: The first time you run it, Windows Firewall may ask whether to
     allow Python on Private networks. Click "Allow access" for Private
     networks so your phone can reach port 8765.

3. HOW TO REBUILD AFTER ADDING OR EDITING SONGS
   - Close VerseVIEW11 first so songs.db is not locked.
   - Double-click rebuild_index.bat
   - It reads ..\data\vvdata\songs\songs.db directly in read-only mode,
     rebuilds index\index.db, and runs the self-test.
   - If start_search.bat is running, restart it to load the new index.

4. HOW TO ADD A SPELLING ALIAS
   - Open aliases.json in a text editor (e.g., Notepad).
   - Add word-to-word mappings as valid JSON, for example:
       {
         "krushil": "krooshil",
         "prardhana": "praarthana"
       }
   - Save the file and restart start_search.bat.
   - Aliases are applied to each query word before phonetic keying.

5. SAFETY GUARANTEE
   - This search tool is strictly read-only toward VerseVIEW.
   - rebuild_index.bat runs build_index.py against ..\data\vvdata\songs\songs.db.
   - build_index.py opens ..\data\vvdata\songs\songs.db with SQLite mode=ro.
   - search_engine.py opens index\index.db with SQLite mode=ro.
   - Nothing in data\, resources\, %APPDATA%, or Program Files is modified.
