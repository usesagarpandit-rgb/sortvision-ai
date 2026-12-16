<img src="frontend/public/sortvision.svg" width="54" alt="SortVision AI logo" />

# SortVision AI

**Intelligent Waste Classification & Robotic Sorting**

![Python](https://img.shields.io/badge/Python-3.14-3776AB)
![PyTorch](https://img.shields.io/badge/PyTorch-MobileNetV3-EE4C2C)
![FastAPI](https://img.shields.io/badge/FastAPI-REST-009688)
![React](https://img.shields.io/badge/React-TypeScript-087EA4)
![License](https://img.shields.io/badge/License-MIT-2ea44f)

SortVision AI is a local academic project that identifies six waste materials in photos and demonstrates how a virtual sorting cell can route them. It connects a transfer-learned computer vision model to confidence-based review, a robotic pick-and-place simulation, persistent history, and operational analytics.

## Problem and objectives

Mixed waste streams call for material identification before separation. SortVision AI demonstrates the software workflow using one image at a time. It provides a confidence score, sends uncertain results to manual review, preserves user corrections, and records completed virtual sorting cycles.

- Classify still images from disk, webcam or held-out RealWaste samples.
- Evaluate a trained model on a grouped test set and inspect performance by material.
- Demonstrate conveyor scanning, robotic pickup and bin placement using actual classification decisions.
- Trace predictions, corrections and completed sorts through the dashboard and CSV export.

## Screenshots

![SortVision AI dashboard captured in Chrome](docs/screenshots/dashboard.png)

See the [application screenshots](docs/screenshots/README.md) for the virtual sorting cell and classification workflow.

## Run on Windows 11

Install Python 3.14 and Node.js 24. From the repository root in PowerShell, run:

```powershell
.\scripts\setup.ps1
.\scripts\start.ps1
```

Open [the dashboard](http://localhost:5173), [the API](http://localhost:8000/api/health) or [Swagger UI](http://localhost:8000/docs). If PowerShell restricts scripts, follow the [manual installation steps](docs/installation.md). The dashboard starts before training and displays model availability and actual empty states.

## Prepare, train, evaluate

Run these commands from the repository root. Dataset preparation downloads the official RealWaste archive, validates images, groups duplicates, writes the split manifest and generates labelled samples. Allow disk space for both archive and extracted images.

```powershell
.\.venv\Scripts\python.exe -m ml.prepare_dataset --download
.\.venv\Scripts\python.exe -m ml.train --device cpu
.\.venv\Scripts\python.exe -m ml.evaluate --device cpu
.\.venv\Scripts\python.exe -m ml.predict --image samples/images/cardboard.jpg
```

Training uses ImageNet-initialized MobileNetV3-Large at 160 pixels, with a frozen backbone phase and optional fine-tuning. Override epochs and batch size on the command line or edit [the default configuration](ml/configs/default.json). A shorter CPU run can use `--epochs 2 --fine-tune-epochs 0 --size 128`. Restart FastAPI after training to load the checkpoint. See [the model card](docs/model-card.md) and [weight verification instructions](weights/README.md).

| Project categories | Data source | Review behavior |
| --- | --- | --- |
| Cardboard, Glass, Metal, Paper, Plastic, Organic | [RealWaste](https://doi.org/10.24432/C5SS4G), UCI, CC BY 4.0 | A result below the configured threshold goes to manual review |

Food Organics and Vegetation form the Organic label. Textile Trash and Miscellaneous Trash are excluded. See the [dataset guide](docs/dataset.md) for attribution, group splitting, offline download and limitations.

## Evaluation

The CPU run attempted three frozen-backbone epochs and one fine-tuning epoch at 128×128. Validation macro F1 selected the first frozen-backbone epoch for checkpoint `realwaste-c9915eab18a8`.

| Held-out result | Measured value |
| --- | ---: |
| Test images | 560 |
| Accuracy | 82.50% |
| Macro F1 | 0.8224 |
| Weighted F1 | 0.8252 |
| Mean single-image CPU inference | 16.52 ms |
| Checkpoint size | 16.24 MiB |

At the 70% review cutoff, the model auto-routed 400 of 559 validation images (71.56%), with 91.75% accuracy among the auto-routed subset. See the [evaluation summary](reports/evaluation_summary.md), [per-class report](reports/classification_report.csv), and [full metrics](reports/metrics.json). Dashboard confidence is the mean model score over operational records. The held-out accuracy above comes from labelled test images.

To reproduce the reported configuration, prepare the dataset with seed 42 and use:

```powershell
.\.venv\Scripts\python.exe -m ml.train --device cpu --epochs 3 --fine-tune-epochs 1 --size 128 --batch-size 32 --threads 6
.\.venv\Scripts\python.exe -m ml.evaluate --device cpu --threads 4
```

## Architecture and workflow

```mermaid
flowchart LR
  I[Image input] --> F[FastAPI and Pillow]
  F --> M[MobileNetV3-Large]
  M --> G{Confidence threshold}
  G --> B[Material bin or manual review]
  B --> H[(SQLite history)]
  B --> S[React virtual sorting cell]
  S -->|Completed cycle| H
  H --> A[Dashboard, analytics and CSV]
```

```mermaid
flowchart LR
  R[Upload, webcam or sample] --> P[Validate and orient]
  P --> N[Resize and normalize]
  N --> T[Top-three predictions]
  T --> D[Route or review]
  D --> C[Optional correction]
  C --> V[Virtual pick-and-place]
```

| Layer | Technologies |
| --- | --- |
| Computer vision | PyTorch, Torchvision, OpenCV, Pillow, NumPy |
| Evaluation | Scikit-learn, Pandas, Matplotlib, Seaborn |
| Local service | FastAPI, Uvicorn, Pydantic, SQLAlchemy, SQLite |
| Dashboard | React, Vite, TypeScript, Tailwind CSS, Lucide, Recharts, Motion |
| Robotics | Deterministic SVG animation and persistent API transitions |
| Tooling | Pytest, Vitest, Playwright, Docker Compose, GitHub Actions |

## Use the console

1. Open **AI Classifier** and choose **Samples**, **Upload**, or **Webcam**. Classify a still image.
2. Inspect the best prediction, top-three scores, assigned bin, and guidance. Choose a correction if needed.
3. Select **Send to robot**, then **Start**. Try Pause, Resume, speed controls, and Replay.
4. Check item details in **History** and download a CSV. Compare the sorting count in **Dashboard** or **Analytics**.
5. Open **Model Performance** for the validation and held-out results.

See the [API reference](docs/api.md), [system architecture](docs/architecture.md), and [five-minute demo script](docs/demo-script.md).

## Repository

```text
backend/      FastAPI service, persistence, and API tests
frontend/     React pages, SVG simulation, unit and browser tests
ml/           Preparation, training, evaluation, and prediction
datasets/     Raw data and generated split manifests
weights/      Local checkpoint and metadata
samples/      Held-out image manifest and local samples
reports/      Generated evaluation artifacts
docs/         Project report, presentation, viva, screenshots, and guides
scripts/      PowerShell and shell setup and startup
.github/      Continuous integration
```

## Verification

```powershell
.\.venv\Scripts\python.exe -m pytest -q
cd frontend
npm.cmd run lint
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run e2e
```

Run Playwright with both local servers active and use a separate test data folder. The end-to-end trained-model scenario requires the checkpoint and generated samples. See the [verification record](docs/verification.md) and [troubleshooting guide](docs/troubleshooting.md).

## Limitations and future work

RealWaste was collected in one type of landfill environment. Lighting changes, mixed materials, multiple objects and unfamiliar items can reduce performance. Confidence can remain high on unseen inputs. The robot is a 2D virtual simulation. Local bin colors and guidance are demonstration defaults. Future work could assess cross-site datasets, calibrate confidence, add object detection, and evaluate a physics-based simulation.

## Publishing

The original project code is under the [MIT license](LICENSE). Dataset images are CC BY 4.0 and require attribution. Versioned checkpoints and metadata can be attached to a release with SHA-256 checksums once distribution terms have been reviewed.

Create an empty GitHub repository named `sortvision-ai` in the account you choose. From the project folder, stage and review files, then commit and push when ready.

```powershell
git init
git add .
git diff --cached --stat
git commit -m "Build SortVision AI waste sorting console"
git branch -M main
git remote add origin https://github.com/YOUR-ACCOUNT/sortvision-ai.git
git push -u origin main
```

**Description** · FastAPI and React waste classification dashboard with MobileNetV3 transfer learning, confidence-based review, and virtual robotic sorting.

**Topics** · `computer-vision`, `waste-classification`, `transfer-learning`, `pytorch`, `mobilenetv3`, `fastapi`, `react`, `robotics-simulation`, `sqlite`

## References

- Single, S., Iranmanesh, S., and Raad, R. (2023). [RealWaste dataset](https://doi.org/10.24432/C5SS4G).
- Single, S., Iranmanesh, S., and Raad, R. (2023). [RealWaste study](https://doi.org/10.3390/info14120633).
- Howard et al. (2019). [Searching for MobileNetV3](https://arxiv.org/abs/1905.02244).
- PyTorch. [Torchvision models and pretrained weights](https://pytorch.org/vision/stable/models.html).
