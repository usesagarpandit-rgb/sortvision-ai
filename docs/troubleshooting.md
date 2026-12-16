# Troubleshooting

| Symptom | Check |
| --- | --- |
| Backend offline | Start Uvicorn from the repository root and check port 8000. The Vite proxy targets loopback. On Windows, the start script writes backend errors to `data/backend.stderr.log`. |
| Model unavailable | Check that `weights/model.pt` and `weights/model.json` are present and paired. Restart the backend and inspect logs. |
| No samples | Run dataset preparation and check the generated manifest and sample images. |
| No evaluation | Run `python -m ml.evaluate` with the matching manifest and checkpoint. |
| Slow CPU training | Reduce image size or run fewer frozen epochs with `--fine-tune-epochs 0`. Report changes with the results. |
| Camera permission denied | Use a localhost URL, check browser permission and Windows privacy settings, or use an upload. |
| Upload rejected | Use a still JPEG, PNG or WebP below 10 MB and 24 megapixels. |
| Interrupted sorting | Select the saved record in Sorting Simulation and run the cycle again. Existing completed records can be replayed. |
| Archive fails to open | Check that the official download completed. Move damaged archives aside before retrying. |
| Port occupied | Stop the other local service or update ports and Vite proxy together. |

The History page deletes the associated image previews and updates counts from the remaining records. To remove all local user data as a separate manual operation, stop the services and delete the project's `data` directory or manage the Docker data volume. Reports, samples, and trained weights are stored separately.
