# Appointment Scheduler — Backend

A NestJS + TypeORM service implementing the **Next Available Day** appointment booking feature.

## Stack

- **NestJS 11** (TypeScript)
- **TypeORM** with **SQLite** (default, zero-setup) or **PostgreSQL** (production)
- **class-validator / class-transformer** for DTO validation
- **Jest** for unit tests

## Quick start

```bash
cd backend
cp .env.example .env
npm install
npm run start:dev
```

The API is served at `http://localhost:3000/api`.

By default the database is a local SQLite file at `./data/app.sqlite` — no
external services required. To use Postgres, set `DB_TYPE=postgres` and the
`PG_*` variables in `.env`.

## Tests

```bash
npm test           # unit tests
npm run test:cov   # with coverage
```

Core algorithm coverage lives in:

- `src/utils/date.util.spec.ts`
- `src/utils/slot.util.spec.ts`
- `src/modules/appointments/availability.service.spec.ts` (next-available-day logic)

## Domain model

### Doctor
| Field | Notes |
|---|---|
| `name` | required |
| `specialization` | optional |
| `availableDays` | array of weekday numbers, `0`=Sun … `6`=Sat (e.g. `[1,2,3,4,5,6]` for Mon-Sat) |
| `startTime` / `endTime` | `HH:mm`, 24-hour |
| `slotDurationMinutes` | e.g. `15` → 32 slots between 09:00–17:00 |
| `active` | soft on/off switch |

### Appointment
| Field | Notes |
|---|---|
| `doctorId` | UUID |
| `patientPhone` | mandatory unique-ish identifier (7–15 digits, optional `+`) |
| `patientName`, `reason` | optional |
| `appointmentDate` | `YYYY-MM-DD` |
| `slotTime` | `HH:mm` (start of slot) |
| `status` | `BOOKED` \| `CANCELLED` |

A composite **unique constraint** on `(doctorId, appointmentDate, slotTime)`
prevents double-booking even under concurrent requests; the booking service
catches the unique-violation and returns HTTP `409 Conflict`.

## REST API

All responses are wrapped:

```json
{ "success": true, "data": <payload>, "timestamp": "..." }
```

### Doctors

| Method | Path | Body / Query | Description |
|---|---|---|---|
| `POST` | `/api/doctors` | `CreateDoctorDto` | Create doctor |
| `GET`  | `/api/doctors` | — | List doctors |
| `GET`  | `/api/doctors/:id` | — | Get one |
| `PATCH`| `/api/doctors/:id` | `UpdateDoctorDto` | Update |
| `DELETE`| `/api/doctors/:id` | — | Delete |

Example create:

```json
POST /api/doctors
{
  "name": "Dr. Aditi Rao",
  "specialization": "General Physician",
  "availableDays": [1, 2, 3, 4, 5, 6],
  "startTime": "09:00",
  "endTime": "17:00",
  "slotDurationMinutes": 15
}
```

### Availability (Next Available Day)

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/doctors/:id/availability?date=YYYY-MM-DD&maxLookaheadDays=30` | Day view + next available day |
| `GET` | `/api/doctors/:id/next-available?date=...&maxLookaheadDays=...` | Just the next available day |

Sample response when **today is full**:

```json
{
  "success": true,
  "data": {
    "requested": {
      "date": "2026-05-04",
      "weekday": 1,
      "isWorkingDay": true,
      "totalSlots": 32,
      "bookedSlots": 32,
      "availableSlots": []
    },
    "next": {
      "doctorId": "…",
      "searchedFrom": "2026-05-04",
      "maxLookaheadDays": 30,
      "found": true,
      "nextAvailableDay": {
        "date": "2026-05-05",
        "weekday": 2,
        "isWorkingDay": true,
        "totalSlots": 32,
        "bookedSlots": 0,
        "availableSlots": ["09:00", "09:15", "…"]
      },
      "message": "No appointments available today. Next available appointment is on 2026-05-05."
    }
  }
}
```

When no day is found within the horizon:

```json
{
  "found": false,
  "nextAvailableDay": null,
  "message": "No appointments available in the next 30 days. Please contact the clinic."
}
```

### Booking

| Method | Path | Body | Description |
|---|---|---|---|
| `POST` | `/api/appointments` | `CreateAppointmentDto` | Book a slot |
| `GET` | `/api/appointments?phone=…` | — | List a patient's appointments |
| `GET` | `/api/doctors/:id/appointments?date=YYYY-MM-DD` | — | List a doctor's appointments |
| `PATCH` | `/api/appointments/:id/cancel` | — | Cancel an appointment |

Booking failure modes:

- `400` invalid date/time, doctor inactive on that weekday, or past date
- `404` doctor not found
- `409` slot already booked (validated against current state **and** enforced by DB unique constraint for race conditions)

## Algorithm — Next Available Day

```
function findNextAvailableDay(doctor, fromDate, horizon):
    for offset in 0..horizon-1:
        date = fromDate + offset days
        if doctor.active and weekday(date) ∈ doctor.availableDays:
            booked = appointments where (doctor, date, status=BOOKED)
            free   = generateSlots(doctor) − booked
            if free is not empty:
                return { date, free }
    return not-found
```

- Weekday filter handles per-doctor weekly off and configurable working days.
- Edge cases: multiple consecutive full days, complete absence in horizon,
  date in the past, slot snipe between availability check and booking.

## Project layout

```
backend/
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── common/
│   │   ├── filters/http-exception.filter.ts
│   │   └── interceptors/transform.interceptor.ts
│   ├── modules/
│   │   ├── doctors/             # CRUD for doctor configuration
│   │   └── appointments/        # availability + booking
│   └── utils/                   # date + slot helpers (pure, fully unit-tested)
├── package.json
├── tsconfig.json
└── README.md
```
