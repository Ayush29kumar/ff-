#!/usr/bin/env python3
"""Generate a soft, seamless instrumental loop for the birthday page.

Writes assets/music-loop.wav (16s, 4 bars). Encode to m4a/mp3 with ffmpeg
afterwards -- see README. Replace the encoded output with a real track any
time; nothing here runs in the browser.

Offline and dependency-free on purpose, so the page ships with a working
music toggle without needing an API key.
"""

import math
import struct
import wave
from pathlib import Path

SAMPLE_RATE = 44_100
BAR_SECONDS = 4.0
BARS = 4
TOTAL_SECONDS = BAR_SECONDS * BARS

# Warm, unhurried progression: A - F#m - D - E
CHORDS = [
    ("A", [57, 61, 64, 69]),      # A3 C#4 E4 A4
    ("F#m", [54, 61, 66, 69]),    # F#3 C#4 F#4 A4
    ("D", [50, 57, 62, 66]),      # D3 A3 D4 F#4
    ("E", [52, 59, 64, 68]),      # E3 B3 E4 G#4
]

# Harmonic weights give a soft felt-piano / music-box character.
HARMONICS = ((1.0, 1.0), (2.0, 0.34), (3.0, 0.14), (4.0, 0.06))
HARMONIC_SUM = sum(w for _, w in HARMONICS)


def midi_to_hz(note: int) -> float:
    return 440.0 * (2 ** ((note - 69) / 12))


def add_note(buf_l, buf_r, start_s, freq, amp, decay_s, pan=0.5):
    """Mix one struck note into the stereo buffers."""
    start = int(start_s * SAMPLE_RATE)
    length = int(decay_s * SAMPLE_RATE)
    attack = int(0.012 * SAMPLE_RATE)
    n = len(buf_l)
    gain_l = math.sqrt(1.0 - pan)
    gain_r = math.sqrt(pan)

    for i in range(length):
        # Wrap so a note ringing past the end continues at the loop seam
        # instead of cutting off with a click.
        idx = (start + i) % n
        t = i / SAMPLE_RATE
        env = math.exp(-t * (3.4 / decay_s))
        if i < attack:
            env *= i / attack
        s = 0.0
        for mult, weight in HARMONICS:
            # Slight inharmonicity keeps it from sounding like a raw sine stack.
            s += weight * math.sin(2 * math.pi * freq * mult * (1 + 0.0004 * mult) * t)
        s *= amp * env / HARMONIC_SUM
        buf_l[idx] += s * gain_l
        buf_r[idx] += s * gain_r


def add_pad(buf_l, buf_r, start_s, dur_s, freq, amp):
    """Low sustained bed under the arpeggio, faded in and out."""
    start = int(start_s * SAMPLE_RATE)
    length = int(dur_s * SAMPLE_RATE)
    fade = int(0.7 * SAMPLE_RATE)
    n = len(buf_l)
    for i in range(length):
        idx = (start + i) % n
        t = i / SAMPLE_RATE
        env = 1.0
        if i < fade:
            env *= i / fade
        if i > length - fade:
            env *= max(0.0, (length - i) / fade)
        s = math.sin(2 * math.pi * freq * t) * 0.6
        s += math.sin(2 * math.pi * freq * 2 * t) * 0.18
        s *= amp * env
        # Slow independent drift per channel widens the pad.
        buf_l[idx] += s * (0.75 + 0.25 * math.sin(2 * math.pi * 0.070 * t + 0.3))
        buf_r[idx] += s * (0.75 + 0.25 * math.sin(2 * math.pi * 0.061 * t))


def build():
    n = int(TOTAL_SECONDS * SAMPLE_RATE)
    left = [0.0] * n
    right = [0.0] * n

    step = BAR_SECONDS / 6
    for bar, (_name, notes) in enumerate(CHORDS):
        bar_start = bar * BAR_SECONDS
        pattern = [notes[0], notes[1], notes[2], notes[3], notes[2], notes[1]]
        for i, note in enumerate(pattern):
            t = bar_start + i * step
            pan = 0.32 + 0.36 * (i / (len(pattern) - 1))
            add_note(left, right, t, midi_to_hz(note), 0.20, 2.1, pan)
            # Quiet shimmer an octave up, slightly late, panned opposite.
            if i % 2 == 0:
                add_note(left, right, t + step * 0.5,
                         midi_to_hz(note + 12), 0.055, 1.5, 1 - pan)

        # Bass root and pad, one per bar.
        add_note(left, right, bar_start, midi_to_hz(notes[0] - 24), 0.16, 3.2, 0.5)
        add_pad(left, right, bar_start, BAR_SECONDS + 0.6,
                midi_to_hz(notes[0] - 12), 0.05)

    # One-pole low-pass rounds off the top end, then normalise.
    a = 0.28
    for buf in (left, right):
        prev = 0.0
        for i in range(len(buf)):
            prev = prev + a * (buf[i] - prev)
            buf[i] = prev

    peak = max(max(abs(v) for v in left), max(abs(v) for v in right)) or 1.0
    target = 0.72 / peak

    out = Path(__file__).resolve().parent.parent / "assets" / "music-loop.wav"
    out.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(out), "w") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for i in range(n):
            l = int(max(-1.0, min(1.0, left[i] * target)) * 32767)
            r = int(max(-1.0, min(1.0, right[i] * target)) * 32767)
            frames += struct.pack("<hh", l, r)
        w.writeframes(bytes(frames))

    print(f"wrote {out} ({out.stat().st_size / 1024:.0f} KB, {TOTAL_SECONDS:.0f}s)")


if __name__ == "__main__":
    build()
