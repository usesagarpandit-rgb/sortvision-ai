# API reference

The local service uses port 8000. Open [Swagger UI](http://localhost:8000/docs) for schemas and interactive requests. The dashboard proxies `/api` from port 5173.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Connectivity |
| GET | `/api/model/status` | Checkpoint availability, version and threshold |
| GET | `/api/model/metrics` | Held-out report or pending state |
| GET | `/api/model/reports/{name}` | Whitelisted evaluation plots |
| GET | `/api/categories` | Category and bin configuration |
| POST | `/api/classify` | Multipart `file`, optional `source` and UUID `request_id` |
| POST | `/api/classify/batch` | One to five multipart `files`; optional matching `request_ids` |
| GET | `/api/history` | Paginated and filtered classifications |
| GET | `/api/history/{id}` | Record detail |
| GET | `/api/history/{id}/image` | Stored JPEG preview |
| PATCH | `/api/history/{id}/correction` | Set `{"category":"organic"}` before sorting |
| DELETE | `/api/history/{id}` | Delete record and preview |
| DELETE | `/api/history` | Delete all with `{"confirm":true}` |
| POST | `/api/sorting/{id}/start` | Persist sorting state |
| POST | `/api/sorting/{id}/complete` | Persist one completion per record |
| GET | `/api/analytics` | Actual classification and sorting aggregates |
| GET | `/api/bins` | Bin definitions with completed counts |
| GET | `/api/export/csv` | Filterable classification CSV |
| GET | `/api/samples` | Generated held-out sample image list |
| GET | `/api/samples/{id}/image` | Sample image |

History and CSV accept `search`, `category`, `status`, `start`, `end`, `min_confidence` and `max_confidence`; history additionally accepts `page` and `limit`. Dates are inclusive UTC calendar dates. Confidence filters are fractions from 0 to 1. Analytics supports date filters. Batches return HTTP 207 with per-file outcomes.

Invalid images return 422, unsupported formats 415, large uploads 413, conflicting mutations 409 and unavailable inference 503. A retry with the same UUID and same payload returns the saved result. The API is for localhost or a trusted single-user environment. Authentication and authorization are required before exposing it to other users.
