/*
VERSEVIEW FOR LOWER THIRD VIEW
May 21, 2020

Copyright (c) 2020 VerseVIEW
	
Disclaimer: THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/


var command;
var items;
var len;
var verses;
var font;
var b;
var c;

var colorlist = ["red","black","green","blue","magenta"];
var numColor = colorlist.length;

var b_colorlist = ["black","#0000FF"];
var b_numColor = b_colorlist.length;

var verseObjArray = new Array();



function verseClass() {
	this.init = init;

	var verseText = "";
	var verseBook = null;
	var verseChapter = null;
	var verseVerse = null;

	var container = null;

	var font = null;

	function init(con, t, b, c, v, f) {
		container = con;
		verseText = t;
		verseBook = b;
		verseChapter = c;
		verseVerse = v;
		font = f;

		document.getElementById(container).style.fontFamily = f;

		

		document.getElementById(container).innerHTML = '<div href="javascript:void(0)">' + verseText + "</div>";

		//document.getElementById(container).style.color = "magenta";

		addEvents();
	}

	function addEvents() {
		document.getElementById(container).addEventListener("click", processVerseClick, false);
	}

	function processVerseClick() {
		vvBibleLiveVerse = { book: Number(verseBook), chapter: Number(verseChapter), verse: Number(verseVerse) + 1 };
		vvBibleMarkLive();
		var tempStr = verseBook + ":" + verseChapter + ":" + verseVerse;
		//console.log("Reference temp: " + tempStr);
		var str = 'bible_present.html?command=8&value=' + tempStr + '?';
		command = 8;
		ajax(str);
	}

	function processVerseMouseOver() {
		air.trace("Mouse Over");
	}

	function processVerseMouseOut() {
		air.trace("Mouse Out");
	}
}


//************************************
// SCHEDULE TAB - event based.
// Pick an event, see its items (run order), and each item's slides.
// Content loads automatically (no download button) straight from the event JSON,
// which carries a full self-contained copy of every item's data.
//************************************

var schActiveEvent = null;          //The event currently shown in the schedule tab
var loadSchEventsAfter = false;     //After the events list arrives, auto-open the selected event

//Ask for the events list (command 50). Same command the songs tab uses - the
//command-50 response handler fills both dropdowns.
function getSchEventsList() {
	loadSchEventsAfter = true;
	var str = 'index.html?command=50&value=0?';
	command = 50;
	ajax(str);
}

//Fill the schedule-tab event dropdown. Unlike the songs tab this keeps system
//events (Recent Songs / Recent Verses) too - they are valid to present from.
function fillSchEvents(data) {
	const dataobj = JSON.parse(data);

	var current = $("#schEventSelID").val();		//Keep the current pick across a refresh
	var itemsLength = dataobj.length;
	$("#schEventSelID").empty();
	var options = "";
	for (var i = 0; i < itemsLength; i++) {
		var label = dataobj[i].name;
		if (dataobj[i].date != null && dataobj[i].date != "") {
			label += "  (" + dataobj[i].date + ")";
		}
		options += '<option value="' + dataobj[i].id + '">' + label + '</option>';
	}
	$("#schEventSelID").html(options);

	if (current != null) {
		$("#schEventSelID").val(current);
	}
}

//Load one full event (command 52) and render its items + slides.
function loadSchEvent() {
	var eventId = $("#schEventSelID").val();
	if (eventId == null) {
		return;
	}
	var str = 'index.html?command=52&value=' + eventId + '?';
	command = 52;
	ajax(str);
}

function getConfigValue(){
	var str = 'index.html?command=40&value=something?';
	command = 40;
	ajax(str);
}


/*
 * Function to split sides into 2 lines per slide
 * Aug 31, 2019
 * Binu Joseph
 */
function splitIN2(s) {
	//Split s in 2 lines SEARCH

	//console.log("Slide: " + s);

	var len = s.length;
	var newSlides = new Array();
	//console.log("Slide length " + len);

	for (var i = 0; i < len; i++) {
		//console.log("Slide: |" + s[i] + "|");

		var slideIsBlank = isBlank(s[i]);		//Function in common.js


		var lines = s[i].split('<BR>');

		//if (lines == null) {
		//	lines = "";
		//}

		var newLine = "";
		var lineLen = lines.length;
		//debug("Line Length: " + lineLen);

		var count = 1;

		if (!slideIsBlank) {
			for (var x = 0; x < lineLen; x++) {		//This is the code to break into two lines
				//	debug("Line " + (x+1) + "...." + lines[x]);
				if (count == 2) {
					newLine = newLine + lines[x];
					newSlides.push(newLine);
					newLine = "";
					count = 1;
				} else {
					newLine = newLine + lines[x] + '<BR>';
					count++;
				}
			}

			if (count == 2) {
				newSlides.push(newLine);	// For odd number of lines
			}
		} else {
			newSlides.push(newLine);	//The original is blank. So Push in a blank slide   June 28, 2020
		}
	}

	return (newSlides);
}

/*
    *  Check if the string is blank
    *   June 28, 2020
    */
function isBlank(str) {
    //print("slideText length" + str.length);
    var slideTxtWithoutSpace = str.replace(/\s/g, '');		//Remove all spaces
    slideTxtWithoutSpace = slideTxtWithoutSpace.replace(/<BR>/g, '');	//Already the \n has been replaced by <BR> so remove that too
    //print("slideText length without space" + slideTxtWithoutSpace.length);

    if (slideTxtWithoutSpace.length > 0) {
        return (false);
    } else {
        return (true);
    }
}


//Render the run-order (items) of the loaded event, then auto-open the first item.
function renderSchItems(data) {
	schActiveEvent = JSON.parse(data);

	var list = $("#schItemsID");
	list.html("");
	$("#resultSongtitleID").html("");
	$("#resultSongID").html("");
	$("#resultSongID2").html("");

	if (schActiveEvent == null || !Array.isArray(schActiveEvent.items) || schActiveEvent.items.length == 0) {
		list.html("<div class='text-muted p-2'>This event has no items.</div>");
		return;
	}

	var firstActive = -1;
	for (var i = 0; i < schActiveEvent.items.length; i++) {
		var item = schActiveEvent.items[i];
		if (item.active === false) {
			continue;			//Not in the run order
		}
		if (firstActive < 0) {
			firstActive = i;
		}

		var label = (item.title != null && item.title != "") ? item.title : ("Item " + (i + 1));
		var typeTag = "<span class='badge bg-secondary float-end'>" + ((item.type != null) ? item.type : "") + "</span>";

		var row = $("<a href='#' class='list-group-item list-group-item-action'>" + label + " " + typeTag + "</a>");
		row.data("index", i);
		row.click(function (e) {
			e.preventDefault();
			$("#schItemsID .list-group-item").removeClass("active");
			$(this).addClass("active");
			showSchItemSlides($(this).data("index"));
		});
		row.appendTo(list);
	}

	if (firstActive >= 0) {
		$("#schItemsID .list-group-item").first().addClass("active");
		showSchItemSlides(firstActive);		//Auto-show the first item's slides
	}
}

//Show the slides of one item (automatically, no button press). Reads item.content directly.
function showSchItemSlides(index) {
	if (schActiveEvent == null || schActiveEvent.items[index] == null) {
		return;
	}
	var item = schActiveEvent.items[index];

	$("#resultSongtitleID").html("<h2>" + ((item.title != null) ? item.title : "") + "</h2>");
	$("#resultSongID").html("").removeClass("vv-fullwidth");	//Scripture (table) makes this full width; reset for others
	$("#resultSongID2").html("");

	if (item.type == "lyrics" || item.type == "custom") {
		renderSchLyrics(item);
	} else if (item.type == "scripture") {
		renderSchScripture(item);
	} else if (item.type == "graphics") {
		renderSchGraphics(item);
	} else if (item.type == "slides") {
		renderSchSlideDeck(item);
	} else {
		$("#resultSongID").html("<div class='text-muted p-2'>No preview for this item type.</div>");
	}
}

//Lyrics / custom slides. Clicking a slide presents it from the event item's own
//content and theme (command 54) - never through the song database. The item holds a
//snapshot taken when it was scheduled, so edits made in the event (and its theme)
//are what goes on screen; item.source.songId is provenance only.
function renderSchLyrics(item) {
	vvStopAuto();
	vvChorusIndex = null;
	var c = item.content || {};
	var font1 = c.font;
	var font2 = c.font2;
	var isCustom = (item.type == "custom");

	var slidesArr1 = (c.lyrics != null ? c.lyrics : "").split("<slide>");
	var slidesArr2 = (c.lyrics2 != null ? c.lyrics2 : "").split("<slide>");

	//Mirror string2array() in the app: drop the trailing empty element left by the
	//final <slide> so the remote's slide count and indices match what gets presented.
	if (slidesArr1.length > 0) { slidesArr1.splice(slidesArr1.length - 1, 1); }
	if (slidesArr2.length > 0) { slidesArr2.splice(slidesArr2.length - 1, 1); }

	//Two-line setting comes from the server (app config). Custom items are never
	//split (the app presents them un-split), so keep the slide indices aligned.
	if (schActiveEvent.showTwoLines && !isCustom) {
		slidesArr1 = splitIN2(slidesArr1);
		slidesArr2 = splitIN2(slidesArr2);
	}

	var numofSlides = slidesArr1.length;
	var resultSongID = $("#resultSongID");
	$("#resultSongID2").html("");		//Second column no longer used - boxes are stacked

	for (var i = 0; i < numofSlides; i++) {
		var box = buildSlideBox(
			i,
			getFirstLine(slidesArr1[i]), font1,
			getFirstLine(slidesArr2[i] != null ? slidesArr2[i] : ""), font2
		);

		box.attr("data-index", i);
		box.data("itemid", item.itemId);
		vvBindChorusLongPress(box);
		box.click(presentSchItemSlide);

		box.appendTo(resultSongID);
	}
	vvRenderChorusBadge(vvChorusIndex);
}

//Present one slide of the active event's item - the app reads the slide straight
//from the event's own copy of the content and presents it with the item / event
//theme (command 54: value = eventId, value2 = itemId, value3 = slide index).
//Used by every item type the remote can present: lyrics, custom and scripture.
function presentSchItemSlide() {
	if (vvSuppressSlideClick) {
		vvSuppressSlideClick = false;
		return;
	}
	var slidenum = $(this).data("index");
	var itemId = $(this).data("itemid");
	var eventId = (schActiveEvent != null) ? schActiveEvent.id : $("#schEventSelID").val();

	if (vvAutoEnabled) {
		var idx = parseInt($(this).attr("data-index"), 10);
		if (isNaN(idx)) { idx = slidenum; }
		vvStartAutoFromCard(idx, { mode: "event", eventId: eventId, itemId: itemId });
		return;
	}

	var str = 'index.html?command=54&value=' + encodeURIComponent(eventId)
		+ '&value2=' + encodeURIComponent(itemId)
		+ '&value3=' + slidenum + '?';
	command = 54;
	ajax(str);
}

//Scripture slides. content.versions[] holds the whole chapter per version.
//Rendered as a table so both versions of a verse share the same row height.
//Clicking a verse row presents it from the event item (command 54) so the verse
//text, the versions in it and the item / event theme all come from the event -
//not from a fresh Bible database lookup.
function renderSchScripture(item) {
	var c = item.content || {};
	var versions = Array.isArray(c.versions) ? c.versions : [];
	var v1 = versions[0] || { "verses": [], "font": "" };
	var v2 = versions[1] || { "verses": [], "font": "" };

	var verses1 = Array.isArray(v1.verses) ? v1.verses : [];
	var verses2 = Array.isArray(v2.verses) ? v2.verses : [];
	var hasV2 = verses2.length > 0;

	var resultSongID = $("#resultSongID");
	resultSongID.html("");
	$("#resultSongID2").html("");		//Boxes are stacked - second column unused

	for (var i = 0; i < verses1.length; i++) {
		var primary = "<span class='vv-vnum'>" + (i + 1) + "</span>" + getFirstLine(verses1[i]);
		var secondary = hasV2 && verses2[i] != null ? getFirstLine(verses2[i]) : "";

		var box = buildSlideBox(i, primary, v1.font, secondary, v2.font);
		box.data("itemid", item.itemId);
		box.click(presentSchItemSlide);
		box.appendTo(resultSongID);
	}
}

//Graphics items - no remote preview for now.
//Slide Builder deck: one thumbnail per slide (served by the app from the event's
//copy); clicking presents it through command 54 like the other item types.
function renderSchSlideDeck(item) {
	var c = item.content || {};
	var slides = (c.deck != null && Array.isArray(c.deck.slides)) ? c.deck.slides : [];
	var folder = String(c.assetFolder || "").split("/").pop();
	var resultSongID = $("#resultSongID");
	resultSongID.html("");
	$("#resultSongID2").html("");

	for (var i = 0; i < slides.length; i++) {
		var box = $("<div class='vv-slide vv-c" + (i % 5) + "'></div>");
		var img = $("<img alt='' style='width:100%;display:block;aspect-ratio:16/9;object-fit:cover;background:#000;'>");
		img.attr("src", "/vvslidethumb/" + encodeURIComponent(folder) + "/" + encodeURIComponent(slides[i].slideId) + ".png");
		img.appendTo(box);
		$("<div class='vv-slide-secondary'></div>").text("Slide " + (i + 1)).appendTo(box);
		box.data("index", i);
		box.data("itemid", item.itemId);
		box.click(presentSchItemSlide);
		box.appendTo(resultSongID);
	}
}

function renderSchGraphics(item) {
	$("#resultSongID").html("<div class='text-muted p-2'>No preview available for images/graphics yet.</div>");
	$("#resultSongID2").html("");
}


//********End For schedule



function goHome() {
	location.href = "index.html";
}

function getBibleRef() {
	var ref = document.getElementById('remote_bibleRefID').value;
	
	const bibleRefObj = new BibleReference();			//Bible Reference object
	
	const isGoodRef = bibleRefObj.init(ref);
	//const isGoodRef = true;
    if (!isGoodRef) {
		showToast("Bible",bibleRefObj.getErrorMessage());
	} else {
		vvBibleLiveVerse = {
			book: Number(bibleRefObj.getBook()),
			chapter: Number(bibleRefObj.getChapter()),
			verse: Number(bibleRefObj.getVerse())
		};
		vvBibleMarkLive();
		//alert("Good Ref :" + bibleRefObj.getbvalue() + bibleRefObj.getcvalue() + bibleRefObj.getvvalue() );
		//ref = ref.replace(/%20/g, " ");
		var ref = bibleRefObj.getBook() + ":" + bibleRefObj.getChapter() + ":" + (bibleRefObj.getVerse()-1);
		var str = 'bible_present.html?command=8&value=' + ref + '?';
		command = 8;
		ajax(str);
	}

	/*
	var ref = document.getElementById('remote_bibleRefID').value;
	alert(ref);
	ref = ref.replace(/%20/g, " ");

	//var tempStr = verseBook + ":" + verseChapter + ":" + verseVerse;
	//console.log("Reference temp: " + tempStr);
	var str = 'bible_present.html?command=8&value=' + ref + '?';
	command = 8;
	ajax(str);
	
	//var str = 'bible_present.html?command=1&value=' + ref + '?';
	//command = 1;
	//ajax(str);
	*/
}

function getNextBibleRef() {
	if (typeof vvAuto !== "undefined" && vvAuto.running) {
		vvAutoManualNext();
		return;
	}
	var str = 'bible_present.html?command=2&value=0?';
	command = 2;
	ajax(str);
}

function getPrevBibleRef() {
	if (typeof vvAuto !== "undefined" && vvAuto.running) {
		vvAutoManualPrev();
		return;
	}
	var str = 'bible_present.html?command=3&value=0?';
	command = 3;
	ajax(str);
}

function blankPresentWindow() {
	if (typeof vvAuto !== "undefined" && vvAuto.running) {
		vvPauseAuto();
	}
	var str = 'bible_present.html?command=15&value=0?';
	command = 15;
	ajax(str);
}

function logoPresentWindow() {
	if (typeof vvAuto !== "undefined" && vvAuto.running) {
		vvPauseAuto();
	}
	var str = 'bible_present.html?command=14&value=0?';
	command = 14;
	ajax(str);
}

function themePresentWindow() {
	var str = 'bible_present.html?command=13&value=0?';
	command = 13;
	ajax(str);
}

function closePresentWindow() {
	if (typeof vvAuto !== "undefined" && vvAuto.running) {
		vvPauseAuto();
	}
	var str = 'bible_present.html?command=4&value=0?';
	command = 4;
	ajax(str);
}

function getSongList() {
	var ref = document.getElementById('remote_songSearchID').value;
	//alert(ref);
	//ref = ref.replace(/%20/g, " ");
	var str = 'bible_present.html?command=20&value=' + ref + '?';
	command = 20;
	ajax(str);
}

function getVerses() {
	var ref = document.getElementById('remote_bibleRefID').value;
	
	const bibleRefObj = new BibleReference();			//Bible Reference object
	
	const isGoodRef = bibleRefObj.init(ref);
	//const isGoodRef = true;
    if (!isGoodRef) {
		showToast("Bible",bibleRefObj.getErrorMessage());
	} else {
		ref = ref.replace(/%20/g, " ");
		var str = 'bible_present.html?command=7&value=' + ref + '?';
		command = 7;
		ajax(str);
	}
}

function activateClicks() {
	for (var i = 0; i < len; i++) {
		var containerId = 'VC_' + i;
		verseObjArray[i] = new verseClass;
		var verseText = "<span class='vv-vnum'>" + (i+1) + "</span>" + verses[i].word;
		//alert("number values.... " + b + " " + c + " " + i);
		verseObjArray[i].init(containerId, verseText, (b * 1), (c * 1), (i), font);
		//verseObjArray[i].init(containerId,verseText,((b*1)+1),((c*1)+1),((i*1)+2),font);
	}
	vvBibleMarkLive();
	vvUpdateBibleChapterHeadingAndScroll();
}

//*******************************************
//  Process the Verse text for webpage
//*******************************************
function processVerseResponse(data) {
	const dataobj = JSON.parse(data);
	
	
	verses = dataobj;
	
	//console.log("Book: " + dataobj[0].bValue);
	
	b = dataobj[0].bValue;
	c = dataobj[0].chValue;

	var str = "";
	len = dataobj.length;

	for (var i = 0; i < (len); i++) {
		var containerId = 'VC_' + i;
		str = str + '<div class="vv-verse-box" id="' + containerId + '"></div>';
	}

	return (str);
}

function showSongList(data){
	const dataobj = JSON.parse(data);
	
	fillSongs(dataobj);
}


function fillSongs(data) {
	var datalen = data.length;

	//Keep the hidden <select id="songID"> in sync - the lyrics loader still reads its
	//selectedIndex / value. The visible chips below are what the user actually taps.
	var options = "";
	for (var i = 0; i < datalen; i++) {
		options += '<option value="' + data[i].id + '">' + data[i].name + '</option>';
	}
	$("#songID").html(options);

	//"Showing similar results for: ..." when the search used the closest-sounding words
	var note = (datalen > 0 && data[0].note) ? data[0].note : "";
	$("#songNote").text(note).toggle(note != "");

	var chips = $("#songChips");
	chips.html("");
	for (var j = 0; j < datalen; j++) {
		var chip = $("<div class='vv-chip'></div>");
		var titleEl = $("<div></div>").text(data[j].name);
		chip.append(titleEl);
		if (data[j].matched_roman) {
			var mrEl = $("<div class='vv-matched-roman' style='font-size:0.82em;opacity:0.78;margin-top:2px;'></div>");
			mrEl.html(vvHighlightRemoteRoman(data[j].matched_roman, data[j].query_keys));
			chip.append(mrEl);
		}
		if (data[j].matched_script) {
			var msEl = $("<div class='vv-matched-script' style='font-size:0.88em;opacity:0.88;margin-top:2px;'></div>");
			msEl.text(data[j].matched_script);
			chip.append(msEl);
		}
		chip.data("index", j);
		chip.click(function () {
			var idx = $(this).data("index");
			$("#songChips .vv-chip").removeClass("active");
			$(this).addClass("active");
			document.getElementById("songID").selectedIndex = idx;	//Mirror onto the hidden select
			getSongContent();		//Auto-load the lyrics for the tapped song
		});
		chip.appendTo(chips);
	}
}


function getSongContent() {
	//Get the index of the selected list
	var selectedSchIndex = $("#songID").val();
	var str = 'index.html?command=21&value=' + selectedSchIndex + '?';
	command = 21;
	ajax(str);
}


//***********************************
// Events - read the list of events so the user can schedule a song into one
// Command 50 returns the light events index (id, name, date ...)
//***********************************
function getEventsList() {
	var str = 'index.html?command=50&value=0?';
	command = 50;
	ajax(str);
}

function fillEvents(data) {
	const dataobj = JSON.parse(data);

	var itemsLength = dataobj.length;
	$("#eventSelID").empty();			//Clear the list
	var options = "";
	for (var i = 0; i < itemsLength; i++) {
		if (dataobj[i].system == true) {
			continue;			//Skip system events (Recent Songs / Recent Verses)
		}
		var label = dataobj[i].name;
		if (dataobj[i].date != null && dataobj[i].date != "") {
			label += "  (" + dataobj[i].date + ")";
		}
		options += '<option value="' + dataobj[i].id + '">' + label + '</option>';
	}
	$("#eventSelID").html(options);
}

//***********************************
// Schedule the currently selected song into the currently selected event
// Command 51: value = songId, value2 = eventId
//***********************************
function scheduleSongToEvent() {
	var songId = $("#songID").val();
	var eventId = $("#eventSelID").val();

	if (songId == null) {
		showToast("Schedule", "Search and select a song first.");
		return;
	}
	if (eventId == null) {
		showToast("Schedule", "Select an event. Tap refresh if the list is empty.");
		return;
	}

	var str = 'index.html?command=51&value=' + songId + '&value2=' + eventId + '?';
	command = 51;
	ajax(str);
}


//***********************************
// CUSTOM tab - create free-text slides and add them to an event's schedule.
// There is no direct present: the slides are created, added to the schedule, then
// presented from the SCHEDULE tab. Two blank lines in the text start a new slide.
// Command 53: value = eventId, value2 = title, value3 = text (all URL-encoded)
//***********************************
function getCustomEventsList() {
	var str = 'index.html?command=50&value=0?';
	command = 50;
	ajax(str);
}

function fillCustomEvents(data) {
	const dataobj = JSON.parse(data);

	var current = $("#customEventSelID").val();		//Keep the current pick across a refresh
	var itemsLength = dataobj.length;
	$("#customEventSelID").empty();
	var options = "";
	for (var i = 0; i < itemsLength; i++) {
		if (dataobj[i].system == true) {
			continue;			//Cannot add into system events (Recent Songs / Recent Verses)
		}
		var label = dataobj[i].name;
		if (dataobj[i].date != null && dataobj[i].date != "") {
			label += "  (" + dataobj[i].date + ")";
		}
		options += '<option value="' + dataobj[i].id + '">' + label + '</option>';
	}
	$("#customEventSelID").html(options);

	if (current != null) {
		$("#customEventSelID").val(current);
	}
}

function addCustomToSchedule() {
	var title = $("#customTitleID").val();
	var text = $("#customTextID").val();
	var eventId = $("#customEventSelID").val();

	if (text == null || $.trim(text) == "") {
		showToast("Custom", "Enter some text. Two blank lines start a new slide.");
		return;
	}
	if (eventId == null) {
		showToast("Custom", "Select an event. Tap refresh if the list is empty.");
		return;
	}
	if (title == null || $.trim(title) == "") {
		title = "Custom";
	}

	//URL-encode everything so newlines and special characters survive the query string
	var str = 'index.html?command=53&value=' + encodeURIComponent(eventId)
		+ '&value2=' + encodeURIComponent(title)
		+ '&value3=' + encodeURIComponent(text) + '?';
	command = 53;
	ajax(str);
}

function showSongLyrics(data) {
	const dataobj = JSON.parse(data);
	
	processSongResponse(dataobj);
	
	//console.log("Value from server: " + dataobj[0].cat);
}


//Build one stacked slide box: primary language on top, secondary underneath, with a
//colour that cycles every 5 slides (matches the .vv-cN classes in vv.css). The two
//language texts live in one box now instead of two side-by-side columns.
function buildSlideBox(index, primaryHtml, primaryFont, secondaryHtml, secondaryFont) {
	var box = $("<div class='vv-slide vv-c" + (index % 5) + "'></div>");

	var p = $("<div class='vv-slide-primary'></div>");
	if (primaryFont) { p.css("font-family", primaryFont); }
	p.html(primaryHtml != null ? primaryHtml : "");
	p.appendTo(box);

	if (secondaryHtml != null && $.trim(secondaryHtml.replace(/<BR>/gi, "")) != "") {
		var s = $("<div class='vv-slide-secondary'></div>");
		if (secondaryFont) { s.css("font-family", secondaryFont); }
		s.html(secondaryHtml);
		s.appendTo(box);
	}

	box.data("index", index);
	return box;
}

function processSongResponse(data){
	vvStopAuto();
	vvChorusIndex = null;
	var name = data[0].name;
	var font1 = data[0].font;
	var font2 = data[0].font2;
	var lyrics1 = data[0].lyrics;
	var lyrics2 = data[0].lyrics2;

	var slidesArr1 = lyrics1.split("<slide>");
	var slidesArr2 = lyrics2.split("<slide>");

	//Two-lines-per-slide comes from the server (app config), not a checkbox on the remote
	var twoLine = (data[0].showTwoLines == true);
	if (twoLine){
		slidesArr1 = splitIN2(slidesArr1);
		slidesArr2 = splitIN2(slidesArr2);
	}

	var numofSlides = slidesArr1.length;
	if (SKIP_TRAILING_EMPTY_SLIDE && numofSlides > 0 && isBlank(String(slidesArr1[numofSlides - 1] != null ? slidesArr1[numofSlides - 1] : ""))) {
		numofSlides = numofSlides - 1;
	}

	$("#songresultTitleID").html("<h2>" + name + "</h2>");

	var resultSongID = $("#songresultID");
	resultSongID.html("");			//Single stacked-box column now
	$("#songresultID2").html("");	//Second column no longer used

	for (var i = 0; i < numofSlides; i++) {
		var box = buildSlideBox(
			i,
			getFirstLine2(slidesArr1[i]), font1,
			getFirstLine2(slidesArr2[i] != null ? slidesArr2[i] : ""), font2
		);

		box.attr("data-index", i);
		vvBindChorusLongPress(box);

		box.click(function () {
			if (vvSuppressSlideClick) {
				vvSuppressSlideClick = false;
				return;
			}
			var slidenum = parseInt($(this).attr("data-index"), 10);
			if (isNaN(slidenum)) {
				slidenum = $(this).data("index");
			}
			vvStartAutoFromCard(slidenum);
		});

		box.appendTo(resultSongID);
	}

	var songId = vvGetCurrentSongId();
	var timing = vvLoadSongTiming(songId);
	vvSyncTimingInputs(timing);
	vvRenderChorusBadge(timing.chorusIndex);
}


function getFirstLine(x){
	var singleLine = $("#singleLine").is(':checked');
	//console.log(singleLine);
	if (singleLine){
		var t = x.split("<BR>");
		return(t[0]);
	} else {
		return(x);
	}
}

function getFirstLine2(x){
	var singleLine = $("#singleLine2").is(':checked');
	//console.log(singleLine);
	if (singleLine){
		var t = x.split("<BR>");
		return(t[0]);
	} else {
		return(x);
	}
}

//************************************
// PIN. Commands that control the presentation need the 4 digit PIN set in the app's
// Remote Setup. The page logs in once (POST /vvauth) and sends the session token in
// the X-VV-Token header; when the app answers 401 the PIN box opens and the command
// that was refused is sent again after a good PIN. Data-only commands never ask.
//************************************
//Text from the app (titles, event names) shown through .html(): show it as text
function vvEsc(s) {
	return (String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;").replace(/'/g, "&#39;"));
}

var VV_TOKEN_KEY = "vvToken";
var vvPendingCmd = null;		//{ str, command } waiting for a good PIN

function vvGetToken() {
	try { return localStorage.getItem(VV_TOKEN_KEY) || ""; } catch (e) { return ""; }
}

function vvSetToken(t) {
	try {
		if (t) { localStorage.setItem(VV_TOKEN_KEY, t); } else { localStorage.removeItem(VV_TOKEN_KEY); }
	} catch (e) { }
}

function vvAskPin(str, cmd, message) {
	vvPendingCmd = { "str": str, "command": cmd };
	$("#vvPinMsg").text(message || "");
	$("#vvPinInput").val("");
	bootstrap.Modal.getOrCreateInstance(document.getElementById("vvPin_modal")).show();
	setTimeout(function () { $("#vvPinInput").trigger("focus"); }, 300);
}

function vvSubmitPin() {
	var pin = $("#vvPinInput").val();
	if (!/^\d{4}$/.test(pin)) {
		$("#vvPinMsg").text("Enter the 4 digit PIN.");
		return;
	}
	$.ajax({
		type: "POST",
		url: "/vvauth",
		contentType: "application/json",
		data: JSON.stringify({ "pin": pin }),
		dataType: "json",
		success: function (r) {
			if (r && r.ok) {
				vvSetToken(r.token || "");
				bootstrap.Modal.getOrCreateInstance(document.getElementById("vvPin_modal")).hide();
				var p = vvPendingCmd;
				vvPendingCmd = null;
				if (p) {
					command = p.command;
					ajax(p.str);
				}
			}
		},
		error: function (xhr) {
			var r = xhr.responseJSON || {};
			if (xhr.status == 429) {
				$("#vvPinMsg").text("Too many tries. Wait " + (r.retryAfter || 30) + " seconds.");
			} else {
				$("#vvPinMsg").text("Wrong PIN.");
			}
			$("#vvPinInput").val("").trigger("focus");
		}
	});
}

$(document).on("click", "#vvPinOk", vvSubmitPin);
$(document).on("keydown", "#vvPinInput", function (e) {
	if (e.key == "Enter") { vvSubmitPin(); }
});

function ajax(str) {
	var cmdAtSend = command;		//The success handler below reads the global, which can change while waiting
	$.ajax({
		type: "GET",
		url: str,
		async: true,
		dataType: "text",
		headers: { "X-VV-Token": vvGetToken() },
		success: function (data) {
			//alert("success");

			if (data !== undefined) {
				if (command == 7) {
					console.log(data);
					const dataobj = JSON.parse(data);
					if (!(dataobj[0]["goodref"])) {
						showToast("Bible","Invalid Reference");
					} else {
						$("#resultID").html(processVerseResponse(data));
						activateClicks();
						biblePicker_syncTo(b, c);		//Move the picker grids onto what was loaded
					}
				} else {
					if (command == 1) {
						if (data != "Presenting verse...") {
							//$( "#resultID" ).html( data );
							//alert("presenting : " + data);
						}
					}
				}
				
				if (command == 20){
					//alert("Getting songs");
					//console.log(data);
					showSongList(data);
				}
				
				if (command == 21){
					//console.log("Got song by ID" + data);
					
					showSongLyrics(data);
				}
				
				if (command == 40){
					//alert("Got config" + data);
				}

				if (command == 50){
					//Events list received - fill the songs, schedule and custom dropdowns
					fillEvents(data);
					fillSchEvents(data);
					fillCustomEvents(data);
					if (loadSchEventsAfter){
						loadSchEventsAfter = false;
						loadSchEvent();
					}
				}

				if (command == 52){
					//Full event received - render its items list and auto-show the first item's slides
					renderSchItems(data);
				}

				if (command == 51){
					//Song was added to the event
					const res = JSON.parse(data);
					if (res && res.success){
						showToast("Schedule", '"' + vvEsc(res.title) + '" added to ' + vvEsc(res.eventName) + '.');
					} else {
						showToast("Schedule", "Could not add song to event." + ((res && res.message) ? " " + vvEsc(res.message) : ""));
					}
				}

				if (command == 53){
					//Custom text slides were added to the event
					const res = JSON.parse(data);
					if (res && res.success){
						showToast("Custom", '"' + vvEsc(res.title) + '" added to ' + vvEsc(res.eventName) + '.');
						$("#customTitleID").val("");
						$("#customTextID").val("");
					} else {
						showToast("Custom", "Could not add custom slides." + ((res && res.message) ? " " + vvEsc(res.message) : ""));
					}
				}

				if (command == 18) {
					//command to get song list based on search value
					fillSongList(data);		//Defined in songs.js remote
				}
			}
		},
		error: function (data) {
			if (data && data.status == 401) {
				vvSetToken("");			//Missing, expired or reset token
				vvAskPin(str, cmdAtSend, "");
				return;
			}
			if (data && data.status == 429) {
				var wait = 30;
				try { wait = JSON.parse(data.responseText).retryAfter || 30; } catch (e) { }
				showToast("Remote VerseVIEW", "Too many wrong PINs. Wait " + wait + " seconds.");
				return;
			}
			showToast("Remote VerseVIEW",("Error.. " + data));
			if (data !== undefined) {
				$("#resultID").html(data.statusText);
			}
		}
	});
}


function showToast(title,message){
	$("#toastTitle").html(title);
	$("#toastBody").html(message);

	$(".toast").show();
	setTimeout(function(){
		$(".toast").hide();
	},2000);
}


//************************************
// BIBLE BOOK / CHAPTER / VERSE PICKER
// Optional tap driven navigation for the BIBLE tab, switched on from the settings
// dialog and remembered in localStorage.
//
// Everything the grids need is already on the page. bible_reference.js declares two
// globals this uses:
//   numofch           - 1 based by book. numofch[b][0] is the chapter count and
//                       numofch[b][ch] the verse count of that chapter.
//   default_booknames - the 66 English book names, 0 based.
// Neither is version dependent, so no data is fetched from the app to draw a grid.
//
// Presenting reuses the existing reference box flow: the picker writes the reference
// into #remote_bibleRefID and calls getVerses() / getBibleRef(). That keeps the box and
// the grids showing the same thing and needs no new server command. The string is built
// from default_booknames, which is exactly the English list the webserver re-parses it
// with, so "1 Chronicles 3 16" and friends come back correctly.
//************************************

var BIBLE_PICKER_KEY = "vvBibleNav";	//localStorage - "picker" shows it, anything else hides it
var OT_LAST_BOOK = 39;					//Malachi. Books are 1 based, so 40 and up is the New Testament

var biblePicker = {
	"enabled": false,
	"testament": "nt",
	"book": 40,			//Matthew
	"chapter": 1,
	"verse": 0			//0 = no verse picked yet
};


//Read the saved setting, wire the controls and draw the lists. Runs once on load.
function biblePicker_init() {
	var saved = "";
	try { saved = localStorage.getItem(BIBLE_PICKER_KEY) || ""; } catch (e) { }

	biblePicker.enabled = (saved == "picker");
	$("#setBiblePickerID").prop("checked", biblePicker.enabled);
	biblePicker_applyVisibility();

	$("#setBiblePickerID").on("change", function () {
		biblePicker_setEnabled($(this).is(":checked"));
	});

	$("#segOTID").on("click", function () { biblePicker_setTestament("ot"); });
	$("#segNTID").on("click", function () { biblePicker_setTestament("nt"); });

	$("#pickBookID").on("change", function () {
		biblePicker.book = parseInt($(this).val());
		biblePicker_selectChapter(1, false);	//Redraw only - do not fetch or present
	});

	biblePicker_fillBooks();
}


//Turn the picker on or off and remember the choice. localStorage throws on a phone in
//private mode, so every access is guarded the same way toggleTheme() does it.
function biblePicker_setEnabled(on) {
	biblePicker.enabled = (on == true);
	try { localStorage.setItem(BIBLE_PICKER_KEY, biblePicker.enabled ? "picker" : "ref"); } catch (e) { }
	biblePicker_applyVisibility();
}

function biblePicker_applyVisibility() {
	if (biblePicker.enabled) {
		$("#biblePickerID").removeClass("d-none");
	} else {
		$("#biblePickerID").addClass("d-none");
	}
}


//Old / New Testament switch - changes which books the dropdown offers
function biblePicker_setTestament(which) {
	biblePicker.testament = which;
	biblePicker.book = (which == "ot") ? 1 : (OT_LAST_BOOK + 1);	//Genesis or Matthew
	biblePicker_fillBooks();
}


//Fill the book dropdown for the active testament. Option values are the 1 based book
//number - the same convention the app's own book list uses (bibletab_fillBooksList).
function biblePicker_fillBooks() {
	$("#segOTID").toggleClass("active", biblePicker.testament == "ot");
	$("#segNTID").toggleClass("active", biblePicker.testament == "nt");

	var first = (biblePicker.testament == "ot") ? 1 : (OT_LAST_BOOK + 1);
	var last = (biblePicker.testament == "ot") ? OT_LAST_BOOK : default_booknames.length;

	var options = "";
	for (var b = first; b <= last; b++) {
		options += '<option value="' + b + '">' + default_booknames[b - 1] + '</option>';
	}
	$("#pickBookID").html(options).val(biblePicker.book);

	biblePicker_selectChapter(1, false);
}


//Draw the chapter grid for the current book
function biblePicker_fillChapters() {
	var count = numofch[biblePicker.book][0];
	var str = "";
	for (var ch = 1; ch <= count; ch++) {
		str += '<div class="vv-numcell' + ((ch == biblePicker.chapter) ? " active" : "")
			+ '" data-ch="' + ch + '">' + ch + '</div>';
	}
	$("#pickChapterID").html(str);

	$("#pickChapterID .vv-numcell").on("click", function () {
		biblePicker_selectChapter(parseInt($(this).attr("data-ch")), true);
	});
}


//Draw the verse grid for the current book and chapter
function biblePicker_fillVerses() {
	var count = numofch[biblePicker.book][biblePicker.chapter];
	var str = "";
	for (var v = 1; v <= count; v++) {
		str += '<div class="vv-numcell' + ((v == biblePicker.verse) ? " active" : "")
			+ '" data-v="' + v + '">' + v + '</div>';
	}
	$("#pickVerseID").html(str);

	$("#pickVerseID .vv-numcell").on("click", function () {
		biblePicker_presentVerse(parseInt($(this).attr("data-v")));
	});
}


//Pick a chapter. loadText is false while the grids are only being redrawn (book change,
//first load) so nothing is fetched and nothing is presented until the user taps.
function biblePicker_selectChapter(ch, loadText) {
	biblePicker.chapter = ch;
	biblePicker.verse = 0;			//New chapter - no verse picked yet

	biblePicker_fillChapters();
	biblePicker_fillVerses();

	if (loadText) {
		$("#remote_bibleRefID").val(biblePicker_ref(biblePicker.book, ch, 1));
		getVerses();		//Existing command 7 flow - loads the chapter into #resultID
	}
}


//Tapping a verse number presents it straight away.
//The picker already knows the book, chapter and verse as numbers, so it sends command 8
//directly rather than going back through getBibleRef(), which would re-parse the text in
//the box. Same numeric form the verse cards in the results list use (processVerseClick):
//1 based book, 1 based chapter, 0 based verse. The box is still updated so it agrees with
//the grids and so the PRESENT / magnifier buttons keep working from it.
function biblePicker_presentVerse(v) {
	biblePicker.verse = v;
	$("#pickVerseID .vv-numcell").removeClass("active");
	$('#pickVerseID .vv-numcell[data-v="' + v + '"]').addClass("active");

	$("#remote_bibleRefID").val(biblePicker_ref(biblePicker.book, biblePicker.chapter, v));

	var ref = biblePicker.book + ":" + biblePicker.chapter + ":" + (v - 1);
	vvBibleLiveVerse = { book: Number(biblePicker.book), chapter: Number(biblePicker.chapter), verse: Number(v) };
	vvBibleMarkLive();
	var str = 'bible_present.html?command=8&value=' + ref + '?';
	command = 8;
	ajax(str);
}


//Reference in the form the reference parser accepts ("John 3 16", "1 Chronicles 3 16").
//
//That parser - bible_reference.js here and the identical copy in webserver.js, which is
//what command 7 re-parses server side - splits on spaces and reads the book as ONE word,
//or a leading number plus one word. Everything after that is taken as the chapter. So the
//only multi-word name in the list, "Song of Solomon", has to be trimmed to "Song" or the
//parser reads "of" as the chapter and rejects the whole reference. "Song" still matches
//nothing else, and the match is a prefix test, so the shorter token resolves to book 22.
function biblePicker_ref(b, ch, v) {
	var parts = default_booknames[b - 1].split(" ");
	var name = parts[0];

	if (Number.isInteger(parseInt(parts[0], 10)) && parts[1] != null) {
		name = parts[0] + " " + parts[1];		//Numbered book - "1 Chronicles"
	}

	return (name + " " + ch + " " + v);
}


//Move the grids onto a reference that arrived some other way - typing in the reference
//box and tapping the magnifier. Called once a command 7 response has set the globals
//b and c. A no-op while the picker is switched off.
function biblePicker_syncTo(bookNum, chapterNum) {
	if (!biblePicker.enabled) { return; }

	bookNum = parseInt(bookNum);
	chapterNum = parseInt(chapterNum);
	if (isNaN(bookNum) || isNaN(chapterNum) || numofch[bookNum] == null) { return; }

	biblePicker.book = bookNum;

	var wanted = (bookNum > OT_LAST_BOOK) ? "nt" : "ot";
	if (wanted != biblePicker.testament) {
		biblePicker.testament = wanted;
		biblePicker_fillBooks();		//Redraws the dropdown for the other testament
	}

	$("#pickBookID").val(bookNum);
	biblePicker.chapter = chapterNum;
	biblePicker.verse = 0;
	biblePicker_fillChapters();
	biblePicker_fillVerses();
}


//Populate the events dropdowns the first time each tab is opened
$(function () {
	biblePicker_init();			//Bible book / chapter / verse picker (above)

	var songsEventsLoaded = false;
	$('#songs-tab').on('shown.bs.tab', function () {
		if (!songsEventsLoaded) {
			songsEventsLoaded = true;
			getEventsList();
		}
	});

	var schEventsLoaded = false;
	$('#schedule-tab').on('shown.bs.tab', function () {
		if (!schEventsLoaded) {
			schEventsLoaded = true;
			getSchEventsList();		//Loads events, then auto-opens the selected one
		}
	});

	var customEventsLoaded = false;
	$('#custom-tab').on('shown.bs.tab', function () {
		if (!customEventsLoaded) {
			customEventsLoaded = true;
			getCustomEventsList();
		}
	});

	function vvUpdateTimingRowVisibility(e) {
		var id = (e && e.target && e.target.id) ? e.target.id : "";
		$("body").toggleClass("vv-show-timing", id === "songs-tab" || id === "schedule-tab");
	}
	$('#ControlTab [data-bs-toggle="tab"]').on('shown.bs.tab', vvUpdateTimingRowVisibility);
});



//LIVE SLIDE - while a Slide Builder slide is on screen, show its picture in a
//small corner preview (the app serves the slide PNGs). Polls the same presentation
//data the stage view uses; own fetch so it never disturbs the shared ajax command.
//Tapping the preview hides it until the next slide change.
var liveSlideShown = "";
var liveSlideHidden = "";

function pollLiveSlide() {
	if (document.hidden) { return; }		//Phone screen off / tab in the background
	fetch('index.html?command=9&value=0?', { cache: "no-store" })
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var d = {};
			try { d = JSON.parse(txt); } catch (e) { d = {}; }
			var img = (d.slideimg != null) ? d.slideimg : "";
			var box = document.getElementById("vvLiveSlide");
			if (box == null) { return; }
			if (img == "" || img == liveSlideHidden) {
				box.style.display = "none";
				if (img == "") { liveSlideShown = ""; }
				return;
			}
			if (img != liveSlideShown) {
				liveSlideShown = img;
				document.getElementById("vvLiveSlideImg").src = img;
			}
			box.style.display = "block";
		})
		.catch(function () { });
}

$(function () {
	$("#vvLiveSlide").on("click", function () {
		liveSlideHidden = liveSlideShown;
		$(this).hide();
	});
	if (document.getElementById("vvLiveSlide") != null) {
		setInterval(pollLiveSlide, 1500);
	}
});


//************************************
// PHASE 1: Song chorus marking, per-song timing storage, measure tool,
// and pure sequence helper (no auto-advance playback yet).
//************************************
const SKIP_TRAILING_EMPTY_SLIDE = true;
var VV_TIMING_AB_KEY = "vvTimingAB";
var vvChorusIndex = null; // In memory only; resets whenever a different song/item is rendered
var VV_DEFAULT_DURATION_SEC = 30;
var VV_CHORUS_LONGPRESS_MS = 600;
var vvSuppressSlideClick = false;
var vvLongPressTimer = null;
var vvLongPressStart = null;

function vvGetCurrentSongId() {
	var el = document.getElementById("songID");
	if (!el || el.selectedIndex < 0 || !el.options[el.selectedIndex]) {
		return "";
	}
	return String(el.options[el.selectedIndex].value || "");
}

function vvDefaultSongTiming() {
	return {
		chorusIndex: vvChorusIndex,
		chorusSec: VV_DEFAULT_DURATION_SEC,
		stanzaSec: VV_DEFAULT_DURATION_SEC
	};
}

function vvNormalizeSec(val) {
	var n = parseInt(val, 10);
	if (isNaN(n) || n < 1) { return VV_DEFAULT_DURATION_SEC; }
	if (n > 600) { return 600; }
	return n;
}

function vvLoadSongTiming(songId) {
	var def = vvDefaultSongTiming();
	try {
		var raw = localStorage.getItem(VV_TIMING_AB_KEY);
		if (!raw) { return def; }
		var parsed = JSON.parse(raw);
		if (!parsed || typeof parsed !== "object") { return def; }
		return {
			chorusIndex: vvChorusIndex,
			chorusSec: vvNormalizeSec(parsed.chorusSec),
			stanzaSec: vvNormalizeSec(parsed.stanzaSec)
		};
	} catch (e) {
		return def;
	}
}

function vvSaveSongTiming(songId, timing) {
	if (!timing) { return; }
	var clean = {
		chorusSec: vvNormalizeSec(timing.chorusSec),
		stanzaSec: vvNormalizeSec(timing.stanzaSec)
	};
	try {
		localStorage.setItem(VV_TIMING_AB_KEY, JSON.stringify(clean));
	} catch (e) { }
}

function vvSyncTimingInputs(timing) {
	var t = timing || vvDefaultSongTiming();
	$("#vvChorusSecID").val(t.chorusSec);
	$("#vvStanzaSecID").val(t.stanzaSec);
}

function vvRenderChorusBadge(chorusIndex) {
	$(".vv-auto-list:visible .vv-chorus-badge").remove();
	if (chorusIndex === null || chorusIndex === undefined || chorusIndex < 0) {
		return;
	}
	var target = $('.vv-auto-list:visible .vv-slide[data-index="' + chorusIndex + '"]');
	if (target.length > 0) {
		target.append('<span class="vv-chorus-badge" aria-label="Chorus">C</span>');
	}
}

function vvToggleChorus(index) {
	vvChorusIndex = (vvChorusIndex === index) ? null : index;
	vvRenderChorusBadge(vvChorusIndex);
}

function vvClearLongPress() {
	if (vvLongPressTimer !== null) {
		clearTimeout(vvLongPressTimer);
		vvLongPressTimer = null;
	}
	vvLongPressStart = null;
}

function vvBindChorusLongPress(box) {
	box.on("pointerdown", function (e) {
		if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") { return; }
		vvClearLongPress();
		var card = $(this);
		var idx = parseInt(card.attr("data-index"), 10);
		if (isNaN(idx)) { return; }
		vvLongPressStart = { x: e.clientX, y: e.clientY };
		vvLongPressTimer = setTimeout(function () {
			vvLongPressTimer = null;
			vvLongPressStart = null;
			vvSuppressSlideClick = true;
			vvToggleChorus(idx);
		}, VV_CHORUS_LONGPRESS_MS);
	});
	box.on("pointermove", function (e) {
		if (!vvLongPressStart || vvLongPressTimer === null) { return; }
		var dx = Math.abs(e.clientX - vvLongPressStart.x);
		var dy = Math.abs(e.clientY - vvLongPressStart.y);
		if (dx > 12 || dy > 12) {
			vvClearLongPress();
		}
	});
	box.on("pointerup pointercancel", function () {
		vvClearLongPress();
	});
}

// Measure tool (uses Date.now() for elapsed time)
var vvMeasureRunning = false;
var vvMeasureStartMs = 0;
var vvMeasureElapsedSec = 0;
var vvMeasureDisplayTimer = null;

function vvFormatMmSs(totalSec) {
	var s = Math.max(0, Math.floor(totalSec));
	var mm = Math.floor(s / 60);
	var ss = s % 60;
	return (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
}

function vvUpdateMeasureDisplay() {
	if (!vvMeasureRunning) { return; }
	var elapsedSec = (Date.now() - vvMeasureStartMs) / 1000;
	$("#vvMeasureDisplay").text(vvFormatMmSs(elapsedSec));
}

function vvSaveMeasuredSec(which) {
	var songId = vvGetCurrentSongId();
	var sec = vvNormalizeSec(vvMeasureElapsedSec);
	var timing = vvLoadSongTiming(songId);
	if (which === "A") {
		timing.chorusSec = sec;
		$("#vvChorusSecID").val(sec);
	} else {
		timing.stanzaSec = sec;
		$("#vvStanzaSecID").val(sec);
	}
	vvSaveSongTiming(songId, timing);
	$("#vvMeasureSaveWrap").addClass("d-none");
}

function vvHandleTargetSecChange(which, inputEl) {
	var rawVal = $(inputEl).val();
	var newSec = vvNormalizeSec(rawVal);
	$(inputEl).val(newSec);

	var songId = vvGetCurrentSongId();
	var timing = vvLoadSongTiming(songId);
	var oldSec = (which === "chorus") ? timing.chorusSec : timing.stanzaSec;
	if (which === "chorus") {
		timing.chorusSec = newSec;
	} else {
		timing.stanzaSec = newSec;
	}
	vvSaveSongTiming(songId, timing);

	if (!vvAuto.running || !vvAuto.state) { return; }
	var currentType = (vvAuto.state.phase === "chorus") ? "chorus" : "stanza";
	if (which !== currentType) { return; }
	if (newSec === oldSec && newSec === vvAuto.stepDurationSec) { return; }

	vvAuto.stepDurationSec = newSec;
	if (!vvAuto.paused) {
		var newEndMs = vvAuto.stepStartMs + newSec * 1000;
		vvAuto.deadline = newEndMs;
		if (vvAuto.timerId !== null) {
			clearTimeout(vvAuto.timerId);
			vvAuto.timerId = null;
		}
		var remaining = newEndMs - Date.now();
		if (remaining <= 0) {
			vvAutoStep(vvAutoRunId);
			return;
		}
		vvScheduleNextStepMs(remaining, vvAutoRunId);
	} else {
		var elapsedMs = Math.max(0, vvAuto.pausedElapsedMs || 0);
		vvAuto.remainingMs = Math.max(0, newSec * 1000 - elapsedMs);
	}
	vvUpdateAutoCountdown();
}

$(function () {
	$("#vvChorusSecID").on("change", function () { vvHandleTargetSecChange("chorus", this); });
	$("#vvStanzaSecID").on("change", function () { vvHandleTargetSecChange("stanza", this); });

	$("#vvMeasureToggleBtn").on("click", function () {
		if (!vvMeasureRunning) {
			vvMeasureRunning = true;
			vvMeasureStartMs = Date.now();
			vvMeasureElapsedSec = 0;
			$("#vvMeasureDisplay").text("00:00");
			$("#vvMeasureSaveWrap").addClass("d-none");
			$(this).text("Stop").addClass("is-running");
			vvMeasureDisplayTimer = setInterval(vvUpdateMeasureDisplay, 250);
		} else {
			vvMeasureRunning = false;
			if (vvMeasureDisplayTimer !== null) {
				clearInterval(vvMeasureDisplayTimer);
				vvMeasureDisplayTimer = null;
			}
			var elapsedMs = Date.now() - vvMeasureStartMs;
			vvMeasureElapsedSec = Math.max(1, Math.round(elapsedMs / 1000));
			$("#vvMeasureDisplay").text(vvFormatMmSs(elapsedMs / 1000));
			$(this).text("Measure").removeClass("is-running");
			$("#vvMeasureSaveWrap").removeClass("d-none");
		}
	});

	$("#vvSaveAsABtn").on("click", function () { vvSaveMeasuredSec("A"); });
	$("#vvSaveAsBBtn").on("click", function () { vvSaveMeasuredSec("B"); });
});

// Pure sequence function (no DOM, no timers)
// state = { current: number, chorusIndex: number|null, afterChorus: number, phase: "stanza"|"chorus" }
// Optional fields: state.chorusSec, state.stanzaSec (default 30)
function nextStep(state, cardCount) {
	if (!state || typeof cardCount !== "number" || cardCount <= 0) {
		return null;
	}
	var current = state.current;
	var chorusIndex = (state.chorusIndex === null || state.chorusIndex === undefined) ? null : state.chorusIndex;
	var chorusSec = (typeof state.chorusSec === "number" && state.chorusSec > 0) ? state.chorusSec : 30;
	var stanzaSec = (typeof state.stanzaSec === "number" && state.stanzaSec > 0) ? state.stanzaSec : 30;

	if (chorusIndex === null) {
		var seqNext = current + 1;
		if (seqNext < 0 || seqNext >= cardCount) {
			return null;
		}
		return { index: seqNext, isChorus: false, durationSec: stanzaSec };
	}

	var onChorus = (state.phase === "chorus") || (current === chorusIndex);
	if (onChorus) {
		var nextAfter = state.afterChorus;
		if (chorusIndex === 0 && (nextAfter === undefined || nextAfter === null || nextAfter === 0)) {
			nextAfter = 1;
		}
		if (typeof nextAfter !== "number" || nextAfter < 0 || nextAfter >= cardCount) {
			return null;
		}
		return { index: nextAfter, isChorus: false, durationSec: stanzaSec };
	}

	if (chorusIndex < 0 || chorusIndex >= cardCount) {
		return null;
	}
	return { index: chorusIndex, isChorus: true, durationSec: chorusSec };
}

window.vvSeq = { nextStep: nextStep };


//************************************
// PHASE 2 & 3: Auto-advance playback engine (uses fetch(), never ajax())
//************************************
var VV_AUTO_ENABLED_KEY = "vvAutoEnabled";
var vvAutoEnabled = false; // Always start disabled on page load, regardless of localStorage
var vvAutoHistory = [];
var vvAutoRunId = 0;
var vvAuto = {
	running: false,
	paused: false,
	mode: "song",
	songId: "",
	eventId: "",
	itemId: "",
	timing: null,
	state: null,
	currentIndex: null,
	deadline: 0,
	remainingMs: 0,
	stepStartMs: 0,
	stepDurationSec: 0,
	pausedElapsedMs: 0,
	timerId: null,
	uiTimerId: null
};

function vvRenderKillSwitch() {
	var btn = $("#vvAutoKillSwitch");
	if (vvAutoEnabled) {
		btn.text("AUTO \u25cf").addClass("is-enabled").attr("aria-pressed", "true");
	} else {
		btn.text("AUTO \u25cb").removeClass("is-enabled").attr("aria-pressed", "false");
	}
}

function vvSetAutoEnabled(on) {
	vvAutoEnabled = (on === true);
	try {
		localStorage.setItem(VV_AUTO_ENABLED_KEY, vvAutoEnabled ? "true" : "false");
	} catch (e) { }
	if (!vvAutoEnabled) {
		vvStopAuto();
	}
	vvRenderKillSwitch();
}

function vvToggleAutoEnabled() {
	vvSetAutoEnabled(!vvAutoEnabled);
}

function vvGetSongCardCount() {
	return $(".vv-auto-list:visible .vv-slide").length;
}

function vvComputeAfterChorus(stanzaIdx, chorusIndex) {
	var next = stanzaIdx + 1;
	if (chorusIndex !== null && chorusIndex !== undefined && next === chorusIndex) {
		next = stanzaIdx + 2;
	}
	return next;
}

function vvClearAutoTimers() {
	if (vvAuto.timerId !== null) {
		clearTimeout(vvAuto.timerId);
		vvAuto.timerId = null;
	}
	if (vvAuto.uiTimerId !== null) {
		clearInterval(vvAuto.uiTimerId);
		vvAuto.uiTimerId = null;
	}
}

function vvLabelForIndex(idx, chorusIndex) {
	if (chorusIndex !== null && chorusIndex !== undefined && idx === chorusIndex) {
		return "Chorus";
	}
	return "Stanza " + (idx + 1);
}

function vvUpdateAutoHighlightsAndBar() {
	var cards = $(".vv-auto-list:visible .vv-slide");
	cards.removeClass("vv-is-live vv-is-next");
	$(".vv-auto-list:visible .vv-live-countdown").remove();

	if (!vvAuto.running || vvAuto.currentIndex === null || !vvAuto.state) {
		$("#vvTimerBar").addClass("d-none");
		return;
	}

	var cardCount = cards.length;
	var chorusIndex = vvAuto.state.chorusIndex;
	var liveCard = $('.vv-auto-list:visible .vv-slide[data-index="' + vvAuto.currentIndex + '"]');
	if (liveCard.length > 0) {
		liveCard.addClass("vv-is-live");
		liveCard.append('<span class="vv-live-countdown" id="vvLiveCardSec">0s</span>');
	}

	var upcoming = nextStep(vvAuto.state, cardCount);
	if (upcoming !== null && upcoming.index !== vvAuto.currentIndex) {
		$('.vv-auto-list:visible .vv-slide[data-index="' + upcoming.index + '"]').addClass("vv-is-next");
	}

	$("#vvTimerLiveLabel").text("LIVE: " + vvLabelForIndex(vvAuto.currentIndex, chorusIndex));
	if (upcoming !== null) {
		$("#vvTimerNextLabel").text("Up next: " + vvLabelForIndex(upcoming.index, chorusIndex));
	} else {
		$("#vvTimerNextLabel").text("Up next: End");
	}
	$("#vvTimerPauseBtn").text(vvAuto.paused ? "Resume" : "Pause");
	$("#vvTimerBar").removeClass("d-none");
	vvUpdateAutoCountdown();
}

function vvUpdateAutoCountdown() {
	if (!vvAuto.running || document.hidden) { return; }
	var targetSec = vvAuto.stepDurationSec || 0;
	var elapsedSec = 0;
	if (vvAuto.paused) {
		elapsedSec = Math.floor(Math.max(0, vvAuto.pausedElapsedMs || 0) / 1000);
	} else if (typeof vvAuto.stepStartMs === "number" && isFinite(vvAuto.stepStartMs) && vvAuto.stepStartMs > 0) {
		elapsedSec = Math.floor(Math.max(0, Date.now() - vvAuto.stepStartMs) / 1000);
	}
	if (elapsedSec < 0) { elapsedSec = 0; }
	if (targetSec > 0 && elapsedSec > targetSec) { elapsedSec = targetSec; }
	var label = elapsedSec + " / " + targetSec + "s";
	$("#vvTimerRemaining").text(label);
	$("#vvLiveCardSec").text(label);
}

function vvSendSongSlide(index, runId) {
	var isEvent = (vvAuto.mode === "event");
	var cmdNum = isEvent ? 54 : 17;
	var url = isEvent
		? ('index.html?command=54&value=' + encodeURIComponent(vvAuto.eventId)
			+ '&value2=' + encodeURIComponent(vvAuto.itemId)
			+ '&value3=' + index + '?')
		: ('index.html?command=17&value=' + vvAuto.songId + '&value2=' + index + '?');
	return fetch(url, {
		method: "GET",
		cache: "no-store",
		headers: { "X-VV-Token": vvGetToken() }
	}).then(function (res) {
		if (runId !== vvAutoRunId) { return false; }
		if (res.status === 401) {
			vvPauseAuto();
			vvSetToken("");
			vvAskPin(url, cmdNum, "");
			showToast("Auto-advance", "Paused: PIN required (401).");
			return false;
		}
		if (res.status === 429) {
			return res.text().then(function (txt) {
				var wait = 30;
				try { wait = JSON.parse(txt).retryAfter || 30; } catch (e) { }
				vvPauseAuto();
				showToast("Auto-advance", "Paused: too many wrong PINs. Wait " + wait + " seconds.");
				vvAskPin(url, cmdNum, "Too many tries. Wait " + wait + " seconds.");
				return false;
			});
		}
		if (!res.ok) {
			vvPauseAuto();
			showToast("Auto-advance", "Paused: HTTP " + res.status);
			return false;
		}
		return true;
	}).catch(function (err) {
		if (runId !== vvAutoRunId) { return false; }
		vvPauseAuto();
		var msg = (err && err.message) ? err.message : "connection error";
		showToast("Auto-advance", "Paused: " + msg);
		return false;
	});
}

function vvScheduleNextStep(durationSec, runId) {
	if (vvAuto.timerId !== null) {
		clearTimeout(vvAuto.timerId);
		vvAuto.timerId = null;
	}
	var durMs = Math.max(1000, durationSec * 1000);
	vvAuto.stepStartMs = Date.now();
	vvAuto.stepDurationSec = durationSec;
	vvAuto.pausedElapsedMs = 0;
	vvAuto.deadline = vvAuto.stepStartMs + durMs;
	vvAuto.remainingMs = durMs;
	if (document.hidden) { return; }
	vvAuto.timerId = setTimeout(function () {
		vvAuto.timerId = null;
		if (runId !== vvAutoRunId || !vvAuto.running || vvAuto.paused || document.hidden) { return; }
		vvAutoStep(runId);
	}, durMs);
}

function vvScheduleNextStepMs(delayMs, runId) {
	if (vvAuto.timerId !== null) {
		clearTimeout(vvAuto.timerId);
		vvAuto.timerId = null;
	}
	var safeMs = Math.max(100, delayMs);
	vvAuto.deadline = Date.now() + safeMs;
	vvAuto.remainingMs = safeMs;
	if (document.hidden) { return; }
	vvAuto.timerId = setTimeout(function () {
		vvAuto.timerId = null;
		if (runId !== vvAutoRunId || !vvAuto.running || vvAuto.paused || document.hidden) { return; }
		vvAutoStep(runId);
	}, safeMs);
}

function vvStartUiTimer(runId) {
	if (vvAuto.uiTimerId !== null) {
		clearInterval(vvAuto.uiTimerId);
		vvAuto.uiTimerId = null;
	}
	vvAuto.uiTimerId = setInterval(function () {
		if (runId !== vvAutoRunId || !vvAuto.running || document.hidden) { return; }
		vvUpdateAutoCountdown();
	}, 1000);
}

function vvStartAutoFromCard(index, opts) {
	var isEvent = (opts && opts.mode === "event");
	var songId = isEvent ? "" : vvGetCurrentSongId();
	var eventId = isEvent ? String(opts.eventId || "") : "";
	var itemId = isEvent ? String(opts.itemId || "") : "";
	if (!isEvent && !songId) { showToast("Auto", "No song selected"); return; }
	if (isEvent && (!eventId || !itemId)) { showToast("Auto", "Missing event or item ID"); return; }
	var cardCount = vvGetSongCardCount();
	if (cardCount <= 0 || index < 0 || index >= cardCount) { showToast("Auto", "No cards in the visible list"); return; }

	// When auto mode is disabled (kill switch off), manual card tap still presents without starting timers
	if (!vvAutoEnabled) {
		vvAuto.mode = isEvent ? "event" : "song";
		vvAuto.songId = songId;
		vvAuto.eventId = eventId;
		vvAuto.itemId = itemId;
		vvSendSongSlide(index, vvAutoRunId);
		return;
	}

	var sameTarget = vvAuto.running && (
		isEvent
			? (vvAuto.mode === "event" && vvAuto.eventId === eventId && vvAuto.itemId === itemId)
			: (vvAuto.mode === "song" && vvAuto.songId === songId)
	);
	var prevState = sameTarget ? vvAuto.state : null;
	var timing = vvLoadSongTiming(songId);
	var chorusIndex = (timing.chorusIndex !== null && timing.chorusIndex < cardCount) ? timing.chorusIndex : null;
	var isChorus = (chorusIndex !== null && index === chorusIndex);

	var afterChorus = (chorusIndex === null) ? null : (chorusIndex + 1);

	var durationSec = isChorus ? timing.chorusSec : timing.stanzaSec;

	vvClearAutoTimers();
	var runId = ++vvAutoRunId;

	vvAuto.running = true;
	vvAuto.paused = false;
	vvAuto.mode = isEvent ? "event" : "song";
	vvAuto.songId = songId;
	vvAuto.eventId = eventId;
	vvAuto.itemId = itemId;
	vvAuto.timing = timing;
	vvAuto.currentIndex = index;
	vvAuto.state = {
		current: index,
		chorusIndex: chorusIndex,
		afterChorus: afterChorus,
		phase: isChorus ? "chorus" : "stanza",
		chorusSec: timing.chorusSec,
		stanzaSec: timing.stanzaSec
	};
	vvAutoHistory = [];

	vvScheduleNextStep(durationSec, runId);
	vvUpdateAutoHighlightsAndBar();
	vvStartUiTimer(runId);

	vvSendSongSlide(index, runId);
}

function vvAutoStep(runId) {
	if (runId !== vvAutoRunId || !vvAuto.running || vvAuto.paused || document.hidden) { return; }
	var cardCount = vvGetSongCardCount();
	var timing = vvLoadSongTiming(vvAuto.songId);
	var chorusIndex = (timing.chorusIndex !== null && timing.chorusIndex < cardCount) ? timing.chorusIndex : null;

	vvAuto.timing = timing;
	vvAuto.state.chorusIndex = chorusIndex;
	vvAuto.state.chorusSec = timing.chorusSec;
	vvAuto.state.stanzaSec = timing.stanzaSec;

	var step = nextStep(vvAuto.state, cardCount);
	if (step === null) {
		vvStopAuto();
		showToast("Auto-advance", "Sequence ended");
		return;
	}

	vvAutoHistory.push({
		currentIndex: vvAuto.currentIndex,
		state: Object.assign({}, vvAuto.state)
	});

	var nextAfter = (chorusIndex === null) ? null : (chorusIndex + 1);

	vvAuto.currentIndex = step.index;
	vvAuto.state = {
		current: step.index,
		chorusIndex: chorusIndex,
		afterChorus: nextAfter,
		phase: step.isChorus ? "chorus" : "stanza",
		chorusSec: timing.chorusSec,
		stanzaSec: timing.stanzaSec
	};

	vvUpdateAutoHighlightsAndBar();
	vvScheduleNextStep(step.durationSec, runId);

	vvSendSongSlide(step.index, runId);
}

function vvAutoManualNext() {
	if (!vvAuto.running) { return; }
	var wasPaused = vvAuto.paused;
	vvAuto.paused = false;
	vvAutoStep(vvAutoRunId);
	if (wasPaused && vvAuto.running) {
		vvPauseAuto();
	}
}

function vvAutoManualPrev() {
	if (!vvAuto.running) { return; }
	var cardCount = vvGetSongCardCount();
	var timing = vvLoadSongTiming(vvAuto.songId);
	var chorusIndex = (timing.chorusIndex !== null && timing.chorusIndex < cardCount) ? timing.chorusIndex : null;
	var prevEntry = vvAutoHistory.length > 0 ? vvAutoHistory.pop() : null;

	if (prevEntry) {
		vvAuto.currentIndex = prevEntry.currentIndex;
		vvAuto.state = Object.assign({}, prevEntry.state, {
			chorusIndex: chorusIndex,
			chorusSec: timing.chorusSec,
			stanzaSec: timing.stanzaSec
		});
	} else {
		var prevIdx = Math.max(0, (vvAuto.currentIndex || 0) - 1);
		var isChorus = (chorusIndex !== null && prevIdx === chorusIndex);
		vvAuto.currentIndex = prevIdx;
		vvAuto.state = {
			current: prevIdx,
			chorusIndex: chorusIndex,
			afterChorus: (chorusIndex === null) ? null : (chorusIndex + 1),
			phase: isChorus ? "chorus" : "stanza",
			chorusSec: timing.chorusSec,
			stanzaSec: timing.stanzaSec
		};
	}

	var durSec = (vvAuto.state.phase === "chorus") ? timing.chorusSec : timing.stanzaSec;
	vvUpdateAutoHighlightsAndBar();
	if (vvAuto.paused) {
		vvAuto.remainingMs = durSec * 1000;
		vvUpdateAutoCountdown();
	} else {
		vvScheduleNextStep(durSec, vvAutoRunId);
	}
	vvSendSongSlide(vvAuto.currentIndex, vvAutoRunId);
}

function vvPauseAuto() {
	if (!vvAuto.running) { return; }
	if (!vvAuto.paused) {
		vvAuto.paused = true;
		var now = Date.now();
		vvAuto.pausedElapsedMs = Math.max(0, now - vvAuto.stepStartMs);
		vvAuto.remainingMs = Math.max(0, vvAuto.deadline - now);
		if (vvAuto.timerId !== null) {
			clearTimeout(vvAuto.timerId);
			vvAuto.timerId = null;
		}
	}
	$("#vvTimerPauseBtn").text("Resume");
	vvUpdateAutoCountdown();
}

function vvResumeAuto() {
	if (!vvAuto.running || !vvAuto.paused) { return; }
	vvAuto.paused = false;
	var runId = vvAutoRunId;
	var now = Date.now();
	vvAuto.stepStartMs = now - Math.max(0, vvAuto.pausedElapsedMs || 0);
	var newEndMs = vvAuto.stepStartMs + (vvAuto.stepDurationSec * 1000);
	var remaining = newEndMs - now;
	vvAuto.deadline = newEndMs;
	$("#vvTimerPauseBtn").text("Pause");
	if (remaining <= 0) {
		vvAutoStep(runId);
		return;
	}
	vvScheduleNextStepMs(remaining, runId);
	vvUpdateAutoCountdown();
}

function vvTogglePauseAuto() {
	if (!vvAuto.running) { return; }
	if (!vvAuto.paused) {
		vvPauseAuto();
	} else {
		vvResumeAuto();
	}
}

function vvStopAuto() {
	vvAutoRunId++;
	vvClearAutoTimers();
	vvAuto.running = false;
	vvAuto.paused = false;
	vvAuto.mode = "song";
	vvAuto.songId = "";
	vvAuto.eventId = "";
	vvAuto.itemId = "";
	vvAuto.timing = null;
	vvAuto.state = null;
	vvAuto.currentIndex = null;
	vvAuto.deadline = 0;
	vvAuto.remainingMs = 0;
	vvAuto.stepStartMs = 0;
	vvAuto.stepDurationSec = 0;
	vvAuto.pausedElapsedMs = 0;
	vvAutoHistory = [];
	vvUpdateAutoHighlightsAndBar();
}

function vvHandleVisibilityChange() {
	if (!vvAuto.running) { return; }
	if (document.hidden) {
		// Pause timers while hidden; deadline remains intact for recovery on unlock
		if (vvAuto.timerId !== null) {
			clearTimeout(vvAuto.timerId);
			vvAuto.timerId = null;
		}
		return;
	}
	if (vvAuto.paused) {
		vvUpdateAutoCountdown();
		return;
	}

	var now = Date.now();
	var remMs = vvAuto.deadline - now;
	var runId = vvAutoRunId;

	if (remMs > 0) {
		vvScheduleNextStepMs(remMs, runId);
		vvUpdateAutoCountdown();
		return;
	}

	// Deadline passed while hidden: fast-forward in memory without replaying skipped commands
	var cardCount = vvGetSongCardCount();
	var timing = vvLoadSongTiming(vvAuto.songId);
	var chorusIndex = (timing.chorusIndex !== null && timing.chorusIndex < cardCount) ? timing.chorusIndex : null;
	var state = Object.assign({}, vvAuto.state, {
		chorusIndex: chorusIndex,
		chorusSec: timing.chorusSec,
		stanzaSec: timing.stanzaSec
	});
	var deadline = vvAuto.deadline;
	var jumped = false;

	while (deadline <= now) {
		var step = nextStep(state, cardCount);
		if (step === null) {
			vvStopAuto();
			showToast("Auto-advance", "Sequence ended");
			return;
		}
		vvAutoHistory.push({
			currentIndex: state.current,
			state: Object.assign({}, state)
		});
		var nextAfter = (chorusIndex === null) ? null : (chorusIndex + 1);
		state = {
			current: step.index,
			chorusIndex: chorusIndex,
			afterChorus: nextAfter,
			phase: step.isChorus ? "chorus" : "stanza",
			chorusSec: timing.chorusSec,
			stanzaSec: timing.stanzaSec
		};
		deadline += Math.max(1000, step.durationSec * 1000);
		jumped = true;
	}

	vvAuto.state = state;
	vvAuto.currentIndex = state.current;
	vvAuto.timing = timing;
	vvUpdateAutoHighlightsAndBar();
	vvScheduleNextStepMs(Math.max(100, deadline - now), runId);

	if (jumped) {
		vvSendSongSlide(vvAuto.currentIndex, runId);
	}
}

$(function () {
	vvRenderKillSwitch(); // Always starts disabled on page load
	$("#vvAutoKillSwitch").on("click", vvToggleAutoEnabled);
	$("#vvTimerPauseBtn").on("click", vvTogglePauseAuto);
	$("#vvTimerStopBtn").on("click", vvStopAuto);
	document.addEventListener("visibilitychange", vvHandleVisibilityChange);
	vvBindLiveSongSearch();
	vvBindRecentTab();
});

var vvLiveSongSearchTimer = null;
var vvLiveSongSearchSeq = 0;

function vvEscapeRemoteHtml(s) {
	return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
		return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
	});
}

function vvRemoteKeyWord(w) {
	var x = String(w || "").toLowerCase().replace(/[^a-z]/g, "").replace(/(?<![sctdbkpg])h/g, "");
	return x
		.replace(/aa/g, "a")
		.replace(/ee/g, "i")
		.replace(/ii/g, "i")
		.replace(/oo/g, "u")
		.replace(/uu/g, "u")
		.replace(/ai/g, "ay")
		.replace(/([a-z])\1+/g, "$1")
		.replace(/v/g, "w")
		.replace(/z/g, "j")
		.replace(/c(?=[aoubcdfghjklmnpqrstvwxyz]|$)/g, "k");
}

function vvHighlightRemoteRoman(line, qKeys) {
	var text = String(line || "");
	var keys = Array.isArray(qKeys) ? qKeys : [];
	if (keys.length === 0) {
		var box = document.getElementById("remote_songSearchID");
		var rawQ = box ? String(box.value || "").toLowerCase().replace(/[^a-z ]+/g, " ").trim() : "";
		if (rawQ) {
			keys = rawQ.split(/\s+/).map(vvRemoteKeyWord).filter(function (k) { return k.length >= 2; });
		}
	}
	if (keys.length === 0) return vvEscapeRemoteHtml(text);
	return text.split(/(\s+)/).map(function (tok) {
		if (/^\s+$/.test(tok)) return tok;
		var k = vvRemoteKeyWord(tok);
		if (k.length < 2) return vvEscapeRemoteHtml(tok);
		var hit = keys.some(function (qw, qi) {
			return qi === keys.length - 1 ? k.startsWith(qw) : (k === qw);
		});
		return hit ? "<mark>" + vvEscapeRemoteHtml(tok) + "</mark>" : vvEscapeRemoteHtml(tok);
	}).join("");
}

function vvClearSongSearchResults() {
	$("#songID").html("");
	$("#songNote").text("").hide();
	$("#songChips").html("");
}

function vvBindLiveSongSearch() {
	var el = document.getElementById("remote_songSearchID");
	if (!el || el.dataset.vvLiveBound === "1") return;
	el.dataset.vvLiveBound = "1";
	el.addEventListener("input", function () {
		var q = String(el.value || "").trim();
		clearTimeout(vvLiveSongSearchTimer);
		if (q.length < 2) {
			vvLiveSongSearchSeq++;
			vvClearSongSearchResults();
			return;
		}
		var mySeq = ++vvLiveSongSearchSeq;
		vvLiveSongSearchTimer = setTimeout(function () {
			fetch("index.html?command=20&value=" + encodeURIComponent(q) + "?")
				.then(function (res) { return res.text(); })
				.then(function (txt) {
					if (mySeq !== vvLiveSongSearchSeq) return;
					var parsed = JSON.parse(txt);
					fillSongs(Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.rows) ? parsed.rows : []));
				})
				.catch(function () {
					// Ignore transient network errors during live typing
				});
		}, 250);
	});
}


//***********************************
// PHASE R2-C: Recent Verses split view (uses fetch(), never ajax())
//***********************************
function vvRecentParseRef(title) {
	var raw = String(title || "").trim();
	if (!raw) return null;
	// Match e.g. "Genesis 1:4", "1 Corinthians 13:4", "Song of Solomon 2:1"
	var m = raw.match(/^(.+?)\s+(\d+)\s*[:.]\s*(\d+)/);
	if (!m) return null;
	var bookName = m[1].trim();
	var chapter = parseInt(m[2], 10);
	var verse = parseInt(m[3], 10);
	if (!bookName || isNaN(chapter) || isNaN(verse)) return null;
	// bible_reference.js expects "Song" instead of "Song of Solomon"
	var queryBook = bookName.toLowerCase().indexOf("song") === 0 ? "Song" : bookName;
	return {
		bookName: bookName,
		chapter: chapter,
		verse: verse,
		refForCmd7: queryBook + " " + chapter + " " + verse
	};
}

function vvRecentPresent(bVal, cVal, vNum) {
	if (!bVal || !cVal || !vNum) return;
	var ref = bVal + ":" + cVal + ":" + (vNum - 1);
	fetch("bible_present.html?command=8&value=" + encodeURIComponent(ref) + "?")
		.catch(function () {});
}

function vvLoadRecentChapter(title) {
	var chapEl = document.getElementById("vvRecentChapter");
	if (!chapEl) return;
	var parsed = vvRecentParseRef(title);
	if (!parsed) {
		chapEl.innerHTML = "<div class='text-muted p-2'>Could not parse verse reference.</div>";
		return;
	}
	chapEl.innerHTML = "<div class='text-muted p-2'>Loading chapter...</div>";

	fetch("index.html?command=7&value=" + encodeURIComponent(parsed.refForCmd7) + "?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var rows = JSON.parse(txt);
			if (!Array.isArray(rows) || rows.length === 0 || rows[0].goodref === false) {
				chapEl.innerHTML = "<div class='text-muted p-2'>Chapter not found.</div>";
				return;
			}
			var bVal = rows[0].bValue;
			var cVal = rows[0].chValue;
			var targetVerse = parsed.verse;

			chapEl.innerHTML = "";
			var selectedEl = null;
			for (var i = 0; i < rows.length; i++) {
				var vNum = i + 1;
				var box = document.createElement("div");
				box.className = "vv-verse-box" + (vNum === targetVerse ? " vv-recent-selected" : "");
				var v1 = document.createElement("div");
				var numSpan = document.createElement("span");
				numSpan.className = "vv-vnum";
				numSpan.textContent = String(vNum);
				v1.appendChild(numSpan);
				v1.appendChild(document.createTextNode(rows[i].word != null ? String(rows[i].word) : ""));
				box.appendChild(v1);

				(function (vn, elBox) {
					elBox.addEventListener("click", function () {
						var prev = chapEl.querySelectorAll(".vv-recent-selected");
						for (var p = 0; p < prev.length; p++) prev[p].classList.remove("vv-recent-selected");
						elBox.classList.add("vv-recent-selected");
						vvRecentPresent(bVal, cVal, vn);
					});
				})(vNum, box);

				chapEl.appendChild(box);
				if (vNum === targetVerse) selectedEl = box;
			}

			vvRecentPresent(bVal, cVal, targetVerse);
			if (selectedEl && typeof selectedEl.scrollIntoView === "function") {
				selectedEl.scrollIntoView({ block: "center" });
			}
		})
		.catch(function () {
			chapEl.innerHTML = "<div class='text-muted p-2'>Failed to load chapter.</div>";
		});
}

function vvLoadRecentVersesList() {
	var listEl = document.getElementById("vvRecentList");
	var chapEl = document.getElementById("vvRecentChapter");
	if (!listEl) return;
	listEl.innerHTML = "<div class='text-muted p-2'>Loading...</div>";

	fetch("index.html?command=50&value=0?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var events = JSON.parse(txt);
			var recEvt = null;
			if (Array.isArray(events)) {
				for (var i = 0; i < events.length; i++) {
					var ev = events[i];
					if (ev && ev.system === true && String(ev.name || "").toLowerCase().indexOf("recent verses") !== -1) {
						recEvt = ev;
						break;
					}
				}
			}
			if (!recEvt) {
				listEl.innerHTML = "<div class='text-muted p-2'>No recent verses</div>";
				if (chapEl) chapEl.innerHTML = "";
				return null;
			}
			return fetch("index.html?command=52&value=" + encodeURIComponent(recEvt.id) + "?")
				.then(function (r2) { return r2.text(); });
		})
		.then(function (txt2) {
			if (txt2 == null) return;
			var evObj = JSON.parse(txt2);
			var items = (evObj && Array.isArray(evObj.items)) ? evObj.items : [];
			listEl.innerHTML = "";
			var count = 0;
			for (var i = 0; i < items.length; i++) {
				var it = items[i];
				if (!it || it.active === false) continue;
				count++;
				var btn = document.createElement("button");
				btn.type = "button";
				btn.className = "list-group-item list-group-item-action";
				btn.textContent = (it.title != null && it.title !== "") ? String(it.title) : ("Item " + (i + 1));
				(function (b, titleStr) {
					b.addEventListener("click", function () {
						var all = listEl.querySelectorAll(".list-group-item");
						for (var k = 0; k < all.length; k++) all[k].classList.remove("vv-recent-active");
						b.classList.add("vv-recent-active");
						vvRecentLastTitle = titleStr;
						vvLoadRecentChapter(titleStr);
					});
				})(btn, btn.textContent);
				listEl.appendChild(btn);
			}
			if (count === 0) {
				listEl.innerHTML = "<div class='text-muted p-2'>No recent verses</div>";
			}
		})
		.catch(function () {
			listEl.innerHTML = "<div class='text-muted p-2'>Failed to load recent verses.</div>";
		});
}

function vvBindRecentTab() {
	var tabBtn = document.getElementById("recent-tab");
	if (!tabBtn || tabBtn.dataset.vvRecentBound === "1") return;
	tabBtn.dataset.vvRecentBound = "1";
	$("#recent-tab").on("shown.bs.tab", function () {
		vvLoadRecentVersesList();
		vvRemoteLoadVersions();
	});
	vvBindRemoteVersionSelects();
	vvRemoteLoadVersions();
}

//***********************************
// PHASE R3-D: Remote version dropdowns (fetch() only)
//***********************************
var vvRemoteVerStatusTimer = null;

function vvSetRemoteVerStatus(msg, clearAfterMs) {
	var st = document.getElementById("vvRemoteVerStatus");
	if (!st) return;
	clearTimeout(vvRemoteVerStatusTimer);
	st.textContent = msg || "";
	if (clearAfterMs && msg) {
		vvRemoteVerStatusTimer = setTimeout(function () {
			st.textContent = "";
		}, clearAfterMs);
	}
}

function vvRemoteAuthSuffix() {
	try {
		if (typeof vvGetToken === "function") {
			var t = vvGetToken();
			if (t) return "&token=" + encodeURIComponent(t);
		}
	} catch (e) {}
	return "";
}

function vvRemoteLoadVersions() {
	var pSel = document.getElementById("vvRemotePrimary");
	var sSel = document.getElementById("vvRemoteSecondary");
	if (!pSel || !sSel) return;

	fetch("index.html?command=60&value=0&value2=0" + vvRemoteAuthSuffix() + "?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var data = JSON.parse(txt);
			if (!data || data.error || !Array.isArray(data.versions) || data.versions.length === 0) {
				vvSetRemoteVerStatus("Versions unavailable", 0);
				return;
			}
			var buildOptions = function (sel) {
				sel.innerHTML = "";
				for (var i = 0; i < data.versions.length; i++) {
					var v = data.versions[i];
					var opt = document.createElement("option");
					opt.value = String(v.index);
					opt.textContent = String(v.name || "");
					sel.appendChild(opt);
				}
			};
			buildOptions(pSel);
			buildOptions(sSel);
			if (data.primary != null) pSel.value = String(data.primary);
			if (data.secondary != null) sSel.value = String(data.secondary);
			vvSetRemoteVerStatus("", 0);
		})
		.catch(function () {
			vvSetRemoteVerStatus("Versions unavailable", 0);
		});
}

function vvBindRemoteVersionSelects() {
	var pairs = [
		{ id: "vvRemotePrimary", slot: 1 },
		{ id: "vvRemoteSecondary", slot: 2 }
	];
	pairs.forEach(function (pair) {
		var el = document.getElementById(pair.id);
		if (!el || el.dataset.vvBound === "1") return;
		el.dataset.vvBound = "1";
		el.addEventListener("change", function () {
			var idx = el.value;
			var url = "index.html?command=61&value=" + encodeURIComponent(pair.slot) + "&value2=" + encodeURIComponent(idx) + vvRemoteAuthSuffix() + "?";
			fetch(url)
				.then(function (r) { return r.text(); })
				.then(function (txt) {
					var res = JSON.parse(txt);
					if (res && res.ok === true) {
						vvSetRemoteVerStatus("Changed", 2000);
					} else {
						vvSetRemoteVerStatus("Change failed", 2000);
						vvRemoteLoadVersions();
					}
				})
				.catch(function () {
					vvSetRemoteVerStatus("Change failed", 2000);
					vvRemoteLoadVersions();
				});
		});
	});
}


//***********************************
// PHASE R3-E2: Bible tab version dropdowns & safe in-place refresh (fetch() only)
//***********************************
var vvRecentLastTitle = "";
var vvBibleVerStatusTimer = null;

function vvRecentRedraw(title) {
	var chapEl = document.getElementById("vvRecentChapter");
	if (!chapEl) return;
	var parsed = vvRecentParseRef(title);
	if (!parsed) return;

	fetch("index.html?command=7&value=" + encodeURIComponent(parsed.refForCmd7) + "&value2=0" + vvRemoteAuthSuffix() + "?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var rows = JSON.parse(txt);
			if (!Array.isArray(rows) || rows.length === 0 || rows[0].goodref === false) return;
			var bVal = rows[0].bValue;
			var cVal = rows[0].chValue;
			var targetVerse = parsed.verse;

			chapEl.innerHTML = "";
			var selectedEl = null;
			for (var i = 0; i < rows.length; i++) {
				var vNum = i + 1;
				var box = document.createElement("div");
				box.className = "vv-verse-box" + (vNum === targetVerse ? " vv-recent-selected" : "");
				var v1 = document.createElement("div");
				var numSpan = document.createElement("span");
				numSpan.className = "vv-vnum";
				numSpan.textContent = String(vNum);
				v1.appendChild(numSpan);
				v1.appendChild(document.createTextNode(rows[i].word != null ? String(rows[i].word) : ""));
				box.appendChild(v1);

				(function (vn, elBox) {
					elBox.addEventListener("click", function () {
						var prev = chapEl.querySelectorAll(".vv-recent-selected");
						for (var p = 0; p < prev.length; p++) prev[p].classList.remove("vv-recent-selected");
						elBox.classList.add("vv-recent-selected");
						vvRecentPresent(bVal, cVal, vn);
					});
				})(vNum, box);

				chapEl.appendChild(box);
				if (vNum === targetVerse) selectedEl = box;
			}
			if (selectedEl && typeof selectedEl.scrollIntoView === "function") {
				selectedEl.scrollIntoView({ block: "center" });
			}
		})
		.catch(function () {});
}

function vvSetBibleVerStatus(msg, clearAfterMs) {
	var st = document.getElementById("vvBibleVerStatus");
	if (!st) return;
	clearTimeout(vvBibleVerStatusTimer);
	st.textContent = msg || "";
	if (clearAfterMs && msg) {
		vvBibleVerStatusTimer = setTimeout(function () {
			st.textContent = "";
		}, clearAfterMs);
	}
}

function vvBibleLoadVersions() {
	var pSel = document.getElementById("vvBiblePrimary");
	var sSel = document.getElementById("vvBibleSecondary");
	if (!pSel || !sSel) return;

	fetch("index.html?command=60&value=0&value2=0" + vvRemoteAuthSuffix() + "?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var data = JSON.parse(txt);
			if (!data || data.error || !Array.isArray(data.versions) || data.versions.length === 0) {
				vvSetBibleVerStatus("Versions unavailable", 0);
				return;
			}
			var buildOptions = function (sel) {
				sel.innerHTML = "";
				for (var i = 0; i < data.versions.length; i++) {
					var v = data.versions[i];
					var opt = document.createElement("option");
					opt.value = String(v.index);
					opt.textContent = String(v.name || "");
					sel.appendChild(opt);
				}
			};
			buildOptions(pSel);
			buildOptions(sSel);
			if (data.primary != null) pSel.value = String(data.primary);
			if (data.secondary != null) sSel.value = String(data.secondary);
			vvSetBibleVerStatus("", 0);
		})
		.catch(function () {
			vvSetBibleVerStatus("Versions unavailable", 0);
		});
}

function vvBibleBindVersionSelects() {
	var pairs = [
		{ id: "vvBiblePrimary", slot: 1 },
		{ id: "vvBibleSecondary", slot: 2 }
	];
	pairs.forEach(function (pair) {
		var el = document.getElementById(pair.id);
		if (!el || el.dataset.vvBound === "1") return;
		el.dataset.vvBound = "1";
		el.addEventListener("change", function () {
			var idx = el.value;
			var url = "index.html?command=61&value=" + encodeURIComponent(pair.slot) + "&value2=" + encodeURIComponent(idx) + vvRemoteAuthSuffix() + "?";
			fetch(url)
				.then(function (r) { return r.text(); })
				.then(function (txt) {
					var res = JSON.parse(txt);
					if (res && res.ok === true) {
						vvSetBibleVerStatus("Changed", 2000);
						if (vvRecentLastTitle) {
							vvRecentRedraw(vvRecentLastTitle);
						}
						var refBox = document.getElementById("remote_bibleRefID");
						var hasBoxes = document.querySelectorAll("#resultID .vv-verse-box").length > 0;
						if (hasBoxes && refBox && String(refBox.value || "").trim() !== "") {
							getVerses();
						}
					} else {
						vvSetBibleVerStatus("Change failed", 2000);
						vvBibleLoadVersions();
					}
				})
				.catch(function () {
					vvSetBibleVerStatus("Change failed", 2000);
					vvBibleLoadVersions();
				});
		});
	});
}

function vvBindBibleVerTab() {
	var tabBtn = document.getElementById("bible-tab");
	if (tabBtn && tabBtn.dataset.vvBibleVerTabBound !== "1") {
		tabBtn.dataset.vvBibleVerTabBound = "1";
		$("#bible-tab").on("shown.bs.tab", vvBibleLoadVersions);
	}
	vvBibleBindVersionSelects();
	vvBibleLoadVersions();
}

$(function () {
	vvBindBibleVerTab();
});


//***********************************
// PHASE R3-F: Live-verse outline in Bible tab (display only)
//***********************************
var vvBibleLiveVerse = null;

function vvBibleMarkLive() {
	var container = document.getElementById("resultID");
	if (!container) return;
	var boxes = container.querySelectorAll(".vv-verse-box");
	for (var i = 0; i < boxes.length; i++) {
		boxes[i].classList.remove("vv-recent-selected");
	}
	if (!vvBibleLiveVerse) return;
	if (Number(b) !== vvBibleLiveVerse.book || Number(c) !== vvBibleLiveVerse.chapter) return;
	var target = document.getElementById("VC_" + (vvBibleLiveVerse.verse - 1));
	if (target) {
		target.classList.add("vv-recent-selected");
	}
}


//***********************************
// PHASE R3-G: Bible chapter heading/scroll & Custom slide draft preview
//***********************************
function vvUpdateBibleChapterHeadingAndScroll() {
	var titleEl = document.getElementById("vvBibleChapterTitle");
	var bookNum = Number(b);
	var chapNum = Number(c);
	if (titleEl && bookNum >= 1 && chapNum >= 1) {
		var bookLabel = (typeof default_booknames !== "undefined" && Array.isArray(default_booknames) && default_booknames[bookNum - 1])
			? default_booknames[bookNum - 1]
			: ("Book " + bookNum);
		titleEl.textContent = bookLabel + " " + chapNum;
	}

	var refInput = document.getElementById("remote_bibleRefID");
	if (refInput && String(refInput.value || "").trim() !== "") {
		try {
			var parser = new BibleReference();
			if (parser.init(String(refInput.value).trim())) {
				var vNum = Number(parser.getVerse());
				if (!isNaN(vNum) && vNum >= 1) {
					var target = document.getElementById("VC_" + (vNum - 1));
					if (target && typeof target.scrollIntoView === "function") {
						target.scrollIntoView({ block: "center", behavior: "smooth" });
					}
				}
			}
		} catch (e) {}
	}
}

var VV_CUSTOM_DRAFT_KEY = "vvCustomDraft";

function vvSaveCustomDraft() {
	try {
		var titleEl = document.getElementById("customTitleID");
		var textEl = document.getElementById("customTextID");
		if (!titleEl || !textEl) return;
		localStorage.setItem(VV_CUSTOM_DRAFT_KEY, JSON.stringify({
			title: titleEl.value || "",
			text: textEl.value || ""
		}));
	} catch (e) {}
}

function vvRenderCustomPreview() {
	var textEl = document.getElementById("customTextID");
	var previewEl = document.getElementById("vvCustomPreview");
	if (!textEl || !previewEl) return;

	previewEl.innerHTML = "";
	var raw = String(textEl.value || "");
	var blocks = raw.split(/\r?\n\s*\r?\n+/);
	var slideNum = 0;
	for (var i = 0; i < blocks.length; i++) {
		var trimmed = blocks[i].trim();
		if (!trimmed) continue;
		slideNum++;
		var card = document.createElement("div");
		card.className = "vv-custom-card";
		card.style.cursor = "pointer";
		card.style.minHeight = "44px";
		var numDiv = document.createElement("div");
		numDiv.className = "vv-custom-card-num";
		numDiv.textContent = "Slide " + slideNum;
		var bodyDiv = document.createElement("div");
		bodyDiv.textContent = trimmed;
		card.appendChild(numDiv);
		card.appendChild(bodyDiv);
		(function (cardText) {
			card.addEventListener("click", function () {
				vvPresentQuickCustomCard(cardText);
			});
		})(trimmed);
		previewEl.appendChild(card);
	}
}

function vvRestoreCustomDraft() {
	try {
		var titleEl = document.getElementById("customTitleID");
		var textEl = document.getElementById("customTextID");
		if (!titleEl || !textEl) return;
		var raw = localStorage.getItem(VV_CUSTOM_DRAFT_KEY);
		if (!raw) return;
		var draft = JSON.parse(raw);
		if (draft && typeof draft === "object") {
			if (typeof draft.title === "string") titleEl.value = draft.title;
			if (typeof draft.text === "string") textEl.value = draft.text;
		}
	} catch (e) {}
	vvRenderCustomPreview();
}

function vvBindCustomDraft() {
	var btn = document.getElementById("vvCustomGenerate");
	if (btn && btn.dataset.vvBound !== "1") {
		btn.dataset.vvBound = "1";
		btn.addEventListener("click", function () {
			vvSaveCustomDraft();
			vvRenderCustomPreview();
		});
	}
	var titleEl = document.getElementById("customTitleID");
	if (titleEl && titleEl.dataset.vvDraftBound !== "1") {
		titleEl.dataset.vvDraftBound = "1";
		titleEl.addEventListener("input", vvSaveCustomDraft);
	}
	var textEl = document.getElementById("customTextID");
	if (textEl && textEl.dataset.vvDraftBound !== "1") {
		textEl.dataset.vvDraftBound = "1";
		textEl.addEventListener("input", vvSaveCustomDraft);
	}
	vvRestoreCustomDraft();
}

$(function () {
	vvBindCustomDraft();
});


//***********************************
// PHASE R3-H: Tap generated custom card to present via "Quick Slides" event (fetch() only)
//***********************************
var vvQuickAddedItems = new Map();
var vvQuickStatusTimer = null;

function vvSetCustomPreviewStatus(msg, clearAfterMs) {
	var previewEl = document.getElementById("vvCustomPreview");
	if (!previewEl) return;
	var st = document.getElementById("vvCustomPreviewStatus");
	if (!st) {
		st = document.createElement("div");
		st.id = "vvCustomPreviewStatus";
		st.className = "vv-muted small mt-1";
		previewEl.parentNode.insertBefore(st, previewEl.nextSibling);
	}
	clearTimeout(vvQuickStatusTimer);
	st.textContent = msg || "";
	if (clearAfterMs && msg) {
		vvQuickStatusTimer = setTimeout(function () {
			st.textContent = "";
		}, clearAfterMs);
	}
}

function vvGetQuickEventId() {
	return fetch("index.html?command=50&value=0&value2=0" + vvRemoteAuthSuffix() + "?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var events = JSON.parse(txt);
			if (!Array.isArray(events)) return null;
			for (var i = 0; i < events.length; i++) {
				if (events[i] && events[i].name === "Quick Slides") {
					return events[i].id;
				}
			}
			return null;
		})
		.catch(function () {
			return null;
		});
}

function vvPresentQuickCustomCard(text) {
	var cardText = String(text || "").trim();
	if (!cardText) return;

	vvGetQuickEventId().then(function (eventId) {
		if (!eventId) {
			vvSetCustomPreviewStatus("Create a 'Quick Slides' event in VerseVIEW first", 2000);
			return;
		}
		var presentItem = function (itemId) {
			if (!itemId) {
				vvSetCustomPreviewStatus("Present failed", 2000);
				return;
			}
			fetch("index.html?command=54&value=" + encodeURIComponent(eventId) + "&value2=" + encodeURIComponent(itemId) + "&value3=0" + vvRemoteAuthSuffix() + "?")
				.then(function () {
					vvSetCustomPreviewStatus("Presented", 2000);
				})
				.catch(function () {
					vvSetCustomPreviewStatus("Present failed", 2000);
				});
		};

		if (vvQuickAddedItems.has(cardText)) {
			presentItem(vvQuickAddedItems.get(cardText));
			return;
		}

		var addUrl = "index.html?command=53&value=" + encodeURIComponent(eventId)
			+ "&value2=" + encodeURIComponent("Quick")
			+ "&value3=" + encodeURIComponent(cardText)
			+ vvRemoteAuthSuffix() + "?";
		fetch(addUrl)
			.then(function () {
				return fetch("index.html?command=52&value=" + encodeURIComponent(eventId) + "&value2=0" + vvRemoteAuthSuffix() + "?");
			})
			.then(function (r) { return r.text(); })
			.then(function (txt) {
				var evObj = JSON.parse(txt);
				var items = (evObj && Array.isArray(evObj.items)) ? evObj.items : [];
				var lastItem = items.length > 0 ? items[items.length - 1] : null;
				var itemId = lastItem ? lastItem.itemId : null;
				if (itemId) {
					vvQuickAddedItems.set(cardText, itemId);
				}
				presentItem(itemId);
			})
			.catch(function () {
				vvSetCustomPreviewStatus("Present failed", 2000);
			});
	});
}

// =========================================================================
// PHASE R3-J: SCHEDULE TAB (read-only list of "Schedule" event items)
// =========================================================================

function vvScheduleFindId() {
	return fetch("index.html?command=50&value=0&value2=0" + vvRemoteAuthSuffix() + "?")
		.then(function (r) { return r.text(); })
		.then(function (txt) {
			var events = JSON.parse(txt);
			if (!Array.isArray(events)) return null;
			for (var i = 0; i < events.length; i++) {
				if (events[i] && events[i].name === "Schedule") {
					return events[i].id;
				}
			}
			return null;
		})
		.catch(function () {
			return null;
		});
}

function vvScheduleLoad() {
	var listEl = document.getElementById("vvScheduleList");
	if (!listEl) return;

	vvScheduleFindId().then(function (schedId) {
		if (!schedId) {
			listEl.innerHTML = "";
			var emptyEl = document.createElement("div");
			emptyEl.className = "list-group-item text-muted";
			emptyEl.textContent = "No 'Schedule' event found";
			listEl.appendChild(emptyEl);
			return;
		}
		fetch("index.html?command=52&value=" + encodeURIComponent(schedId) + "&value2=0" + vvRemoteAuthSuffix() + "?")
			.then(function (r) { return r.text(); })
			.then(function (txt) {
				var evObj = JSON.parse(txt);
				var items = (evObj && Array.isArray(evObj.items)) ? evObj.items : [];
				listEl.innerHTML = "";
				var count = 0;
				for (var i = 0; i < items.length; i++) {
					var it = items[i];
					if (!it || it.active === false) continue;
					var btn = document.createElement("button");
					btn.type = "button";
					btn.className = "list-group-item list-group-item-action";
					btn.setAttribute("data-itemid", String(it.itemId != null ? it.itemId : ""));
					var label = (it.title && String(it.title).trim()) ? String(it.title).trim() : String(it.type || "Item");
					btn.textContent = label;
					(function (capturedBtn, capturedSchedId, capturedItemId) {
						capturedBtn.addEventListener("click", function () {
							var all = listEl.querySelectorAll("button");
							for (var j = 0; j < all.length; j++) {
								all[j].classList.remove("vv-recent-active");
							}
							capturedBtn.classList.add("vv-recent-active");
							fetch("index.html?command=54&value=" + encodeURIComponent(capturedSchedId) + "&value2=" + encodeURIComponent(capturedItemId) + "&value3=0" + vvRemoteAuthSuffix() + "?")
								.catch(function () {});
						});
					})(btn, schedId, it.itemId);
					listEl.appendChild(btn);
					count++;
				}
				if (count === 0) {
					var noneEl = document.createElement("div");
					noneEl.className = "list-group-item text-muted";
					noneEl.textContent = "Schedule is empty";
					listEl.appendChild(noneEl);
				}
			})
			.catch(function () {
				listEl.innerHTML = "";
				var errEl = document.createElement("div");
				errEl.className = "list-group-item text-muted";
				errEl.textContent = "Failed to load Schedule";
				listEl.appendChild(errEl);
			});
	});
}

(function vvBindScheduleTabOnce() {
	function init() {
		var tabBtn = document.getElementById("schedule-tab-remote");
		if (tabBtn && !tabBtn.getAttribute("data-vvBound")) {
			tabBtn.setAttribute("data-vvBound", "1");
			tabBtn.addEventListener("shown.bs.tab", vvScheduleLoad);
		}
		if (!window.vvScheduleInitLoaded) {
			window.vvScheduleInitLoaded = true;
			vvScheduleLoad();
		}
	}
	if (document.readyState === "loading") {
		document.addEventListener("DOMContentLoaded", init);
	} else {
		init();
	}
})();
