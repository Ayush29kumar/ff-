/* Birthday page behaviour.
 *
 * Degrades on purpose: if a vendor library fails to load, the `.js` class
 * comes off the document and every [data-reveal] element is visible again,
 * so the message always reads even with no animation at all.
 */

(function () {
  "use strict";

  var root = document.documentElement;
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  var hasGsap = typeof window.gsap !== "undefined";
  var hasScrollTrigger = hasGsap && typeof window.ScrollTrigger !== "undefined";
  var hasConfetti = typeof window.confetti === "function";
  var hasHowler = typeof window.Howl !== "undefined";

  // Palette echoing the page, used for confetti.
  var CONFETTI_COLORS = [
    "#c8b0e2", "#9a7bc0", "#eeb3bb",
    "#d98a97", "#a8bfa5", "#e2c98c", "#fffcfa"
  ];

  /* ---------------- Reveal setup ---------------- */

  // Hide reveal targets only once we know animation can actually run.
  if (hasScrollTrigger && !reduced) {
    root.classList.add("js");
  }

  function revealAllNow() {
    root.classList.remove("js");
    var nodes = document.querySelectorAll("[data-reveal], .mark");
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].classList.add("is-revealed", "is-drawn");
    }
  }

  /* ---------------- Confetti ---------------- */

  function burst() {
    if (!hasConfetti || reduced) return;

    var count = 130;
    var base = {
      colors: CONFETTI_COLORS,
      disableForReducedMotion: true,
      scalar: 0.95,
      ticks: 260
    };

    // Two side cannons read better on a narrow phone screen than one
    // centre burst, which mostly falls off the top.
    window.confetti(Object.assign({}, base, {
      particleCount: count,
      spread: 62,
      startVelocity: 46,
      origin: { x: 0.08, y: 0.72 },
      angle: 62
    }));

    window.confetti(Object.assign({}, base, {
      particleCount: count,
      spread: 62,
      startVelocity: 46,
      origin: { x: 0.92, y: 0.72 },
      angle: 118
    }));

    // Slow drifting flakes on top, for the settling effect.
    window.setTimeout(function () {
      window.confetti(Object.assign({}, base, {
        particleCount: Math.round(count * 0.5),
        spread: 120,
        startVelocity: 22,
        gravity: 0.5,
        decay: 0.93,
        scalar: 0.8,
        origin: { x: 0.5, y: 0 }
      }));
    }, 260);
  }

  /* ---------------- Hero + scroll animation ---------------- */

  function initAnimation() {
    window.gsap.registerPlugin(window.ScrollTrigger);

    var ease = "power3.out";

    // Hero: staggered entrance, then confetti once the words have landed.
    var heroItems = window.gsap.utils.toArray("[data-hero]");
    window.gsap.timeline({
      defaults: { duration: 0.95, ease: ease },
      onComplete: function () { burst(); }
    }).from(heroItems, {
      opacity: 0,
      y: 34,
      stagger: 0.14
    });

    // Ambient orbs drift slowly and forever; purely decorative.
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

    // Section reveals. Each element animates once, when it is well inside
    // the viewport -- 82% keeps it from firing before she can see it.
    // Direct children of a grid get a small stagger by index so rows
    // arrive in sequence instead of all at once.
    window.gsap.utils.toArray("[data-reveal]").forEach(function (el) {
      var mode = el.getAttribute("data-reveal");
      var from = { opacity: 0 };

      if (mode === "up") from.y = 28;
      if (mode === "left") from.x = -24;
      if (mode === "right") from.x = 24;
      if (mode === "scale") from.scale = 0.96;

      var parent = el.parentElement;
      var staggered = parent && /soul__grid/.test(parent.className);
      var delay = 0;
      if (staggered) {
        delay = Array.prototype.indexOf.call(parent.children, el) * 0.09;
      }

      window.gsap.fromTo(el, from, {
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        duration: 1.05,
        delay: delay,
        ease: ease,
        scrollTrigger: {
          trigger: staggered ? parent : el,
          // clamp() keeps the start inside the scrollable range. Without it,
          // anything near the page bottom can never reach the 82% line --
          // on a short viewport the last element would stay invisible.
          start: "clamp(top 82%)",
          once: true,
          onEnter: function () { el.classList.add("is-revealed"); }
        }
      });
    });

    // Gentle parallax on each photo cluster. Scoped per cluster: every
    // group needs its own trigger and its own index, or the later ones
    // get driven by a scroll position they have already passed.
    window.gsap.utils.toArray(".polaroids").forEach(function (cluster) {
      var prints = cluster.querySelectorAll(".polaroid");
      Array.prototype.forEach.call(prints, function (p, i) {
        window.gsap.to(p, {
          y: (i - (prints.length - 1) / 2) * -22,
          ease: "none",
          scrollTrigger: {
            trigger: cluster,
            start: "top bottom",
            end: "bottom top",
            scrub: 0.6
          }
        });
      });
    });
  }

  /* ---------------- Scroll progress ---------------- */

  function initProgress() {
    var bar = document.getElementById("progress");
    if (!bar) return;

    var queued = false;

    function update() {
      queued = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight - window.innerHeight;
      var pct = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.transform = "scaleX(" + pct.toFixed(4) + ")";
    }

    window.addEventListener("scroll", function () {
      if (queued) return;
      queued = true;
      window.requestAnimationFrame(update);
    }, { passive: true });

    window.addEventListener("resize", update, { passive: true });
    update();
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
        onload: function () {
          loading = false;
          sound.play();
        },
        onplay: function () {
          setState(true);
          // Fade up rather than starting at full volume in her ear.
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
          // Browser blocked playback until a gesture unlocks audio.
          loading = false;
          label.textContent = "Play music";
          sound.once("unlock", function () { sound.play(); });
        }
      });
    }

    btn.addEventListener("click", function () {
      // Created on first tap, not at page load, so the audio file costs
      // nothing until she actually asks for it.
      if (!sound) {
        if (!loading) create();
        return;
      }

      if (sound.playing()) {
        var from = sound.volume();
        sound.fade(from, 0, 420);
        sound.once("fade", function () { sound.pause(); });
      } else {
        sound.play();
      }
    });
  }

  /* ---------------- Boot ---------------- */

  function boot() {
    initProgress();
    initMusic();

    if (hasScrollTrigger && !reduced) {
      try {
        initAnimation();
      } catch (err) {
        // Never let an animation bug hide the actual message.
        revealAllNow();
      }
    } else {
      revealAllNow();
      // Reduced motion gets no confetti; plain no-GSAP still celebrates.
      if (!reduced) burst();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
