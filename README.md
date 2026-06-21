# BigQuery Release Pulse

A premium dark-themed, glassmorphic Python Flask web application that parses the official Google Cloud BigQuery RSS/Atom release notes feed, parses dates and types of updates dynamically, allows fuzzy search and pill-based filtering, and features an integrated Twitter/X Draft Compose widget to quickly preview and share updates.

---

## 🌟 Key Features

1. **Live Feed Engine**: Fetches official release XML from Google Cloud, parses XML namespaces, and uses standard libraries to deliver a seamless REST API.
2. **Day-by-Day Updates Splitting**: Splices HTML payloads inside the RSS feed by header tags (`<h3>`) to itemize updates individually, classifying them as *Features*, *Announcements*, *Issues*, *Breaking Changes*, or *General Changes*.
3. **Advanced Filtering & Fuzzy Search**: 
   - Interactive KPI stats widgets show live counts.
   - Filter pills allow sorting by categories.
   - Real-time search matches keywords against titles, contents, and update descriptions.
4. **Smart Twitter Intent Composer**:
   - Opens a custom styled draft mockup of X's compose panel.
   - Automatically generates a draft tweet summarizing the release note details.
   - Enforces character limits by dynamically truncating description texts to fit within 280 characters, preserving the main title and the source link.
   - Includes custom tools to append hashtags (#BigQuery, #GoogleCloud) and clean duplicate white spacing/carriage returns.
   - Interactive SVG character counting ring shifts from Blue ➡️ Yellow ➡️ Red as limits approach.
5. **Glassmorphism Theme & Micro-Animations**:
   - Google Font `Plus Jakarta Sans` typography.
   - Responsive flexbox timelines.
   - Floating background glowing gradients.
   - Smooth element transitions.

---

## 📂 Project Structure

```
bq-releases-notes/
├── app.py                     # Python Flask backend & XML parsing engine
├── requirements.txt           # Python dependency specifications
├── templates/
│   └── index.html             # UI structure & Twitter compose modal
└── static/
    ├── css/
    │   └── style.css          # Core styles, glassmorphic cards, animations
    └── js/
        └── app.js             # HTML parsing, fuzzy filter state, Twitter logic
```

---

## 🚀 How to Run the Application

Follow these quick commands to spin up the local server on Windows:

### 1. Open Terminal & Navigate to Project Directory
Navigate to your project folder:
```powershell
cd "C:\Users\KIRTI SINGH\agy-cli-projects\bq-releases-notes"
```

### 2. Set Up a Virtual Environment (Recommended)
Create and activate a python virtual environment:
```powershell
python -m venv venv
# Activate virtual environment on Windows:
.\venv\Scripts\Activate.ps1
```

### 3. Install Dependencies
Install the required packages using pip:
```powershell
pip install -r requirements.txt
```

### 4. Run the Flask App
Launch the Flask development server:
```powershell
python app.py
```

### 5. Access the Web Application
Open your web browser and navigate to:
```
http://127.0.0.1:5000
```
