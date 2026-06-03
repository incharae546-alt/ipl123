-- The Connected Lifeline: Smart Blood Donation Management System
-- Relational Database Schema (MySQL Compatible)

CREATE DATABASE IF NOT EXISTS connected_lifeline;
USE connected_lifeline;

-- 1. Users table (Central auth table with role-based access control)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL, -- SHA256 / Bcrypt hash
    role ENUM('donor', 'hospital', 'blood_bank', 'admin') NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 2. Donors table (Linked to users, contains medical eligibility and coordinates)
CREATE TABLE IF NOT EXISTS donors (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE,
    name VARCHAR(255) NOT NULL,
    blood_type ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL, -- Live localized proximity tracking
    longitude DECIMAL(11, 8) NOT NULL,
    last_donation_date DATE NULL,
    eligibility_status ENUM('eligible', 'suspended', 'under_review') DEFAULT 'eligible',
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 3. Hospitals table
CREATE TABLE IF NOT EXISTS hospitals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE,
    name VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    contact_number VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 4. Blood Banks table
CREATE TABLE IF NOT EXISTS blood_banks (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT UNIQUE,
    name VARCHAR(255) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    contact_number VARCHAR(20) NOT NULL,
    address TEXT NOT NULL,
    capacity_liters DECIMAL(6, 2) DEFAULT 500.00,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 5. Real-Time Blood Inventory table
CREATE TABLE IF NOT EXISTS inventory (
    id INT AUTO_INCREMENT PRIMARY KEY,
    blood_bank_id INT NOT NULL,
    blood_type ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    units_available INT DEFAULT 0,
    last_updated TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (blood_bank_id) REFERENCES blood_banks(id) ON DELETE CASCADE,
    UNIQUE KEY uq_bank_blood (blood_bank_id, blood_type)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 6. Emergency Requests tickets table raised by Hospitals
CREATE TABLE IF NOT EXISTS requests (
    id INT AUTO_INCREMENT PRIMARY KEY,
    hospital_id INT NOT NULL,
    blood_type ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    units_requested INT NOT NULL,
    severity_level ENUM('moderate', 'high', 'critical') NOT NULL,
    status ENUM('pending', 'matching', 'fulfilled', 'cancelled') DEFAULT 'pending',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (hospital_id) REFERENCES hospitals(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 7. Matching logs table (Links requests to suitable donors)
CREATE TABLE IF NOT EXISTS matching_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    request_id INT NOT NULL,
    donor_id INT NOT NULL,
    compatibility_score DECIMAL(5, 2) NOT NULL, -- Calculated based on type, distance, eligibility
    notification_sent ENUM('none', 'sms', 'email', 'both') DEFAULT 'none',
    notified_at TIMESTAMP NULL,
    FOREIGN KEY (request_id) REFERENCES requests(id) ON DELETE CASCADE,
    FOREIGN KEY (donor_id) REFERENCES donors(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- 8. IoT Automated Blood Bag Registration (ESP8266 + Sensors logs)
CREATE TABLE IF NOT EXISTS iot_blood_bags (
    id INT AUTO_INCREMENT PRIMARY KEY,
    blood_bank_id INT NOT NULL,
    bag_serial VARCHAR(64) NOT NULL UNIQUE, -- Serial code read by scanner
    temp_sensor_val DECIMAL(4, 2) NOT NULL, -- Temp sensor readings in Celsius
    blood_type ENUM('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-') NOT NULL,
    qr_code_hash VARCHAR(255) NOT NULL, -- Generated QR metadata hash
    registration_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    status ENUM('registered', 'stored', 'dispatched', 'discarded') DEFAULT 'registered',
    FOREIGN KEY (blood_bank_id) REFERENCES blood_banks(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
