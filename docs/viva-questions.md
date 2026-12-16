# Viva questions and answers

1. **What does the project do?** It predicts one material class from an image and drives a virtual robotic sorting sequence using the resulting destination.
2. **Why use Python?** Its ML, image processing and web libraries provide a shared environment for model development and serving.
3. **What does a virtual environment isolate?** It stores project dependencies separately from Python packages used by other projects.
4. **What is supervised learning?** The model learns from examples paired with known targets.
5. **What is an epoch?** One pass over the training set.
6. **What is a batch?** A subset of images that are processed together for a gradient update.
7. **What is a tensor?** A multidimensional numerical array used to represent images, activations and parameters.
8. **What is a CNN?** A network that applies learned spatial filters to images or other grid-like inputs.
9. **What is a convolution kernel?** A small trainable matrix applied over spatial neighborhoods to detect useful patterns.
10. **Why MobileNetV3-Large?** It offers efficient depthwise operations and a pretrained representation suitable for CPU inference.
11. **What is depthwise convolution?** It applies spatial filters separately to each input channel.
12. **What is transfer learning?** It adapts parameters learned on a source task to a new task.
13. **Why freeze the backbone first?** It reduces trainable parameters and allows the new classifier to adapt to the target classes.
14. **What does fine-tuning do?** It updates pretrained feature layers using the target dataset, usually at a smaller learning rate.
15. **Why correct EXIF orientation?** A camera can store rotation as metadata while leaving raw pixel order unchanged.
16. **Why convert to RGB?** It guarantees the three-channel representation expected by the pretrained network.
17. **Why normalize images?** It matches the channel statistics used by the model's pretraining procedure.
18. **Why apply augmentation only to training?** Evaluation uses a fixed transform to keep comparisons reproducible and reflect the original examples.
19. **What is data leakage?** Information from evaluation data influences training or model selection in a way that inflates reported performance.
20. **How are duplicates handled?** Exact decoded duplicates are removed. Similar difference hashes and known capture memberships keep related images within one group.
21. **Why have separate validation and test sets?** Validation supports model selection. Test estimates the selected model's performance on unseen labelled examples.
22. **Which dataset classes are merged?** Food Organics and Vegetation form Organic.
23. **Why retain label order?** Model output index to class mappings must match training and inference.
24. **What does cross-entropy measure?** It penalizes probability assigned away from the ground-truth class.
25. **Why use class weights?** They give underrepresented labels greater influence on the training loss.
26. **What is AdamW?** An optimizer using adaptive moments and decoupled weight decay.
27. **What is early stopping?** Training ends after validation improvement stalls for a configured number of epochs.
28. **What is a checkpoint?** Serialized model parameters paired with metadata needed to restore and interpret the model.
29. **What does softmax do?** It maps logits to nonnegative class probabilities that sum to one.
30. **Is softmax confidence a measured accuracy?** Confidence is a score for a prediction. Accuracy is the proportion correct over labelled examples.
31. **How does Unknown work?** A result below the cutoff is assigned to the manual review area while the best trained-class prediction is retained.
32. **Can unseen objects get high confidence?** Yes. Softmax compares the available logits for every input, including unfamiliar ones.
33. **What is precision?** For a class, the fraction of predictions of that class that are correct.
34. **What is recall?** For a class, the fraction of true examples of that class that are retrieved.
35. **What is F1?** The harmonic mean of precision and recall.
36. **How do macro and weighted F1 differ?** Macro F1 weights all classes equally. Weighted F1 weights classes by test support.
37. **How is a normalized confusion matrix read?** A row shows the proportion of one true class assigned to each predicted class.
38. **Why FastAPI?** It integrates request validation, response schemas and auto-generated OpenAPI documentation.
39. **Why load the model at startup?** A warmed, reusable model avoids loading a checkpoint on every upload.
40. **Why SQLite?** It provides transactional persistence in a local file with minimal setup.
41. **What is idempotency in this application?** Retrying the same upload UUID and image returns the original record. Repeated sorting completion returns the original completion.
42. **Why save corrections separately?** The original prediction remains available for audit and analysis.
43. **Why use a simulation state machine?** Ordered phases make the animated cell predictable and testable, including pause and replay behavior.
44. **When does the bin count change?** Completion is saved after release, and counts aggregate completed records by destination.
45. **How does classification differ from detection?** Classification labels an image. Detection predicts locations and labels for individual objects.
46. **What are the deployment limits?** The dataset has one capture domain, review is a score threshold, and the software arm does not model physical constraints.
47. **Why calculate inference latency on the target device?** Model runtime depends on processor, threading, image size and arithmetic backend.
48. **Why escape CSV filenames?** Spreadsheet tools can interpret strings starting with formula characters as executable formulas.
