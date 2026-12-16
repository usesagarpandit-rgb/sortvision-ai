# Methodology

1. Inspect the dataset's native labels and group repeated content before splitting.
2. Apply EXIF orientation, resize to the model's input dimensions, and normalize with ImageNet channel means and standard deviations. Apply random crop, flip, rotation and color jitter to training images.
3. Initialize MobileNetV3-Large from Torchvision's ImageNet weights. Replace the final layer with six logits and train the classifier with frozen backbone batch statistics.
4. Use inverse-frequency class weights in cross-entropy, AdamW, validation-based learning-rate reduction and early stopping. Optionally fine-tune the backbone from the best frozen checkpoint at a lower learning rate.
5. Select the best checkpoint by validation macro F1. Save the class order, preprocessing, sample counts, random seed, run history, and checkpoint and split SHA-256 hashes.
6. Score the held-out set once per chosen run. Compare overall and class-level performance and inspect the confusion matrix. Review validation coverage versus routed accuracy at thresholds from 0.50 to 0.90.
7. Deploy the chosen checkpoint and metadata together. Restart the backend to load a new model.

The operational threshold starts at 0.70. In the validation table, coverage is the fraction routed automatically and routed accuracy is the fraction correct within the automatically routed subset. Test classification metrics evaluate all test predictions before review routing. Preprocessing and inference time include softmax and top-three extraction, excluding image decoding and database writes.
