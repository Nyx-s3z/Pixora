const toast = document.getElementById("toast");
let toastTimer;

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2400);
}

const viewCopy = {
  home: ["Your feed", "A little window into everyone's world."],
  explore: ["Explore", "Find people, places, and moments worth following."],
  reels: ["Reels", "A stream of short videos is coming in Stage 2."],
  messages: ["Messages", "Share a Reel, post, or moment with a friend."],
  notifications: ["Notifications", "Your Pixora activity will show up here."],
  profile: ["Your profile", "Your posts, followers, and the moments you've shared."],
  saved: ["Saved", "Keep the moments you want to come back to."]
};

function setView(view) {
  const copy = viewCopy[view] || viewCopy.home;
  document.getElementById("pageTitle").innerHTML = copy[0] + "<span>.</span>";
  document.getElementById("pageSubtitle").textContent = copy[1];
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  if (view !== "home") showToast(copy[0] + " preview — coming in a later stage");
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

document.querySelectorAll(".like-button").forEach((button) => {
  button.addEventListener("click", () => {
    const liked = button.classList.toggle("liked");
    button.textContent = liked ? "♥" : "♡";
    const count = button.closest(".post-card").querySelector(".like-count");
    const value = Number(count.textContent.replace(/[^0-9]/g, ""));
    count.textContent = (value + (liked ? 1 : -1)).toLocaleString() + " likes";
  });
});

document.querySelectorAll(".save-button").forEach((button) => {
  button.addEventListener("click", () => {
    const saved = button.classList.toggle("saved");
    button.textContent = saved ? "◆" : "◇";
    showToast(saved ? "Saved to your collection" : "Removed from saved");
  });
});

document.querySelectorAll(".follow-button").forEach((button) => {
  button.addEventListener("click", () => {
    const following = button.classList.toggle("following");
    button.textContent = following ? "Following" : "Follow";
    showToast(following ? "Following preview account" : "Unfollowed preview account");
  });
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
  showToast("Multi-account sign-in will connect to Emnity authentication in a later stage.");
  document.getElementById("accountMenu").classList.add("hidden");
});

document.querySelectorAll("[data-feed]").forEach((button) => {
  button.addEventListener("click", () => {
    document.querySelectorAll("[data-feed]").forEach((item) => item.classList.toggle("selected", item === button));
    showToast(button.dataset.feed === "following" ? "Following feed preview selected" : "For you feed selected");
  });
});

document.getElementById("createButton").addEventListener("click", () => showToast("Post and Reel creation are planned for Stage 2."));
document.getElementById("addStory").addEventListener("click", () => showToast("Story creation is planned for Stage 3."));
document.getElementById("allStories").addEventListener("click", () => showToast("More Stories are coming in Stage 3."));
document.querySelectorAll(".post-actions button[aria-label='Comment'], .post-actions button[aria-label='Share'], .comments-link").forEach((button) => {
  button.addEventListener("click", () => showToast("Comments and sharing are part of the upcoming social features."));
});
document.querySelectorAll(".more-button").forEach((button) => {
  button.addEventListener("click", () => showToast("Post options will be available when accounts are connected."));
});

document.getElementById("searchInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter" && event.currentTarget.value.trim()) {
    showToast("Search will be connected when the account and content database is ready.");
  }
});

fetch("/api/health").catch(() => {});
