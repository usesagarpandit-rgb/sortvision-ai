# Model card

| Field | Value |
| --- | --- |
| Architecture | Torchvision MobileNetV3-Large |
| Input | Single RGB image resized to the recorded square input size |
| Output | Six softmax scores in recorded class order |
| Training data | Six-class mapping of RealWaste |
| Initial review cutoff | 0.70 |
| Default device | CPU |
| Intended use | Local academic waste classification and virtual sorting |
| Evaluation artifacts | [Reports directory](../reports/README.md) |

The generated `weights/model.json` identifies the deployed checkpoint. It includes the best validation epoch, training history and hashes. The evaluation summary in `reports/evaluation_summary.md` reports measured performance whenever evaluation has been run.

The classifier is sensitive to lighting, clutter, framing and capture environment. Model confidence can remain high on unseen materials. Mixed materials and multiple objects can require human inspection. The implementation simulates routing and offers generic disposal guidance. Local regulations determine actual disposal requirements. The model is unsuitable as the sole control input for a real sorting machine.

RealWaste is licensed CC BY 4.0. Torchvision source is licensed under BSD-3-Clause, while pretrained weights and ImageNet data have their own upstream usage considerations. Review the [Torchvision model documentation](https://pytorch.org/vision/stable/models.html) and [ImageNet terms](https://image-net.org/download.php) before redistribution.
