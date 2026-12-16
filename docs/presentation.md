# Presentation outline

| Slide | On screen | Speaker notes | Suggested visual |
| --- | --- | --- | --- |
| 1. SortVision AI | Project title, student, institution | Introduce the end-to-end academic demonstration. | Project mark and actual dashboard capture |
| 2. Problem | Visual material identification and uncertain input | Describe the decision to be made for each image. | Six-material grid |
| 3. Objectives | Classify, review, simulate, log, evaluate | Name the deliverables and single-image scope. | Workflow diagram |
| 4. System architecture | Browser, FastAPI, model, SQLite | Trace a prediction request and sorting completion. | Architecture diagram |
| 5. RealWaste | Nine source categories, six outputs | Explain how Organic combines Food Organics and Vegetation. | Actual split distribution |
| 6. Data preparation | Integrity checks, group split and transforms | Describe leakage control and unresolved capture identities. | Dataset pipeline |
| 7. Model | ImageNet MobileNetV3-Large | Explain frozen features and optional fine-tuning. | Backbone and head schematic |
| 8. Training | Cross-entropy, AdamW, early stopping | Explain validation macro F1 and checkpoint selection. | Actual training curves |
| 9. Prediction and review | Top three, cutoff and correction | Explain score interpretation and review assignment. | Classifier screenshot |
| 10. Sorting simulation | Conveyor, scanner, arm and bins | Trace pickup, release, and replay accounting. | Live simulation |
| 11. Persistence | SQLite, original label, correction and completion | Show how one cycle contributes to counts. | History and API schema |
| 12. Evaluation | Accuracy, per-class F1, confusion | Use the current checkpoint's measured report. | Actual normalized matrix |
| 13. Limitations | Unseen items, lighting, mixed material | Discuss real deployment requirements and the scope of virtual motion. | Real held-out errors |
| 14. Live demo and questions | Classify, sort, verify, export | Follow the five-minute click sequence. | Running application |
