-- =====================================================
-- Vehicle Service Management System - database script
-- SEN4303 Advanced Database Systems - Assignment 3
-- Run:  mysql -u root -p < database/service_db.sql
-- =====================================================
DROP DATABASE IF EXISTS service_db;
CREATE DATABASE service_db;
USE service_db;

-- Table 1: vehicles
CREATE TABLE vehicles(
vehicle_id INT AUTO_INCREMENT PRIMARY KEY,
plate VARCHAR(15) NOT NULL UNIQUE,
make VARCHAR(40) NOT NULL,
model VARCHAR(40) NOT NULL,
year INT NOT NULL,
owner_name VARCHAR(100) NOT NULL,
owner_phone VARCHAR(20),
owner_email VARCHAR(100)
);

-- Table 2: bays(service bays)
CREATE TABLE bays(
bay_id INT AUTO_INCREMENT PRIMARY KEY,
name VARCHAR(30) NOT NULL UNIQUE,
type VARCHAR(30) NOT NULL,
hourly_rate DECIMAL(10,2) NOT NULL,
branch VARCHAR(50) NOT NULL,
status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE'
);

-- Table 3: bookings
CREATE TABLE bookings(
id INT AUTO_INCREMENT PRIMARY KEY,
vehicle_id INT NOT NULL,
bay_id INT NOT NULL,
service_type VARCHAR(60) NOT NULL,
start_time DATETIME NOT NULL,
end_time DATETIME NOT NULL,
cost DECIMAL(10,2) NOT NULL,
status VARCHAR(20) NOT NULL DEFAULT 'SCHEDULED',
notes VARCHAR(255),
created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
FOREIGN KEY (vehicle_id) REFERENCES vehicles(vehicle_id),
FOREIGN KEY (bay_id) REFERENCES bays(bay_id),
CHECK (end_time > start_time)
);

-- Sample data
INSERT INTO vehicles (plate, make, model, year, owner_name, owner_phone, owner_email) VALUES
('ABC-1001', 'Toyota', 'Corolla', 2018, 'John', '0771111111', 'john@mail.com'),
('ABC-1002', 'Honda', 'Civic', 2019, 'Mary', '0772222222', 'mary@mail.com'),
('ABC-1003', 'Suzuki', 'Alto', 2015, 'David', '0773333333', 'david@mail.com'),
('ABC-1004', 'Nissan', 'Leaf', 2020, 'Sara', '0774444444', 'sara@mail.com');

INSERT INTO bays (name, type, hourly_rate, branch) VALUES
('Bay C1', 'General', 3000.00, 'Colombo'),
('Bay C2', 'Wheel Alignment', 3500.00, 'Colombo'),
('Bay K1', 'General', 2800.00, 'Kandy'),
('Bay K2', 'Body Repair', 4500.00, 'Kandy'),
('Bay G1', 'General', 2700.00, 'Galle');

INSERT INTO bookings (vehicle_id, bay_id, service_type, start_time, end_time, cost, status) VALUES
(1, 1, 'Full Service', '2026-12-10 09:00:00', '2026-12-10 12:00:00', 9000.00, 'SCHEDULED'),
(2, 3, 'Oil Change', '2026-12-11 10:00:00', '2026-12-11 11:00:00', 2800.00, 'SCHEDULED'),
(3, 5, 'Brake Inspection', '2026-12-12 14:00:00', '2026-12-12 16:00:00', 5400.00, 'SCHEDULED'),
(1, 1, 'Oil Change', '2026-06-05 09:00:00', '2026-06-05 10:00:00', 3000.00, 'COMPLETED');
