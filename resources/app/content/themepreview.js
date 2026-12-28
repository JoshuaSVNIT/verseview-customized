/*
    THEME DESIGNER LIVE PREVIEW - DRIVER
    Sept 12, 2026

    Runs inside content/themepreview.html (an iframe in the Theme Designer).
    The whole job of this file is to hand a presentationData object to the real
    renderer and make the page visible; it deliberately contains no layout,
    geometry or styling logic of its own, so the preview cannot disagree with
    the projector.

    Exposed on window for the parent document (thememanager.js):
        previewReady            - true once the renderer is loaded
        previewRender(pdata)    - draw a slide
        warmFonts(families)     - start loading fonts before they're needed
*/

//presentation1.css starts #pwindow at opacity 0 and the real window fades it
//up when its first slide arrives (or after a 3s safety-net timeout). The
//preview has no slide stream, so show it immediately and never animate - a
//fade on every slider tick would read as flicker.
function preview_show(){
    const el = document.getElementById("pwindow");
    if (el == null) return;
    el.style.transition = "none";
    el.style.opacity = "1";
}

// textFit's clamps (minfont / maxfont, from configure_c.js, with maxfont
// overwritten by presentationInit from the theme's Maximum Font Size) are in
// DESIGN pixels - correct on a 1920-wide projector. The preview viewport is
// only a fraction of that width, so the clamps have to be scaled by the same
// ratio the renderer scales the boxes by. Without this an 80px cap that really
// does bite at 1920 never bites in a ~650px preview: the text would render
// proportionally larger than the projector shows it, and the Maximum Font Size
// slider would look like it does almost nothing.
const PREVIEW_MIN_FONT_DESIGN = 20;     //configure_c.js default for minfont

function preview_scaleFontClamps(pdata){
    const canvasW = parseInt(pdata.canvasWidth) || 1920;
    const scale   = (window.innerWidth || canvasW) / canvasW;

    const designMax = parseInt(pdata.maxFontSize) || 80;
    maxfont = Math.max(1, Math.round(designMax * scale));
    minfont = Math.max(1, Math.round(PREVIEW_MIN_FONT_DESIGN * scale));

    //A floor above the cap would make textFit ignore the cap entirely.
    if (minfont > maxfont) minfont = maxfont;
}

// Date/time and logo text (#dateid/#logoid) deliberately have no font-size of
// their own in theme_c.js any more - they render at a fixed, unscaled size
// (the browser default, same as #copyrightid) so they look right on the real
// projector, where the CSS viewport is the design canvas at ~1:1. The preview
// iframe is only a fraction of that width, so that same "fixed" size ends up
// looking proportionally huge here - big enough that a two-line logo
// (VerseVIEW / www.verseview.com, or a custom two-line logo) can overflow its
// footer box. Scale it down here, preview-only, by the same canvas-to-viewport
// ratio textFit's clamps use above, so the preview looks proportionally like
// the projector instead of oversized.
const FOOTER_FONT_DESIGN_PX = 16;   //Matches the real app's unset/browser-default size

function preview_scaleFooterFont(pdata){
    const canvasW = parseInt(pdata.canvasWidth) || 1920;
    const scale   = (window.innerWidth || canvasW) / canvasW;
    const px = Math.max(1, Math.round(FOOTER_FONT_DESIGN_PX * scale)) + "px";

    const dateEl = document.getElementById("dateid");
    const logoEl = document.getElementById("logoid");
    if (dateEl) dateEl.style.fontSize = px;
    if (logoEl) logoEl.style.fontSize = px;
}

// theme_c.js already loads whatever fonts a slide needs before fitting text to
// it (waitForSlideFonts(), processLower3rdResponse) - that alone is correct,
// but it only starts the load at the exact moment a render happens. The first
// time a given font is used in this iframe, THAT render's fit is deferred
// behind the load and the box briefly shows a stale/leftover size; if the
// user is actively dragging, each further render can re-supersede the one
// still in flight before it ever lands. Calling this as soon as a font is
// selected - well before the user grabs a resize handle - lets the browser
// finish loading it in the background, so by the time an interactive drag
// actually starts, textFit's own font-wait is already a same-tick no-op.
// Fire-and-forget: nothing here needs to block or be awaited.
window.warmFonts = function (families){
    if (!document.fonts || typeof document.fonts.load !== "function") return;
    (families || []).forEach(function (family){
        family = String(family || "").trim();
        if (family === "") return;
        try {
            document.fonts.load('100px "' + family.replace(/"/g, "") + '"').catch(function(){});
        } catch (e) { /* an unparsable family name must never throw here */ }
    });
};

window.previewRender = function (pdata) {
    if (pdata == null) return;

    //presentationInit() calls .replace() on these two unconditionally.
    if (typeof pdata.jpegBackgroundFile !== 'string')  pdata.jpegBackgroundFile  = "";
    if (typeof pdata.videoBackgroundFile !== 'string') pdata.videoBackgroundFile = "";

    //presentationData is presentation.js's module-level global; presentationInit()
    //reads it rather than taking a parameter, so assign before calling.
    presentationData = pdata;

    try {
        presentationInit();          //Background layers, margins, text styles
    } catch (err) {
        console.warn("themepreview: presentationInit failed", err);
    }

    //presentationInit() (presentation.js) just set textOutline to "2px black" /
    //"0px black" - that 2px stroke is tuned for the real projector. Thinner it
    //down for the preview only so it doesn't look like a heavy border on a
    //much smaller canvas; the real app's stroke width is untouched.
    if (pdata.EnableOutline){
        textOutline = "0.25px black";
    }

    preview_scaleFontClamps(pdata);

    try {
        processLower3rdResponse(pdata);   //The real layout engine
    } catch (err) {
        //textFit throws if a box has no laid-out size, which happens if the
        //parent renders us while the Theme tab is still hidden. Surface it
        //rather than leaving a half-drawn slide.
        console.warn("themepreview: render failed", err);
    }

    preview_scaleFooterFont(pdata);

    preview_show();
};

preview_show();
window.previewReady = true;
