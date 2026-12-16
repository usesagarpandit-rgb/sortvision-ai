# Installation

## Windows 11

Install Python 3.14 and Node.js 24, then open PowerShell in the repository.

```powershell
.\scripts\setup.ps1
.\scripts\start.ps1
```

If PowerShell blocks scripts, run the commands directly. Terminal A installs dependencies and launches FastAPI.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install torch==2.14.0 torchvision==0.29.0 --index-url https://download.pytorch.org/whl/cpu
.\.venv\Scripts\python.exe -m pip install -r backend/requirements.txt -r backend/requirements-test.txt
.\.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000
```

In terminal B, start Vite.

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Open [SortVision AI](http://localhost:5173), [health](http://localhost:8000/api/health), or [Swagger UI](http://localhost:8000/docs). Run ML commands from the repository root. The startup process opens the database automatically. Keep the backend bound to loopback for single-user operation.

## Linux, macOS and containers

Use `sh scripts/setup.sh` and `sh scripts/start.sh` on Linux. On macOS, install the matching Torch and Torchvision from PyPI rather than the Linux/Windows CPU wheel index. Docker users can run `docker compose up --build` with existing local weights, reports, and samples mounted read-only. The named volume stores the database and uploads.

For an optional NVIDIA CUDA installation, install a matching Torch/Torchvision CUDA build using the [PyTorch selector](https://pytorch.org/get-started/locally/), train with `--device cuda`, and set `SORTVISION_DEVICE=cuda` for inference. The normal installation uses CPU.
