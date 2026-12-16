# System architecture

```mermaid
flowchart LR
    V[React console] -->|HTTP /api| F[FastAPI]
    F --> D[(SQLite)]
    F --> U[Local image storage]
    F --> M[MobileNetV3-Large]
    R[RealWaste release] --> P[Grouped dataset preparation]
    P --> T[Transfer learning]
    T -->|Checksum + metadata| M
    T --> E[Held-out evaluation]
    E -->|JSON and plots| F
    V --> S[SVG robotic cell]
    S -->|Start and complete| F
```

```mermaid
flowchart TD
    A[Upload, camera or sample] --> B[Decode, validate, orient and normalize]
    B --> C[Model inference and top three scores]
    C --> D{Confidence above cutoff?}
    D -->|Yes| E[Material bin]
    D -->|Below cutoff| F[Manual review]
    E --> G[Save original prediction and route]
    F --> G
    G --> H[Optional user correction before start]
    H --> I[Conveyor and virtual robotic cycle]
    I --> J[Persist completion]
    J --> K[History, bins, analytics and CSV]
```

The virtual machine runs opening, scanning, classified, picking, transfer, release and return phases using a monotonic animation clock. Pausing freezes its clock. Tab throttling caps elapsed time per frame. The start request refreshes the route from the database. The release phase calls the completion endpoint and waits for the write before returning. Replaying a completed record bypasses a second completion write.

A UUID idempotency key protects classification retries. The SQLite primary key arbitrates competing requests. Uploaded images are decoded and re-encoded into RGB JPEG previews, with original filenames stored as metadata. The service keeps review decisions, model predictions, and later corrections in separate columns.
