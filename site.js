/* =========================================================
   LOAY PORTFOLIO — HERO BACKGROUND + SIGNATURES + PHOTOGRAPHY
   ========================================================= */

const GITHUB_OWNER = "420eg";
const GITHUB_REPO = "420eg.github.io";
const GITHUB_BRANCH = "main";
const PHOTO_PATH = "photography";
const ORDER_PATH = "photography/order.json";
const GITHUB_API_ROOT = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}`;

// Keep token in memory via the Photo Admin input rather than hard-coding it here.
const GITHUB_TOKEN = "";

// Manual signature text if you want JS to set a custom string; leave "" to keep the HTML text as-is.
const MANUAL_SIGNATURE_OVERRIDE = ""; // Empty so signature pulls directly from Supabase Admin "DESCRIPTION / ROLE" field

const heroSection = document.getElementById("heroSection");
const heroBg = document.getElementById("heroBg");
const gallery = document.getElementById("photo-gallery");
const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxCounter = document.getElementById("lightboxCounter");
const tokenInput = document.getElementById("githubToken");
const adminStatus = document.getElementById("adminStatus");
const adminOrderList = document.getElementById("adminOrderList");
const photoFilesInput = document.getElementById("photoFiles");

let photos = [];
let currentPhoto = 0;
let adminToken = GITHUB_TOKEN;

const imageRegex = /\.(jpg|jpeg|png|webp|gif)$/i;

function isValidHttpUrl(val) {
    if (!val || typeof val !== "string") return false;
    try {
        const u = new URL(val.trim());
        return u.protocol === "https:" || u.protocol === "http:";
    } catch {
        return false;
    }
}

function applyHeroBackground(imageUrl) {
    if (!heroSection || !heroBg) return;
    if (isValidHttpUrl(imageUrl)) {
        const safeUrl = imageUrl.trim().replace(/"/g, "%22");
        heroBg.style.backgroundImage = `url("${safeUrl}")`;
        heroSection.classList.add("has-bg");
    } else {
        heroBg.style.backgroundImage = "";
        heroSection.classList.remove("has-bg");
    }
}

async function loadHeroSettings() {
    const localHero = localStorage.getItem("void_hero_bg_url") || "";
    if (isValidHttpUrl(localHero)) {
        applyHeroBackground(localHero);
    }

    const cfg = window.HASEEB_CONFIG || window.VOID_CONFIG || {};
    if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return;

    try {
        const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
        const { data, error } = await db
            .from("site_settings")
            .select("*")
            .eq("id", 1)
            .maybeSingle();
        if (error || !data) return;

        const heroUrl = data.hero_image_url || data.hero_bg_url || data.showreel_url || "";
        if (isValidHttpUrl(heroUrl)) {
            applyHeroBackground(heroUrl);
        }
    } catch (_) {
        // Keep current hero appearance if settings query isn't available
    }
}

function initManualSignatures() {
    if (!MANUAL_SIGNATURE_OVERRIDE.trim()) return;
    document.querySelectorAll("[data-manual-signature]").forEach(el => {
        el.textContent = MANUAL_SIGNATURE_OVERRIDE.trim();
    });
}

function githubHeaders(token, json=false) {
    const headers = { "Accept": "application/vnd.github+json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    if (json) headers["Content-Type"] = "application/json";
    return headers;
}

function setAdminStatus(message, type="") {
    if (!adminStatus) return;
    adminStatus.textContent = message;
    adminStatus.className = "admin-status" + (type ? " " + type : "");
}

async function githubRequest(path, options={}) {
    const response = await fetch(GITHUB_API_ROOT + path, options);
    let data = null;
    try { data = await response.json(); } catch (_) {}
    if (!response.ok) {
        const detail = data && (data.message || data.error) ? data.message || data.error : response.statusText;
        throw new Error(`${response.status}: ${detail}`);
    }
    return data;
}

async function getPhotoFiles() {
    return await githubRequest(`/contents/${PHOTO_PATH}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, {
        headers: githubHeaders()
    });
}

async function getSavedOrder() {
    try {
        const data = await githubRequest(`/contents/${ORDER_PATH}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, {
            headers: githubHeaders()
        });
        const raw = decodeURIComponent(escape(atob(data.content.replace(/\s/g, ""))));
        const parsed = JSON.parse(raw);
        return { order: Array.isArray(parsed.order) ? parsed.order : [], sha: data.sha };
    } catch (error) {
        if (String(error.message).startsWith("404:")) return { order: [], sha: null };
        throw error;
    }
}

function applySavedOrder(files, order) {
    const map = new Map(files.map(file => [file.name, file]));
    const ordered = [];
    order.forEach(name => {
        if (map.has(name)) {
            ordered.push(map.get(name));
            map.delete(name);
        }
    });
    const remaining = [...map.values()].sort((a,b) => a.name.localeCompare(b.name));
    return ordered.concat(remaining);
}

async function loadPhotography() {
    try {
        const files = await getPhotoFiles();
        const imageFiles = files.filter(file => file.type === "file" && imageRegex.test(file.name) && file.name !== "order.json");
        let saved = { order: [], sha: null };
        try { saved = await getSavedOrder(); } catch (e) { console.warn("Order file could not be loaded", e); }
        photos = applySavedOrder(imageFiles, saved.order);
        renderGallery();
        renderAdminOrder();
    } catch (error) {
        console.error(error);
        if (gallery) gallery.innerHTML = `<div class="photo-loading">// PHOTOGRAPHY ARCHIVE ERROR<br><br>${escapeHtml(error.message)}</div>`;
    }
}

function renderGallery() {
    if (!gallery) return;
    gallery.innerHTML = "";
    if (!photos.length) {
        gallery.innerHTML = '<div class="photo-loading">// NO PHOTOS FOUND IN /PHOTOGRAPHY</div>';
        return;
    }

    photos.forEach((photo, index) => {
        const card = document.createElement("div");
        card.className = "photo-card";
        card.draggable = true;
        card.dataset.name = photo.name;
        card.setAttribute("role", "button");
        card.setAttribute("tabindex", "0");

        const img = document.createElement("img");
        img.src = photo.download_url;
        img.alt = "Photography Shot " + (index + 1);
        img.loading = "lazy";
        img.decoding = "async";

        const number = document.createElement("div");
        number.className = "photo-number";
        number.textContent = String(index + 1).padStart(2, "0") + " / " + String(photos.length).padStart(2, "0");

        card.appendChild(img);
        card.appendChild(number);
        card.addEventListener("click", () => openLightbox(index));
        card.addEventListener("keydown", e => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); openLightbox(index); }
        });
        card.addEventListener("dragstart", e => {
            card.classList.add("dragging");
            e.dataTransfer.setData("text/plain", photo.name);
            e.dataTransfer.effectAllowed = "move";
        });
        card.addEventListener("dragend", () => card.classList.remove("dragging"));
        card.addEventListener("dragover", e => { e.preventDefault(); card.classList.add("drag-over"); });
        card.addEventListener("dragleave", () => card.classList.remove("drag-over"));
        card.addEventListener("drop", e => {
            e.preventDefault();
            card.classList.remove("drag-over");
            const fromName = e.dataTransfer.getData("text/plain");
            const toName = card.dataset.name;
            if (fromName && toName && fromName !== toName) movePhoto(fromName, toName);
        });
        gallery.appendChild(card);
    });
}

function movePhoto(fromName, toName) {
    const from = photos.findIndex(p => p.name === fromName);
    const to = photos.findIndex(p => p.name === toName);
    if (from < 0 || to < 0 || from === to) return;
    const [item] = photos.splice(from, 1);
    photos.splice(to, 0, item);
    renderGallery();
    renderAdminOrder();
    setAdminStatus("Order changed locally. Click SAVE PHOTO ORDER to publish it.");
}

function renderAdminOrder() {
    if (!adminOrderList) return;
    adminOrderList.innerHTML = "";
    photos.forEach((photo, index) => {
        const item = document.createElement("div");
        item.className = "admin-order-item";
        item.draggable = true;
        item.dataset.name = photo.name;
        item.innerHTML = `<span class="admin-order-number">${String(index+1).padStart(2,"0")}</span><img src="${photo.download_url}" alt=""><span class="admin-order-name"></span><button class="admin-delete" type="button" title="Delete this photo">DELETE</button>`;
        item.querySelector(".admin-order-name").textContent = photo.name;
        item.querySelector(".admin-delete").addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();
            deletePhoto(photo);
        });
        item.addEventListener("dragstart", e => {
            item.classList.add("dragging");
            e.dataTransfer.setData("text/plain", photo.name);
        });
        item.addEventListener("dragend", () => item.classList.remove("dragging"));
        item.addEventListener("dragover", e => e.preventDefault());
        item.addEventListener("drop", e => {
            e.preventDefault();
            const fromName = e.dataTransfer.getData("text/plain");
            if (fromName && fromName !== photo.name) movePhoto(fromName, photo.name);
        });
        adminOrderList.appendChild(item);
    });
}

function openLightbox(index) {
    if (!photos.length) return;
    currentPhoto = index;
    updateLightbox();
    lightbox.classList.add("active");
    lightbox.setAttribute("aria-hidden", "false");
    document.body.style.overflow = "hidden";
}
function closeLightbox() {
    lightbox.classList.remove("active");
    lightbox.setAttribute("aria-hidden", "true");
    document.body.style.overflow = "";
}
function updateLightbox() {
    const photo = photos[currentPhoto];
    if (!photo) return;
    lightboxImage.src = photo.download_url;
    lightboxImage.alt = "Photography Shot " + (currentPhoto + 1);
    lightboxCounter.textContent = String(currentPhoto + 1).padStart(2, "0") + " / " + String(photos.length).padStart(2, "0");
}
function nextPhoto() { if (photos.length) { currentPhoto = (currentPhoto + 1) % photos.length; updateLightbox(); } }
function previousPhoto() { if (photos.length) { currentPhoto = (currentPhoto - 1 + photos.length) % photos.length; updateLightbox(); } }
function escapeHtml(value) { const div=document.createElement("div"); div.textContent=value; return div.innerHTML; }

async function deletePhoto(photo) {
    if (!adminToken) {
        setAdminStatus("Paste your GitHub token first.", "error");
        return;
    }

    const confirmed = confirm(`DELETE THIS PHOTO FROM GITHUB?\n\n${photo.name}\n\nThis cannot be undone from the website.`);
    if (!confirmed) return;

    try {
        setAdminStatus(`Deleting ${photo.name}...`);

        let sha = photo.sha;
        if (!sha) {
            const current = await githubRequest(`/contents/${encodeURIComponent(PHOTO_PATH + "/" + photo.name)}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, {
                headers: githubHeaders(adminToken)
            });
            sha = current.sha;
        }

        await githubRequest(`/contents/${encodeURIComponent(PHOTO_PATH + "/" + photo.name)}`, {
            method: "DELETE",
            headers: githubHeaders(adminToken, true),
            body: JSON.stringify({
                message: `Delete photography: ${photo.name}`,
                sha,
                branch: GITHUB_BRANCH
            })
        });

        photos = photos.filter(p => p.name !== photo.name);
        renderGallery();
        renderAdminOrder();

        try { await savePhotoOrder(true); } catch (_) {}
        setAdminStatus(`✓ DELETED: ${photo.name}`, "ok");
    } catch (error) {
        setAdminStatus("DELETE FAILED\n" + error.message, "error");
    }
}

async function savePhotoOrder(silent=false) {
    if (!adminToken) { setAdminStatus("Paste your GitHub token first.", "error"); return; }
    try {
        if (!silent) setAdminStatus("Saving order to GitHub...");
        const current = await getSavedOrder().catch(() => ({sha:null}));
        const content = JSON.stringify({ order: photos.map(p => p.name) }, null, 2) + "\n";
        const encoded = btoa(unescape(encodeURIComponent(content)));
        const body = {
            message: "Update photography order",
            content: encoded,
            branch: GITHUB_BRANCH
        };
        if (current.sha) body.sha = current.sha;
        await githubRequest(`/contents/${ORDER_PATH}`, {
            method: "PUT",
            headers: githubHeaders(adminToken, true),
            body: JSON.stringify(body)
        });
        if (!silent) setAdminStatus("✓ PHOTO ORDER SAVED TO GITHUB", "ok");
    } catch (error) {
        if (!silent) setAdminStatus("SAVE FAILED\n" + error.message, "error");
        throw error;
    }
}

function fileToBase64(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(",")[1]);
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

async function uploadPhotos() {
    if (!adminToken) { setAdminStatus("Paste your GitHub token first.", "error"); return; }
    const files = [...(photoFilesInput.files || [])];
    if (!files.length) { setAdminStatus("Choose one or more photos first.", "error"); return; }

    try {
        for (let i=0; i<files.length; i++) {
            const file = files[i];
            if (!imageRegex.test(file.name)) continue;
            setAdminStatus(`Uploading ${i+1}/${files.length}: ${file.name}`);
            const encoded = await fileToBase64(file);
            const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
            const path = `${PHOTO_PATH}/${safeName}`;
            let existingSha = null;
            try {
                const existing = await githubRequest(`/contents/${encodeURIComponent(path)}?ref=${encodeURIComponent(GITHUB_BRANCH)}`, {headers:githubHeaders(adminToken)});
                existingSha = existing.sha;
            } catch (_) {}
            const body = { message: `Upload photography: ${safeName}`, content: encoded, branch: GITHUB_BRANCH };
            if (existingSha) body.sha = existingSha;
            await githubRequest(`/contents/${path}`, {method:"PUT", headers:githubHeaders(adminToken,true), body:JSON.stringify(body)});
        }
        photoFilesInput.value = "";
        await loadPhotography();
        setAdminStatus("✓ PHOTOS UPLOADED. Gallery reloaded.", "ok");
    } catch (error) {
        setAdminStatus("UPLOAD FAILED\n" + error.message, "error");
    }
}

document.getElementById("lightboxClose")?.addEventListener("click", closeLightbox);
document.getElementById("lightboxNext")?.addEventListener("click", nextPhoto);
document.getElementById("lightboxPrev")?.addEventListener("click", previousPhoto);
lightbox?.addEventListener("click", e => { if (e.target === lightbox) closeLightbox(); });
document.addEventListener("keydown", e => {
    if (!lightbox || !lightbox.classList.contains("active")) return;
    if (e.key === "Escape") closeLightbox();
    if (e.key === "ArrowRight") nextPhoto();
    if (e.key === "ArrowLeft") previousPhoto();
});

document.getElementById("loadAdmin")?.addEventListener("click", () => {
    adminToken = tokenInput.value.trim() || GITHUB_TOKEN;
    if (!adminToken) { setAdminStatus("Paste your GitHub token in the field above.", "error"); return; }
    setAdminStatus("✓ Token loaded in memory. You can now upload and save order.", "ok");
});
document.getElementById("uploadPhotos")?.addEventListener("click", uploadPhotos);
document.getElementById("savePhotoOrder")?.addEventListener("click", savePhotoOrder);
document.getElementById("reloadPhotos")?.addEventListener("click", async () => { setAdminStatus("Reloading..."); await loadPhotography(); setAdminStatus("✓ Gallery reloaded.", "ok"); });

tokenInput?.addEventListener("change", () => { adminToken = tokenInput.value.trim() || GITHUB_TOKEN; });

async function loadWorksRolesFromAdmin() {
    const cfg = window.HASEEB_CONFIG || window.VOID_CONFIG || {};
    if (!window.supabase || !cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY) return;

    try {
        const db = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
        const { data: works, error } = await db
            .from("works")
            .select("title, media_url, description, is_published");
        if (error || !Array.isArray(works) || !works.length) return;

        // Helper to normalize video ID for matching
        const getVideoKey = (url) => {
            if (!url) return "";
            const mVimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
            if (mVimeo) return "vimeo:" + mVimeo[1];
            const mYt = url.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|watch\?v=|shorts\/))([a-zA-Z0-9_-]{6,})/i);
            if (mYt) return "yt:" + mYt[1];
            return url.trim().toLowerCase();
        };

        const byVideoKey = new Map();
        const byTitle = new Map();
        works.forEach(w => {
            if (w.is_published === false) return;
            const roleText = (w.description || "").trim();
            if (!roleText) return;
            const k = getVideoKey(w.media_url);
            if (k) byVideoKey.set(k, roleText);
            if (w.title) byTitle.set(w.title.trim().toLowerCase(), roleText);
        });

        document.querySelectorAll(".card").forEach(card => {
            const sig = card.querySelector(".card-signature");
            if (!sig) return;
            const iframe = card.querySelector("iframe");
            const link = card.querySelector("a.btn");
            const titleEl = card.querySelector(".card-title");

            const key = getVideoKey(iframe?.src || link?.href || "");
            const titleKey = (titleEl?.textContent || "").trim().toLowerCase();
            const role = byVideoKey.get(key) || byTitle.get(titleKey) || "";

            if (role) {
                sig.textContent = `Loay Mahmoud · ${role}`;
            }
        });
    } catch (e) {
        console.warn("Could not sync roles from Supabase:", e);
    }
}

initManualSignatures();
loadHeroSettings();
loadWorksRolesFromAdmin();
loadPhotography();
