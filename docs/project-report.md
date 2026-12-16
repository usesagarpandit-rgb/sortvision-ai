# SortVision AI · Academic Project Report

## 1. Title page

**Intelligent Waste Classification & Robotic Sorting**  
Student name: [Student name]  
Enrollment number: [Enrollment number]  
Program and department: [Program and department]  
Institution: [Institution]  
Supervisor: [Supervisor]  
Submission term: [Term and year]

## 2. Abstract

SortVision AI classifies single waste images and routes the predicted material to a destination in a virtual robotic sorting cell. The system applies transfer learning with MobileNetV3-Large on six categories derived from the RealWaste landfill dataset. A confidence threshold sends uncertain cases to manual review, and a human can update a route before sorting. A local web console and relational audit trail connect image input, prediction, animation, and operational analytics. Evaluation uses a grouped held-out test split and records macro and weighted F1, confusion matrices, and CPU inference time.

## 3. Introduction

Waste separation depends on identifying material under variable visual conditions. Image classification is one approach to forming a sorting recommendation from a single camera view. The project integrates that recommendation with a software simulation of what a sorting cell would do next.

## 4. Problem statement

Given an RGB image with a dominant waste item, assign one of six material labels, expose confidence in the decision, and simulate placement in a corresponding destination. Provide a review route for uncertainty and a persistent record of what happened.

## 5. Project objectives

Implement reproducible data preparation and transfer learning. Deploy model inference through a validated API. Visualize robotic sorting, allow route correction, and compute dashboards from recorded activities. Measure held-out accuracy and classwise performance.

## 6. Scope

The system accepts still JPEG, PNG and WebP images from uploads, webcam capture, or the local sample set. The arm, conveyor, scanner and bins are virtual. The working application is intended for a local laptop demonstration with one principal item in the frame.

## 7. Existing system

Manual sorting relies on operator inspection. Industrial sorting can use mechanical screening, optical signals and material-specific sensors. A single RGB classification pipeline provides an accessible academic comparison point with a smaller sensing scope.

## 8. Proposed system

The operator presents an image to the classifier. The model returns the three most likely trained labels. A threshold assigns a material bin or the manual review station. The operator may correct the route. The virtual arm executes a deterministic sequence and saves completion to SQLite.

## 9. Hardware requirements

A Windows 11 laptop with an ordinary multi-core CPU and several gigabytes of free disk can run the stack. Higher core count, more memory and optional CUDA hardware can shorten training. A webcam is optional.

## 10. Software requirements

Python, PyTorch, Torchvision, Pillow, OpenCV, Scikit-learn, FastAPI, SQLAlchemy, SQLite, Node.js, React, Vite and TypeScript. Matplotlib and Seaborn produce offline evaluation plots. Docker and Compose provide an alternate startup route.

## 11. System architecture

React communicates with FastAPI through HTTP. The API handles uploads, model inference, persistence and reporting. The virtual robot consumes a saved routing decision and writes a completion event. The separately executable ML pipeline generates the checkpoint and performance artifacts. Refer to the [architecture diagrams](architecture.md).

## 12. Dataset description

RealWaste supplies 4,752 landfill images across nine categories. Cardboard, Glass, Metal, Paper and Plastic map directly. Food Organics and Vegetation form Organic. Textile Trash and Miscellaneous Trash are excluded. The project records data and sample attribution in the [dataset guide](dataset.md).

## 13. Data preprocessing

Pillow decodes and orients images, then converts them to RGB. Preparation detects corrupt files and exact decoded-pixel duplicates. Perceptual difference hashes group likely duplicates before split assignment. ImageNet normalization and resizing are shared by inference and evaluation. Random crops, flips, rotation and color jitter apply during training.

## 14. Machine learning methodology

The model learns image-level material labels through supervised classification. Stratified grouped folds approximate a 71/14/14 training, validation and test division. Validation determines checkpoint selection. The held-out set measures the selected model.

## 15. Transfer learning

ImageNet weights provide a reusable image representation. Training starts by freezing feature layers and fitting the classifier on the waste data. Optional fine-tuning adapts the feature layers with a smaller learning rate.

## 16. Model architecture

MobileNetV3-Large uses efficient inverted residual blocks and depthwise convolutions. Its existing final layer is replaced by a six-logit output. Softmax converts the logits to relative scores over the trained classes.

## 17. Training process

Class-weighted cross-entropy helps account for imbalance. AdamW updates trainable parameters, a plateau scheduler reduces learning rate, and early stopping limits further training without a validation improvement. The checkpoint with the highest validation macro F1 is saved with run metadata.

## 18. Classification algorithm

Validate file size and format, decode and orient, normalize and resize, execute a forward pass, and extract the top probabilities. Compare the highest score with the configured threshold. Save the original result, the destination and the inference duration.

## 19. Virtual robotic sorting algorithm

The conveyor advances an item to the scanner. On classification the selected bin is indicated. The gripper approaches the item, closes, lifts it and places it in the bin. Completion is persisted once before the wrist returns home. Pause freezes progress and replay reuses the stored record.

## 20. Database design

The classifications table has one row per request UUID. The row stores filename, preview reference, timestamp, source, original label, confidence, top scores, destination, timing and model version. The review flag, optional correction, sorting status and completion time preserve the history of the decision.

## 21. User interface

The responsive console includes Dashboard, AI Classifier, Sorting Simulation, History, Analytics, Model Performance, About Project and Settings. The dashboard shows connected state and real operational statistics. The model page presents independently measured evaluation.

## 22. Testing

Pytest checks request validation, routing, model loading, database persistence, history, analytics, CSV and sorting idempotency. Vitest exercises the simulation timeline. Playwright tests desktop and mobile navigation and uses the trained checkpoint and local samples for the full workflow when available.

## 23. Experimental results

Checkpoint `realwaste-c9915eab18a8` classified 462 of 560 held-out images correctly (82.50% accuracy). Macro F1 was 0.8224 and weighted F1 was 0.8252. Mean single-image inference was 16.52 ms on the local CPU with four PyTorch threads. The 16.24 MiB checkpoint came from the first frozen-backbone epoch of a 128×128 CPU run. Three frozen epochs and one fine-tuning epoch were attempted. The [evaluation summary](../reports/evaluation_summary.md) and [metrics](../reports/metrics.json) identify the split, tested checkpoint, training run and validation threshold analysis.

## 24. Confusion matrix analysis

Rows represent true labels and columns represent model predictions. In the [measured confusion matrix](../reports/confusion_matrix.png), the largest off-diagonal error was Metal classified as Plastic (28 of 112 metal test images). Glass and Plastic were confused 11 times in each direction. Organic had the highest class F1 (0.963); Plastic had the lowest (0.738). The [row-normalized matrix](../reports/normalized_confusion_matrix.png) puts these errors in context for classes with different test counts.

## 25. Advantages

A compact model and local service make the pipeline practical for a student laptop. Human correction creates an auditable record and routes ambiguous examples. Replay allows the animation to be demonstrated without changing completed counts.

## 26. Limitations

A model trained on landfill images can be background-sensitive and may struggle under weak lighting or unusual framing. Mixed material, unseen classes, and multiple objects can violate the single-label assumption. Similar objects can escape perceptual hashing. Software simulation omits mechanics, reachability, force and hardware safety constraints.

## 27. Applications

The project supports teaching computer vision, transfer learning, evaluation, API integration, database design and software-based automation. Its logs can help students explore where human review is needed.

## 28. Future enhancements

Evaluate independent capture sites, add object detection, improve confidence calibration and test an explicit unknown dataset. Future simulation work can add three-dimensional geometry, collision constraints and a measured controller interface.

## 29. Conclusion

The project connects an actual image classification model to a traceable sorting decision and virtual robot sequence. Dataset and model reports make the experiment reproducible and help interpret operational confidence in relation to held-out accuracy.

## 30. References

1. Single, S., Iranmanesh, S., and Raad, R. (2023). [RealWaste dataset](https://doi.org/10.24432/C5SS4G).
2. Single, S., Iranmanesh, S., and Raad, R. (2023). [RealWaste study](https://doi.org/10.3390/info14120633).
3. Howard, A. et al. (2019). [Searching for MobileNetV3](https://arxiv.org/abs/1905.02244).
4. PyTorch contributors. [Torchvision models and pretrained weights](https://pytorch.org/vision/stable/models.html).
