# INCIDRA

Incident Response and Resolution Platform built using the MERN stack.

## Setup Instructions

1. Install server dependencies:

   ```bash
   cd server
   npm install
   ```

2. Configure environment variables by copying `server/.env.example` to `server/.env` and updating the values:

   ```bash
   cp server/.env.example server/.env
   ```

3. Start the server:

   ```bash
   cd server
   npm run dev
   ```

   For production:

   ```bash
   cd server
   npm start
   ```

4. Run the test suite:

   ```bash
   cd server
   npm test
   ```

## Environment Variables

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | HTTP port for the Express server | `5000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://localhost:27017/incidra` |
| `JWT_SECRET` | Secret key used to sign and verify JWT access tokens (required) | `replace-with-a-long-random-secret` |
| `JWT_EXPIRES_IN` | JWT access token lifetime (optional, defaults to `1h`) | `1h` |

## Authentication Endpoints

Base path: `/api/auth`

### 1. Register User

`POST /api/auth/register`

Creates a new user account with the `engineer` role. Public registration rejects attempts to assign `admin` or any non-`engineer` role (`403 Forbidden`).

- **Validation rules:**
  - `name`: 2 to 80 characters
  - `email`: valid email address (normalized to lowercase)
  - `password`: 8 to 72 characters, containing at least one uppercase letter, one lowercase letter, one digit, and one special character

- **Request:**

  ```json
  {
    "name": "Alice Engineer",
    "email": "alice@incidra.io",
    "password": "StrongPassword1!"
  }
  ```

- **Success Response (`201 Created`):**

  ```json
  {
    "success": true,
    "message": "User registered successfully",
    "data": {
      "user": {
        "_id": "676800000000000000000001",
        "name": "Alice Engineer",
        "email": "alice@incidra.io",
        "role": "engineer",
        "isActive": true,
        "lastLoginAt": null,
        "createdAt": "2026-12-22T16:00:00.000Z",
        "updatedAt": "2026-12-22T16:00:00.000Z"
      },
      "token": "<jwt-access-token>"
    }
  }
  ```

- **Error Responses:** `400 Bad Request` (validation failure), `403 Forbidden` (attempting to assign elevated role), `409 Conflict` (duplicate email).

### 2. Login

`POST /api/auth/login`

Authenticates an active user and returns a signed JWT access token. Protected by login rate limiting (10 requests per 15-minute window per IP).

- **Request:**

  ```json
  {
    "email": "alice@incidra.io",
    "password": "StrongPassword1!"
  }
  ```

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "message": "Login successful",
    "data": {
      "user": {
        "_id": "676800000000000000000001",
        "name": "Alice Engineer",
        "email": "alice@incidra.io",
        "role": "engineer",
        "isActive": true,
        "lastLoginAt": "2026-12-22T16:05:00.000Z",
        "createdAt": "2026-12-22T16:00:00.000Z",
        "updatedAt": "2026-12-22T16:05:00.000Z"
      },
      "token": "<jwt-access-token>"
    }
  }
  ```

- **Error Responses:** `400 Bad Request`, `401 Unauthorized` (invalid credentials), `403 Forbidden` (deactivated account), `429 Too Many Requests` (rate limit exceeded).

### 3. Get Current User Profile

`GET /api/auth/me`

Returns the authenticated user's profile. Requires `Authorization: Bearer <token>` and an active `admin` or `engineer` account.

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "data": {
      "user": {
        "_id": "676800000000000000000001",
        "name": "Alice Engineer",
        "email": "alice@incidra.io",
        "role": "engineer",
        "isActive": true,
        "lastLoginAt": "2026-12-22T16:05:00.000Z"
      }
    }
  }
  ```

- **Error Responses:** `401 Unauthorized` (missing, invalid, expired, or revoked token), `403 Forbidden` (deactivated account or insufficient role).

### 4. Logout

`POST /api/auth/logout`

Revokes the caller's current JWT access token so it can no longer be used for authenticated requests. Requires `Authorization: Bearer <token>`.

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "message": "Logged out successfully"
  }
  ```

## Service Management Endpoints

Base path: `/api/services`

All endpoints require a valid `Authorization: Bearer <token>` header.

- **Roles:**
  - `admin` and `engineer`: can list and view services (`GET /api/services`, `GET /api/services/:id`)
  - `admin` only: can create, update, and delete services (`POST`, `PATCH`/`PUT`, `DELETE`)

### 1. Create Service

`POST /api/services` (Admin only)

- **Fields & Validation:**
  - `name`: required, 2 to 100 characters, unique (case-insensitive)
  - `description`: optional, up to 500 characters
  - `owner`: optional MongoDB `ObjectId` referencing an active user (defaults to the authenticated admin if omitted)
  - `status`: optional (`active`, `degraded`, `maintenance`, `inactive`; defaults to `active`)

- **Request:**

  ```json
  {
    "name": "Payment Gateway",
    "description": "Processes checkout transactions",
    "owner": "676800000000000000000001",
    "status": "active"
  }
  ```

- **Success Response (`201 Created`):**

  ```json
  {
    "success": true,
    "message": "Service created successfully",
    "data": {
      "service": {
        "_id": "676810000000000000000001",
        "name": "Payment Gateway",
        "description": "Processes checkout transactions",
        "owner": {
          "_id": "676800000000000000000001",
          "name": "Alice Engineer",
          "email": "alice@incidra.io",
          "role": "engineer"
        },
        "status": "active",
        "createdAt": "2026-12-22T16:30:00.000Z",
        "updatedAt": "2026-12-22T16:30:00.000Z"
      }
    }
  }
  ```

- **Error Responses:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found` (owner not found), `409 Conflict` (duplicate service name).

### 2. List Services

`GET /api/services` (Admin & Engineer)

Supports pagination, filtering, and search via query parameters:

- `page` (positive integer, default `1`)
- `limit` (integer `1`–`100`, default `10`)
- `status` (`active`, `degraded`, `maintenance`, `inactive`)
- `owner` (valid user `ObjectId`)
- `search` (case-insensitive match against `name` and `description`)

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "data": {
      "services": [
        {
          "_id": "676810000000000000000001",
          "name": "Payment Gateway",
          "description": "Processes checkout transactions",
          "owner": {
            "_id": "676800000000000000000001",
            "name": "Alice Engineer",
            "email": "alice@incidra.io",
            "role": "engineer"
          },
          "status": "active",
          "createdAt": "2026-12-22T16:30:00.000Z",
          "updatedAt": "2026-12-22T16:30:00.000Z"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 10,
        "total": 1,
        "totalPages": 1
      }
    }
  }
  ```

### 3. Get Service by ID

`GET /api/services/:id` (Admin & Engineer)

- **Success Response (`200 OK`):** Returns `{ "success": true, "data": { "service": { ... } } }`.
- **Error Responses:** `400 Bad Request` (invalid ID), `401 Unauthorized`, `404 Not Found`.

### 4. Update Service

`PATCH /api/services/:id` or `PUT /api/services/:id` (Admin only)

- **Request (one or more fields):**

  ```json
  {
    "status": "maintenance",
    "description": "Scheduled database upgrade"
  }
  ```

- **Success Response (`200 OK`):** Returns `{ "success": true, "message": "Service updated successfully", "data": { "service": { ... } } }`.
- **Error Responses:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict` (duplicate service name).

### 5. Delete Service

`DELETE /api/services/:id` (Admin only)

Deletes a service unless it has associated incidents (`409 Conflict`).

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "message": "Service deleted successfully"
  }
  ```

- **Error Responses:** `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict` (associated incidents exist).

## Incident Management Endpoints

Base path: `/api/incidents`

All endpoints require a valid `Authorization: Bearer <token>` header.

- **Statuses:** `open`, `acknowledged`, `investigating`, `resolved`, `closed`
  - Allowed transitions: `open` -> `acknowledged | investigating | resolved`; `acknowledged` -> `investigating | resolved | closed`; `investigating` -> `resolved | closed`; `resolved` -> `closed | investigating`; `closed` -> terminal
- **Severities:** `critical`, `high`, `medium`, `low` (default `medium`)
- **Priorities:** `P1`, `P2`, `P3`, `P4` (default `P3`)
- **Roles:**
  - `admin` and `engineer`: can create, list, view incidents, and view activity logs
  - `admin` only: can assign incidents, delete incidents, and update any incident
  - `engineer` (assigned): can update and resolve incidents assigned to them

### 1. Create Incident

`POST /api/incidents` (Admin & Engineer)

Automatically sets `reportedBy` to the authenticated user. Only admins can set `assignedTo` during creation.

- **Request:**

  ```json
  {
    "title": "Database connection pool exhausted",
    "description": "Checkout service is timing out on database queries",
    "service": "676810000000000000000001",
    "severity": "critical",
    "priority": "P1"
  }
  ```

- **Success Response (`201 Created`):**

  ```json
  {
    "success": true,
    "message": "Incident created successfully",
    "data": {
      "incident": {
        "_id": "676820000000000000000001",
        "title": "Database connection pool exhausted",
        "description": "Checkout service is timing out on database queries",
        "service": {
          "_id": "676810000000000000000001",
          "name": "Payment Gateway",
          "status": "active"
        },
        "severity": "critical",
        "priority": "P1",
        "status": "open",
        "reportedBy": {
          "_id": "676800000000000000000001",
          "name": "Alice Engineer",
          "email": "alice@incidra.io",
          "role": "engineer"
        },
        "assignedTo": null,
        "resolvedAt": null,
        "createdAt": "2026-12-22T16:45:00.000Z",
        "updatedAt": "2026-12-22T16:45:00.000Z"
      }
    }
  }
  ```

### 2. List Incidents

`GET /api/incidents` (Admin & Engineer)

Supports pagination (`page`, `limit`), filtering (`status`, `severity`, `priority`, `service`, `assignedTo`, `reportedBy`), sorting (`sortBy`, `sortOrder`), and `search` across `title` and `description`.

### 3. Get Incident by ID & Activity Logs

- `GET /api/incidents/:id` (Admin & Engineer): returns `{ "success": true, "data": { "incident": { ... } } }`
- `GET /api/incidents/:id/activity` (Admin & Engineer): returns `{ "success": true, "data": { "activityLogs": [ ... ] } }`

### 4. Assign Incident

`PATCH /api/incidents/:id/assign` (Admin only)

- **Request:**

  ```json
  {
    "assignedTo": "676800000000000000000001"
  }
  ```

- **Success Response (`200 OK`):** Returns the updated incident with populated `assignedTo` and records an `incident_assigned` entry in `ActivityLogs`.

### 5. Update / Resolve Incident

`PATCH /api/incidents/:id` or `PUT /api/incidents/:id` (Admin or assigned Engineer)

Validates status transitions, sets `resolvedAt` when moving to `resolved` (and clears it if reopened to `investigating`), and records changes in `ActivityLogs`.

- **Request:**

  ```json
  {
    "status": "resolved"
  }
  ```

### 6. Delete Incident

`DELETE /api/incidents/:id` (Admin only)

Deletes the incident and records an `incident_deleted` entry in `ActivityLogs`.

## Activity Logs Endpoints

Base path: `/api/activity-logs`

All endpoints are read-only and require a valid `Authorization: Bearer <token>` header.

- **Roles:**
  - `admin`: can view all activity logs (`User`, `Service`, `Incident`)
  - `engineer`: can view `Incident` and `Service` activity logs, but cannot access `User` activity logs (`403 Forbidden`)

### 1. List Activity Logs

`GET /api/activity-logs` (Admin & Engineer)

Supports pagination (`page`, `limit`), filtering (`action`, `entityType`, `user`, `startDate`, `endDate`), sorting (`sortOrder`: `desc` for newest, `asc` for oldest), and `search` by description.

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "data": {
      "activityLogs": [
        {
          "_id": "676830000000000000000001",
          "user": {
            "_id": "676800000000000000000001",
            "name": "Alice Engineer",
            "email": "alice@incidra.io",
            "role": "engineer"
          },
          "action": "incident_resolved",
          "entityType": "Incident",
          "entityId": "676820000000000000000001",
          "description": "Incident \"Database connection pool exhausted\" status changed from investigating to resolved",
          "metadata": {
            "from": "investigating",
            "to": "resolved"
          },
          "createdAt": "2026-12-22T17:00:00.000Z",
          "updatedAt": "2026-12-22T17:00:00.000Z"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 10,
        "total": 1,
        "totalPages": 1
      }
    }
  }
  ```

### 2. Get Activity Log by ID

`GET /api/activity-logs/:id` (Admin & Engineer for `Incident`/`Service` logs)

- **Success Response (`200 OK`):** Returns `{ "success": true, "data": { "activityLog": { ... } } }`.

### 3. Get Activity Logs by Entity or User

- `GET /api/activity-logs/incident/:incidentId` (Admin & Engineer): returns `{ "success": true, "data": { "activityLogs": [ ... ] } }`
- `GET /api/activity-logs/service/:serviceId` (Admin & Engineer): returns `{ "success": true, "data": { "activityLogs": [ ... ] } }`
- `GET /api/activity-logs/user/:userId` (Admin only): returns `{ "success": true, "data": { "activityLogs": [ ... ] } }`

## Dashboard Statistics Endpoint

Base path: `/api/dashboard`

### Get Dashboard Statistics

`GET /api/dashboard/stats` (Admin & Engineer)

Requires `Authorization: Bearer <token>`. Optional query parameter: `recentLimit` (integer `1`–`20`, default `5`).

- **Admin:** receives system-wide incident, service, user, engineer, and activity statistics.
- **Engineer:** receives incident analytics scoped to incidents assigned to or reported by the engineer, service statistics, their own engineer workload entry, and `Incident`/`Service` activity logs (`totalRegisteredUsers` and `totalEngineers` are `null`).

- **Success Response (`200 OK`):**

  ```json
  {
    "success": true,
    "data": {
      "overview": {
        "totalIncidents": 6,
        "openIncidents": 2,
        "acknowledgedIncidents": 1,
        "investigatingIncidents": 1,
        "resolvedIncidents": 1,
        "closedIncidents": 1,
        "totalActiveServices": 1,
        "totalRegisteredUsers": 5,
        "totalEngineers": 1,
        "criticalIncidents": 1,
        "highSeverityIncidents": 2,
        "mediumSeverityIncidents": 2,
        "lowSeverityIncidents": 1
      },
      "incidentAnalytics": {
        "byStatus": { "open": 2, "acknowledged": 1, "investigating": 1, "resolved": 1, "closed": 1 },
        "bySeverity": { "critical": 1, "high": 2, "medium": 2, "low": 1 },
        "byPriority": { "P1": 1, "P2": 2, "P3": 2, "P4": 1 },
        "createdLast7Days": 4,
        "createdLast30Days": 6,
        "recentlyCreatedIncidents": [],
        "recentlyResolvedIncidents": []
      },
      "serviceStatistics": {
        "totalServices": 2,
        "activeServices": 1,
        "serviceWiseIncidentCounts": [],
        "topServicesByIncidents": []
      },
      "engineerStatistics": {
        "totalEngineers": 1,
        "engineers": [
          {
            "engineerId": "676800000000000000000001",
            "name": "Engineer One",
            "totalAssigned": 5,
            "openAssigned": 2,
            "resolvedCount": 1
          }
        ]
      },
      "recentActivity": [
        {
          "id": "676830000000000000000001",
          "userName": "Engineer One",
          "action": "incident_resolved",
          "entityType": "Incident",
          "description": "Incident resolved",
          "timestamp": "2026-12-22T17:10:00.000Z"
        }
      ]
    }
  }
  ```

## Known Limitations

- **In-memory token revocation:** Logged-out JWTs are stored in an in-memory map until expiration. Revoked tokens do not persist across server restarts and are not shared across multiple server instances; a shared store such as Redis is required for horizontal scaling.
- **In-memory rate limiting:** Login rate limiting uses `express-rate-limit`'s default in-memory store, which is per-process.
- **No refresh tokens or password reset:** Only short-lived JWT access tokens are issued; refresh token rotation, email verification, and password-reset flows are not implemented yet.
- **Test suite database mocking:** The automated integration tests in `server/tests/auth.test.js`, `server/tests/service.test.js`, `server/tests/incident.test.js`, `server/tests/activityLog.test.js`, and `server/tests/dashboard.test.js` stub Mongoose model queries rather than connecting to a live MongoDB instance.
