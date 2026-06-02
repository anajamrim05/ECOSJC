const STORAGE_KEY = "ecosjc-state";

const defaultState = {
    points: 80,
    completedCourses: [],
    disposals: 0,
    theme: "light"
};

let state = loadState();
let cameraStream = null;
let scanTimer = null;

const levels = [
    { name: "Iniciante Sustentável", min: 0, max: 49 },
    { name: "Agente Verde", min: 50, max: 99 },
    { name: "Defensor Ambiental", min: 100, max: 149 },
    { name: "Embaixador ECO SJC", min: 150, max: 220 }
];

const missions = [
    { id: "disposal", label: "Registrar um descarte correto", done: () => state.disposals >= 1 },
    { id: "courses", label: "Concluir dois cursos ambientais", done: () => state.completedCourses.length >= 2 },
    { id: "points", label: "Chegar a 100 pontos", done: () => state.points >= 100 }
];

function loadState() {
    try {
        return { ...defaultState, ...JSON.parse(localStorage.getItem(STORAGE_KEY)) };
    } catch {
        return { ...defaultState };
    }
}

function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function getCurrentLevel() {
    return [...levels].reverse().find((level) => state.points >= level.min) || levels[0];
}

function missionCount() {
    return missions.filter((mission) => mission.done()).length;
}

function updateBindings() {
    const level = getCurrentLevel();
    document.documentElement.dataset.theme = state.theme;

    document.querySelectorAll("[data-bind='points'], [data-points]").forEach((el) => {
        const wantsSuffix = el.closest(".phone-status") || el.textContent.includes("pts");
        el.textContent = wantsSuffix ? `${state.points} pts` : state.points;
    });

    document.querySelectorAll("[data-bind='level'], [data-level]").forEach((el) => {
        el.textContent = level.name;
    });

    document.querySelectorAll("[data-bind='courses'], [data-courses]").forEach((el) => {
        el.textContent = state.completedCourses.length;
    });

    document.querySelectorAll("[data-bind='missions'], [data-missions]").forEach((el) => {
        el.textContent = `${missionCount()}/3`;
    });

    updateCourseCards();
    updateMissions();
    updateAchievements();
}

function updateCourseCards() {
    document.querySelectorAll("[data-course-card]").forEach((card) => {
        const id = card.dataset.courseCard;
        const button = card.querySelector("[data-action='complete-course'], [data-complete-course]");
        const completed = state.completedCourses.includes(id);

        card.classList.toggle("is-complete", completed);
        if (button) {
            const points = button.dataset.points || button.dataset.pointsValue || 0;
            button.textContent = completed ? "Curso concluído" : `Concluir +${points} pts`;
            button.disabled = completed;
        }
    });
}

function updateMissions() {
    const container = document.querySelector("[data-mission-list], [data-missions]");
    if (!container) return;

    container.innerHTML = missions.map((mission) => {
        const done = mission.done();
        return `
            <div class="mission-item ${done ? "done" : ""}">
                <span>${done ? "✓" : "○"}</span>
                <p>${mission.label}</p>
            </div>
        `;
    }).join("");
}

function updateAchievements() {
    const progress = document.getElementById("levelProgress") || document.querySelector("[data-progress-bar]");
    const nextGoal = document.getElementById("nextGoal") || document.querySelector("[data-next-level]");
    const badgeList = document.querySelector("[data-badges], [data-badges-grid]");

    if (progress) {
        const percent = Math.min(100, Math.round((state.points / 150) * 100));
        progress.style.width = `${percent}%`;
    }

    document.querySelectorAll("[data-level-min], [data-level-card]").forEach((item) => {
        const legacyMins = { iniciante: 0, agente: 50, defensor: 100, embaixador: 150 };
        const min = item.dataset.levelMin ? Number(item.dataset.levelMin) : legacyMins[item.dataset.levelCard];
        item.classList.toggle("active", state.points >= min);
    });

    if (nextGoal) {
        const next = levels.find((level) => state.points < level.min);
        nextGoal.textContent = next
            ? `Faltam ${next.min - state.points} pontos para chegar em ${next.name}.`
            : "Você chegou ao nível máximo desta demo. Continue registrando ações sustentáveis.";
    }

    if (badgeList) {
        const badges = [
            state.points >= 50 ? "Agente Verde" : null,
            state.points >= 100 ? "Defensor Ambiental" : null,
            state.completedCourses.length >= 1 ? "Estudioso" : null,
            state.disposals >= 1 ? "Descarte consciente" : null
        ].filter(Boolean);

        badgeList.innerHTML = badges.length
            ? badges.map((badge) => `<span class="badge">${badge}</span>`).join("")
            : "<p>Complete cursos ou registre descartes para desbloquear medalhas.</p>";
    }
}

function showToast(message) {
    const toast = document.getElementById("toast");
    if (!toast) {
        alert(message);
        return;
    }

    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => toast.classList.remove("show"), 2600);
}

function openDialog(id) {
    const dialog = document.getElementById(id);
    if (!dialog) return;

    if (typeof dialog.showModal === "function") {
        dialog.showModal();
    } else {
        dialog.classList.add("open");
        dialog.setAttribute("aria-hidden", "false");
    }
}

function closeDialog(id) {
    const dialog = document.getElementById(id);
    if (!dialog) return;

    if (typeof dialog.close === "function") {
        dialog.close();
    } else {
        dialog.classList.remove("open");
        dialog.setAttribute("aria-hidden", "true");
    }
}

async function openCamera() {
    const modal = document.getElementById("cameraModal");
    const video = document.getElementById("cameraVideo");
    const result = document.getElementById("scanResult") || document.getElementById("scannerResult");

    if (!modal || !video) return;

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");
    if (result) result.textContent = "Analisando resíduo...";

    try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            throw new Error("camera-unavailable");
        }

        cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
        video.srcObject = cameraStream;

        window.clearTimeout(scanTimer);
        scanTimer = window.setTimeout(() => {
            const results = ["Plástico reciclável", "Papel limpo", "Metal", "Eletrônico pequeno", "Orgânico"];
            const picked = results[Math.floor(Math.random() * results.length)];
            if (result) result.textContent = `IA identificou: ${picked}`;
            showToast(`IA identificou: ${picked}`);
        }, 2200);
    } catch {
        if (result) result.textContent = "Não foi possível acessar a câmera neste navegador.";
        showToast("Permita o uso da câmera ou teste em um navegador com HTTPS/local.");
    }
}

function closeCamera() {
    const modal = document.getElementById("cameraModal");
    const video = document.getElementById("cameraVideo");

    window.clearTimeout(scanTimer);
    if (cameraStream) {
        cameraStream.getTracks().forEach((track) => track.stop());
        cameraStream = null;
    }
    if (video) video.srcObject = null;
    if (modal) {
        modal.classList.remove("open");
        modal.setAttribute("aria-hidden", "true");
    }
}

function completeCourse(button) {
    const course = button.dataset.course || button.dataset.completeCourse;
    const points = Number(button.dataset.points || button.dataset.pointsValue || 0);

    if (!course || state.completedCourses.includes(course)) return;

    state.completedCourses.push(course);
    state.points += points;
    saveState();
    updateBindings();
    showToast(`Curso concluído. Você ganhou ${points} pontos.`);
}

function registerDisposal() {
    state.disposals += 1;
    state.points += 8;
    saveState();
    updateBindings();
    showToast("Descarte registrado. +8 pontos para você.");
}

function updateMapSelection(marker) {
    document.querySelectorAll(".map-marker, .place-marker").forEach((item) => item.classList.remove("active"));
    marker.classList.add("active");

    const location = document.getElementById("mapLocation");
    const kind = document.getElementById("mapKind");
    const points = document.getElementById("mapPoints");

    const place = marker.dataset.location || marker.dataset.place;
    const kindValue = marker.dataset.kind || marker.dataset.place;
    if (location) location.textContent = place;
    if (kind) kind.textContent = `Tipo aceito: ${kindValue}`;
    if (points) points.textContent = marker.dataset.points || "+8 pts";
}

function handleAction(event) {
    const actionElement = event.target.closest("[data-action], [data-theme-toggle], [data-open-dashboard], [data-close-modal], [data-open-camera], [data-close-camera], [data-complete-course], [data-checkin]");
    if (!actionElement) return;

    const action =
        actionElement.dataset.action ||
        (actionElement.hasAttribute("data-theme-toggle") && "toggle-theme") ||
        (actionElement.hasAttribute("data-open-dashboard") && "open-dashboard") ||
        (actionElement.hasAttribute("data-close-modal") && "close-modal") ||
        (actionElement.hasAttribute("data-open-camera") && "open-camera") ||
        (actionElement.hasAttribute("data-close-camera") && "close-camera") ||
        (actionElement.hasAttribute("data-complete-course") && "complete-course") ||
        (actionElement.hasAttribute("data-checkin") && "register-disposal");

    if (action === "toggle-theme") {
        state.theme = state.theme === "dark" ? "light" : "dark";
        saveState();
        updateBindings();
    }

    if (action === "open-dashboard") openDialog("dashboardModal");
    if (action === "open-missions") openDialog("missionsModal");
    if (action === "close-modal") closeDialog(actionElement.dataset.target || "dashboardModal");
    if (action === "open-camera") openCamera();
    if (action === "close-camera") closeCamera();
    if (action === "complete-course") completeCourse(actionElement);
    if (action === "register-disposal") registerDisposal();
    if (action === "poke") showToast("Colegas incentivados. Bora subir esse ranking.");
}

document.addEventListener("click", (event) => {
    handleAction(event);

    const marker = event.target.closest(".map-marker, .place-marker");
    if (marker) updateMapSelection(marker);
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeCamera();
});

updateBindings();
