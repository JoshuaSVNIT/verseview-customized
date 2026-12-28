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


/* ADJUST THESE VARIABLES FOR FASTER RESPONSE AND FONT SIZE */
var interval = 200;		//Polling time is 1000ms
var minfont = 20;			/* Adjust as needed */
var maxfont = 50;

var firstTime = true;



/* FORMATTING CODE STARTS HERE */
var command;

var timeVar;

var p_title;
var p_font1;
var p_font2;
var p_text1;
var p_text2;
var p_text1next;
var p_text2next;

var greenScreen = false;
var showdatetime = false;
var alertmessage = "";

/* The VerseVIEW theme record the stage screen renders. It arrives with the
   settings poll (command 10) - the same record the Theme Builder writes and the
   main screen uses - so switching or editing a theme reaches the stage screen on
   the next poll, with no reload. render/stagetheme.js reads it. */
var stageTheme = null;

/* USE TO IMPLEMENT A GO HOME BUTTON */
function goHome() {
	location.href = "index.html";
}

/* SETUP THE AJAX PARAMETERS */
function getStageViewContent() {
	if (firstTime){
		firstTime = false;
	} else {
		stopTimer();
		//var str = 'index.html?command=10&value=0?';		//Command to get the setting of stageview
		//command = 10;
		//ajax(str);

		var str = 'index.html?command=9&value=0?';		//Command to get the content of the presentation
		command = 9;
		ajax(str);
	}
}

/* PROCESS THE REPONSE AND ASSIGN THE RIGHT STRINGS */
function parseLower3rdResponse(txt) {			//Process correctly for the screen resoluton and add headers and footers
		$("#mainContainer").show();
		var t = JSON.parse(txt);
		//var t = txt.split("<newelement>");		//Used to be |, June 23, 2020
		p_title = "";
		p_text1 = "";
		p_text2 = "";
		p_text1next = "";
		p_text2next = "";

		p_title = t.title;
		p_font1 = t.font1;
		p_font2 = t.font2;
		p_text1 = t.content1;
		p_text2 = t.content2;
		p_text1next = t.content1next;
		p_text2next = t.content2next;

		//console.log("Current text: " + p_text1);
		//console.log("Next text: " + p_text1next);

		if (p_text2.length > 2) {
			//showBothTranslations = true;
		} else {
			//showBothTranslations = false;
		}
}


/* SLIDE BUILDER SLIDES
   A built slide has no stage text - the server sends the path of its picture
   (slideimg) and the next slide's (slideimgnext). Shown in a panel of our own on
   top of the theme boxes: the current slide large, the next one smaller. The
   footer (time, alert) keeps running underneath. */
var stageSlideImg = "";
var stageSlideImgNext = "";

function stage_slideBox() {
	var box = document.getElementById("vvStageSlideBox");
	if (box != null) { return box; }
	box = document.createElement("div");
	box.id = "vvStageSlideBox";
	box.style.cssText = "display:none; position:fixed; left:3vw; right:3vw; top:4vh; height:78vh; z-index:50; gap:2vw; align-items:center;";
	box.innerHTML =
		'<div style="flex:0 0 68%; height:100%; display:flex; flex-direction:column; justify-content:center;">' +
			'<div style="color:#7db3ff; font:600 2.2vh Arial,sans-serif; letter-spacing:.15em; margin-bottom:1vh;">CURRENT</div>' +
			'<img id="vvStageSlideCur" alt="" style="width:100%; aspect-ratio:16/9; object-fit:contain; background:#000; border:2px solid #444;">' +
		'</div>' +
		'<div style="flex:1 1 auto; height:100%; display:flex; flex-direction:column; justify-content:center;">' +
			'<div style="color:#9aa0a6; font:600 2.2vh Arial,sans-serif; letter-spacing:.15em; margin-bottom:1vh;">NEXT</div>' +
			'<img id="vvStageSlideNext" alt="" style="width:100%; aspect-ratio:16/9; object-fit:contain; background:#000; border:2px solid #333; opacity:.8;">' +
			'<div id="vvStageSlideEnd" style="display:none; color:#666; font:italic 3vh Arial,sans-serif;">(end of slides)</div>' +
		'</div>';
	document.body.appendChild(box);
	return box;
}

//True when a slide picture is showing (the text boxes are then left hidden)
function stage_showSlide(t) {
	var box = stage_slideBox();
	if (t.slideimg == null || t.slideimg == "") {
		box.style.display = "none";
		stageSlideImg = "";
		stageSlideImgNext = "";
		return false;
	}
	//Only touch the images when the slide changes - this runs on every poll
	if (t.slideimg != stageSlideImg) {
		stageSlideImg = t.slideimg;
		document.getElementById("vvStageSlideCur").src = t.slideimg;
	}
	if (t.slideimgnext != stageSlideImgNext) {
		stageSlideImgNext = t.slideimgnext;
		var n = document.getElementById("vvStageSlideNext");
		if (t.slideimgnext) {
			n.src = t.slideimgnext;
			n.style.display = "";
			document.getElementById("vvStageSlideEnd").style.display = "none";
		} else {
			n.removeAttribute("src");
			n.style.display = "none";
			document.getElementById("vvStageSlideEnd").style.display = "";
		}
	}
	box.style.display = "flex";
	return true;
}


/* AJAX CALL */
function ajax(str) {
	$.ajax({
		type: "GET",
		url: str,
		async: true,
		dataType: "text",
		success: function (data) {
			if (data !== undefined) {
				if (command == 10){	//Requesting for command
					//console.log("Setting Stage View Parameters in remote.." + data);
					greenScreen = JSON.parse(data).StageGreenScreen;
					showdatetime = JSON.parse(data).StageShowTime;
					alertmessage = JSON.parse(data).StageAlertMessage;
					stageTheme = JSON.parse(data).StageTheme;
				}
				if (command == 9) {
					//console.log(data);
					if (greenScreen){
						$("body").addClass("greenScreenColor");
						$("body").removeClass("blackScreenColor");
					} else {
						$("body").addClass("blackScreenColor");
						$("body").removeClass("greenScreenColor");
					}


					var showingSlide = stage_showSlide(JSON.parse(data));

					if (showingSlide || JSON.parse(data).content1 == "") {
						$("#mainContainer").hide();		//hide box (layouts that use a container)
						$("#resultIDRef, #resultID1, #resultID2").hide();		//hide content boxes (next slide layouts have no container)

						//The stage screen stays text only - media on the main screen is not
						//mirrored here. But the footer should keep running while the text is
						//away, so the stage still carries the time and any alert message
						//instead of going completely dark. Drawing it on every poll is also
						//what keeps the clock ticking - the renderer draws it once per slide,
						//and with no slides arriving it would otherwise freeze.
						if (typeof stage_drawFooter === 'function'){
							stage_drawFooter();
						}
					} else {
						$("#mainContainer").fadeIn();
						$("#resultIDRef, #resultID1, #resultID2").show();
						parseLower3rdResponse(data);
						processLower3rdResponse();
					}
					startTimer();
				}
			}
		},
		error: function (data) {
			if (data !== undefined) {
				//$("#resultID").html(data.statusText);
				console.log(data.statusText);
				$("#mainContainer").hide();
				$("#resultIDRef, #resultID1, #resultID2").hide();
				startTimer();
			}
		}
	});
}



/* START TIMER */
function startTimer() {
	//console.log("Start Timer " + firstTime);
	//if (firstTime){
		var str = 'index.html?command=10&value=0?';		//Command to get the setting of stageview
		command = 10;
		ajax(str);

		//firstTime = false;
	//} //else {
		timeVar = setInterval(function () { getStageViewContent() }, interval);
	//}
}


/* STOP TIMER */
function stopTimer() {
	//console.log("Stop Timer");
	clearInterval(timeVar);
}





