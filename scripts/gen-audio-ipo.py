#!/usr/bin/env python3
"""
Procedural SFX + Voiceover Master Mix Generator for:
"IPO NASDAQ" (Anthropic, 19 Nov 2026) — TOTAL frames dibaca dari src/videos/ipo/story.ts
(1870 frame @ 30 fps = 62.33 dtk, dari alignment Parakeet nyata).

Mengikuti pola scripts/gen-audio-gunung.py + modul di
skill/templates/audio/ (`dsp.py`, `sfx_gen.py`, `instruments.py`):
1. Voice stem (`public/ipo_vo.mp3` decoded at 48 kHz stereo, gain tidak diubah).
2. Frame-accurate procedural SFX stem locked to `story.ts` (10 shots):
   - Bel pembukaan NASDAQ di awal (kal 1, "a bell rings") + bel penutup (kal 26)
   - Murmur kerumunan bursa (babble bed, shot bursa) + klik ticker (shot 2 & 8)
   - Koin/gelas limun di set stan (shot 6) + kicau burung jalanan
   - Whoosh transisi di tiap awal shot
   - 4-frame White Flash reverse swell + sub boom di FLASH_AT = 257
   - Impact kicks / sub thuds pada kata penekanan (KICKS story.ts, 15 kick)
3. Musik latar prosedural: pad Am–F–C–G + pluck motif jarang di awal shot.
   Standar mix: music +3 dB, SFX -6 dB, voice tidak diubah.
4. Master BS.1770-4 loudness normalization ke -15.0 LUFS & true-peak limiting
   (<= -1.2 dBTP). Output `public/ipo_mix.wav`.
"""
import os
import re
import sys
import subprocess
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_TPL = os.path.join(ROOT, "skill", "templates", "audio")
sys.path.insert(0, AUDIO_TPL)

from dsp import (
    SR, TAU, ns, tt, rng, dbg, lp, hp, bp, peq, shelf, reson,
    colored, smooth_noise, ramp, fades, phase, modal, pan, st, place, widen,
    make_ir, convolve_st, integrated, momentary_max, true_peak, read_wav, write_wav,
)
import sfx_gen as G
import instruments as I

FPS = 30.0
# TOTAL dibaca dari story.ts supaya selalu sinkron dengan komposisi
_m = re.search(r"export const TOTAL = (\d+);", open(os.path.join(ROOT, "src", "videos", "ipo", "story.ts")).read())
TOTAL_FRAMES = int(_m.group(1)) if _m else 1870
DUR = TOTAL_FRAMES / FPS
N = ns(DUR)
TARGET_LUFS = -15.0
CEIL_DBTP = -1.2
SFX_DB = -6.0      # standar mix: SFX -6 dB
MUSIC_DB = 3.0     # standar mix: music +3 dB (relatif terhadap bed level)

def fr(f):
    return float(f) / FPS

# ---------------------------------------------------------------- 1. Load Voiceover
def load_voice():
    mp3_path = os.path.join(ROOT, "public", "ipo_vo.mp3")
    if not os.path.exists(mp3_path):
        print(f"ERROR: voice stem belum ada: {mp3_path}")
        print("Narasi gunung masih menunggu keputusan suara (kloning demo vs Qwen3).")
        print("Setelah narasi final jadi (public/gunung_vo.mp3), jalankan lagi script ini.")
        sys.exit(2)
    tmp_wav = os.path.join(ROOT, "public", "_ipo_voice_48k.wav")
    subprocess.run(
        ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error", "-i", mp3_path, "-ar", str(SR), "-ac", "2", tmp_wav],
        check=True,
    )
    x, sr = read_wav(tmp_wav)
    try:
        os.remove(tmp_wav)
    except OSError:
        pass
    out = np.zeros((2, N))
    m = min(N, x.shape[1])
    out[:, :m] = x[:, :m]
    return out

# ---------------------------------------------------------------- 2. Procedural SFX Generators
RNG = np.random.default_rng(42)

def to_st(w):
    """Terima mono (N,) / stereo (2,N) / (N,2) -> stereo (2,N)."""
    w = np.asarray(w, dtype=np.float64)
    if w.ndim == 1:
        return st(w)
    if w.shape[0] == 2:
        return w
    if w.shape[1] == 2:
        return w.T.copy()
    return st(w.reshape(-1))

def sfx_whoosh(dur=0.38, center_freq=650, pan_pos=0.0):
    n = ns(dur)
    t = tt(dur)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 2
    noise = colored(n, RNG, -2.5)
    lo = max(60, center_freq * 0.5)
    hi = min(SR * 0.45, center_freq * 1.8)
    w = bp(noise, lo, hi) * env
    return pan(w, pan_pos)

def sfx_kick(dur=0.32, f0=120, f1=38):
    n = ns(dur)
    t = tt(dur)
    env = np.exp(-t * 14.0)
    f_inst = f1 + (f0 - f1) * np.exp(-t * 28.0)
    phi = 2 * np.pi * np.cumsum(f_inst) / SR
    sine = np.sin(phi) * env
    click = np.exp(-t * 180.0) * colored(n, RNG, 2.0)
    hit = sine * 0.85 + click * 0.25
    return st(hit)

def sfx_flash(dur=0.95):
    t = tt(dur)
    out = np.zeros(len(t))
    rise_dur = 0.45
    n_rise = int(rise_dur * SR)
    t_rise = t[:n_rise]
    rise_env = (t_rise / rise_dur) ** 3
    noise_rise = colored(n_rise, RNG, -2.0)
    rise_noise = bp(noise_rise, 350, 2200) * rise_env
    out[:n_rise] += rise_noise * 0.7
    n_tail = len(t) - n_rise
    t_tail = np.linspace(0, n_tail / SR, n_tail, endpoint=False)
    tail_env = np.exp(-t_tail * 4.5)
    sub = np.sin(2 * np.pi * (55 * np.exp(-t_tail * 8.0)) * t_tail) * tail_env * 0.9
    sparkle = lp(colored(n_tail, RNG, 1.0), 4500) * tail_env * 0.2
    out[n_rise:] += sub + sparkle
    return st(out)

def sfx_whistle(dur=1.0, f0=1900, f1=2900):
    """Desis katup panci presto: sine sweep naik + vibrato."""
    n = ns(dur)
    t = tt(dur)
    env = np.sin(np.pi * np.clip(t / dur, 0, 1)) ** 1.5
    f_inst = f0 + (f1 - f0) * (t / dur)
    phi = 2 * np.pi * np.cumsum(f_inst) / SR
    vib = 1.0 + 0.08 * np.sin(2 * np.pi * 28 * t)
    tone = np.sin(phi) * vib * env
    hiss = bp(colored(n, RNG, 1.0), 4000, 8000) * env * 0.15
    return st(tone * 0.6 + hiss)

# ---------------------------------------------------------------- 3a. Procedural SFX Track
def sfx_bell(dur=2.2, f0=523.0):
    """Bel pembukaan: partial inharmonik (1, 2.02, 2.94, 4.2) decay eksponensial."""
    n = ns(dur)
    t = tt(dur)
    out = np.zeros(n)
    for ratio, amp, tau in [(1.0, 1.0, 1.4), (2.02, 0.55, 0.9), (2.94, 0.35, 0.55), (4.2, 0.18, 0.35)]:
        out += amp * np.sin(2 * np.pi * f0 * ratio * t) * np.exp(-t * tau * 2.2)
    return st(out * 0.7)

def sfx_tick(dur=0.05):
    """Klik ticker: burst noise pendek berfilter tinggi."""
    n = ns(dur)
    t = tt(dur)
    env = np.exp(-t * 220.0)
    return st(bp(colored(n, RNG, 1.0), 2500, 7000) * env * 0.8)

def generate_sfx():
    sfx = np.zeros((2, N))

    def put(start_sec, mono_or_st_wave, gain_db=0.0):
        w = to_st(mono_or_st_wave)
        w = w * (10 ** (gain_db / 20.0))
        i0 = ns(start_sec)
        i1 = min(N, i0 + w.shape[1])
        L = i1 - i0
        if L > 0:
            sfx[:, i0:i1] += w[:, :L]

    # --- Bel pembukaan NASDAQ (kal 1 "a bell rings", 2.24 dtk) + bel penutup (kal 26, 60.64 dtk)
    put(2.24, sfx_bell(2.2, 523.0), -4.0)
    put(60.64, sfx_bell(2.2, 523.0), -4.0)

    # --- Murmur kerumunan bursa: bed di semua shot bursa (bukan stan limun 36.6-46.9 dtk)
    put(0.00, G.babble(fr(1097), RNG, base=110, scale=0.5, rate=4.2), -20.0)
    put(fr(1407), G.babble(fr(1870) - fr(1407), RNG, base=110, scale=0.5, rate=4.2), -20.0)

    # --- Whoosh transisi di tiap awal shot
    for f0, pan_pos in [(0, 0.0), (298, -0.3), (495, 0.2), (656, -0.2), (752, 0.3),
                        (1097, 0.0), (1407, -0.3), (1534, 0.2), (1736, 0.0), (1817, 0.0)]:
        put(fr(f0), sfx_whoosh(0.32, 650, pan_pos=pan_pos), -6.0)

    # --- FLASH_AT = 257 (8.57 dtk, akhir kal 2): reverse swell + sub boom
    put(fr(257) - 0.45, sfx_flash(0.95), -2.5)

    # --- Shot 1: hook + kick "trillion" (5.84) + "money." (9.36)
    put(5.84, sfx_kick(0.34, 110, 42), -3.0)
    put(9.36, sfx_kick(0.34, 110, 42), -3.0)

    # --- Shot 2: klik ticker saat chart naik + kick "billion" (11.84)
    for k in range(12):
        put(10.0 + k * 0.5, sfx_tick(), -10.0)
    put(11.84, sfx_kick(0.34, 110, 42), -3.0)

    # --- Shot 3: papan rekor + kick "raise?" (17.2) + "record." (21.2)
    put(17.2, sfx_kick(0.34, 115, 40), -3.0)
    put(21.2, sfx_kick(0.36, 120, 38), -2.5)

    # --- Shot 4: SpaceX + kick "SpaceX." (23.12)
    put(23.12, sfx_kick(0.34, 110, 42), -3.0)

    # --- Shot 5: skala valuasi + kick "trillion" (29.6) + "trillion" (35.36)
    put(29.6, sfx_kick(0.36, 120, 38), -2.5)
    put(35.36, sfx_kick(0.38, 120, 36), -2.5)

    # --- Shot 6: stan limun — kicau burung jalanan + gelas/koin + kick "lemonade." (44.64)
    put(fr(1097), G.bird_chirps(fr(1407) - fr(1097), RNG, density=0.5), -14.0)
    put(37.1, G.clink(RNG, f0=2400), -8.0)   # kendi dituang
    put(40.5, G.clink(RNG, f0=2800), -8.0)   # gelas diserahkan
    put(44.64, sfx_kick(0.34, 110, 42), -3.0)

    # --- Shot 7: saham beterbangan — koin berjatuhan + kick "shares" (49.76)
    for k, tt0 in enumerate([47.2, 47.9, 48.6, 49.3, 50.1]):
        put(tt0, G.clink(RNG, f0=2000 + k * 200), -9.0)
    put(49.76, sfx_kick(0.36, 120, 38), -2.5)

    # --- Shot 8: papan harga — klik di tiap harga + kick tiap harga
    put(52.0, sfx_tick(), -8.0)
    put(52.0, sfx_kick(0.34, 110, 42), -3.0)   # "eighty-three"
    put(54.3, sfx_tick(), -8.0)
    put(54.3, sfx_kick(0.34, 115, 40), -3.0)   # "eleven"
    put(56.83, sfx_tick(), -8.0)
    put(56.83, sfx_kick(0.34, 110, 42), -3.0)  # "ninety-seven"

    # --- Shot 9: pertanyaan + kick "prayer?" (59.92)
    put(59.92, sfx_kick(0.38, 115, 36), -2.5)

    # --- Shot 10: penutup golden + kick "tomorrow." (61.68) + tepuk tangan akhir
    put(61.68, sfx_kick(0.40, 115, 36), -2.5)
    put(61.0, G.applause(1.2, RNG, people=24), -12.0)

    return sfx

# ---------------------------------------------------------------- 3b. Procedural Music Bed
def generate_music():
    music = np.zeros((2, N))

    def put(start_sec, mono_or_st_wave, gain_db=0.0):
        w = to_st(mono_or_st_wave)
        w = w * (10 ** (gain_db / 20.0))
        i0 = ns(start_sec)
        i1 = min(N, i0 + w.shape[1])
        L = i1 - i0
        if L > 0:
            music[:, i0:i1] += w[:, :L]

    # Pad Am–F–C–G, satu chord per ~1/4 durasi (lembut, di bawah narasi)
    chords = [
        [45, 48, 52],  # Am
        [41, 45, 48],  # F
        [48, 52, 55],  # C
        [43, 47, 50],  # G
    ]
    seg = DUR / 4.0
    for i, ch in enumerate(chords):
        freqs = [I.m2f(m) for m in ch]
        put(i * seg, I.pad(freqs, seg + 1.5, vel=0.42, r=RNG), -12.0)
    # Pluck motif jarang di awal frasa (nada tinggi, pelan)
    motif = [
        (0.5, [64, 67, 69]),
        (18.0, [72, 69, 67]),
        (38.0, [64, 67, 71]),
        (52.0, [74, 72, 69]),
        (60.8, [64]),
    ]
    for t0, notes in motif:
        for j, m in enumerate(notes):
            put(t0 + j * 0.55, I.pluck(I.m2f(m), vel=0.32, r=RNG, dur=1.4), -14.0)
    return music


# ---------------------------------------------------------------- 4. Master Mix & Normalization
def main():
    print(f"TOTAL_FRAMES={TOTAL_FRAMES} ({DUR:.2f} s) — dibaca dari story.ts")
    print("Loading voiceover stem...")
    voice = load_voice()

    print("Generating procedural frame-accurate SFX stem...")
    sfx = generate_sfx()

    print("Generating procedural music bed (pad Am-F-C-G + pluck)...")
    music = generate_music()

    # Mix stems: Voice prioritas + SFX termotivasi + musik latar
    # Standar: music +3 dB, SFX -6 dB, voice tidak diubah (gain stem di bawah
    # sudah mengikuti itu relatif terhadap level mentah tiap stem).
    mix = voice * 0.95 + sfx * 0.55 + music * 0.5

    # Soft limiter & loudness normalization ke target -15 LUFS
    print("Normalizing master mix to target loudness...")
    lufs = integrated(mix)
    print(f"Initial mix loudness: {lufs:.2f} LUFS")
    gain = 10 ** ((TARGET_LUFS - lufs) / 20.0)
    norm = mix * gain

    # Peak limiter (ensure <= -1.2 dBTP).
    # CATATAN: dsp.true_peak() SUDAH mengembalikan dBTP — jangan di-log10 lagi
    # (gen-audio.py demo melakukan 20*log10(true_peak(...)) sehingga limiternya
    # mati/nan; di sini dipakai langsung sebagai dB).
    tp_db = true_peak(norm)
    print(f"Normalized True Peak: {tp_db:.2f} dBTP")
    if tp_db > CEIL_DBTP:
        reduction = 10 ** ((CEIL_DBTP - tp_db) / 20.0)
        norm = norm * reduction
        print(f"Limiter applied: reduced by {tp_db - CEIL_DBTP:.2f} dB -> {true_peak(norm):.2f} dBTP")
    print(f"Final mix loudness: {integrated(norm):.2f} LUFS")

    out_wav = os.path.join(ROOT, "public", "ipo_mix.wav")
    print(f"Writing master audio file -> {out_wav}...")
    write_wav(out_wav, norm, SR)
    print("Master audio mix generated successfully!")

if __name__ == "__main__":
    main()
