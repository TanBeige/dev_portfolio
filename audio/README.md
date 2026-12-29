# NotesBot audio

The portfolio demo records up to 15 seconds. Processing runs in a browser worker. The Next.js build includes the compiled `lib/notes/voice.wasm`, so running the site requires neither a Rust toolchain nor an audio service. The audio processor loads only when someone uses the sample or finishes recording.

## Recording

`lib/notes/record.js` requests a mono 48 kHz mic track with automatic gain, echo cancellation and noise suppression off. Browsers and devices can override these preferences. The audio details show the reported input rate and any of those effects the browser says it left on.

`public/assets/audio/notes-capture.js` writes 32-bit float PCM to a fixed-size buffer on the audio thread. It reports peak levels every 100 ms and sends no microphone signal to the speakers. If 48 kHz AudioWorklet capture is unavailable, MediaRecorder requests 192 kbps and the result is decoded at 48 kHz. Hardware resolution and bandwidth depend on the device and connection.

The mic stops before enhancement. A separate 16 kHz copy of the original feeds the existing local Moonshine Tiny recognizer. The speech model downloads on the first microphone run. The sample uses a synthesized voice, a prepared transcript and word timings. The summary still comes from `lib/notes/brief.mjs`. The page keeps the recording in memory until reset or navigation. Only an explicit WAV download saves a copy.

## Processing and comparison

1. The Rust processor measures integrated loudness and true peak with `ebur128`. It removes rumble with a 65 Hz high-pass filter.
2. The spread between quiet and loud 20 ms windows controls how much RNNoise output to blend in. The denoiser skips clean takes. Its one-frame delay is compensated before comparison.
3. A soft-knee 2∶1 compressor evens out speech, gentle downward expansion lowers room tone between phrases, and a limiter looks ahead 4 ms. The mono target is −19 LUFS. The −1.5 dBTP ceiling and 18 dB gain limit take priority.
4. The browser routes two synchronized channels through a 15 ms crossfade. **Match loudness** uses the file measurements and keeps at least 1 dB of headroom on the reference. WAV downloads use each version’s file level and encode 24-bit mono PCM at 48 kHz. This describes the export format, regardless of mic resolution.

**Simulate fan** mixes repeatable low-pass noise and a 50 Hz hum into the bundled lossless sample before processing. The displayed difference compares mean square energy from 3.0 to 3.4 seconds after applying the playback matching gains. The voice pauses there. This measurement applies only to that example.

## Build and verify

Run these commands from the repository root after changing `audio/src/lib.rs`.

```sh
rustup target add wasm32-unknown-unknown
cargo test --release --locked --manifest-path audio/Cargo.toml
cargo build --release --locked --target wasm32-unknown-unknown --manifest-path audio/Cargo.toml
install -m 644 audio/target/wasm32-unknown-unknown/release/notes_audio.wasm lib/notes/voice.wasm
node --test tests/audio.test.mjs
```

The Node tests exercise the shipped binary, the worklet, the WAV encoder and loudness matching. To cross-check the displayed readings, download each version and run the following command with the corresponding filename.

```sh
ffmpeg -hide_banner -i NotesBot-enhanced.wav -af ebur128=peak=true -f null -
```

The [third-party notices](../public/assets/audio/THIRD_PARTY_NOTICES.txt) accompany the bundled WebAssembly module.
