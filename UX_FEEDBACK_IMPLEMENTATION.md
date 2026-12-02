# UX feedback implementation notes

This branch implements the feature requests in the four-page *Professional Typing Engine — UX Feedback & Feature Specification*.

## Available practice modes
- Progressive: real-word drills constrained to the unlocked character set when matching words are available.
- Free practice: ordinary text with no progression gate.
- Book / Story: a small built-in collection of readable passages.
- Fun: short, light-hearted practice lines.
- Custom: pasted text or uploaded TXT / text-based PDF.

## Practice controls
- Optional countdown: 15 seconds, 30 seconds, 1 minute, 2 minutes or 5 minutes.
- Punctuation, numbers, capital letters and word limit controls.
- Progressive unlock speed (slow / normal / fast) and Unlock All Keys.
- Mechanical and original synth sound preferences.

## Feedback and Bangla support
- Incorrect graphemes are marked red in the text area; the corresponding visual keyboard key is marked red.
- Character error counts and rates are shown from locally stored practice statistics.
- Input uses grapheme segmentation and tracks IME composition to reduce false errors while composing Bangla text.
- The Bangla guide explains the Shift, hasanta and kar concepts and shows the app's current visual key map.

## Important limitations
- The visual Bangla keyboard is a Bijoy-style reference, not a guarantee that every OS keyboard/IME uses the same physical mapping. Users must select the matching input layout on their device.
- Text-based PDFs are supported through PDF.js loaded from a CDN. Scanned/image-only PDFs require OCR and are reported as unsupported rather than silently imported as empty text.
- The game mode described in the feedback PDF is explicitly future work; this branch does not claim to implement a racing or arcade game.
- The built-in story/fun content is a starter collection, not a full e-book library.
