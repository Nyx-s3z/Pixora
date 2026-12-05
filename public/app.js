const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

const viewCopy = {
  home: ["Your feed", "Your Emnity connections and Pixora moments, in one place."],
  explore: ["Explore", "Discover Emnity accounts and new Pixora moments."],
  reels: ["Reels", "Short-form videos will appear here when the Reels stage is built."],
  messages: ["Messages", "Pixora conversations will be built separately from Emnity messages."],
  notifications: ["Notifications", "Your Pixora activity will appear here."],
  profile: ["Your profile", "Your Pixora profile will use your linked Emnity identity."],
  saved: ["Saved", "Posts you save on Pixora will appear here."]
};

function setView(view) {
  const copy = viewCopy[view] || viewCopy.home;
  document.getElementById("pageTitle").textContent = copy[0] + ".";
  document.getElementById("pageSubtitle").textContent = copy[1];
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  if (view !== "home") showToast(copy[0] + " is queued for its feature stage.");
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.getElementById("accountSwitcher").addEventListener("click", () => {
  document.getElementById("accountMenu").classList.toggle("hidden");
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".sidebar-bottom")) {
    document.getElementById("accountMenu").classList.add("hidden");
  }
});

function initials(name, username) {
  const source = String(name || username || "?").trim();
  const words = source.split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : source.slice(0, 2)).toUpperCase();
}

function setAvatar(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

async function loadAccount() {
  try {
    const response = await fetch("/api/me", {
      method: "GET",
      credentials: "same-origin",
      headers: { Accept: "application/json" },
      cache: "no-store"
    });
    if (!response.ok) throw new Error("Account details could not be loaded.");
    const data = await response.json();
    if (!data.user || !data.user.username) throw new Error("No signed-in Emnity account was returned.");

    const user = data.user;
    const username = String(user.username);
    const displayName = String(user.displayName || username);
    const mark = initials(displayName, username);

    document.getElementById("accountName").textContent = displayName;
    document.getElementById("accountUsername").textContent = "@" + username;
    document.getElementById("accountDisplayName").textContent = displayName;
    document.getElementById("profileDisplayName").textContent = displayName;
    document.getElementById("profileUsername").textContent = "@" + username;
    const role = user.siteRole ? " · " + String(user.siteRole) : "";
    document.getElementById("accountStatus").textContent = "Emnity account" + role;

    ["accountAvatar", "accountOptionAvatar", "profileAvatar"].forEach((id) => setAvatar(id, mark));
    document.documentElement.dataset.account = "connected";
  } catch (error) {
    document.documentElement.dataset.account = "disconnected";
    document.getElementById("accountName").textContent = "Account unavailable";
    document.getElementById("accountStatus").textContent = "Refresh to try again";
    document.getElementById("accountUsername").textContent = "@unavailable";
    document.getElementById("accountDisplayName").textContent = "Could not load profile";
    document.getElementById("profileDisplayName").textContent = "Account unavailable";
    document.getElementById("profileUsername").textContent = "Emnity profile unavailable";
    ["accountAvatar", "accountOptionAvatar", "profileAvatar"].forEach((id) => setAvatar(id, "?"));
    console.error("Pixora account loading failed:", error);
    showToast("Couldn't load your Emnity account. Try refreshing.");
  }
}

document.getElementById("signOutButton").addEventListener("click", async () => {
  const button = document.getElementById("signOutButton");
  button.disabled = true;
  button.textContent = "Signing out…";
  try {
    const response = await fetch("/api/logout", {
      method: "POST",
      credentials: "same-origin",
      headers: { Accept: "application/json" }
    });
    if (!response.ok) throw new Error("Sign-out failed.");
    window.location.assign("/login");
  } catch (error) {
    button.disabled = false;
    button.textContent = "↗ Sign out of Pixora";
    showToast("Couldn't sign out. Please try again.");
    console.error("Pixora sign-out failed:", error);
  }
});

const studioBackdrop = document.getElementById("studioBackdrop");
const mediaFile = document.getElementById("mediaFile");
const studioUpload = document.getElementById("studioUpload");
const studioStatus = document.getElementById("studioStatus");
const studioPreviewWrap = document.getElementById("studioPreviewWrap");
const imagePreview = document.getElementById("studioImagePreview");
const videoPreview = document.getElementById("studioVideoPreview");
let selectedMedia = null;
let previewUrl = null;

function closeStudio() {
  studioBackdrop.classList.add("hidden");
  studioBackdrop.setAttribute("aria-hidden", "true");
}
function openStudio() {
  studioBackdrop.classList.remove("hidden");
  studioBackdrop.setAttribute("aria-hidden", "false");
}
function clearPreviewUrl() {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  previewUrl = null;
}
document.getElementById("createButton").addEventListener("click", openStudio);
document.getElementById("studioClose").addEventListener("click", closeStudio);
document.getElementById("studioCancel").addEventListener("click", closeStudio);
studioBackdrop.addEventListener("click", (event) => {
  if (event.target === studioBackdrop) closeStudio();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !studioBackdrop.classList.contains("hidden")) closeStudio();
});
mediaFile.addEventListener("change", () => {
  clearPreviewUrl();
  selectedMedia = mediaFile.files && mediaFile.files[0] ? mediaFile.files[0] : null;
  studioUpload.disabled = !selectedMedia;
  studioUpload.textContent = "Upload media";
  if (!selectedMedia) {
    studioPreviewWrap.classList.add("hidden");
    return;
  }
  const allowed = ["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/quicktime","video/webm"];
  if (!allowed.includes(selectedMedia.type)) {
    selectedMedia = null;
    mediaFile.value = "";
    studioUpload.disabled = true;
    studioStatus.textContent = "That file type isn't supported. Choose a JPG, PNG, WEBP, GIF, MP4, MOV, or WEBM file.";
    return;
  }
  if (selectedMedia.size > 50 * 1024 * 1024) {
    selectedMedia = null;
    mediaFile.value = "";
    studioUpload.disabled = true;
    studioStatus.textContent = "That file is larger than the 50 MB limit. Choose a smaller file.";
    return;
  }
  previewUrl = URL.createObjectURL(selectedMedia);
  studioPreviewWrap.classList.remove("hidden");
  const isVideo = selectedMedia.type.startsWith("video/");
  imagePreview.classList.toggle("hidden", isVideo);
  videoPreview.classList.toggle("hidden", !isVideo);
  if (isVideo) {
    videoPreview.src = previewUrl;
    imagePreview.removeAttribute("src");
  } else {
    imagePreview.src = previewUrl;
    videoPreview.pause();
    videoPreview.removeAttribute("src");
    videoPreview.load();
  }
  studioStatus.textContent = selectedMedia.name + " selected · " + (selectedMedia.size / (1024 * 1024)).toFixed(1) + " MB. Upload when you're ready.";
});
document.getElementById("studioOverlay").addEventListener("input", (event) => {
  const preview = document.getElementById("studioOverlayPreview");
  preview.textContent = event.target.value;
  preview.classList.toggle("visible", Boolean(event.target.value.trim()));
});
studioUpload.addEventListener("click", async () => {
  if (!selectedMedia) return;
  studioUpload.disabled = true;
  studioUpload.textContent = "Uploading…";
  studioStatus.textContent = "Preparing a secure upload…";
  try {
    const resourceType = selectedMedia.type.startsWith("video/") ? "video" : "image";
    const signatureResponse = await fetch("/api/cloudinary/signature", {
      method: "POST",
      credentials: "same-origin",
      headers: {"Content-Type":"application/json",Accept:"application/json"},
      body: JSON.stringify({resourceType})
    });
    const signatureData = await signatureResponse.json();
    if (!signatureResponse.ok) throw new Error(signatureData.error || "Could not prepare the upload.");
    const formData = new FormData();
    formData.append("file", selectedMedia);
    formData.append("api_key", signatureData.apiKey);
    formData.append("timestamp", String(signatureData.timestamp));
    formData.append("folder", signatureData.folder);
    formData.append("upload_preset", signatureData.uploadPreset);
    formData.append("allowed_formats", signatureData.allowedFormats);
    formData.append("signature", signatureData.signature);
    studioStatus.textContent = "Uploading your media to Cloudinary…";
    const uploadResponse = await fetch("https://api.cloudinary.com/v1_1/" + encodeURIComponent(signatureData.cloudName) + "/" + resourceType + "/upload", {
      method: "POST",
      body: formData
    });
    const uploadData = await uploadResponse.json();
    if (!uploadResponse.ok) throw new Error(uploadData.error && uploadData.error.message ? uploadData.error.message : "Cloudinary upload failed.");
    studioStatus.textContent = "Upload complete! Your media is stored in Cloudinary. Publishing and saving posts to your Pixora feed are the next stage.";
    studioUpload.textContent = "Uploaded ✓";
    showToast("Media uploaded successfully.");
  } catch (error) {
    studioStatus.textContent = error.message || "Upload failed. Please try again.";
    studioUpload.disabled = false;
    studioUpload.textContent = "Try upload again";
    console.error("Pixora media upload failed:", error);
  }
});
document.getElementById("addStory")?.addEventListener("click", () => {
  showToast("Stories are planned for the Stories stage.");
});
document.getElementById("allStories").addEventListener("click", () => {
  showToast("Your followed accounts will appear here as Pixora features are built.");
});

fetch("/api/health", { cache: "no-store" })
  .then((response) => response.json())
  .then((health) => {
    if (health.database === "connected") {
      document.documentElement.dataset.database = "connected";
    } else {
      document.documentElement.dataset.database = "disconnected";
      console.warn("Pixora shared database status:", health.database);
    }
  })
  .catch(() => {
    document.documentElement.dataset.database = "disconnected";
  });

loadAccount();
