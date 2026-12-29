//! Mono voice processing for the 15-second NotesBot demo.
//! This runs offline in a dedicated worker, never on the capture thread.

use ebur128::{EbuR128, Mode};
use nnnoiseless::DenoiseState;

const RATE: usize = 48_000;
const FRAME: usize = DenoiseState::FRAME_SIZE;
const TARGET: f32 = -19.0; // LUFS, mono
const CEILING: f32 = -1.5; // dBTP

fn db(amplitude: f32) -> f32 {
    20.0 * amplitude.log10()
}

fn gain(decibels: f32) -> f32 {
    10.0_f32.powf(decibels / 20.)
}

#[derive(Clone, Copy)]
struct Levels {
    lufs: f32,
    peak: f32,
}

fn measure(samples: &[f32]) -> Levels {
    let mut meter = EbuR128::new(1, RATE as u32, Mode::I | Mode::TRUE_PEAK).unwrap();
    meter.add_frames_f32(samples).unwrap();
    // Flush the oversampling filter for transients against the final edge.
    meter.add_frames_f32(&[0.; 32]).unwrap();
    Levels {
        lufs: meter.loudness_global().unwrap() as f32,
        peak: db(meter.true_peak(0).unwrap() as f32),
    }
}

// Second-order Butterworth high-pass for sub-bass and handling noise.
fn remove_rumble(samples: &mut [f32]) {
    let k = (std::f64::consts::PI * 65.0 / RATE as f64).tan();
    let norm = (1.0 + std::f64::consts::SQRT_2 * k + k * k).recip();
    let a1 = 2.0 * (k * k - 1.0) * norm;
    let a2 = 1.0 - 2.0 * std::f64::consts::SQRT_2 * k * norm;
    let (mut z1, mut z2) = (0., 0.);
    for x in samples {
        let input = *x as f64 * norm;
        let y = input + z1;
        z1 = z2 - 2.0 * input - a1 * y;
        z2 = input - a2 * y;
        *x = y as f32;
    }
}

// Compare soft and loud 20 ms windows. Keep clean takes out of the neural
// suppressor and blend some dry voice back in even on a noisy recording.
fn denoise(samples: &mut [f32]) -> f32 {
    let mut levels: Vec<_> = samples
        .chunks(2 * FRAME)
        .map(|block| {
            let energy = block.iter().map(|s| s * s).sum::<f32>() / block.len() as f32;
            db(energy.sqrt().max(1e-6))
        })
        .collect();
    levels.sort_unstable_by(f32::total_cmp);
    let floor = levels[levels.len() / 10];
    let speech = levels[9 * levels.len() / 10];
    let mix = ((38.0 - (speech - floor)) / 22.0).clamp(0., 0.88);
    if mix < 0.05 || speech < -60.0 {
        return 0.;
    }

    let mut suppressor = DenoiseState::new();
    let scale = 32768. * gain((-21. - speech).clamp(-12., 24.));
    let mut input = [0.; FRAME];
    let mut output = [0.; FRAME];
    // The network synthesizes the preceding frame. Skip the initial
    // overlap, then feed a zero frame to retain the final consonant.
    for i in 0..=samples.len().div_ceil(FRAME) {
        input.fill(0.);
        for (out, x) in input.iter_mut().zip(samples.iter().skip(i * FRAME)) {
            *out = (*x * scale).clamp(-32768., 32767.);
        }
        suppressor.process_frame(&mut output, &input);
        if i > 0 {
            for (x, y) in samples[(i - 1) * FRAME..].iter_mut().zip(output) {
                *x += mix * (y / scale - *x);
            }
        }
    }
    mix
}

// Smooth a soft-knee 2:1 compressor envelope at 1 ms intervals rather
// than doing logarithms on every sample. No gate to cut off quiet words.
fn level_voice(samples: &mut [f32], trim: f32) {
    let mut reduction = 0.;
    let mut expansion = 0.;
    let mut previous = trim;
    for block in samples.chunks_mut(RATE / 1000) {
        let power = block.iter().map(|s| s * s).sum::<f32>() / block.len() as f32;
        let level = db(power.sqrt() * trim);
        let over = level + 18.0;
        let wanted = if over > 4.0 {
            over * 0.5
        } else {
            (over + 4.0).max(0.).powi(2) / 32.0
        };
        let tau = if wanted > reduction {
            8.0_f32
        } else {
            120.0_f32
        };
        reduction += (wanted - reduction) * (1.0 - (-1.0 / tau).exp());
        // Ease the noise floor down between phrases and reopen quickly.
        // Even sustained quiet passages are attenuated by at most 8 dB.
        let quiet = ((-40. - level) * 0.65).clamp(0., 8.);
        expansion += (quiet - expansion) * if quiet > expansion { 0.012 } else { 0.52 };
        let next = trim * gain(-reduction - expansion);
        let step = (next - previous) / block.len() as f32;
        for x in block {
            previous += step;
            *x *= previous;
        }
        previous = next;
    }
}

// Look ahead 4 ms using a backwards pass, then release over 45 ms.
// The true-peak measurement below additionally guards inter-sample peaks.
fn limit(samples: &mut [f32]) {
    let ceiling = gain(CEILING);
    let mut envelope = vec![1.0; samples.len()];
    let mut ahead = 1.0_f32;
    for (g, x) in envelope.iter_mut().zip(samples.iter()).rev() {
        ahead = (ahead + 1. / 192.).min(1.0).min(ceiling / x.abs());
        *g = ahead;
    }
    let mut level = 1.0_f32;
    for (x, g) in samples.iter_mut().zip(envelope) {
        level = (level + (1.0 - level) / 2160.).min(g);
        *x *= level;
    }
}

fn process(samples: &mut [f32]) -> [f32; 5] {
    let raw = measure(samples);
    remove_rumble(samples);
    let wet = denoise(samples);
    let filtered = measure(samples);
    // Limit makeup gain so silence and very low room tone stay quiet.
    let correction = if filtered.lufs.is_finite() {
        // Allow for gain reduction before measuring the loudness again.
        let trim = (TARGET + 3. - filtered.lufs).min(18.);
        level_voice(samples, gain(trim));
        limit(samples);
        let out = measure(samples);
        (TARGET - out.lufs).min(18. - trim).min(CEILING - out.peak)
    } else {
        (CEILING - filtered.peak).min(0.)
    };
    let factor = gain(correction);
    for x in samples.iter_mut() {
        *x *= factor;
    }
    let result = measure(samples);
    [raw.lufs, raw.peak, result.lufs, result.peak, wet]
}

// One buffer per private worker instance. The caller writes float PCM
// after the five header values, then reads the in-place output.
thread_local! {
    static BUFFER: std::cell::RefCell<Vec<f32>> = const { std::cell::RefCell::new(Vec::new()) };
}

#[no_mangle]
pub extern "C" fn allocate(frames: usize) -> *mut f32 {
    assert!((1..=15 * RATE).contains(&frames));
    BUFFER.with_borrow_mut(|buf| {
        buf.resize(frames + 5, 0.);
        buf.as_mut_ptr()
    })
}

#[no_mangle]
pub extern "C" fn enhance() {
    BUFFER.with_borrow_mut(|buf| {
        let (header, pcm) = buf.split_at_mut(5);
        header.copy_from_slice(&process(pcm));
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn silence_is_never_boosted_or_reported_as_finite_loudness() {
        let mut pcm = vec![0.; RATE];
        let stats = process(&mut pcm);
        assert_eq!(stats[0], f32::NEG_INFINITY);
        assert_eq!(stats[2], f32::NEG_INFINITY);
        assert!(pcm.iter().all(|x| *x == 0.));
    }

    #[test]
    fn handles_a_partial_frame_and_does_not_shift_the_signal() {
        let mut pcm: Vec<f32> = (0..RATE + 131)
            .map(|n| (n as f32 * 0.10).sin() * 0.05)
            .collect();
        pcm[RATE] = 1.;
        let result = process(&mut pcm);
        assert!(result[4] > 0.);
        assert!(result[3] <= CEILING + 0.01);
        assert!(pcm.iter().all(|x| x.is_finite() && x.abs() < 1.));
        assert!(pcm[RATE].abs() > 0.001);
        assert!(pcm.last().unwrap().abs() > 0.00001);
    }

    #[test]
    fn high_pass_rejects_sub_bass_and_preserves_speech_band() {
        let response = |hz: f32| {
            let mut x: Vec<_> = (0..RATE)
                .map(|n| (n as f32 * std::f32::consts::TAU * hz / RATE as f32).sin())
                .collect();
            remove_rumble(&mut x);
            db(x[RATE / 2..].iter().copied().fold(0., f32::max))
        };
        assert!(response(20.) < -20.);
        assert!(response(200.).abs() < 0.1);
    }

    #[test]
    fn clean_speech_like_bursts_bypass_the_neural_stage() {
        let mut pcm: Vec<_> = (0..RATE * 2)
            .map(|n| {
                if n % RATE < RATE / 2 {
                    (n as f32 * 0.03).sin() * 0.05
                } else {
                    0.
                }
            })
            .collect();
        let [before, _, after, peak, mix] = process(&mut pcm);
        assert_eq!(mix, 0.);
        assert!(after > before && (after - TARGET).abs() < 0.3);
        assert!(peak <= CEILING + 0.01);
    }
}
