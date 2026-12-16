# Implementation and verification

- [x] Build the grouped RealWaste preparation pipeline and generate local held-out samples.
- [x] Implement MobileNetV3-Large training, scoring, report generation and startup loading.
- [x] Connect FastAPI, SQLite, history, corrections, exports, analytics and sorting persistence.
- [x] Implement the React console and virtual robotic sorting sequence.
- [x] Run API contract tests, simulation unit tests, lint, TypeScript and production build.
- [x] Verify browser navigation, upload limits and the mobile layout.
- [x] Complete the CPU training run and held-out evaluation.
- [x] Verify model inference and sorting end to end with the trained checkpoint.
- [x] Add PowerShell and shell scripts, Docker files, CI and academic documentation.

## Dataset audit

The prepared run used seed 42 and yielded 2,798 training, 559 validation and 560 test images. The audit found seven near-duplicate groups containing conflicting labels and excluded their members. It found no corrupt images or exact duplicates in the six included label streams.

The checkpoint selected by validation macro F1 measured 82.50% accuracy, 0.8224 macro F1, and 0.8252 weighted F1 on the held-out split. See the [evaluation summary](../reports/evaluation_summary.md).

## Windows verification environment

Local verification used Python 3.14, Node.js 24, PyTorch CPU, and Chrome on Windows. Rollup's official WebAssembly build avoids the native module rejected by Windows application control during the initial run. The project uses the WebAssembly build in the npm lockfile.

| Check | Result |
| --- | --- |
| Pytest | 15 passed, including trained checkpoint loading and inference |
| Vitest | 3 passed |
| ESLint, TypeScript and Vite production build | Passed |
| Playwright on production preview | 2 passed, including upload, classify, pause and resume sorting, replay, persistent count and CSV |
| PowerShell and Compose syntax | Parsed |

The headless browser verified the UI, sample flow, and file upload. Physical webcam capture and Docker execution remain unverified.
