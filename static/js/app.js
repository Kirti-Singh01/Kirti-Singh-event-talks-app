/* -----------------------------------------
   BIGQUERY RELEASE PULSE APP LOGIC (JS)
----------------------------------------- */

document.addEventListener('DOMContentLoaded', () => {
    // Application State
    const state = {
        rawEntries: [],     // Raw entries from API
        allUpdates: [],     // Atomic parsed updates across all days
        filteredUpdates: [],// Updates filtered by search and filter pills
        activeFilter: 'all',
        searchQuery: '',
        currentDraftLink: '' // Store link of card currently in modal
    };

    // DOM Selectors
    const btnRefresh = document.getElementById('btn-refresh');
    const refreshIcon = document.getElementById('refresh-icon');
    const cacheIndicator = document.getElementById('cache-indicator');
    const searchInput = document.getElementById('search-input');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const filterPillsContainer = document.getElementById('filters-pills');
    const timelineContainer = document.getElementById('timeline-container');
    const loadingState = document.getElementById('loading-state');
    const errorState = document.getElementById('error-state');
    const errorMessage = document.getElementById('error-message');
    const btnRetry = document.getElementById('btn-retry');
    const emptyState = document.getElementById('empty-state');
    const btnClearFilters = document.getElementById('btn-clear-filters');
    
    // Stat Counts DOM Elements
    const statAllCount = document.getElementById('stat-all-count');
    const statFeatureCount = document.getElementById('stat-feature-count');
    const statAnnCount = document.getElementById('stat-ann-count');
    const statIssueCount = document.getElementById('stat-issue-count');
    const statCards = document.querySelectorAll('.stat-card');

    // Tweet Modal Elements
    const tweetModal = document.getElementById('tweet-modal');
    const tweetText = document.getElementById('tweet-text');
    const charCounter = document.getElementById('char-counter');
    const progressCircle = document.getElementById('progress-ring-circle');
    const btnAddHashtags = document.getElementById('btn-add-hashtags');
    const btnCleanText = document.getElementById('btn-clean-text');
    const btnCancelTweet = document.getElementById('btn-cancel-tweet');
    const btnSubmitTweet = document.getElementById('btn-submit-tweet');
    const modalClose = document.getElementById('modal-close');

    // Circular progress ring parameters
    const progressRingRadius = 10;
    const progressRingCircumference = 2 * Math.PI * progressRingRadius;
    progressCircle.style.strokeDasharray = `${progressRingCircumference} ${progressRingCircumference}`;
    progressCircle.style.strokeDashoffset = progressRingCircumference;

    /* -----------------------------------------
       DATA FETCHING & STATE PROCESSING
    ----------------------------------------- */

    async function loadReleaseNotes(forceRefresh = false) {
        showState('loading');
        btnRefresh.disabled = true;
        refreshIcon.classList.add('spin');

        try {
            const response = await fetch(`/api/notes?refresh=${forceRefresh}`);
            const data = await response.json();

            if (data.status === 'error') {
                throw new Error(data.message);
            }

            // Update cache/live badge status
            updateSourceBadge(data.source);

            state.rawEntries = data.notes;
            processRawEntries();
            updateStatsDashboard();
            applyFilters();
            
            showState(state.allUpdates.length > 0 ? 'timeline' : 'empty');
        } catch (error) {
            console.error('Failed to load release notes:', error);
            errorMessage.textContent = error.message || 'Unable to load release notes. Please check connection and try again.';
            showState('error');
        } finally {
            btnRefresh.disabled = false;
            refreshIcon.classList.remove('spin');
        }
    }

    function updateSourceBadge(source) {
        if (source === 'network') {
            cacheIndicator.className = 'cache-badge text-network';
            cacheIndicator.innerHTML = '<i class="fa-solid fa-cloud-arrow-down" style="color: #10b981;"></i> Live Feed';
            cacheIndicator.title = "Direct network data fetched from Google Cloud Feeds";
        } else if (source === 'cache') {
            cacheIndicator.className = 'cache-badge text-cache';
            cacheIndicator.innerHTML = '<i class="fa-solid fa-server" style="color: #0ea5e9;"></i> Cached';
            cacheIndicator.title = "Displaying cached data. Click Refresh to fetch fresh notes.";
        } else {
            cacheIndicator.className = 'cache-badge text-fallback';
            cacheIndicator.innerHTML = '<i class="fa-solid fa-circle-exclamation" style="color: #f59e0b;"></i> Cache Fallback';
            cacheIndicator.title = "Network load failed; fell back to cached data.";
        }
    }

    /**
     * Splits each daily entry's XML body HTML into individual update items
     */
    function processRawEntries() {
        const parsedUpdates = [];

        state.rawEntries.forEach(entry => {
            const parser = new DOMParser();
            const doc = parser.parseFromString(entry.content, 'text/html');
            
            let currentCategory = 'General';
            let nodesBuffer = [];

            // Read child elements of content body to split by <h3>
            const childNodes = Array.from(doc.body.childNodes);
            
            childNodes.forEach(node => {
                if (node.nodeType === Node.ELEMENT_NODE && node.tagName === 'H3') {
                    // Push previous category buffer
                    if (nodesBuffer.length > 0) {
                        parsedUpdates.push(createUpdateObj(entry, currentCategory, nodesBuffer));
                        nodesBuffer = [];
                    }
                    currentCategory = node.textContent.trim();
                } else {
                    nodesBuffer.push(node);
                }
            });

            // Push final group in the buffer
            if (nodesBuffer.length > 0) {
                parsedUpdates.push(createUpdateObj(entry, currentCategory, nodesBuffer));
            }
        });

        state.allUpdates = parsedUpdates;
    }

    function createUpdateObj(originalEntry, category, nodes) {
        // Serialize nodes buffer to HTML string
        const container = document.createElement('div');
        nodes.forEach(n => container.appendChild(n.cloneNode(true)));
        
        return {
            date: originalEntry.title,
            originalId: originalEntry.id,
            link: originalEntry.link,
            category: category,
            normalizedCategory: normalizeCategory(category),
            htmlContent: container.innerHTML.trim(),
            plainTextContent: container.textContent.replace(/\s+/g, ' ').trim()
        };
    }

    function normalizeCategory(cat) {
        const c = cat.toLowerCase();
        if (c.includes('feature')) return 'feature';
        if (c.includes('announcement')) return 'announcement';
        if (c.includes('breaking')) return 'breaking';
        if (c.includes('issue')) return 'issue';
        if (c.includes('change')) return 'change';
        return 'general';
    }

    /* -----------------------------------------
       UI VIEW STATE HANDLERS
    ----------------------------------------- */

    function showState(viewName) {
        loadingState.style.display = viewName === 'loading' ? 'flex' : 'none';
        errorState.style.display = viewName === 'error' ? 'flex' : 'none';
        emptyState.style.display = viewName === 'empty' ? 'flex' : 'none';
        timelineContainer.style.display = viewName === 'timeline' ? 'flex' : 'none';
    }

    function updateStatsDashboard() {
        const counts = {
            all: state.allUpdates.length,
            feature: 0,
            announcement: 0,
            critical: 0
        };

        state.allUpdates.forEach(upd => {
            if (upd.normalizedCategory === 'feature') counts.feature++;
            else if (upd.normalizedCategory === 'announcement') counts.announcement++;
            else if (upd.normalizedCategory === 'issue' || upd.normalizedCategory === 'breaking') counts.critical++;
        });

        statAllCount.textContent = counts.all;
        statFeatureCount.textContent = counts.feature;
        statAnnCount.textContent = counts.announcement;
        statIssueCount.textContent = counts.critical;
    }

    /* -----------------------------------------
       SEARCH & TIMELINE FILTER PILLS
    ----------------------------------------- */

    function applyFilters() {
        const query = state.searchQuery.toLowerCase();
        const activeFilter = state.activeFilter;

        state.filteredUpdates = state.allUpdates.filter(upd => {
            // Category check
            if (activeFilter !== 'all') {
                if (activeFilter === 'critical') {
                    if (upd.normalizedCategory !== 'issue' && upd.normalizedCategory !== 'breaking') {
                        return false;
                    }
                } else if (upd.normalizedCategory !== activeFilter) {
                    return false;
                }
            }

            // Keyword check
            if (query) {
                const inDate = upd.date.toLowerCase().includes(query);
                const inCategory = upd.category.toLowerCase().includes(query);
                const inText = upd.plainTextContent.toLowerCase().includes(query);
                return inDate || inCategory || inText;
            }

            return true;
        });

        renderTimeline();
    }

    function renderTimeline() {
        timelineContainer.innerHTML = '';
        
        if (state.filteredUpdates.length === 0) {
            showState('empty');
            return;
        }

        showState('timeline');

        // Group filtered updates by Date
        const grouped = {};
        state.filteredUpdates.forEach(upd => {
            if (!grouped[upd.date]) {
                grouped[upd.date] = [];
            }
            grouped[upd.date].push(upd);
        });

        // Render groups
        Object.keys(grouped).forEach(date => {
            const groupDiv = document.createElement('div');
            groupDiv.className = 'timeline-group';
            
            // Header for Date group
            const headerDiv = document.createElement('div');
            headerDiv.className = 'timeline-date-header';
            headerDiv.innerHTML = `
                <div class="timeline-marker"></div>
                <div class="timeline-date-title">
                    <i class="fa-regular fa-calendar-days"></i>
                    <span>${date}</span>
                </div>
            `;
            groupDiv.appendChild(headerDiv);

            // Container for date's cards
            const cardsContainer = document.createElement('div');
            cardsContainer.className = 'timeline-entries';

            grouped[date].forEach(upd => {
                const card = document.createElement('article');
                card.className = 'release-card';
                card.dataset.id = upd.originalId;

                const categoryIcon = getCategoryIcon(upd.normalizedCategory);
                
                card.innerHTML = `
                    <div class="card-top">
                        <span class="badge badge-${upd.normalizedCategory}">
                            <i class="${categoryIcon}"></i> ${upd.category}
                        </span>
                    </div>
                    <div class="card-content">
                        ${upd.htmlContent}
                    </div>
                    <div class="card-actions">
                        <button class="btn-tweet" data-card-data="${encodeURIComponent(JSON.stringify(upd))}">
                            <i class="fa-brands fa-x-twitter"></i> Tweet Update
                        </button>
                    </div>
                `;

                // Wire up Twitter Modal trigger on the Tweet Button
                card.querySelector('.btn-tweet').addEventListener('click', (e) => {
                    const cardData = JSON.parse(decodeURIComponent(e.currentTarget.getAttribute('data-card-data')));
                    openTweetComposer(cardData);
                });

                cardsContainer.appendChild(card);
            });

            groupDiv.appendChild(cardsContainer);
            timelineContainer.appendChild(groupDiv);
        });
    }

    function getCategoryIcon(normCat) {
        switch (normCat) {
            case 'feature': return 'fa-solid fa-wand-magic-sparkles';
            case 'announcement': return 'fa-solid fa-bullhorn';
            case 'breaking': return 'fa-solid fa-fire';
            case 'issue': return 'fa-solid fa-triangle-exclamation';
            case 'change': return 'fa-solid fa-rotate';
            default: return 'fa-solid fa-info';
        }
    }

    /* -----------------------------------------
       TWITTER DRAFT COMPOSER & MODAL
    ----------------------------------------- */

    function openTweetComposer(cardData) {
        state.currentDraftLink = cardData.link;
        
        // Formulate optimal tweet draft within character boundaries
        const titleEmoji = getTweetEmoji(cardData.normalizedCategory);
        const draftHeader = `${titleEmoji} #BigQuery Release (${cardData.date}):\n\n`;
        const draftFooter = `\n\nDetails: ${cardData.link}`;
        
        // Target 280 characters limit
        const limit = 280;
        const metadataLen = draftHeader.length + draftFooter.length;
        const availableDescLen = limit - metadataLen;
        
        let desc = cardData.plainTextContent;
        if (desc.length > availableDescLen) {
            desc = desc.substring(0, availableDescLen - 3) + '...';
        }

        // Set content and open modal
        tweetText.value = `${draftHeader}${desc}${draftFooter}`;
        document.getElementById('tweet-link-preview-box').style.display = cardData.link ? 'flex' : 'none';
        if (cardData.link) {
            try {
                const domain = new URL(cardData.link).hostname;
                document.getElementById('tweet-link-domain').textContent = domain;
            } catch (e) {
                document.getElementById('tweet-link-domain').textContent = 'cloud.google.com';
            }
        }
        
        updateCharCounter();
        tweetModal.classList.add('active');
        tweetText.focus();
        
        // Put cursor at the text's description area (just before the link)
        const startPos = draftHeader.length + Math.min(desc.length, availableDescLen);
        tweetText.setSelectionRange(startPos, startPos);
    }

    function getTweetEmoji(normCat) {
        switch (normCat) {
            case 'feature': return '🚀';
            case 'announcement': return '📢';
            case 'breaking': return '⚠️';
            case 'issue': return '🔥';
            case 'change': return '🔄';
            default: return '💡';
        }
    }

    function updateCharCounter() {
        const textVal = tweetText.value;
        const len = textVal.length;
        charCounter.textContent = `${len} / 280`;

        // Progress Circle calculations
        const percentage = Math.min(len / 280, 1);
        const dashOffset = progressRingCircumference - (percentage * progressRingCircumference);
        progressCircle.style.strokeDashoffset = dashOffset;

        // Visual warnings based on limits
        if (len > 280) {
            charCounter.className = 'char-counter danger';
            progressCircle.style.stroke = '#ef4444'; // Red
            btnSubmitTweet.disabled = true;
            btnSubmitTweet.style.opacity = 0.5;
        } else if (len > 250) {
            charCounter.className = 'char-counter warning';
            progressCircle.style.stroke = '#f59e0b'; // Amber
            btnSubmitTweet.disabled = false;
            btnSubmitTweet.style.opacity = 1;
        } else {
            charCounter.className = 'char-counter';
            progressCircle.style.stroke = '#0ea5e9'; // Blue
            btnSubmitTweet.disabled = len === 0;
            btnSubmitTweet.style.opacity = len === 0 ? 0.5 : 1;
        }
    }

    function closeTweetComposer() {
        tweetModal.classList.remove('active');
    }

    /* -----------------------------------------
       EVENT LISTENERS & BINDINGS
    ----------------------------------------- */

    // Refresh Button Click
    btnRefresh.addEventListener('click', () => loadReleaseNotes(true));
    btnRetry.addEventListener('click', () => loadReleaseNotes(true));

    // Stats card click filters
    statCards.forEach(card => {
        card.addEventListener('click', () => {
            const filterValue = card.getAttribute('data-filter');
            // Update active pill styling
            const targetPill = filterPillsContainer.querySelector(`.pill[data-filter="${filterValue === 'issue-breaking' ? 'issue' : filterValue}"]`);
            if (targetPill) {
                targetPill.click();
            }
        });
    });

    // Filtering Pills Interaction
    filterPillsContainer.addEventListener('click', (e) => {
        const clickedPill = e.target.closest('.pill');
        if (!clickedPill) return;

        // Reset all active pills
        filterPillsContainer.querySelectorAll('.pill').forEach(pill => pill.classList.remove('active'));
        clickedPill.classList.add('active');

        state.activeFilter = clickedPill.getAttribute('data-filter');
        applyFilters();
    });

    // Search bar keystrokes
    searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        clearSearchBtn.style.display = state.searchQuery ? 'flex' : 'none';
        applyFilters();
    });

    // Clear search
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.searchQuery = '';
        clearSearchBtn.style.display = 'none';
        applyFilters();
        searchInput.focus();
    });

    // Clear Filters on Empty State
    btnClearFilters.addEventListener('click', () => {
        searchInput.value = '';
        state.searchQuery = '';
        clearSearchBtn.style.display = 'none';
        
        // Select 'all' pill
        const allPill = filterPillsContainer.querySelector('.pill[data-filter="all"]');
        if (allPill) allPill.click();
        
        state.activeFilter = 'all';
        applyFilters();
    });

    // Tweet text field listener
    tweetText.addEventListener('input', updateCharCounter);

    // Hashtag insert tool helper
    btnAddHashtags.addEventListener('click', () => {
        let text = tweetText.value;
        const bqHashtag = '#BigQuery';
        const gcHashtag = '#GoogleCloud';

        if (!text.includes(bqHashtag)) {
            text += ` ${bqHashtag}`;
        }
        if (!text.includes(gcHashtag)) {
            text += ` ${gcHashtag}`;
        }
        tweetText.value = text;
        updateCharCounter();
        tweetText.focus();
    });

    // Clean whitespace formatting tool helper
    btnCleanText.addEventListener('click', () => {
        let text = tweetText.value;
        // Clean double-spaces, triple-newlines, etc.
        text = text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n');
        tweetText.value = text;
        updateCharCounter();
        tweetText.focus();
    });

    // Submit Draft to Twitter Intent
    btnSubmitTweet.addEventListener('click', () => {
        const text = tweetText.value;
        const shareUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(shareUrl, '_blank', 'width=550,height=420,toolbar=0,status=0');
        closeTweetComposer();
    });

    // Modal dismiss triggers
    btnCancelTweet.addEventListener('click', closeTweetComposer);
    modalClose.addEventListener('click', closeTweetComposer);
    
    // Close modal if user clicks backdrop
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetComposer();
        }
    });

    // Close modal on ESC key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
            closeTweetComposer();
        }
    });

    /* -----------------------------------------
       APP INITIATION
    ----------------------------------------- */
    loadReleaseNotes(false);
});
