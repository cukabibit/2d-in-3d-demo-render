#!/usr/bin/env python3
"""
Procedural SFX + Voiceover Master Mix Generator for:
"Mendaki Gunung" (Everest) — TOTAL frames dibaca dari src/videos/gunung/story.ts
(2370 frame @ 30 fps = 79.0 dtk, provisional; ikut koreksi narasi final).

Mengikuti pola scripts/gen-audio.py (demo saham-vs-kripto) + modul di
skill/templates/audio/ (`dsp.py`, `sfx_gen.py`, `instruments.py`):
1. Voice stem (`public/gunung_vo.mp3` decoded at 48 kHz stereo, gain tidak diubah).
2. Frame-accurate procedural SFX stem locked to `story.ts` (10 shots):
   - Angin gunung (breeze bed, lebih kencang di shot lereng 1/2/7)
   - Langkah di salju (boot thumps saat Raka berjalan, shot 2 & 7)
   - Kompor menyala (whoosh + klik di f=413) & air mendidih (bubbles f=450..595)
   - 4-frame White Flash reverse swell + sub boom di FLASH_AT = 413
   - Impact kicks / sub thuds pada kata penekanan (KICKS story.ts)
   - Desis katup panci presto (sine sweep f=1800..1830)
   - Kibasan bendera basecamp (flag flutter, shot 10)
3. Musik latar prosedural: pad Am–F–C–G + pluck motif jarang di awal shot.
   Standar mix: music +3 dB, SFX -6 dB, voice tidak diubah.
4. Master BS.1770-4 loudness normalization ke -15.0 LUFS & true-peak limiting
   (<= -1.2 dBTP). Output `public/gunung_mix.wav`.

DIBLOKIR sampai suara narasi dipilih: butuh `public/gunung_vo.mp3`
(kloning demo ATAU Qwen3 — diputuskan rahman setelah menilai sampel kloning).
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
_m = re.search(r"export const TOTAL = (\d+);", open(os.path.join(ROOT, "src", "videos", "gunung", "story.ts")).read())
TOTAL_FRAMES = int(_m.group(1)) if _m else 2370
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
    mp3_path = os.path.join(ROOT, "public", "gunung_vo.mp3")
    if not os.path.exists(mp3_path):
        print(f"ERROR: voice stem belum ada: {mp3_path}")
        print("Narasi gunung masih menunggu keputusan suara (kloning demo vs Qwen3).")
        print("Setelah narasi final jadi (public/gunung_vo.mp3), jalankan lagi script ini.")
        sys.exit(2)
    tmp_wav = os.path.join(ROOT, "public", "_gunung_voice_48k.wav")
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

    # --- Angin gunung: bed sepanjang video (lebih kencang di shot lereng 1/2/7)
    put(0.00, G.breeze(DUR, RNG, level=0.55, gust=0.18, bright=900), -16.0)
    put(fr(0), G.breeze(fr(170), RNG, level=1.0, gust=0.22, bright=900), -13.0)     # S1 lereng
    put(fr(170), G.breeze(fr(413) - fr(170), RNG, level=1.0, gust=0.22, bright=900), -13.0)  # S2 lereng
    put(fr(1105), G.breeze(fr(1542) - fr(1105), RNG, level=0.9, gust=0.20, bright=900), -14.0)  # S7 lereng

    # --- Shot 1: hook (whoosh pembuka + kick "batu.")
    put(0.00, sfx_whoosh(0.32, 550, pan_pos=-0.4), -6.0)
    put(5.67, sfx_kick(0.34, 110, 42), -3.0)  # "batu."

    # --- Shot 2: langkah di salju (Raka berjalan f 175..300) + kick "lapar."
    for i, f in enumerate(range(175, 301, 18)):
        put(fr(f), G.boot(RNG, hard=1.0), -8.0 if i % 2 == 0 else -9.0)
    put(fr(413) - 0.45, sfx_flash(0.95), -2.5)  # FLASH_AT = 413
    put(13.77, sfx_kick(0.34, 110, 42), -3.0)  # "lapar."

    # --- Shot 3: kompor menyala (f 413) + air mendidih (bubbles f 450..595)
    put(fr(413), sfx_whoosh(0.30, 400, pan_pos=0.3), -5.0)   # ignisi kompor
    put(fr(413), sfx_kick(0.20, 200, 90), -8.0)              # klik pemantik
    put(fr(450), G.bubbles(fr(595) - fr(450), RNG, rate=14.0), -9.0)
    put(19.83, sfx_kick(0.34, 115, 40), -3.0)  # "makan." tersenyum

    # --- Shot 4: mi keras + kick "karet gelang."
    put(fr(595), sfx_whoosh(0.32, 650, pan_pos=-0.2), -6.0)
    put(27.53, sfx_kick(0.36, 115, 38), -2.5)  # "karet gelang."

    # --- Shot 5: api lebih besar (f 850) + kick "sama saja."
    put(fr(826), sfx_whoosh(0.32, 700, pan_pos=0.2), -6.0)
    put(fr(850), G.bubbles(2.0, RNG, rate=18.0), -8.0)  # didih lebih kencang
    put(33.2, sfx_kick(0.34, 110, 42), -3.0)  # "sama saja."

    # --- Shot 6: CU tegas + kick "palsu."
    put(fr(996), sfx_whoosh(0.30, 750, pan_pos=0.0), -6.0)
    put(36.83, sfx_kick(0.35, 120, 38), -2.5)  # "palsu."

    # --- Shot 7: langkah ke papan (f 1110..1200) + kick "tujuh puluh satu derajat"
    for i, f in enumerate(range(1110, 1201, 18)):
        put(fr(f), G.boot(RNG, hard=1.0), -8.0 if i % 2 == 0 else -9.0)
    put(fr(1105), sfx_whoosh(0.34, 600, pan_pos=-0.3), -6.5)
    put(44.5, sfx_kick(0.38, 120, 36), -2.5)  # "tujuh puluh satu derajat"

    # --- Shot 8: analogi air mandi + kick "air mandi hangat"
    put(fr(1542), sfx_whoosh(0.32, 650, pan_pos=0.2), -6.0)
    put(fr(1560), G.bubbles(1.5, RNG, rate=6.0), -12.0)  # gelembung bak mandi
    put(54.6, sfx_kick(0.34, 110, 42), -3.0)  # "air mandi hangat"

    # --- Shot 9: presto — desis katup (f 1800..1830) + kick "panci presto"
    put(fr(1761), sfx_whoosh(0.32, 700, pan_pos=-0.2), -6.0)
    put(fr(1800), sfx_whistle(1.0, 1900, 2900), -10.0)
    put(61.1, sfx_kick(0.36, 120, 38), -2.5)  # "panci presto"

    # --- Shot 10: senja — bendera berkibar + kick penutup "kesabaran."
    put(fr(2077), sfx_whoosh(0.34, 550, pan_pos=0.0), -7.0)
    put(fr(2080), G.flag_flutter(fr(2370) - fr(2080), RNG), -14.0)
    put(78.7, sfx_kick(0.40, 115, 36), -2.5)  # "kesabaran."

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
        (20.0, [72, 69, 67]),
        (40.0, [64, 67, 71]),
        (59.0, [74, 72, 69]),
        (69.5, [64]),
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

    out_wav = os.path.join(ROOT, "public", "gunung_mix.wav")
    print(f"Writing master audio file -> {out_wav}...")
    write_wav(out_wav, norm, SR)
    print("Master audio mix generated successfully!")

if __name__ == "__main__":
    main()
