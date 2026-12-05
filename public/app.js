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
document.getElementById("addAccount").addEventListener("click", () => {
  showToast("Secure Emnity sign-in linking is the next integration step.");
  document.getElementById("accountMenu").classList.add("hidden");
});
document.getElementById("createButton").addEventListener("click", () => {
  showToast("Post and Reel creation will be added after the account connection.");
});
document.getElementById("addStory").addEventListener("click", () => {
  showToast("Stories are planned for the Stories stage.");
});
document.getElementById("allStories").addEventListener("click", () => {
  showToast("Your followed accounts will appear here after sign-in linking.");
});

fetch("/api/health")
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
