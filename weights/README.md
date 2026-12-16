# Model files

Train with `python -m ml.train`. The default output is `model.pt` plus `model.json`. Keep the two files together. Windows verification uses `Get-FileHash .\weights\model.pt -Algorithm SHA256` and compares its output with `sha256` in the metadata. The application verifies that checksum on load. Git ignores model checkpoints and metadata. For a GitHub release, attach the weights, corresponding metadata, and attribution after confirming distribution terms.
