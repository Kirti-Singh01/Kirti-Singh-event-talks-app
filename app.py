import time
import urllib.request
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache configuration
CACHE_EXPIRY_SECONDS = 300  # 5 minutes
cache = {
    "data": None,
    "last_fetched": 0
}

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

def fetch_and_parse_feed():
    """Fetches the XML Atom feed and parses entries."""
    req = urllib.request.Request(
        FEED_URL,
        headers={'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'}
    )
    with urllib.request.urlopen(req) as response:
        xml_data = response.read()
    
    root = ET.fromstring(xml_data)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry_node in root.findall('atom:entry', ns):
        title_node = entry_node.find('atom:title', ns)
        id_node = entry_node.find('atom:id', ns)
        updated_node = entry_node.find('atom:updated', ns)
        
        # Link resolution (Atom feed links)
        link = ""
        links = entry_node.findall('atom:link', ns)
        for l in links:
            rel = l.attrib.get('rel', 'alternate')
            if rel == 'alternate':
                link = l.attrib.get('href', '')
                break
        if not link and links:
            link = links[0].attrib.get('href', '')
            
        content_node = entry_node.find('atom:content', ns)
        content_html = content_node.text if content_node is not None else ''
        
        title = title_node.text if title_node is not None else ''
        id_val = id_node.text if id_node is not None else ''
        updated = updated_node.text if updated_node is not None else ''
        
        entries.append({
            'title': title,
            'id': id_val,
            'updated': updated,
            'link': link,
            'content': content_html
        })
    return entries

@app.route('/')
def index():
    """Serves the front-end page."""
    return render_template('index.html')

@app.route('/api/notes')
def get_notes():
    """Fetches release notes and returns them as JSON. Supports caching and force refresh."""
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    current_time = time.time()
    
    if force_refresh or cache["data"] is None or (current_time - cache["last_fetched"]) > CACHE_EXPIRY_SECONDS:
        try:
            notes = fetch_and_parse_feed()
            cache["data"] = notes
            cache["last_fetched"] = current_time
            return jsonify({
                "status": "success",
                "source": "network",
                "notes": notes
            })
        except Exception as e:
            # If fetch fails, return cached data if available, otherwise return error
            if cache["data"] is not None:
                return jsonify({
                    "status": "warning",
                    "source": "cache_fallback",
                    "error": str(e),
                    "notes": cache["data"]
                })
            return jsonify({
                "status": "error",
                "message": f"Failed to fetch release notes: {str(e)}"
            }), 500
            
    return jsonify({
        "status": "success",
        "source": "cache",
        "notes": cache["data"]
    })

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
