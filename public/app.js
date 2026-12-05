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

document.getElementById("createButton").addEventListener("click", () => {
  showToast("Post and Reel creation will be added after the account connection.");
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
