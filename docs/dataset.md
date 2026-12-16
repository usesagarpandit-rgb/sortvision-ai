# Dataset

[RealWaste](https://archive.ics.uci.edu/dataset/908/realwaste) contains 4,752 landfill images across nine source labels. Sam Single, Saeid Iranmanesh, and Raad Raad released it through UCI in 2023 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Cite [DOI 10.24432/C5SS4G](https://doi.org/10.24432/C5SS4G) when sharing derived samples or results.

| Source label | Project label | Published count |
| --- | --- | ---: |
| Cardboard | Cardboard | 461 |
| Glass | Glass | 420 |
| Metal | Metal | 790 |
| Paper | Paper | 500 |
| Plastic | Plastic | 921 |
| Food Organics | Organic | 411 |
| Vegetation | Organic | 436 |
| Miscellaneous Trash | Excluded | 495 |
| Textile Trash | Excluded | 318 |

The UCI download is about 657 MiB. Allow approximately 1.5 GB for archive and extraction together. It organizes images by source category and leaves split assignment to the experiment. The six-category mapping preserves 3,939 source images before integrity checks. The app's Unknown state comes from thresholding and is outside the model's six output classes.

```powershell
.\.venv\Scripts\python.exe -m ml.prepare_dataset --download
```

For offline prep, extract the [official archive](https://archive.ics.uci.edu/static/public/908/realwaste.zip) under `datasets/raw` and run the same command without `--download`. The script scans nested folders by label. Corrupt files are listed in `datasets/prepared/audit.json`. The pipeline removes exact decoded-pixel duplicates and groups near-duplicates using a 64-bit OpenCV difference hash. Candidates within three Hamming bits share a group. Groups with conflicting labels are excluded. A deterministic seven-fold stratified group assignment reserves one fold each for validation and test, giving approximately 71/14/14 percent.

Use `--groups path/to/groups.csv` with `path,group` columns to link known capture sessions or repeated objects. The UCI release lacks original-object identifiers. Hashes can miss crops, angles and lighting changes, so residual overlap between views remains possible. The grouped holdout is a project split from the downloaded distribution. Report your seed, class counts, manifest hash, and screening decisions with each experiment.

Six unchanged, labelled test images are copied to `samples/images`. The generated `samples/manifest.csv` credits UCI and records the source paths. Keep the manifest and attribution when sharing those images. Git ignores the raw archive, extracted dataset and split audit.
