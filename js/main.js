/* Birthday page behaviour -- story mode.
 *
 * The page is a normal scrolling document by default. Story mode is switched
 * on only once we know JS is running and the reader has not asked for reduced
 * motion, by adding `story-on` to <html>. If anything here fails, the page
 * stays a readable scrolling document -- the message always survives.
 */

(function () {
  "use strict";

  var root = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var hasGsap = typeof window.gsap !== "undefined";
  var hasConfetti = typeof window.confetti === "function";
  var hasHowler = typeof window.Howl !== "undefined";

  var CONFETTI_COLORS = [
    "#c8b0e2", "#9a7bc0", "#eeb3bb",
    "#d98a97", "#a8bfa5", "#e2c98c", "#fffcfa"
  ];

  var DEFAULT_HOLD = 7000;
  var TAP_SLOP = 12;      // px of movement still counted as a tap
  var TAP_TIME = 400;     // ms held before it becomes a hold-to-pause

  /* ---------------- Confetti ---------------- */

  function burst() {
    if (!hasConfetti || reduced) return;

    var base = {
      colors: CONFETTI_COLORS,
      disableForReducedMotion: true,
      scalar: 0.95,
      ticks: 260
    };

    // Two side cannons read better on a narrow phone than one centre burst,
    // which mostly falls off the top of the screen.
    window.confetti(Object.assign({}, base, {
      particleCount: 130, spread: 62, startVelocity: 46,
      origin: { x: 0.08, y: 0.72 }, angle: 62
    }));
    window.confetti(Object.assign({}, base, {
      particleCount: 130, spread: 62, startVelocity: 46,
      origin: { x: 0.92, y: 0.72 }, angle: 118
    }));

    window.setTimeout(function () {
      window.confetti(Object.assign({}, base, {
        particleCount: 65, spread: 120, startVelocity: 22,
        gravity: 0.5, decay: 0.93, scalar: 0.8,
        origin: { x: 0.5, y: 0 }
      }));
    }, 260);
  }

  /* ---------------- Music ---------------- */

  function initMusic() {
    var btn = document.getElementById("musicBtn");
    var label = document.getElementById("musicLabel");
    if (!btn || !label) return;

    if (!hasHowler) {
      btn.hidden = true;
      return;
    }

    var sound = null;
    var loading = false;
    var TARGET_VOLUME = 0.45;

    function setState(playing) {
      btn.classList.toggle("is-playing", playing);
      btn.setAttribute("aria-pressed", playing ? "true" : "false");
      label.textContent = playing ? "Pause music" : "Play music";
    }

    function create() {
      loading = true;
      label.textContent = "Loading...";

      sound = new window.Howl({
        src: ["assets/music-loop.m4a", "assets/music-loop.mp3"],
        loop: true,
        volume: 0,
        onload: function () { loading = false; sound.play(); },
        onplay: function () {
          setState(true);
          sound.fade(0, TARGET_VOLUME, 1400);
        },
        onpause: function () { setState(false); },
        onstop: function () { setState(false); },
        onloaderror: function () {
          loading = false;
          label.textContent = "No music";
          btn.disabled = true;
        },
        onplayerror: function () {
          loading = false;
          label.textContent = "Play music";
          sound.once("unlock", function () { sound.play(); });
        }
      });
    }

    btn.addEventListener("click", function () {
      // Created on first tap, so the audio file costs nothing until asked for.
      if (!sound) {
        if (!loading) create();
        return;
      }
      if (sound.playing()) {
        sound.fade(sound.volume(), 0, 420);
        sound.once("fade", function () { sound.pause(); });
      } else {
        sound.play();
      }
    });
  }

  /* ---------------- Story engine ---------------- */

  function initStory(slides) {
    var barsEl = document.getElementById("bars");
    var nav = document.getElementById("nav");
    var navPrev = document.getElementById("navPrev");
    var navNext = document.getElementById("navNext");
    var pauseBtn = document.getElementById("pauseBtn");
    var pauseLabel = document.getElementById("pauseLabel");
    var hint = document.getElementById("hint");
    var replay = document.getElementById("replay");
    var story = document.getElementById("story");

    var fills = [];
    var index = -1;
    var elapsed = 0;
    var hold = DEFAULT_HOLD;
    var atEnd = false;
    var userPaused = false;
    var holding = false;
    var lastFrame = 0;

    /* --- progress bars --- */

    slides.forEach(function () {
      var bar = document.createElement("span");
      bar.className = "bar";
      var fill = document.createElement("i");
      fill.className = "bar__fill";
      bar.appendChild(fill);
      barsEl.appendChild(bar);
      fills.push(fill);
    });

    function paintBars(current, pct) {
      for (var i = 0; i < fills.length; i++) {
        var v = i < current ? 1 : (i === current ? pct : 0);
        fills[i].style.transform = "scaleX(" + v.toFixed(4) + ")";
      }
    }

    /* --- entrance animation --- */

    function animateIn(slide) {
      var items = slide.querySelectorAll("[data-in]");
      if (!items.length) return;

      if (hasGsap) {
        window.gsap.killTweensOf(items);
        window.gsap.fromTo(items,
          { opacity: 0, y: 26 },
          {
            opacity: 1, y: 0,
            duration: 0.85, ease: "power3.out",
            stagger: 0.13, overwrite: "auto"
          });
      } else {
        // No GSAP: stagger with CSS transition delays instead.
        Array.prototype.forEach.call(items, function (el, i) {
          el.classList.remove("is-in");
          el.style.transitionDelay = (i * 0.12) + "s";
          // Next frame, so removing and re-adding actually re-runs it.
          window.requestAnimationFrame(function () {
            el.classList.add("is-in");
          });
        });
      }
    }

    /* --- navigation --- */

    function show(i) {
      if (i < 0 || i >= slides.length || i === index) return;
      index = i;
      atEnd = slides[i].hasAttribute("data-last");
      hold = parseInt(slides[i].getAttribute("data-hold"), 10) || DEFAULT_HOLD;
      elapsed = 0;

      for (var n = 0; n < slides.length; n++) {
        slides[n].classList.toggle("is-active", n === i);
        slides[n].setAttribute("aria-hidden", n === i ? "false" : "true");
      }

      // A slide taller than the viewport can be scrolled; always start at
      // its top rather than wherever it was left.
      slides[i].scrollTop = 0;

      animateIn(slides[i]);
      paintBars(i, 0);

      navPrev.disabled = i === 0;
      navNext.disabled = atEnd;

      if (nav) nav.classList.toggle("is-done", atEnd);
      if (atEnd) setPaused(false, true);
    }

    function next() {
      if (index < slides.length - 1) show(index + 1);
    }

    function prev() {
      if (index > 0) show(index - 1);
    }

    /* --- pause --- */

    function setPaused(on, silent) {
      userPaused = on;
      pauseBtn.setAttribute("aria-pressed", on ? "true" : "false");
      pauseBtn.classList.toggle("is-paused", on);
      pauseLabel.textContent = on ? "Play" : "Pause";
      if (!silent && hint) hint.classList.add("is-gone");
    }

    /* --- the clock --- */

    function running() {
      return !userPaused && !holding && !atEnd && index >= 0;
    }

    function frame(t) {
      if (!lastFrame) lastFrame = t;
      var dt = t - lastFrame;
      lastFrame = t;

      if (running()) {
        elapsed += dt;
        var pct = Math.min(1, elapsed / hold);
        if (fills[index]) {
          fills[index].style.transform = "scaleX(" + pct.toFixed(4) + ")";
        }
        if (pct >= 1) next();
      }

      window.requestAnimationFrame(frame);
    }

    /* --- input --- */

    navPrev.addEventListener("click", function () { prev(); dismissHint(); });
    navNext.addEventListener("click", function () { next(); dismissHint(); });

    pauseBtn.addEventListener("click", function () {
      if (atEnd) return;
      setPaused(!userPaused);
    });

    if (replay) {
      replay.addEventListener("click", function () {
        show(0);
        setPaused(false, true);
        burst();
      });
    }

    function dismissHint() {
      if (hint) hint.classList.add("is-gone");
    }

    // Tap anywhere to move: left third back, the rest forward. Holding
    // pauses (like a story), and any real drag is treated as a scroll so a
    // long slide can still be read.
    var downX = 0, downY = 0, downT = 0, dragged = false;

    story.addEventListener("pointerdown", function (e) {
      if (e.target.closest("button, a")) return;
      downX = e.clientX;
      downY = e.clientY;
      downT = e.timeStamp;
      dragged = false;
      holding = true;
    });

    story.addEventListener("pointermove", function (e) {
      if (!holding) return;
      if (Math.abs(e.clientX - downX) > TAP_SLOP ||
          Math.abs(e.clientY - downY) > TAP_SLOP) {
        dragged = true;
      }
    });

    function pointerEnd(e) {
      if (!holding) return;
      holding = false;
      var quick = (e.timeStamp - downT) < TAP_TIME;
      if (!dragged && quick && !e.target.closest("button, a")) {
        if (e.clientX < window.innerWidth * 0.3) prev();
        else next();
        dismissHint();
      }
    }

    // On window, not on the story element: a mouse released outside the
    // container would otherwise never fire pointerup, leaving `holding`
    // stuck true and the story paused forever.
    window.addEventListener("pointerup", pointerEnd);
    window.addEventListener("pointercancel", function () { holding = false; });

    document.addEventListener("keydown", function (e) {
      var onButton = e.target && e.target.closest &&
                     e.target.closest("button, a");
      if (e.key === "ArrowRight") { next(); dismissHint(); }
      else if (e.key === "ArrowLeft") { prev(); dismissHint(); }
      else if (e.key === " " && !onButton) {
        e.preventDefault();
        if (!atEnd) setPaused(!userPaused);
      }
    });

    // Pause while the tab is hidden, so she does not come back to a story
    // that ran to the end without her.
    document.addEventListener("visibilitychange", function () {
      holding = document.hidden;
      if (!document.hidden) lastFrame = 0;
    });

    /* --- go --- */

    root.classList.add("story-on");
    show(0);
    burst();
    window.requestAnimationFrame(frame);

    if (hint) {
      window.setTimeout(dismissHint, 6500);
    }
  }

  /* ---------------- Boot ---------------- */

  function boot() {
    initMusic();

    var slides = [].slice.call(document.querySelectorAll(".slide"));

    // Story mode needs JS and at least two slides, and is skipped entirely
    // for reduced motion -- auto-advancing content is exactly what that
    // preference is asking us not to do.
    if (slides.length > 1 && !reduced) {
      try {
        initStory(slides);
      } catch (err) {
        // Fall back to the plain scrolling document.
        root.classList.remove("story-on");
        burst();
      }
    } else {
      burst();
    }

    // Orbs drift slowly and forever; purely decorative.
    if (hasGsap && !reduced) {
      window.gsap.utils.toArray(".orb").forEach(function (orb, i) {
        window.gsap.to(orb, {
          x: i % 2 === 0 ? 26 : -26,
          y: i % 2 === 0 ? -18 : 20,
          duration: 13 + i * 2.5,
          ease: "sine.inOut",
          repeat: -1,
          yoyo: true
        });
      });
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
