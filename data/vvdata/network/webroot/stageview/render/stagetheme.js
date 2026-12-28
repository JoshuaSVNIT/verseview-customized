/*
	VERSEVIEW STAGEVIEW - GENERIC THEME RENDERER
	Sept 6, 2026

	Copyright (c) 2026 VerseVIEW

	Disclaimer: THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
	IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
	FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
	AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
	LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
	OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
	SOFTWARE.
*/

/*
	Renders one VerseVIEW theme record on the stage screen.

	This replaces the nine hand-written theme folders. The theme is not in these
	files - stageview.js hands it over in the global stageTheme, having read it
	from the polled settings, and it is the very same record the Theme Builder
	writes and the main screen renders. So the layout maths here deliberately
	mirrors presentation/theme_c.js: same box0/box1/box2 elements, same
	canvasWidth/canvasHeight scaling, same textFit call.

	Two things the main screen does are left out on purpose:
	  - cross-dissolve transitions (the stage screen cuts)
	  - bgType "camera", which is a local capture device and cannot reach a browser
*/

//Design space a theme is authored against, when the record does not say.
const STAGE_DESIGN_W = 1920;
const STAGE_DESIGN_H = 1080;

//Height reserved at the bottom for the footer (date / alert message).
const STAGE_FOOTER_SPACE = 30;

const STAGE_JUSTIFICATION = ["left", "center", "right"];

//Where the app's webserver exposes the background media folder. See webserver.js.
//Stills and videos share the one folder - a theme's bgType says which it is.
const STAGE_MEDIA_ROOT = "/vvmedia/";


/*
    PROCESS THE DATA AND DISPLAY IT CORRECTLY FOR THE THEME
*/
function processLower3rdResponse(){
	//stageview.js sets this from the settings poll. Until the first settings
	//response lands there is nothing to render against.
	if ((typeof stageTheme === 'undefined') || (stageTheme == null)){
		return;
	}
	const t = stageTheme;

	const footerspace = stage_drawFooter();

	stage_drawBackground(t);

	//-- WHICH TEXTS GO IN WHICH BOX --------------------------------------
	//"nextslide" themes put the upcoming slide in box 2 instead of the second
	//translation - the behaviour the old stage5 / stage6 folders had.
	const nextSlideMode = (t.SecondaryContent == 'nextslide');

	let text1 = p_text1 || "";
	let text2 = (nextSlideMode ? p_text1next : p_text2) || "";
	let font1 = p_font1;
	let font2 = nextSlideMode ? p_font1 : p_font2;

	//A second box is only worth showing when it has something in it. The next
	//slide legitimately runs out at the end of a song, so the box drops away.
	let showBoth = ($.trim(text1)).length > 1 && ($.trim(text2)).length > 1;

	//Swapping is about the two translations, so it means nothing in next-slide mode.
	if (showBoth && !nextSlideMode && t.SwapTranslations){
		text1 = p_text2;
		text2 = p_text1;
		font1 = p_font2;
		font2 = p_font1;
	}

	//"Show only Primary Translation" is about the two translations. It says nothing
	//about the next slide, so it does not apply to a next-slide theme.
	if (t.ShowPrimaryLang && !nextSlideMode){
		showBoth = false;
	}

	let title = p_title || "";

	if (t.EnableUppercase){
		text1 = text1.toUpperCase();
		text2 = text2.toUpperCase();
	} else if (t.EnableLineCaps){
		//First letter of each line in capitals (same rule as the main presentation)
		const capLines = function (s) {
			return String(s || "").split(/(<br\s*\/?>|\n)/i).map(function (seg) {
				return seg.replace(/^((?:<[^>]*>|&#?\w+;|[^\p{L}<&])*)(\p{Ll})/u, function (m, lead, ch) { return lead + ch.toUpperCase(); });
			}).join("");
		};
		text1 = capLines(text1);
		text2 = capLines(text2);
	}

	//A verse arrives as "<verse number> <text>" with the book and chapter in the
	//title. Split the number off the text and put it back on the reference.
	if (title != ""){
		const verseNumber = (text1.split(" "))[0];
		text1 = text1.substr(text1.indexOf(" ") + 1);
		if (!nextSlideMode){
			text2 = text2.substr(text2.indexOf(" ") + 1);
		}
		title = title + " : " + verseNumber;
	}

	//-- STYLES FROM THE THEME --------------------------------------------
	const style1 = stage_textStyle(t, t.content1TextColor);
	const style2 = stage_textStyle(t, t.content2TextColor);

	$(".textStyle").css("-webkit-text-stroke", t.EnableOutline ? "2px black" : "0px black");

	//-- BOX POSITIONS, SCALED TO THIS WINDOW -----------------------------
	const wpc = $(window).width()  / (t.canvasWidth  || STAGE_DESIGN_W);
	const hpc = $(window).height() / (t.canvasHeight || STAGE_DESIGN_H);

	if (showBoth){
		$("#resultID1").css(stage_scaleBox(t.content1Left, t.content1Top,
											 t.content1Right, t.content1Bottom, wpc, hpc));
		$("#resultID2").css(stage_scaleBox(t.content2Left, t.content2Top,
											 t.content2Right, t.content2Bottom, wpc, hpc)).show();
	} else if (nextSlideMode){
		//Last slide of the song - there is no next one. Box 1 keeps its own
		//rectangle so the layout does not lurch on the final slide.
		$("#resultID1").css(stage_scaleBox(t.content1Left, t.content1Top,
											 t.content1Right, t.content1Bottom, wpc, hpc));
		$("#resultID2").hide();
	} else {
		//One translation: content 1 takes the height of both boxes, the way the
		//main screen does it.
		$("#resultID1").css(stage_scaleBox(t.content1Left, t.content1Top,
											 t.content1Right, t.content2Bottom, wpc, hpc));
		$("#resultID2").hide();
	}

	//Keep any box that reaches the bottom clear of the footer. Side by side, both
	//of them do, so shortening only the second would leave the first overlapping.
	if (footerspace > 0){
		const lowest = showBoth ? Math.max(t.content1Bottom, t.content2Bottom) : t.content2Bottom;
		if (!showBoth || (t.content1Bottom >= lowest)){
			stage_liftAboveFooter("#resultID1", footerspace);
		}
		if (showBoth && (t.content2Bottom >= lowest)){
			stage_liftAboveFooter("#resultID2", footerspace);
		}
	}

	//-- REFERENCE / TITLE BOX --------------------------------------------
	if (title != ""){
		$("#resultIDRef").css(stage_scaleBox(t.titleLeft, t.titleTop,
											 t.titleRight, t.titleBottom, wpc, hpc));

		if (t.EnableHeaderBox){
			$("#resultIDRef").css({ "background-color": "white", "color": "black" });
		} else {
			$("#resultIDRef").css({ "background-color": "transparent",
									"color": t.content1TextColor || "#FFFFFF" });
		}
		$("#resultIDRef").css("font-family", font1);
		$("#resultIDRef").html(title);
		$("#resultIDRef").show();
	} else {
		$("#resultIDRef").hide();
	}

	//-- TEXT --------------------------------------------------------------
	$("#resultID1").css(style1).css("font-family", font1).html(text1);

	if (showBoth){
		$("#resultID2").css(style2).css("font-family", font2).html(text2);
	}

	//-- SIZE THE TEXT TO ITS BOX ------------------------------------------
	//Lyrics honour the theme's line-wrap setting; verses always wrap. There is no
	//presentationType on the wire, so a non-empty title stands in for "verse".
	const multiLine = (title != "") ? true : !!t.EnableLineWrap;
	const maxfontTheme = parseInt(t.themeMaxFontSize) || 80;

	if (title != ""){
		stage_fit('box0', multiLine, maxfontTheme);
	}
	stage_fit('box1', multiLine, maxfontTheme);
	if (showBoth){
		stage_fit('box2', multiLine, maxfontTheme);
	}

	//textFit writes its own alignment, so justification has to be re-applied after.
	$(".textStyle").css("text-align", STAGE_JUSTIFICATION[t.justification ?? 1]);
}


//Shorten one box by the footer's height, so text does not run under the date or
//alert message.
function stage_liftAboveFooter(sel, footerspace){
	const h = parseFloat($(sel).css("height"));
	$(sel).css("height", Math.max(0, h - footerspace));
}


//Run textFit over one box, if it is actually in the document.
function stage_fit(cls, multiLine, maxfontTheme){
	const el = document.getElementsByClassName(cls)[0];
	if (!el) return;

	textFit(el, {
		minFontSize: minfont,
		maxFontSize: maxfontTheme,
		alignVert: true,
		multiLine: multiLine,
		widthOnly: false,
		detectMultiLine: false
	});
}


//Theme rectangle (design-space edges) -> CSS box for this window.
function stage_scaleBox(left, top, right, bottom, wpc, hpc){
	return {
		"top":    top * hpc,
		"left":   left * wpc,
		"width":  (right - left) * wpc,
		"height": (bottom - top) * hpc
	};
}


//The per-box text styling a theme drives. Mirrors what presentation.js builds
//into text1_style / text2_style for the main screen.
function stage_textStyle(t, color){
	return {
		"color":            color || "#FFFFFF",
		"background-color": t.EnableBlackBox ? "rgba(0, 0, 0, 0.7)" : "rgba(0, 0, 0, 0)",
		"border":           t.EnableBorder ? "2px solid white" : "0px solid white",
		"border-radius":    (t.EnableBlackBox || t.EnableBorder) ? "10px" : "0px",
		"font-weight":      t.EnableBold ? "bold" : "normal",
		"font-style":       t.EnableItalic ? "italic" : "normal",
		"text-align":       STAGE_JUSTIFICATION[t.justification ?? 1],
		"text-decoration":  "none",
		"line-height":      t.LineHeight || "",
		"text-shadow":      t.EnableShadow ? "5px 5px 5px black" : "0px 0px 0px black",
		"margin":           "0px 0px 0px 0px",
		"padding":          "10px 10px 10px 10px"
	};
}


//Date / alert message strip. Returns the height it took, so the bottom box can
//be shortened by that much. Both flags arrive with the settings poll.
function stage_drawFooter(){
	if (alertmessage != ""){
		$("#footer").css("font-size", "30px");
		$("#footer").html(alertmessage);
		$("#footer").show();
		return STAGE_FOOTER_SPACE;
	}

	if (showdatetime){
		getDate();			//footer.js - writes into #footer
		$("#footer").show();
		return STAGE_FOOTER_SPACE;
	}

	$("#footer").hide();
	return 0;
}


//Still / motion background and the overlay tint.
let _stage_bgVideoSrc = "";
function stage_drawBackground(t){
	const bgType = t.bgType || 'none';
	const url = t.bgFile ? (STAGE_MEDIA_ROOT + encodeURIComponent(t.bgFile)) : "";

	if (bgType == 'image' && url){
		$(".theme1").css("background-image", "url(" + url + ")");
		stage_stopVideo();
	} else if (bgType == 'video' && url){
		$(".theme1").css("background-image", "none");
		//Only reload the element when the file actually changes, otherwise every
		//poll would restart playback.
		if (_stage_bgVideoSrc != url){
			_stage_bgVideoSrc = url;
			$("#stageVideoID").attr("src", url);
			const v = document.getElementById("stageVideoID");
			const playing = v.play();
			if (playing && playing.catch){
				//Autoplay can be refused before the viewer interacts with the page.
				playing.catch(function(){});
			}
		}
		$("#stageVideoID").show();
	} else {
		$(".theme1").css("background-image", "none");
		stage_stopVideo();
	}

	if (t.overlayEnable && (bgType == 'image' || bgType == 'video')){
		$("#stageOverlayID").css("background-color", t.overlayColor || "#000000").show();
	} else {
		$("#stageOverlayID").hide();
	}
}

function stage_stopVideo(){
	if (_stage_bgVideoSrc != ""){
		_stage_bgVideoSrc = "";
		$("#stageVideoID").removeAttr("src");
		$("#stageVideoID").hide();
	}
}
