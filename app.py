# The Connected Lifeline: Smart Blood Donation Management System
# Flask Backend Server with JWT, Bcrypt, and Automated Email Notifications

import os
import json
import datetime
import re
import hashlib
from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
import jwt
import bcrypt

app = Flask(__name__, static_folder='.', static_url_path='')
CORS(app)

DB_PATH = os.path.join(os.path.dirname(__file__), 'database.json')
MAIL_LOG_PATH = os.path.join(os.path.dirname(__file__), 'mail-inbox.log')
JWT_SECRET = 'LIFELINE_JWT_SECRET_KEY_2026'

# ==========================================
# 1. DATABASE STATE INITIALIZER
# ==========================================
def load_db():
    if not os.path.exists(DB_PATH):
        # Default starting state
        default_db = {
            "users": [
                { "email": "jane.doe@example.com", "password": "password123", "role": "donor", "name": "Jane Doe" },
                { "email": "r.chen@example.com", "password": "password123", "role": "donor", "name": "Robert Chen" },
                { "email": "s.jenkins@example.com", "password": "password123", "role": "donor", "name": "Sarah Jenkins" },
                { "email": "admin@citygeneral.org", "password": "password123", "role": "hospital", "name": "City General Hospital" },
                { "email": "info@northside.med", "password": "password123", "role": "hospital", "name": "Northside Medical Center" },
                { "email": "registrar@redcross.org", "password": "password123", "role": "blood_bank", "name": "Red Cross Registrar" }
            ],
            "inventory": {
                "A+": { "units": 124, "status": "available" },
                "A-": { "units": 14, "status": "low" },
                "B+": { "units": 85, "status": "available" },
                "B-": { "units": 8, "status": "low" },
                "AB+": { "units": 45, "status": "available" },
                "AB-": { "units": 3, "status": "critical" },
                "O+": { "units": 152, "status": "available" },
                "O-": { "units": 4, "status": "critical" }
            },
            "donors": [
                { "id": 101, "name": "Jane Doe", "bloodType": "O-", "lat": 40.7306, "lng": -73.9352, "lastDonation": "2026-04-10", "status": "eligible", "email": "jane.doe@example.com", "phone": "+1 (555) 019-2834" },
                { "id": 102, "name": "Robert Chen", "bloodType": "A+", "lat": 40.7128, "lng": -74.0060, "lastDonation": "2026-05-15", "status": "suspended", "email": "r.chen@example.com", "phone": "+1 (555) 014-9921" },
                { "id": 103, "name": "Sarah Jenkins", "bloodType": "O-", "lat": 40.7589, "lng": -73.9851, "lastDonation": "2026-03-01", "status": "eligible", "email": "s.jenkins@example.com", "phone": "+1 (555) 017-8822" },
                { "id": 104, "name": "Michael Vance", "bloodType": "AB-", "lat": 40.7829, "lng": -73.9654, "lastDonation": "2026-02-14", "status": "eligible", "email": "mvance@example.com", "phone": "+1 (555) 012-3456" },
                { "id": 105, "name": "Emily Taylor", "bloodType": "B-", "lat": 40.7061, "lng": -73.9969, "lastDonation": "2026-04-20", "status": "eligible", "email": "emily.t@example.com", "phone": "+1 (555) 015-7733" },
                { "id": 106, "name": "David Miller", "bloodType": "O+", "lat": 40.7484, "lng": -73.9857, "lastDonation": "2026-03-10", "status": "eligible", "email": "dmiller@example.com", "phone": "+1 (555) 018-4499" }
            ],
            "hospitals": [
                { "id": 201, "name": "City General Hospital", "lat": 40.7418, "lng": -73.9893, "contact": "Emergency Desk Room 3", "email": "admin@citygeneral.org" },
                { "id": 202, "name": "Northside Medical Center", "lat": 40.7850, "lng": -73.9680, "contact": "Blood Transfusion Ward", "email": "info@northside.med" }
            ],
            "bloodBanks": [
                { "id": 301, "name": "Red Cross Center", "lat": 40.7250, "lng": -73.9980, "contact": "Registrar Main Office", "email": "registrar@redcross.org" },
                { "id": 302, "name": "Mercy Blood Bank", "lat": 40.7600, "lng": -73.9750, "contact": "Laboratory B-Level", "email": "mercy@example.com" }
            ],
            "requests": [
                { "id": 501, "hospital": "City General Hospital", "bloodType": "O-", "units": 4, "severity": "critical", "status": "fulfilled", "time": "05/28/2026 04:30 AM" },
                { "id": 502, "hospital": "Northside Medical Center", "bloodType": "AB-", "units": 2, "severity": "high", "status": "pending", "time": "05/28/2026 06:12 AM" }
            ],
            "iotLogs": [
                { "id": 801, "serial": "BAG-A109-26", "bloodType": "A+", "temp": 4.1, "controller": "ESP8266-DHT11", "timestamp": "05/28/2026 05:42:10 AM" },
                { "id": 802, "serial": "BAG-O005-26", "bloodType": "O-", "temp": 3.9, "controller": "ArduinoUno-PLXDAQ", "timestamp": "05/28/2026 07:15:33 AM" }
            ]
        }
        
        # Encrypt passwords with Bcrypt on initial creation
        for u in default_db["users"]:
            hashed = bcrypt.hashpw(u["password"].encode('utf-8'), bcrypt.gensalt())
            u["password"] = hashed.decode('utf-8')
            
        save_db(default_db)
        return default_db
    
    with open(DB_PATH, 'r') as f:
        data = json.load(f)
        
    # Ensure starting credentials are encrypted if they somehow get written in plaintext
    modified = False
    for u in data.get("users", []):
        if not u["password"].startswith('$2b$') and not u["password"].startswith('$2a$'):
            hashed = bcrypt.hashpw(u["password"].encode('utf-8'), bcrypt.gensalt())
            u["password"] = hashed.decode('utf-8')
            modified = True
    if modified:
        save_db(data)
        
    return data

def save_db(data):
    with open(DB_PATH, 'w') as f:
        json.dump(data, f, indent=2)

# Initialize database on import
db_state = load_db()

# ==========================================
# 2. EMAIL ALERTS / SMTP MOCK TRIGGER
# ==========================================
def dispatch_email_alert(to_email, user_name):
    subject = "Security Alert: Successful Login to Connected Lifeline"
    body = "Hello,\n\nYou have successfully logged into your Connected Lifeline dashboard. If this wasn't you, please secure your account immediately."
    
    mail_data = f"""========================================
TIMESTAMP: {datetime.datetime.now().strftime('%Y-%m-%d %I:%M:%S %p')}
TO: {to_email}
SUBJECT: {subject}
----------------------------------------
{body}
========================================

"""
    # Write to local simulated inbox log
    with open(MAIL_LOG_PATH, 'a') as f:
        f.write(mail_data)
    
    # Print to console log
    print(f"[MAIL DISPATCH] Automated alert sent to {to_email} via Mock Nodemailer.")

# ==========================================
# 3. CORE FRONTEND STATIC ASSET ROUTER
# ==========================================
@app.route('/')
def serve_index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:filename>')
def serve_static(filename):
    return send_from_directory('.', filename)

# ==========================================
# 4. RESTful API ENDPOINTS (AUTHENTICATION)
# ==========================================
@app.route('/api/auth/login', methods=['POST'])
def api_login():
    data = request.get_json() or {}
    email = data.get('email', '').strip()
    password = data.get('password', '')
    role = data.get('role', '')

    if not email or not password or not role:
        return jsonify({
            "success": False, 
            "message": "Invalid credentials. Please try again."
        }), 400

    # Strict Database Verification
    db = load_db()
    user = next((u for u in db["users"] if u["email"].lower() == email.lower()), None)

    if not user:
        print(f"[AUTH DENIED] Email not found: {email}")
        return jsonify({
            "success": False, 
            "message": "Invalid credentials. Please try again."
        }), 401

    if user["role"] != role:
        print(f"[AUTH DENIED] Role mismatch for {email}: expected {role}, got {user['role']}")
        return jsonify({
            "success": False, 
            "message": "Invalid credentials. Please try again."
        }), 401

    # Bcrypt Hashed Password verification
    try:
        pw_matched = bcrypt.checkpw(password.encode('utf-8'), user["password"].encode('utf-8'))
    except Exception as e:
        print(f"[AUTH ERROR] Bcrypt comparison crash: {e}")
        pw_matched = False

    if not pw_matched:
        print(f"[AUTH DENIED] Password mismatch for: {email}")
        return jsonify({
            "success": False, 
            "message": "Invalid credentials. Please try again."
        }), 401

    payload = {
        "email": user["email"],
        "role": user["role"],
        "name": user["name"],
        "exp": datetime.datetime.utcnow() + datetime.timedelta(hours=1)
    }
    token = jwt.encode(payload, JWT_SECRET, algorithm="HS256")

    # Trigger Automated Login Notification Email
    dispatch_email_alert(user["email"], user["name"])

    return jsonify({
        "success": True,
        "token": token,
        "user": {
            "name": user["name"],
            "email": user["email"],
            "role": user["role"]
        }
    }), 200

@app.route('/api/auth/register', methods=['POST'])
def api_register():
    data = request.get_json() or {}
    email = data.get('email', '').strip()
    password = data.get('password', '')
    role = data.get('role', '')
    name = data.get('name', '').strip()

    if not email or not password or not role or not name:
        return jsonify({
            "success": False, 
            "message": "Required fields missing."
        }), 400

    # Basic Email Format checks
    if not re.match(r"[^@]+@[^@]+\.[^@]+", email):
        return jsonify({
            "success": False, 
            "message": "Invalid email address format."
        }), 400

    if len(password) < 6:
        return jsonify({
            "success": False, 
            "message": "Password must be at least 6 characters."
        }), 400

    db = load_db()
    if any(u["email"].lower() == email.lower() for u in db["users"]):
        return jsonify({
            "success": False, 
            "message": "Email is already registered."
        }), 400

    # Secure Hashing via Bcrypt
    hashed_pw = bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

    # Push user record
    new_user = {
        "email": email,
        "password": hashed_pw,
        "role": role,
        "name": name
    }
    db["users"].append(new_user)

    # Push to corresponding role specific profiles
    if role == 'donor':
        blood_type = data.get('bloodType', 'O-')
        db["donors"].append({
            "id": 100 + len(db["donors"]) + 1,
            "name": name,
            "bloodType": blood_type,
            "lat": 40.7306 + (os.urandom(1)[0] / 255.0 - 0.5) * 0.1,
            "lng": -73.9352 + (os.urandom(1)[0] / 255.0 - 0.5) * 0.1,
            "lastDonation": datetime.date.today().strftime('%Y-%m-%d'),
            "status": "eligible",
            "email": email,
            "phone": "+1 (555) 011-" + str(os.urandom(2).hex())
        })
    elif role == 'hospital':
        contact = data.get('contact', '+1 (555) 012-9988')
        db["hospitals"].append({
            "id": 200 + len(db["hospitals"]) + 1,
            "name": name,
            "lat": 40.7418 + (os.urandom(1)[0] / 255.0 - 0.5) * 0.1,
            "lng": -73.9893 + (os.urandom(1)[0] / 255.0 - 0.5) * 0.1,
            "contact": contact,
            "email": email
        })
    elif role == 'blood_bank':
        token = data.get('token', 'RF-999-DEFAULT')
        db["bloodBanks"].append({
            "id": 300 + len(db["bloodBanks"]) + 1,
            "name": name,
            "lat": 40.7250 + (os.urandom(1)[0] / 255.0 - 0.5) * 0.1,
            "lng": -73.9980 + (os.urandom(1)[0] / 255.0 - 0.5) * 0.1,
            "contact": f"Registrar: {token}",
            "email": email
        })

    save_db(db)
    return jsonify({
        "success": True, 
        "message": "Account created successfully."
    }), 201

# ==========================================
# 5. RESTful DATA SYNC ENDPOINTS
# ==========================================
@app.route('/api/state', methods=['GET'])
def get_state():
    db = load_db()
    # Exclude passwords for safety
    safe_db = {k: v for k, v in db.items() if k != 'users'}
    return jsonify(safe_db), 200

@app.route('/api/inventory/update', methods=['POST'])
def update_inventory():
    data = request.get_json() or {}
    blood_type = data.get('bloodType')
    units = data.get('units')
    action = data.get('action') # add, subtract
    
    if not blood_type or units is None:
        return jsonify({"success": False, "message": "Parameters missing"}), 400
        
    db = load_db()
    if blood_type not in db["inventory"]:
        return jsonify({"success": False, "message": "Invalid blood type"}), 400
        
    current = db["inventory"][blood_type]["units"]
    if action == 'add':
        db["inventory"][blood_type]["units"] = current + units
    elif action == 'subtract':
        if current < units:
            return jsonify({"success": False, "message": "Insufficient stock"}), 400
        db["inventory"][blood_type]["units"] = current - units
        
    # Re-calculate status
    new_units = db["inventory"][blood_type]["units"]
    if new_units <= 4:
        db["inventory"][blood_type]["status"] = "critical"
    elif new_units <= 15:
        db["inventory"][blood_type]["status"] = "low"
    else:
        db["inventory"][blood_type]["status"] = "available"
        
    save_db(db)
    return jsonify({"success": True, "inventory": db["inventory"]}), 200

@app.route('/api/requests', methods=['POST'])
def raise_request():
    data = request.get_json() or {}
    hospital = data.get('hospital')
    blood_type = data.get('bloodType')
    units = data.get('units')
    severity = data.get('severity')
    status = data.get('status', 'pending')
    
    if not hospital or not blood_type or not units or not severity:
        return jsonify({"success": False, "message": "Required fields missing"}), 400
        
    db = load_db()
    new_id = 500 + len(db["requests"]) + 1
    new_req = {
        "id": new_id,
        "hospital": hospital,
        "bloodType": blood_type,
        "units": units,
        "severity": severity,
        "status": status,
        "time": datetime.datetime.now().strftime('%m/%d/%Y %I:%M %p')
    }
    db["requests"].append(new_req)
    save_db(db)
    return jsonify({"success": True, "request": new_req, "requests": db["requests"]}), 201

@app.route('/api/iot/register-bag', methods=['POST'])
def register_bag():
    data = request.get_json() or {}
    serial = data.get('serial')
    blood_type = data.get('bloodType')
    temp = data.get('temp')
    controller = data.get('controller')
    
    if not serial or not blood_type or temp is None or not controller:
        return jsonify({"success": False, "message": "Telemetry readings incomplete."}), 400
        
    db = load_db()
    
    # Save log
    new_log = {
        "id": 800 + len(db["iotLogs"]) + 1,
        "serial": serial,
        "bloodType": blood_type,
        "temp": temp,
        "controller": controller,
        "timestamp": datetime.datetime.now().strftime('%m/%d/%Y %I:%M:%S %p')
    }
    db["iotLogs"].append(new_log)
    
    # Add unit to stock
    db["inventory"][blood_type]["units"] += 1
    save_db(db)
    
    return jsonify({
        "success": True, 
        "log": new_log, 
        "inventory": db["inventory"]
    }), 200

if __name__ == '__main__':
    print("[SERVER START] Running Flask Server on port 8000. JWT & Bcrypt active.")
    app.run(host='0.0.0.0', port=8000, debug=True)
