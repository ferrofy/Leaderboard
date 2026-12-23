/**
 * 🏆 ESPORTS LEADERBOARD MANAGER
 * Real-time reactive client application with frosted glassmorphism & broadcast stage mode.
 */

class LeaderboardApp {
    constructor() {
        this.config = {};
        this.data = {};
        this.currentGame = null;
        this.currentTournament = null;
        this.currentMatch = 1;
        this.activePickerTeam = null;

        this.wizardState = {
            name: '',
            num_teams: 10,
            teams: [],
            num_matches: 3
        };

        this.init();
    }

    async init() {
        await this.loadInitialData();
        this.renderGameCards();
        this.bindGlobalKeys();
    }

    async loadInitialData() {
        try {
            const res = await fetch('/api/all');
            const json = await res.json();
            this.config = json.config || {};
            this.data = json.data || {};
        } catch (e) {
            console.error('Failed to load initial data:', e);
            this.showToast('⚠️ Could not connect to local server.', 'error');
        }
    }

    // ─────────────────────────────────────────────────────────────
    // NAVIGATION & SCREENS
    // ─────────────────────────────────────────────────────────────
    showScreen(screenId) {
        document.querySelectorAll('.screen-view').forEach(s => s.classList.remove('active'));
        const target = document.getElementById(screenId);
        if (target) target.classList.add('active');

        // Back button visibility
        const backBtn = document.getElementById('btn-nav-back');
        if (screenId === 'screen-games') {
            backBtn.classList.add('hidden');
            document.getElementById('active-breadcrumb').classList.add('hidden');
        } else {
            backBtn.classList.remove('hidden');
            document.getElementById('active-breadcrumb').classList.remove('hidden');
        }
    }

    navigateBack() {
        const active = document.querySelector('.screen-view.active');
        if (!active) return this.showHome();

        if (active.id === 'screen-leaderboard') {
            this.showTournaments(this.currentGame);
        } else if (active.id === 'screen-wizard') {
            this.showTournaments(this.currentGame);
        } else if (active.id === 'screen-tournaments') {
            this.showHome();
        } else {
            this.showHome();
        }
    }

    showHome() {
        this.currentGame = null;
        this.currentTournament = null;
        this.renderGameCards();
        this.showScreen('screen-games');
    }

    selectGame(game) {
        this.currentGame = game;
        this.showTournaments(game);
    }

    showTournaments(game) {
        this.currentGame = game;
        this.currentTournament = null;

        // Update Breadcrumb
        const gameChip = document.getElementById('breadcrumb-game');
        gameChip.innerText = game;
        gameChip.className = `badge-pill ${game === 'Free Fire' ? 'ff-badge' : 'bgmi-badge'}`;
        document.getElementById('breadcrumb-title').innerText = 'Tournaments';

        const tourChip = document.getElementById('tournaments-game-chip');
        tourChip.innerText = game;
        tourChip.className = `badge-pill ${game === 'Free Fire' ? 'ff-badge' : 'bgmi-badge'}`;

        this.renderTournamentList();
        this.showScreen('screen-tournaments');
    }

    renderGameCards() {
        const ffCount = Object.keys(this.data['Free Fire'] || {}).length;
        const bgmiCount = Object.keys(this.data['BGMI'] || {}).length;

        document.getElementById('ff-tournaments-count').innerText = `${ffCount} Saved`;
        document.getElementById('bgmi-tournaments-count').innerText = `${bgmiCount} Saved`;
    }

    renderTournamentList() {
        const container = document.getElementById('tournaments-container');
        const emptyState = document.getElementById('tournaments-empty-state');
        container.innerHTML = '';

        const gameTournaments = this.data[this.currentGame] || {};
        const names = Object.keys(gameTournaments);

        if (names.length === 0) {
            container.classList.add('hidden');
            emptyState.classList.remove('hidden');
            return;
        }

        container.classList.remove('hidden');
        emptyState.classList.add('hidden');

        names.forEach(name => {
            const t = gameTournaments[name];
            const card = document.createElement('div');
            card.className = 'tournament-item-card glass-panel';

            const teamsCount = t.teams ? t.teams.length : 0;
            const matchesCount = t.num_matches || 0;

            card.innerHTML = `
                <div class="t-card-header">
                    <h3 class="t-card-name">🏆 ${this.escapeHtml(name)}</h3>
                    <span class="badge-pill ${this.currentGame === 'Free Fire' ? 'ff-badge' : 'bgmi-badge'}">${this.currentGame}</span>
                </div>
                <div class="t-card-meta">
                    <span>👥 <strong>${teamsCount}</strong> Teams</span>
                    <span>•</span>
                    <span>🎮 <strong>${matchesCount}</strong> Matches</span>
                </div>
                <div class="t-card-actions">
                    <button class="primary-btn glow-btn" onclick="app.openLeaderboard('${this.escapeHtml(name)}')">
                        <span>Open Leaderboard &rarr;</span>
                    </button>
                    <button class="delete-icon-btn" onclick="app.confirmDeleteTournament('${this.escapeHtml(name)}')" title="Delete Tournament">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/></svg>
                    </button>
                </div>
            `;
            container.appendChild(card);
        });
    }

    // ─────────────────────────────────────────────────────────────
    // TOURNAMENT CREATION WIZARD
    // ─────────────────────────────────────────────────────────────
    startCreateWizard() {
        const maxTeams = this.config[this.currentGame]?.position_points?.length || 16;
        this.wizardState = {
            name: '',
            num_teams: Math.min(10, maxTeams),
            teams: [],
            num_matches: 3
        };

        document.getElementById('wizard-tournament-name').value = '';
        document.getElementById('wizard-max-teams-desc').innerText = `Select squads (Min 2, Max ${maxTeams} for ${this.currentGame}).`;

        // Render team count options
        const countBox = document.getElementById('team-count-options');
        countBox.innerHTML = '';
        const options = this.currentGame === 'Free Fire' ? [6, 8, 10, 12] : [8, 10, 12, 16];
        options.forEach(opt => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `count-pill ${opt === this.wizardState.num_teams ? 'active' : ''}`;
            btn.innerText = `${opt} Teams`;
            btn.onclick = () => this.setTeamCount(opt);
            countBox.appendChild(btn);
        });

        document.getElementById('wizard-custom-teams').value = this.wizardState.num_teams;
        document.getElementById('wizard-custom-teams').max = maxTeams;

        this.setWizardStep(1);
        this.showScreen('screen-wizard');
    }

    setWizardStep(step) {
        document.querySelectorAll('.wizard-step-pane').forEach(p => p.classList.remove('active'));
        document.getElementById(`wizard-step-${step}`).classList.add('active');

        document.querySelectorAll('.step-indicator').forEach(ind => {
            const s = parseInt(ind.getAttribute('data-step'));
            ind.classList.remove('active', 'completed');
            if (s === step) ind.classList.add('active');
            else if (s < step) ind.classList.add('completed');
        });
    }

    setWizardName(name) {
        document.getElementById('wizard-tournament-name').value = name;
    }

    setTeamCount(count) {
        this.wizardState.num_teams = count;
        document.getElementById('wizard-custom-teams').value = count;
        document.querySelectorAll('.count-pill').forEach(b => {
            b.classList.toggle('active', b.innerText.startsWith(`${count} `));
        });
    }

    setMatchCount(count) {
        this.wizardState.num_matches = count;
        document.getElementById('wizard-custom-matches').value = count;
        document.querySelectorAll('.match-pill').forEach(b => {
            b.classList.toggle('active', b.innerText.startsWith(`${count} `));
        });
    }

    wizardNext(step) {
        if (step === 2) {
            const name = document.getElementById('wizard-tournament-name').value.trim();
            if (!name) {
                this.showToast('⚠️ Please enter a tournament name.', 'warning');
                return;
            }
            if (this.data[this.currentGame] && this.data[this.currentGame][name]) {
                this.showToast('⚠️ A tournament with this name already exists.', 'warning');
                return;
            }
            this.wizardState.name = name;
        } else if (step === 3) {
            const customVal = parseInt(document.getElementById('wizard-custom-teams').value);
            const maxTeams = this.config[this.currentGame]?.position_points?.length || 16;
            if (isNaN(customVal) || customVal < 2 || customVal > maxTeams) {
                this.showToast(`⚠️ Please choose between 2 and ${maxTeams} teams.`, 'warning');
                return;
            }
            this.wizardState.num_teams = customVal;
            this.renderTeamInputs(customVal);
        } else if (step === 4) {
            const inputs = document.querySelectorAll('.team-input-field');
            const teamNames = Array.from(inputs).map(inp => inp.value.trim());

            if (teamNames.some(t => !t)) {
                this.showToast('⚠️ Please fill in all team names.', 'warning');
                return;
            }
            const unique = new Set(teamNames);
            if (unique.size !== teamNames.length) {
                this.showToast('⚠️ Every team name must be unique.', 'warning');
                return;
            }
            this.wizardState.teams = teamNames;

            // Update Summary
            document.getElementById('sum-game').innerText = this.currentGame;
            document.getElementById('sum-name').innerText = this.wizardState.name;
            document.getElementById('sum-teams').innerText = `${this.wizardState.num_teams} Squads`;
            document.getElementById('sum-matches').innerText = `${this.wizardState.num_matches} Matches`;
        }

        this.setWizardStep(step);
    }

    renderTeamInputs(count) {
        const container = document.getElementById('wizard-team-inputs');
        container.innerHTML = '';
        for (let i = 1; i <= count; i++) {
            const card = document.createElement('div');
            card.className = 'team-input-card';
            card.innerHTML = `
                <span class="team-slot-badge">#${i}</span>
                <input type="text" class="glass-input team-input-field" value="Team ${i}" data-index="${i}">
            `;
            container.appendChild(card);
        }
    }

    autofillEsportsNames() {
        const proTeams = [
            "Team Soul", "GodLike", "Global Esports", "Carnival Gaming",
            "Orangutan", "Blind Esports", "Team XSpark", "Reckoning",
            "Entity Gaming", "Team Tamilas", "Hydra", "Medal Esports",
            "Numen Gaming", "8Bit", "WindGod", "Autobotz"
        ];
        const inputs = document.querySelectorAll('.team-input-field');
        inputs.forEach((inp, idx) => {
            inp.value = proTeams[idx] || `Pro Team ${idx + 1}`;
        });
    }

    autofillAlphabetNames() {
        const alpha = ["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliet", "Kilo", "Lima", "Mike", "November", "Oscar", "Papa"];
        const inputs = document.querySelectorAll('.team-input-field');
        inputs.forEach((inp, idx) => {
            inp.value = `Team ${alpha[idx] || (idx + 1)}`;
        });
    }

    cancelWizard() {
        this.showTournaments(this.currentGame);
    }

    async finalizeTournamentCreation() {
        const customMatches = parseInt(document.getElementById('wizard-custom-matches').value);
        if (isNaN(customMatches) || customMatches < 1) {
            this.showToast('⚠️ Please specify at least 1 match.', 'warning');
            return;
        }
        this.wizardState.num_matches = customMatches;

        try {
            const res = await fetch('/api/tournament/create', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    game: this.currentGame,
                    name: this.wizardState.name,
                    teams: this.wizardState.teams,
                    num_matches: this.wizardState.num_matches
                })
            });
            const data = await res.json();
            if (data.status === 'ok') {
                await this.loadInitialData();
                this.showToast(`✅ Tournament "${this.wizardState.name}" created!`, 'success');
                this.openLeaderboard(this.wizardState.name);
            } else {
                this.showToast(`❌ Error: ${data.message}`, 'error');
            }
        } catch (e) {
            console.error('Failed to create tournament:', e);
            this.showToast('❌ Server error creating tournament.', 'error');
        }
    }

    async confirmDeleteTournament(name) {
        if (!confirm(`Are you sure you want to permanently delete "${name}"?\nThis cannot be undone.`)) {
            return;
        }

        try {
            const res = await fetch('/api/tournament/delete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ game: this.currentGame, name })
            });
            const json = await res.json();
            if (json.status === 'ok') {
                await this.loadInitialData();
                this.showToast(`🗑️ "${name}" deleted.`, 'info');
                this.renderTournamentList();
            }
        } catch (e) {
            this.showToast('❌ Failed to delete tournament.', 'error');
        }
    }

    // ─────────────────────────────────────────────────────────────
    // LEADERBOARD VIEW
    // ─────────────────────────────────────────────────────────────
    openLeaderboard(name) {
        this.currentTournament = name;
        const tdata = this.data[this.currentGame][name];
        if (!tdata) return;

        // Header info
        document.getElementById('lb-tournament-name').innerText = name;
        const gameBadge = document.getElementById('lb-game-badge');
        gameBadge.innerText = this.currentGame;
        gameBadge.className = `badge-pill ${this.currentGame === 'Free Fire' ? 'ff-badge' : 'bgmi-badge'}`;

        document.getElementById('breadcrumb-title').innerText = name;

        // Render Tabs
        this.renderLeaderboardTabs(tdata.num_matches);
        this.switchLeaderboardTab(1);

        this.showScreen('screen-leaderboard');
    }

    renderLeaderboardTabs(numMatches) {
        const container = document.getElementById('match-tabs-list');
        container.innerHTML = '';

        for (let i = 1; i <= numMatches; i++) {
            const btn = document.createElement('button');
            btn.className = `tab-btn ${i === this.currentMatch ? 'active' : ''}`;
            btn.innerText = `Match ${i}`;
            btn.onclick = () => this.switchLeaderboardTab(i);
            container.appendChild(btn);
        }

        // Overall Standings tab
        const overallBtn = document.createElement('button');
        overallBtn.className = 'tab-btn tab-overall';
        overallBtn.innerText = '📊 Overall Standings';
        overallBtn.onclick = () => this.switchLeaderboardTab('overall');
        container.appendChild(overallBtn);
    }

    switchLeaderboardTab(tab) {
        this.currentMatch = tab;
        document.querySelectorAll('.tab-btn').forEach(b => {
            const text = b.innerText;
            if (tab === 'overall') {
                b.classList.toggle('active', text.includes('Overall Standings'));
            } else {
                b.classList.toggle('active', text === `Match ${tab}`);
            }
        });

        const matchPane = document.getElementById('tab-pane-match');
        const overallPane = document.getElementById('tab-pane-overall');

        if (tab === 'overall') {
            matchPane.classList.remove('active');
            overallPane.classList.add('active');
            document.getElementById('lb-match-badge').innerText = 'GRAND FINALS';
            this.renderOverallStandings();
        } else {
            overallPane.classList.remove('active');
            matchPane.classList.add('active');
            document.getElementById('lb-match-badge').innerText = `MATCH ${tab} ACTIVE`;
            this.renderMatchRows(tab);
        }
    }

    // ─────────────────────────────────────────────────────────────
    // MATCH TAB RENDERING & LIVE SCORING
    // ─────────────────────────────────────────────────────────────
    renderMatchRows(matchNum) {
        const tdata = this.data[this.currentGame][this.currentTournament];
        const matchData = tdata.matches[String(matchNum)] || {};
        const tbody = document.getElementById('match-rows-body');
        tbody.innerHTML = '';

        // Update match rules preview
        const pts = this.config[this.currentGame]?.position_points || [];
        const top3 = pts.slice(0, 3).map((p, idx) => `${idx + 1}${['st', 'nd', 'rd'][idx]}: ${p} pts`).join(' | ');
        document.getElementById('match-rules-summary').innerText = top3;

        tdata.teams.forEach((team, idx) => {
            const tr = document.createElement('tr');
            tr.setAttribute('data-team', team);

            const teamMatch = matchData[team] || { position: 0, kills: 0 };
            const pos = teamMatch.position || 0;
            const kills = teamMatch.kills || 0;

            const posPts = this.calcPosPoints(pos);
            const killPts = kills * (this.config[this.currentGame]?.kill_points || 1);
            const total = posPts + killPts;

            // Pill class
            let pillClass = '';
            let posLabel = pos > 0 ? `#${pos}` : 'Select Rank';
            let posPrefix = '';
            if (pos === 1) { pillClass = 'pos-1'; posPrefix = '👑 '; }
            else if (pos === 2) { pillClass = 'pos-2'; posPrefix = '🥈 '; }
            else if (pos === 3) { pillClass = 'pos-3'; posPrefix = '🥉 '; }

            tr.innerHTML = `
                <td class="td-num">#${idx + 1}</td>
                <td class="td-team">
                    <div class="team-badge-flex">
                        <div class="team-avatar-pill">${team.substring(0, 2).toUpperCase()}</div>
                        <span>${this.escapeHtml(team)}</span>
                    </div>
                </td>
                <td class="td-pos">
                    <div class="position-pill-control">
                        <button type="button" class="position-pill-btn ${pillClass}" onclick="app.openPositionPicker('${this.escapeHtml(team)}')">
                            <span>${posPrefix}${posLabel}</span>
                            <span class="pts-badge-mini">(${posPts} pts)</span>
                        </button>
                        <button type="button" class="step-adj-btn" onclick="app.adjustTeamPosition('${this.escapeHtml(team)}', -1)" title="Raise rank (1 is top)">▲</button>
                        <button type="button" class="step-adj-btn" onclick="app.adjustTeamPosition('${this.escapeHtml(team)}', 1)" title="Lower rank">▼</button>
                    </div>
                </td>
                <td class="td-kills">
                    <div class="kills-stepper-capsule">
                        <button type="button" class="stepper-btn" onclick="app.adjustTeamKills('${this.escapeHtml(team)}', -1)">−</button>
                        <input type="number" class="stepper-input team-kills-input" min="0" max="99" value="${kills}" onchange="app.onKillsDirectChange('${this.escapeHtml(team)}', this.value)">
                        <button type="button" class="stepper-btn" onclick="app.adjustTeamKills('${this.escapeHtml(team)}', 1)">+</button>
                    </div>
                </td>
                <td class="td-pos-pts" id="pos-pts-${this.sanitizeId(team)}">${posPts}</td>
                <td class="td-kill-pts" id="kill-pts-${this.sanitizeId(team)}">${killPts}</td>
                <td class="td-total-pts">
                    <span class="total-pts-pill" id="total-pts-${this.sanitizeId(team)}">${total}</span>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    calcPosPoints(pos) {
        if (!pos || pos <= 0) return 0;
        const pts = this.config[this.currentGame]?.position_points || [];
        return pts[pos - 1] !== undefined ? pts[pos - 1] : 0;
    }

    // ─────────────────────────────────────────────────────────────
    // POSITION PICKER POPOVER
    // ─────────────────────────────────────────────────────────────
    openPositionPicker(team) {
        this.activePickerTeam = team;
        document.getElementById('picker-team-name').innerText = `Assign Position: ${team}`;

        const grid = document.getElementById('picker-positions-grid');
        grid.innerHTML = '';

        const maxTeams = this.data[this.currentGame][this.currentTournament].teams.length;
        const currentPos = this.data[this.currentGame][this.currentTournament].matches[String(this.currentMatch)][team]?.position || 0;

        for (let i = 1; i <= maxTeams; i++) {
            const pts = this.calcPosPoints(i);
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = `pos-choice-btn ${i === currentPos ? 'rank-1' : ''}`;

            let icon = '';
            if (i === 1) icon = '👑 ';
            else if (i === 2) icon = '🥈 ';
            else if (i === 3) icon = '🥉 ';

            btn.innerHTML = `
                <span class="pos-choice-rank">${icon}#${i}</span>
                <span class="pos-choice-pts">+${pts} pts</span>
            `;
            btn.onclick = () => this.selectPosition(i);
            grid.appendChild(btn);
        }

        document.getElementById('position-picker-modal').classList.remove('hidden');
    }

    closePositionPicker(event) {
        if (event && event.target && !event.target.classList.contains('custom-modal-backdrop') && !event.target.classList.contains('close-x-btn')) {
            return;
        }
        document.getElementById('position-picker-modal').classList.add('hidden');
        this.activePickerTeam = null;
    }

    selectPosition(pos) {
        if (!this.activePickerTeam) return;
        const team = this.activePickerTeam;
        const tdata = this.data[this.currentGame][this.currentTournament];
        const matchData = tdata.matches[String(this.currentMatch)];

        // Check for duplicate position warning
        const existing = Object.entries(matchData).find(([t, d]) => t !== team && d.position === pos);
        if (existing) {
            this.showToast(`⚠️ Position #${pos} was previously assigned to ${existing[0]}. Updating now.`, 'info');
            existing[1].position = 0; // swap or clear
        }

        if (!matchData[team]) matchData[team] = { position: 0, kills: 0 };
        matchData[team].position = pos;

        document.getElementById('position-picker-modal').classList.add('hidden');
        this.renderMatchRows(this.currentMatch);
        this.markUnsaved();
    }

    adjustTeamPosition(team, delta) {
        const tdata = this.data[this.currentGame][this.currentTournament];
        const matchData = tdata.matches[String(this.currentMatch)];
        const maxTeams = tdata.teams.length;

        if (!matchData[team]) matchData[team] = { position: 0, kills: 0 };
        let cur = matchData[team].position || 0;

        if (cur === 0) cur = 1;
        else cur += delta;

        if (cur < 1) cur = 1;
        if (cur > maxTeams) cur = maxTeams;

        matchData[team].position = cur;
        this.renderMatchRows(this.currentMatch);
        this.markUnsaved();
    }

    adjustTeamKills(team, delta) {
        const tdata = this.data[this.currentGame][this.currentTournament];
        const matchData = tdata.matches[String(this.currentMatch)];

        if (!matchData[team]) matchData[team] = { position: 0, kills: 0 };
        let cur = matchData[team].kills || 0;
        cur = Math.max(0, cur + delta);
        matchData[team].kills = cur;

        this.renderMatchRows(this.currentMatch);
        this.markUnsaved();
    }

    onKillsDirectChange(team, val) {
        const kills = Math.max(0, parseInt(val) || 0);
        const tdata = this.data[this.currentGame][this.currentTournament];
        const matchData = tdata.matches[String(this.currentMatch)];

        if (!matchData[team]) matchData[team] = { position: 0, kills: 0 };
        matchData[team].kills = kills;

        this.renderMatchRows(this.currentMatch);
        this.markUnsaved();
    }

    markUnsaved() {
        const ind = document.getElementById('save-status-indicator');
        if (ind) {
            ind.innerHTML = `<span class="status-dot" style="background:#ff9800;"></span> Unsaved changes in Match ${this.currentMatch}`;
        }
    }

    async saveCurrentMatchData() {
        try {
            const res = await fetch('/api/tournament/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    game: this.currentGame,
                    name: this.currentTournament,
                    data: this.data[this.currentGame][this.currentTournament]
                })
            });
            const json = await res.json();
            if (json.status === 'ok') {
                const ind = document.getElementById('save-status-indicator');
                if (ind) {
                    ind.innerHTML = `<span class="status-dot"></span> All changes saved`;
                }
                this.showToast(`💾 Match ${this.currentMatch} data saved successfully!`, 'success');
            }
        } catch (e) {
            console.error('Save failed:', e);
            this.showToast('❌ Failed to save match data.', 'error');
        }
    }

    // ─────────────────────────────────────────────────────────────
    // OVERALL STANDINGS & PODIUM
    // ─────────────────────────────────────────────────────────────
    renderOverallStandings() {
        const tdata = this.data[this.currentGame][this.currentTournament];
        const teams = tdata.teams;
        const numMatches = tdata.num_matches;
        const kp = this.config[this.currentGame]?.kill_points || 1;

        // Calculate each team's full stats
        const rows = teams.map(team => {
            const matchPts = [];
            let totalKills = 0;
            let totalPosPts = 0;
            let grandTotal = 0;

            for (let m = 1; m <= numMatches; m++) {
                const md = tdata.matches[String(m)]?.[team] || { position: 0, kills: 0 };
                const pPts = this.calcPosPoints(md.position);
                const kPts = (md.kills || 0) * kp;
                const mTotal = pPts + kPts;

                matchPts.push(mTotal);
                totalKills += (md.kills || 0);
                totalPosPts += pPts;
                grandTotal += mTotal;
            }

            return {
                team,
                matchPts,
                totalKills,
                totalPosPts,
                totalKillPts: totalKills * kp,
                grandTotal
            };
        });

        // Official esports tiebreaker: Sort by grandTotal DESC, then totalKills DESC
        rows.sort((a, b) => b.grandTotal - a.grandTotal || b.totalKills - a.totalKills);

        // Render Podium (2nd Place, 1st Place, 3rd Place order for classic stage visual)
        this.renderPodium(rows);

        // Render Table Header
        const thead = document.getElementById('overall-table-head');
        let headerHtml = `
            <tr>
                <th class="th-num">RANK</th>
                <th class="th-team">TEAM NAME</th>
        `;
        for (let m = 1; m <= numMatches; m++) {
            headerHtml += `<th style="text-align:center;">M${m}</th>`;
        }
        headerHtml += `
                <th style="text-align:center;">TOTAL FRAGS</th>
                <th style="text-align:center;">POS PTS</th>
                <th style="text-align:center;">KILL PTS</th>
                <th style="text-align:center;" class="th-total">GRAND TOTAL</th>
            </tr>
        `;
        thead.innerHTML = headerHtml;

        // Render Rows
        const tbody = document.getElementById('overall-rows-body');
        tbody.innerHTML = '';

        rows.forEach((r, idx) => {
            const tr = document.createElement('tr');
            let rankClass = '';
            let medal = `#${idx + 1}`;
            if (idx === 0) { rankClass = 'overall-row-1'; medal = '🥇 1st'; }
            else if (idx === 1) { rankClass = 'overall-row-2'; medal = '🥈 2nd'; }
            else if (idx === 2) { rankClass = 'overall-row-3'; medal = '🥉 3rd'; }

            tr.className = rankClass;

            let matchesCols = '';
            r.matchPts.forEach(pt => {
                matchesCols += `<td style="text-align:center; font-family:var(--font-heading); font-size:16px; color:var(--text-secondary);">${pt}</td>`;
            });

            tr.innerHTML = `
                <td class="td-num" style="font-weight:800; font-size:20px;">${medal}</td>
                <td class="td-team">
                    <div class="team-badge-flex">
                        <div class="team-avatar-pill">${r.team.substring(0, 2).toUpperCase()}</div>
                        <span>${this.escapeHtml(r.team)}</span>
                    </div>
                </td>
                ${matchesCols}
                <td style="text-align:center; font-family:var(--font-heading); font-size:20px; font-weight:700; color:var(--neon-green);">${r.totalKills}</td>
                <td style="text-align:center; font-family:var(--font-heading); font-size:18px; color:var(--gold);">${r.totalPosPts}</td>
                <td style="text-align:center; font-family:var(--font-heading); font-size:18px; color:var(--neon-green);">${r.totalKillPts}</td>
                <td style="text-align:center;">
                    <span class="overall-grand-total">${r.grandTotal}</span>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }

    renderPodium(sortedRows) {
        const container = document.getElementById('overall-podium-container');
        container.innerHTML = '';

        const r1 = sortedRows[0];
        const r2 = sortedRows[1];
        const r3 = sortedRows[2];

        // 2nd Place Card
        if (r2) {
            container.appendChild(this.createPodiumCard(2, r2, '🥈', 'rank-2'));
        }
        // 1st Place Champion Card
        if (r1) {
            container.appendChild(this.createPodiumCard(1, r1, '👑', 'rank-1'));
        }
        // 3rd Place Card
        if (r3) {
            container.appendChild(this.createPodiumCard(3, r3, '🥉', 'rank-3'));
        }
    }

    createPodiumCard(rank, data, medalIcon, rankClass) {
        const div = document.createElement('div');
        div.className = `podium-card glass-panel ${rankClass}`;
        div.innerHTML = `
            <div class="podium-medal-badge">${medalIcon}</div>
            <div class="badge-pill ${rank === 1 ? 'gold-badge' : 'bgmi-badge'}" style="margin:0 auto 10px; display:inline-block;">
                ${rank === 1 ? 'CHAMPION' : (rank === 2 ? 'RUNNER UP' : '3RD PLACE')}
            </div>
            <h3 class="podium-team-name">${this.escapeHtml(data.team)}</h3>
            <div class="podium-score-huge">${data.grandTotal} <span style="font-size:18px; font-weight:600;">PTS</span></div>
            <div class="podium-sub-stat">💀 ${data.totalKills} Total Frags</div>
        `;
        return div;
    }

    // ─────────────────────────────────────────────────────────────
    // SCORING RULES MODAL
    // ─────────────────────────────────────────────────────────────
    openScoringModal() {
        // Free Fire List
        const ffContainer = document.getElementById('ff-points-list');
        ffContainer.innerHTML = '';
        const ffPts = this.config['Free Fire']?.position_points || [];
        ffPts.forEach((p, idx) => {
            const row = document.createElement('div');
            row.className = 'point-row-item';
            row.innerHTML = `
                <span>${idx === 0 ? '👑' : ''} ${idx + 1}${['st', 'nd', 'rd'][idx] || 'th'} Place</span>
                <strong style="color:var(--gold);">${p} Points</strong>
            `;
            ffContainer.appendChild(row);
        });

        // BGMI List
        const bgmiContainer = document.getElementById('bgmi-points-list');
        bgmiContainer.innerHTML = '';
        const bgmiPts = this.config['BGMI']?.position_points || [];
        bgmiPts.forEach((p, idx) => {
            const row = document.createElement('div');
            row.className = 'point-row-item';
            row.innerHTML = `
                <span>${idx === 0 ? '👑' : ''} ${idx + 1}${['st', 'nd', 'rd'][idx] || 'th'} Place</span>
                <strong style="color:var(--gold);">${p} Points</strong>
            `;
            bgmiContainer.appendChild(row);
        });

        document.getElementById('scoring-rules-modal').classList.remove('hidden');
    }

    closeScoringModal(event) {
        if (event && event.target && !event.target.classList.contains('custom-modal-backdrop') && !event.target.classList.contains('close-x-btn') && !event.target.classList.contains('glow-btn')) {
            return;
        }
        document.getElementById('scoring-rules-modal').classList.add('hidden');
    }

    // ─────────────────────────────────────────────────────────────
    // BROADCAST / TV / BIG SCREEN MODE
    // ─────────────────────────────────────────────────────────────
    toggleBroadcastMode() {
        document.body.classList.toggle('broadcast-mode');
        const isBroad = document.body.classList.contains('broadcast-mode');
        const btn = document.getElementById('btn-broadcast-mode');
        btn.classList.toggle('active', isBroad);
        this.showToast(isBroad ? '📺 Stage / Big Screen Display Mode Enabled' : '🖥️ Standard Mode Restored', 'info');
    }

    toggleFullscreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(() => {});
        } else {
            if (document.exitFullscreen) document.exitFullscreen();
        }
    }

    // ─────────────────────────────────────────────────────────────
    // EXPORT FEATURES (PNG GENERATOR & CLIPBOARD)
    // ─────────────────────────────────────────────────────────────
    exportLeaderboardPNG() {
        const tdata = this.data[this.currentGame][this.currentTournament];
        if (!tdata) return;

        // Calculate rows
        const kp = this.config[this.currentGame]?.kill_points || 1;
        const rows = tdata.teams.map(team => {
            let totalKills = 0;
            let grandTotal = 0;
            for (let m = 1; m <= tdata.num_matches; m++) {
                const md = tdata.matches[String(m)]?.[team] || { position: 0, kills: 0 };
                grandTotal += this.calcPosPoints(md.position) + ((md.kills || 0) * kp);
                totalKills += (md.kills || 0);
            }
            return { team, totalKills, grandTotal };
        });
        rows.sort((a, b) => b.grandTotal - a.grandTotal || b.totalKills - a.totalKills);

        // Render directly onto high-res canvas (1920x1080)
        const canvas = document.getElementById('export-canvas');
        canvas.width = 1920;
        canvas.height = 1080;
        const ctx = canvas.getContext('2d');

        // Background Gradient
        const grad = ctx.createLinearGradient(0, 0, 1920, 1080);
        grad.addColorStop(0, '#060814');
        grad.addColorStop(0.5, '#0a0f26');
        grad.addColorStop(1, '#050710');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 1920, 1080);

        // Header Title
        ctx.fillStyle = '#00d2ff';
        ctx.font = 'bold 36px "Rajdhani", sans-serif';
        ctx.fillText(this.currentGame.toUpperCase() + ' OFFICIAL ESPORTS', 100, 90);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 54px "Rajdhani", sans-serif';
        ctx.fillText(this.currentTournament.toUpperCase(), 100, 150);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '600 24px "Inter", sans-serif';
        ctx.fillText(`STANDINGS AFTER ${tdata.num_matches} MATCHES`, 100, 190);

        // Table Header
        let y = 250;
        ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.fillRect(100, y, 1720, 54);

        ctx.fillStyle = '#00d2ff';
        ctx.font = 'bold 22px "Rajdhani", sans-serif';
        ctx.fillText('RANK', 130, y + 36);
        ctx.fillText('TEAM NAME', 280, y + 36);
        ctx.fillText('FRAGS', 1350, y + 36);
        ctx.fillText('TOTAL POINTS', 1600, y + 36);

        // Table Rows
        y += 64;
        rows.slice(0, 12).forEach((r, idx) => {
            ctx.fillStyle = idx % 2 === 0 ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.2)';
            if (idx === 0) ctx.fillStyle = 'rgba(255, 200, 55, 0.15)';
            ctx.fillRect(100, y, 1720, 56);

            // Rank
            ctx.fillStyle = idx === 0 ? '#ffc837' : (idx === 1 ? '#d1d5db' : (idx === 2 ? '#e09f67' : '#94a3b8'));
            ctx.font = 'bold 28px "Rajdhani", sans-serif';
            ctx.fillText(idx === 0 ? '🥇 1ST' : (idx === 1 ? '🥈 2ND' : (idx === 2 ? '🥉 3RD' : `#${idx + 1}`)), 130, y + 38);

            // Team Name
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 26px "Inter", sans-serif';
            ctx.fillText(r.team, 280, y + 38);

            // Kills
            ctx.fillStyle = '#00e676';
            ctx.font = 'bold 28px "Rajdhani", sans-serif';
            ctx.fillText(String(r.totalKills), 1360, y + 38);

            // Total Points
            ctx.fillStyle = idx === 0 ? '#ffc837' : '#ffffff';
            ctx.font = 'bold 36px "Rajdhani", sans-serif';
            ctx.fillText(String(r.grandTotal), 1640, y + 40);

            y += 62;
        });

        // Trigger Download
        const link = document.createElement('a');
        link.download = `${this.currentTournament.replace(/\s+/g, '_')}_Standings.png`;
        link.href = canvas.toDataURL('image/png');
        link.click();

        this.showToast('📸 High-resolution Leaderboard PNG downloaded!', 'success');
    }

    copyStandingsText() {
        const tdata = this.data[this.currentGame][this.currentTournament];
        if (!tdata) return;

        const kp = this.config[this.currentGame]?.kill_points || 1;
        const rows = tdata.teams.map(team => {
            let totalKills = 0;
            let grandTotal = 0;
            for (let m = 1; m <= tdata.num_matches; m++) {
                const md = tdata.matches[String(m)]?.[team] || { position: 0, kills: 0 };
                grandTotal += this.calcPosPoints(md.position) + ((md.kills || 0) * kp);
                totalKills += (md.kills || 0);
            }
            return { team, totalKills, grandTotal };
        });
        rows.sort((a, b) => b.grandTotal - a.grandTotal || b.totalKills - a.totalKills);

        let text = `🏆 **${this.currentTournament.toUpperCase()} — OVERALL STANDINGS**\n`;
        text += `Game: ${this.currentGame} | Matches: ${tdata.num_matches}\n\n`;
        text += `Rank | Team Name | Frags | Total Pts\n`;
        text += `----------------------------------------\n`;

        rows.forEach((r, idx) => {
            const medal = idx === 0 ? '🥇' : (idx === 1 ? '🥈' : (idx === 2 ? '🥉' : `#${idx + 1}`));
            text += `${medal} | ${r.team} | ${r.totalKills} kills | ${r.grandTotal} pts\n`;
        });

        navigator.clipboard.writeText(text).then(() => {
            this.showToast('📋 Standings table copied for Discord / WhatsApp!', 'success');
        }).catch(() => {
            this.showToast('⚠️ Could not write to clipboard.', 'error');
        });
    }

    // ─────────────────────────────────────────────────────────────
    // HELPERS & TOASTS
    // ─────────────────────────────────────────────────────────────
    showToast(message, type = 'info') {
        const shelf = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = 'toast-msg';

        if (type === 'error') toast.style.borderLeftColor = 'var(--danger)';
        else if (type === 'warning') toast.style.borderLeftColor = 'var(--gold)';
        else if (type === 'success') toast.style.borderLeftColor = 'var(--neon-green)';

        toast.innerText = message;
        shelf.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            toast.style.transform = 'translateY(10px)';
            toast.style.transition = 'all 0.3s ease';
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    }

    bindGlobalKeys() {
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                this.closePositionPicker();
                this.closeScoringModal();
            }
        });
    }

    escapeHtml(str) {
        if (!str) return '';
        return String(str).replace(/[&<>"']/g, m => ({
            '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
        })[m]);
    }

    sanitizeId(str) {
        return String(str).replace(/[^a-zA-Z0-9]/g, '_');
    }
}

// Global instance
window.app = new LeaderboardApp();
