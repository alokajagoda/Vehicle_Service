# Vehicle Service Management API (SEN4303 Assignment 3)

Node.js + Express backend connected to MySQL/MariaDB.

## Setup
1. Start MySQL/MariaDB (e.g. XAMPP) and load the script: `mysql -u root -p < database/service_db.sql` (press Enter if there is no password)
2. A ready `.env` is included (XAMPP defaults: user root, empty password). If your MySQL password is different, edit `DB_PASSWORD` in `.env`.
3. `npm install`
4. `npm start`  ->  http://127.0.0.1:3000
5. Optional automated check (server must be running): `node tests/api-test.js`
   (it adds test rows; reload the SQL script afterwards to get clean sample data for screenshots)

## Endpoints
| Method | URL | Description |
|---|---|---|
| GET | /api/vehicles | List vehicles |
| GET | /api/vehicles/{id} | One vehicle |
| GET | /api/vehicles/{id}/history | Service history of a vehicle |
| POST | /api/vehicles | Register vehicle |
| PUT | /api/vehicles/{id} | Update vehicle |
| DELETE | /api/vehicles/{id} | Delete vehicle (409 if it has bookings) |
| GET | /api/bays[?branch=] | List bays |
| GET | /api/bays/available?start_time=&end_time=[&branch=] | Free bays for a time window |
| GET | /api/bays/{id} | One bay |
| POST | /api/bays | Add bay |
| PUT | /api/bays/{id} | Update bay |
| DELETE | /api/bays/{id} | Delete bay |
| GET | /api/bookings[?vehicle_id=&bay_id=&status=&date=] | List bookings |
| GET | /api/bookings/{id} | One booking |
| POST | /api/bookings | Create booking (transaction + row lock) |
| PUT | /api/bookings/{id} | Reschedule / edit (transaction + row lock) |
| PATCH | /api/bookings/{id}/status | Start / complete / cancel (transaction + row lock) |

## Postman
Import `postman/Vehicle_Service_API.postman_collection.json` (Postman: Import > File).
It has 19 requests in the same order as the report (Tests 1-19) and a `baseUrl` variable (http://127.0.0.1:3000).
Reload `database/service_db.sql` first, then run the requests top to bottom or use the Collection Runner.
Each request has a test that checks the expected status code (200 / 201 / 404 / 409 / 422).
