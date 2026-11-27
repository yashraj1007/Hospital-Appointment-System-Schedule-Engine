# MediCare Hospital API — Local `.dat` File Backend

No database server. All data is stored in plain-text **`.dat` files** (JSON Lines, one record per line) in `server/data/`, and survives restarts.

## Run
```bash
cd server
npm install
npm run dev        # http://localhost:4000
```
Frontend (project root): `npm install && npm run dev`

## Demo accounts (password `password123`)
Admin `admin` · Patient `patient` · Doctor `dr.rahul`

## Files in `server/data/`
| File | Contents |
|---|---|
| `patients.dat`, `doctor-users.dat`, `admins.dat` | accounts (scrypt password hashes only) |
| `doctors.dat` | doctor directory |
| `appointments.dat`, `notifications.dat`, `departments.dat` | app data |
| `activity-log.dat` | permanent append-only log of every create / update / delete / login / logout / server start-stop (created on first run) |
| `sessions.dat` | logged-in sessions (token hashes) so users stay logged in after a restart |
| `backups/<timestamp>/` | automatic copy of all files made each time the server starts (last 20 kept) |

## How permanence works
- Every change is written to disk immediately using atomic writes (temp file, fsync, rename), so a crash or power cut cannot leave a half-written file.
- `activity-log.dat` is never rewritten, only appended. Each line records `seq`, time, who (`role:id`), action, entity, entity id and the changed fields (passwords are redacted).
- Each log line contains a SHA-256 hash of the previous line (a hash chain), so editing or deleting an old line is detected:
  - `GET /api/admin/audit-log?limit=200&offset=0` - read the log (admin)
  - `GET /api/admin/audit-log/verify` - `{ valid, total }` or `{ valid:false, brokenAtSeq }`
  - `GET /api/health` also reports log integrity.
- A corrupt line in any `.dat` file no longer crashes the server; it is moved to `<file>.corrupt-<time>.txt` for recovery.

## Settings
`PORT` (default 4000) and `DATA_DIR` (default `server/data`) environment variables.

## Notes
- Back up the whole `server/data/` folder: it is your database.
- Run only one copy of the server against the same data folder.
- For production use, move to a real database (MySQL/PostgreSQL); the API contract stays the same.
