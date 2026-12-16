# Five-minute professor demonstration

## Before presenting

Start the backend and frontend. Verify that the status menu reports an available model, that **AI Classifier → Samples** displays the held-out images, and that the Model Performance page has loaded the evaluation report. Keep Swagger UI open in a separate tab if API questions are likely. Choose a sample that is visible and easy to interpret.

| Time | Click or show | Explain |
| --- | --- | --- |
| 0:00–0:35 | Open **Dashboard**. Point to system status and bin counts. | The counts come from SQLite records, and the robotic cell runs in software. |
| 0:35–1:25 | Click **Classify item → Samples**, choose a labelled image and click **Classify**. | The model processes image pixels and returns top-three probabilities. Name the original label, top score, destination, and measured inference time. |
| 1:25–1:55 | Explain the threshold. If the sample is uncertain, select a verified correction or keep the review route. | The threshold controls review coverage. Score and correctness are independent measurements. |
| 1:55–2:55 | Click **Send to robot → Start**. Pause during scanning, resume, and point to the destination and count. | Trace conveyor movement, scan, pickup, movement, release and return. Select **Replay** and show the count stays the same. |
| 2:55–3:45 | Open **History**, open the matching filename, then select **Export CSV**. | Show the timestamp, model version, original score, optional correction and sorting completion. |
| 3:45–4:40 | Open **Model Performance** and show the held-out confusion matrix. | Identify a measured error and an experiment limitation. Explain how grouping was used to reduce leakage. |
| 4:40–5:00 | Open **Analytics** and select **Today**. | Connect stored records to the charts and leave the interface ready for questions. |

If the checkpoint is unavailable on presentation day, demonstrate setup status, the available UI, and the code for the inference and animation. State why the trained workflow cannot run on that machine.
