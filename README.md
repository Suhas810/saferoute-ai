# 🚨 SafeRoute AI – AI-Based Accident Detection & Emergency Alert System

**SafeRoute AI** is an intelligent, scalable, and role-based road safety platform designed to detect road accidents from existing CCTV footage or simulated video feeds, identify geographical coordinates, and trigger automated emergency alerts to multiple agencies.

The system integrates Artificial Intelligence, Computer Vision, Geospatial Technologies, and Workflow Automation to provide a centralized platform for accident detection, incident monitoring, and emergency response coordination.

Built using **Next.js, React, TypeScript, Python, Flask, YOLOv8, and Supabase (PostGIS)**, SafeRoute AI provides dedicated dashboards for administrators, operators, and emergency responders, including ambulance services, hospitals, and police departments.

---

## 🚀 Key Features

### 🔐 1. Authentication & Security
- Secure user authentication using JWT.
- Role-Based Access Control (RBAC) for administrators and emergency responders.
- Protected routes and role-specific dashboards.
- Environment variable protection using `.env` and `.env.local`.
- Supabase backend security integration.

### 📹 2. Video Analysis & AI-Based Accident Detection
- Upload and analyze recorded CCTV footage or simulated video feeds.
- OpenCV-based video frame extraction and preprocessing.
- YOLOv8-based accident and object detection.
- CNN-based accident classification.
- Real-time detection confidence scoring.
- Incident validation using confidence thresholds, duplicate detection, and temporal verification.
- Annotated video output and accident snapshot capture.

### 🗺️ 3. Geospatial & Emergency Facility Mapping
- Camera ID-to-GPS coordinate resolution.
- Latitude and longitude identification for accident locations.
- Interactive maps using Leaflet.js and OpenStreetMap.
- Geocoding using Nominatim.
- Route calculation using OSRM.
- PostGIS geospatial queries to identify nearby:
  - Ambulance services.
  - Hospitals.
  - Police stations.

### ⚡ 4. Automated Emergency Dispatch
- Webhook-driven parallel emergency notifications using n8n.
- Automated voice call alerts using Twilio / Voice API.
- SMS and email notifications with clickable OpenStreetMap location links.
- Cooldown mechanisms and duplicate-alert prevention.
- Dispatch status tracking and notification history.

### 📊 5. Dashboard & Incident Monitoring

**Incident Management**
- Accident monitoring dashboard.
- Detailed accident information and incident reports.
- Accident history and data tables.
- Recent incident updates.

**Camera & Facility Management**
- CCTV camera network directory.
- Emergency facility directory.
- Interactive SafeRoute map.
- Emergency dispatch logs.

---

## 🛠️ Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, Next.js 14, TypeScript |
| Styling | Tailwind CSS |
| Mapping | Leaflet.js, OpenStreetMap |
| Backend | Python, Flask, REST API |
| Authentication | Flask-JWT-Extended |
| AI & Computer Vision | YOLOv8, CNN, OpenCV |
| Database | Supabase, PostgreSQL |
| Geospatial | PostGIS |
| Geocoding | Nominatim |
| Route Calculation | OSRM |
| Workflow Automation | n8n |
| Notifications | Twilio / Voice API, SMS, Email |

---

## 🏗️ System Architecture & Workflow

SafeRoute AI follows a modular architecture consisting of eight major stages.

| Step | Module | Description |
|---|---|---|
| 1 | User Authentication | Secure role-based verification and dashboard access. |
| 2 | Video Input | Accepts recorded CCTV footage or simulated video feeds with Camera ID and timestamp. |
| 3 | Video Preprocessing | Extracts, resizes, and normalizes video frames using OpenCV. |
| 4 | AI Detection | Uses YOLOv8 and CNN models to identify accidents and generate confidence scores. |
| 5 | Incident Validation | Applies confidence thresholds, duplicate detection, and temporal verification to reduce false alerts. |
| 6 | GPS Resolution | Maps Camera IDs to GPS coordinates and identifies nearby emergency facilities. |
| 7 | Parallel Emergency Dispatch | Triggers simultaneous alerts to ambulance services, hospitals, and police through n8n. |
| 8 | Monitoring Dashboard | Displays accident information, dispatch status, response tracking, and incident history. |

---

## 📁 Project Structure

```text
Accident-Detection-Web-App/
│
├── client/                         # Next.js Frontend
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── auth/
│   │   │       └── login/
│   │   │           └── page.tsx
│   │   │
│   │   ├── (dashboard)/
│   │   │   └── dashboard/
│   │   │       ├── page.tsx
│   │   │       ├── upload/page.tsx
│   │   │       ├── map/page.tsx
│   │   │       ├── cameras/page.tsx
│   │   │       ├── facilities/page.tsx
│   │   │       ├── dispatches/page.tsx
│   │   │       ├── all-datas/page.tsx
│   │   │       ├── recent-updates/page.tsx
│   │   │       └── accident/
│   │   │           └── [accidentId]/
│   │   │               └── page.tsx
│   │   │
│   │   └── (mainboard)/
│   │       └── page.tsx
│   │
│   ├── components/
│   │   ├── auth/
│   │   ├── charts/
│   │   ├── common/
│   │   ├── dashboard/
│   │   ├── mainboard/
│   │   ├── saferoute/
│   │   │   ├── SafeRouteMap.tsx
│   │   │   └── StatusBadges.tsx
│   │   └── ui/
│   │
│   ├── lib/
│   │   ├── axios.ts
│   │   ├── geo.ts
│   │   └── saferouteData.ts
│   │
│   ├── types/
│   │   └── saferoute.ts
│   │
│   ├── next.config.js
│   ├── package.json
│   └── tsconfig.json
│
├── server/                         # Flask Backend
│   ├── app.py
│   ├── supabase_schema.sql
│   ├── requirements.txt
│   ├── .env.example
│   │
│   ├── blueprints/
│   │   ├── accident/
│   │   │   └── accident.py
│   │   ├── auth/
│   │   │   └── auth.py
│   │   ├── emails/
│   │   │   └── emails.py
│   │   └── public/
│   │       └── public.py
│   │
│   ├── db-models/
│   │   └── models.py
│   │
│   ├── models/
│   │   ├── i1-yolov8s.pt
│   │   └── yolov8n.pt
│   │
│   └── modules/
│       ├── detect_object_on_video.py
│       ├── n8n_notifier.py
│       └── supabase_client.py
│
├── model-implementor/               # Standalone YOLOv8 Inference
│   ├── app.py
│   ├── assets/
│   │   └── car-crash.mov
│   ├── models/
│   │   └── i1-yolov8s.pt
│   ├── modules/
│   │   └── sort.py
│   ├── services/
│   │   └── apis.py
│   └── requirements.txt
│
├── uis/                            # UI Reference Screenshots
│   ├── homepage.png
│   ├── login.png
│   ├── dashboard.png
│   ├── accident-datas.png
│   ├── single-accident.png
│   └── email.png
│
└── README.md
```

---

## ⚙️ Installation & Setup

### Prerequisites

Make sure the following tools are installed:

- Python
- Node.js and npm
- Git
- Supabase account
- n8n instance
- Required YOLOv8 model weights

### 1. Clone the Repository

```bash
git clone https://github.com/Suhas810/saferoute-ai.git

cd saferoute-ai
```

### 2. Set Up the Python Backend

Create and activate a virtual environment.

**Windows PowerShell:**

```powershell
python -m venv venv

.\venv\Scripts\Activate.ps1
```

Install backend dependencies:

```powershell
pip install -r server\requirements.txt

pip install -r model-implementor\requirements.txt
```

### 3. Set Up the Frontend

Navigate to the client directory:

```bash
cd client
```

Install the required dependencies:

```bash
npm install
```

---

## 🔑 Environment Configuration

### Backend Configuration

Create a `.env` file inside the `server/` directory.

Use the following configuration:

```env
JWT_SECRET_KEY=your_generated_hex_secret_key

SUPABASE_URL=https://your-project-ref.supabase.co
SUPABASE_KEY=your_supabase_service_role_key

N8N_WEBHOOK_URL=https://your-n8n-instance/webhook/accident-alert
```

**Supabase Database Setup**

1. Create a Supabase project.
2. Open the Supabase SQL Editor.
3. Execute the SQL script available at `server/supabase_schema.sql`.
4. Enable the PostGIS extension.
5. Create the required database tables:
   - Users
   - Cameras
   - Accidents
   - Emergency Facilities

The database uses PostGIS geospatial capabilities and the `GEOGRAPHY(Point, 4326)` data type to store geographical coordinates.

### Frontend Configuration

Create a `.env.local` file inside the `client/` directory.

```env
NEXT_PUBLIC_BACKEND_URL=http://127.0.0.1:8080
```

---

## ▶️ Running the Project

The frontend and backend must run in separate terminals.

### Start the Backend Server

Open a terminal from the project root:

```powershell
cd server

python app.py
```

### Start the Frontend

Open another terminal:

```powershell
cd client

npm run dev
```

### Access the Application

Open your browser and navigate to:

**http://localhost:3000**

---

## 🧪 Testing Summary

The following test cases were considered during system testing.

| Test Case | Expected Output | Status |
|---|---|---|
| Role-Based Login | User is authenticated and redirected to the appropriate dashboard. | Pass |
| CCTV / Simulated Video Input | Video frames are extracted and processed for accident detection. | Pass |
| AI Accident Detection | Accidents are detected with corresponding confidence scores. | Pass |
| Incident Validation | Confidence thresholds, duplicate checks, and temporal verification filter false alerts. | Pass |
| GPS Resolution | GPS coordinates are resolved and nearby emergency facilities are identified. | Pass |
| Emergency Dispatch | Parallel alerts are triggered through n8n and dashboard status is updated. | Pass |

---

## 🔮 Future Enhancements

The following improvements are planned for future development:

- **Live CCTV Integration:** Integrate multiple live CCTV streams for continuous accident monitoring.
- **Improved AI Accuracy:** Train and evaluate models using larger datasets covering different environmental conditions, including nighttime, rainfall, and heavy traffic.
- **Accident Severity Estimation:** Introduce severity classification to prioritize emergency responses.
- **Mobile Application:** Develop a dedicated mobile application for emergency responders with live route guidance.
- **Official Emergency Service Integration:** Explore integration with official emergency response systems such as ERSS 112.

---

## 🤝 Contributing

Contributions, suggestions, and improvements are welcome.

To contribute:

1. Fork this repository.
2. Create a new feature branch.
3. Implement your changes.
4. Commit your changes.
5. Push the branch to your fork.
6. Create a Pull Request.

---

## 📚 References

1. H. Saini, D. K. Saini, S. Johari, "Intelligent surveillance system for accident detection using machine learning," *Transportation Research Interdisciplinary Perspectives*, vol. 40, 102192, Nov. 2026.

2. C. Devi, S. Gowri, "Traffic surveillance video-based unified road accident detection, classification, and vehicle tracking framework," *PLOS ONE*, vol. 21, no. 10, e0357111, 2026.

3. R. Lin et al., "Deep learning advances in vision-based traffic accident anticipation," arXiv:2505.07611, 2025.

4. Priyanka H., Ankitha A. C., Pratyusha Satish Rao, Uria Modi, and Chandu Naik, "Anomaly Detection in Surveillance Videos," in *Proceedings of the 20th International Conference on Evaluation of Novel Approaches to Software Engineering (ENASE)*, 2025.

5. Ultralytics, [YOLOv8 Documentation](https://docs.ultralytics.com/).

6. Kaggle, "Accident Detection from CCTV Footage," Dataset.

---

## 👨‍💻 Developed By

**SafeRoute AI Team**  
Department of Computer Science and Engineering  
Jain Institute of Technology, Davangere.

| Team Member | 
|---|
| Sneha T K |
| Sneha V Shindhe |
| Suhas G | 

---

<div align="center">

### 🚨 SafeRoute AI

**Saving Lives Through AI-Powered Detection & Automated Emergency Response.**

*Building a safer and smarter road transportation ecosystem.*

</div>
