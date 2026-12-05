const toast = document.getElementById("toast");
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

const viewCopy = {
  home:["Your feed","Your Emnity connections and Pixora moments, in one place."],
  explore:["Explore","Discover new Pixora moments."],
  sparks:["Sparks","Short videos, made to catch your attention."],
  messages:["Messages","Pixora conversations will be built separately from Emnity messages."],
  notifications:["Notifications","Your Pixora activity will appear here."],
  profile:["Your profile","Your Pixora profile will use your linked Emnity identity."],
  saved:["Saved","Posts you save on Pixora will appear here."]
};
function setView(view) {
  const copy=viewCopy[view]||viewCopy.home;
  document.getElementById("pageTitle").textContent=copy[0]+".";
  document.getElementById("pageSubtitle").textContent=copy[1];
  document.querySelectorAll("[data-view]").forEach(button=>button.classList.toggle("active",button.dataset.view===view));
  document.getElementById("storiesSection").classList.toggle("hidden",view==="sparks");
  if(view==="home"||view==="sparks") loadPosts(view==="sparks"?"spark":"all");
  else showToast(copy[0]+" is queued for its feature stage.");
}
document.querySelectorAll("[data-view]").forEach(button=>button.addEventListener("click",()=>setView(button.dataset.view)));
document.getElementById("accountSwitcher").addEventListener("click",()=>document.getElementById("accountMenu").classList.toggle("hidden"));
document.addEventListener("click",event=>{if(!event.target.closest(".sidebar-bottom"))document.getElementById("accountMenu").classList.add("hidden");});

function initials(name,username) {
  const source=String(name||username||"?").trim(),words=source.split(/\\s+/).filter(Boolean);
  return (words.length>1?words[0][0]+words[1][0]:source.slice(0,2)).toUpperCase();
}
function setAvatar(id,value){const element=document.getElementById(id);if(element)element.textContent=value;}
let signedInUser=null;
async function loadAccount(){
  try{
    const response=await fetch("/api/me",{method:"GET",credentials:"same-origin",headers:{Accept:"application/json"},cache:"no-store"});
    if(!response.ok)throw new Error("Account details could not be loaded.");
    const data=await response.json();
    if(!data.user||!data.user.username)throw new Error("No signed-in Emnity account was returned.");
    const user=data.user;signedInUser=user;
    const username=String(user.username),displayName=String(user.displayName||username),mark=initials(displayName,username);
    document.getElementById("accountName").textContent=displayName;
    document.getElementById("accountUsername").textContent="@"+username;
    document.getElementById("accountDisplayName").textContent=displayName;
    document.getElementById("profileDisplayName").textContent=displayName;
    document.getElementById("profileUsername").textContent="@"+username;
    document.getElementById("accountStatus").textContent="Emnity account"+(user.siteRole?" · "+String(user.siteRole):"");
    ["accountAvatar","accountOptionAvatar","profileAvatar"].forEach(id=>setAvatar(id,mark));
    document.documentElement.dataset.account="connected";
  }catch(error){
    signedInUser=null;document.documentElement.dataset.account="disconnected";
    document.getElementById("accountName").textContent="Account unavailable";
    document.getElementById("accountStatus").textContent="Refresh to try again";
    document.getElementById("accountUsername").textContent="@unavailable";
    document.getElementById("accountDisplayName").textContent="Could not load profile";
    document.getElementById("profileDisplayName").textContent="Account unavailable";
    document.getElementById("profileUsername").textContent="Emnity profile unavailable";
    ["accountAvatar","accountOptionAvatar","profileAvatar"].forEach(id=>setAvatar(id,"?"));
    console.error("Pixora account loading failed:",error);showToast("Couldn't load your Emnity account. Try refreshing.");
  }
}
document.getElementById("signOutButton").addEventListener("click",async()=>{
  const button=document.getElementById("signOutButton");button.disabled=true;button.textContent="Signing out…";
  try{
    const response=await fetch("/api/logout",{method:"POST",credentials:"same-origin",headers:{Accept:"application/json"}});
    if(!response.ok)throw new Error("Sign-out failed.");window.location.assign("/login");
  }catch(error){button.disabled=false;button.textContent="↗ Sign out of Pixora";showToast("Couldn't sign out. Please try again.");console.error("Pixora sign-out failed:",error);}
});

const studioBackdrop=document.getElementById("studioBackdrop");
const mediaFile=document.getElementById("mediaFile");
const studioUpload=document.getElementById("studioUpload");
const studioStatus=document.getElementById("studioStatus");
const studioPreviewWrap=document.getElementById("studioPreviewWrap");
const imagePreview=document.getElementById("studioImagePreview");
const videoPreview=document.getElementById("studioVideoPreview");
const contentType=document.getElementById("contentType");
let selectedMedia=null,previewUrl=null;
function closeStudio(){studioBackdrop.classList.add("hidden");studioBackdrop.setAttribute("aria-hidden","true");}
function openStudio(){
  if(!signedInUser){showToast("Your Emnity account is still loading. Refresh if this continues.");return;}
  studioBackdrop.classList.remove("hidden");studioBackdrop.setAttribute("aria-hidden","false");
}
function clearPreviewUrl(){if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;}
document.getElementById("createButton").addEventListener("click",openStudio);
document.getElementById("studioClose").addEventListener("click",closeStudio);
document.getElementById("studioCancel").addEventListener("click",closeStudio);
studioBackdrop.addEventListener("click",event=>{if(event.target===studioBackdrop)closeStudio();});
document.addEventListener("keydown",event=>{if(event.key==="Escape"&&!studioBackdrop.classList.contains("hidden"))closeStudio();});

mediaFile.addEventListener("change",()=>{
  clearPreviewUrl();selectedMedia=mediaFile.files&&mediaFile.files[0]?mediaFile.files[0]:null;
  studioUpload.disabled=!selectedMedia;studioUpload.textContent="Publish";
  if(!selectedMedia){studioPreviewWrap.classList.add("hidden");return;}
  const allowed=["image/jpeg","image/png","image/webp","image/gif","video/mp4","video/quicktime","video/webm"];
  if(!allowed.includes(selectedMedia.type)){
    selectedMedia=null;mediaFile.value="";studioUpload.disabled=true;
    studioStatus.textContent="That file type isn't supported. Choose a JPG, PNG, WEBP, GIF, MP4, MOV, or WEBM file.";return;
  }
  if(selectedMedia.size>50*1024*1024){
    selectedMedia=null;mediaFile.value="";studioUpload.disabled=true;
    studioStatus.textContent="That file is larger than the 50 MB limit. Choose a smaller file.";return;
  }
  const isVideo=selectedMedia.type.startsWith("video/");
  contentType.querySelector('option[value="spark"]').disabled=!isVideo;
  if(!isVideo&&contentType.value==="spark")contentType.value="post";
  previewUrl=URL.createObjectURL(selectedMedia);studioPreviewWrap.classList.remove("hidden");
  imagePreview.classList.toggle("hidden",isVideo);videoPreview.classList.toggle("hidden",!isVideo);
  if(isVideo){videoPreview.src=previewUrl;imagePreview.removeAttribute("src");}
  else{imagePreview.src=previewUrl;videoPreview.pause();videoPreview.removeAttribute("src");videoPreview.load();}
  studioStatus.textContent=selectedMedia.name+" selected · "+(selectedMedia.size/(1024*1024)).toFixed(1)+" MB.";
});
document.getElementById("studioOverlay").addEventListener("input",event=>{
  const preview=document.getElementById("studioOverlayPreview");
  preview.textContent=event.target.value;preview.classList.toggle("visible",Boolean(event.target.value.trim()));
});

studioUpload.addEventListener("click",async()=>{
  if(!selectedMedia||!signedInUser)return;
  const selectedType=contentType.value;
  if(selectedType==="spark"&&!selectedMedia.type.startsWith("video/")){
    studioStatus.textContent="Sparks must be videos. Choose a video or publish this as a regular post.";return;
  }
  studioUpload.disabled=true;studioUpload.textContent="Publishing…";studioStatus.textContent="Preparing a secure upload…";
  try{
    const resourceType=selectedMedia.type.startsWith("video/")?"video":"image";
    const signatureResponse=await fetch("/api/cloudinary/signature",{
      method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify({resourceType})
    });
    const signatureData=await signatureResponse.json();
    if(!signatureResponse.ok)throw new Error(signatureData.error||"Could not prepare the upload.");
    const formData=new FormData();
    formData.append("file",selectedMedia);formData.append("api_key",signatureData.apiKey);
    formData.append("timestamp",String(signatureData.timestamp));formData.append("folder",signatureData.folder);
    formData.append("upload_preset",signatureData.uploadPreset);formData.append("allowed_formats",signatureData.allowedFormats);
    formData.append("signature",signatureData.signature);
    studioStatus.textContent="Uploading media securely…";
    const uploadResponse=await fetch("https://api.cloudinary.com/v1_1/"+encodeURIComponent(signatureData.cloudName)+"/"+resourceType+"/upload",{method:"POST",body:formData});
    const uploadData=await uploadResponse.json();
    if(!uploadResponse.ok)throw new Error(uploadData.error&&uploadData.error.message?uploadData.error.message:"Cloudinary upload failed.");
    studioStatus.textContent="Saving your Pixora "+(selectedType==="spark"?"Spark":"post")+"…";
    const publishResponse=await fetch("/api/posts",{
      method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json",Accept:"application/json"},
      body:JSON.stringify({publicId:uploadData.public_id,resourceType:uploadData.resource_type,contentType:selectedType,
        caption:document.getElementById("studioCaption").value,overlayText:document.getElementById("studioOverlay").value})
    });
    const publishData=await publishResponse.json();
    if(!publishResponse.ok)throw new Error(publishData.error||"Your media uploaded, but Pixora couldn't publish it.");
    studioStatus.textContent="Published! Your "+(selectedType==="spark"?"Spark":"post")+" is now in Pixora.";
    studioUpload.textContent="Published ✓";showToast(selectedType==="spark"?"Spark published!":"Post published!");
    await loadPosts(selectedType==="spark"?"spark":"all");
  }catch(error){
    studioStatus.textContent=error.message||"Publishing failed. Please try again.";
    studioUpload.disabled=false;studioUpload.textContent="Try again";
    console.error("Pixora publishing failed:",error);
  }
});

function createPostCard(post){
  const card=document.createElement("article");card.className="published-card"+(post.contentType==="spark"?" spark-card":"");
  const header=document.createElement("div");header.className="published-header";
  const author=document.createElement("div");author.className="published-author";
  const avatar=document.createElement("span");avatar.className="avatar";avatar.textContent=initials(post.displayName,post.username);
  const identity=document.createElement("div");
  const name=document.createElement("strong");name.textContent=post.displayName||post.username;
  const handle=document.createElement("small");handle.textContent="@"+post.username+" · "+new Date(post.createdAt).toLocaleString();
  identity.append(name,handle);author.append(avatar,identity);header.append(author);
  const media=document.createElement(post.resourceType==="video"?"video":"img");
  media.className="published-media";media.src=post.secureUrl;
  if(post.resourceType==="video"){media.controls=true;media.playsInline=true;media.preload="metadata";}
  else{media.alt=post.caption||"Pixora post";media.loading="lazy";}
  const wrap=document.createElement("div");wrap.className="published-media-wrap";wrap.append(media);
  if(post.overlayText){const overlay=document.createElement("div");overlay.className="published-overlay";overlay.textContent=post.overlayText;wrap.append(overlay);}
  card.append(header,wrap);
  if(post.caption){
    const caption=document.createElement("p");caption.className="published-caption";
    const username=document.createElement("strong");username.textContent=post.username+" ";
    caption.append(username,document.createTextNode(post.caption));card.append(caption);
  }
  return card;
}
async function loadPosts(type){
  const column=document.getElementById("feedColumn");
  try{
    const response=await fetch("/api/posts?type="+encodeURIComponent(type||"all"),{credentials:"same-origin",cache:"no-store",headers:{Accept:"application/json"}});
    if(!response.ok)throw new Error(response.status===401?"Sign in to view Pixora posts.":"Posts couldn't be loaded.");
    const data=await response.json();column.replaceChildren();
    if(!data.posts||data.posts.length===0){
      const empty=document.createElement("div");empty.className="empty-feed";
      const mark=document.createElement("span");mark.className="empty-feed-mark";mark.textContent="✦";
      const title=document.createElement("h2");title.textContent=type==="spark"?"No Sparks yet":"Your feed starts here";
      const copy=document.createElement("p");copy.textContent=type==="spark"?"Publish a video as a Spark and it will show up here.":"Be the first to share a moment on Pixora.";
      empty.append(mark,title,copy);column.append(empty);return;
    }
    data.posts.forEach(post=>column.append(createPostCard(post)));
  }catch(error){
    console.error("Pixora feed failed:",error);
    const empty=document.createElement("div");empty.className="empty-feed";
    const title=document.createElement("h2");title.textContent="Could not load Pixora";
    const copy=document.createElement("p");copy.textContent="Refresh the page and try again.";
    empty.append(title,copy);column.replaceChildren(empty);
  }
}
document.getElementById("addStory")?.addEventListener("click",()=>showToast("Stories are planned for a later feature stage."));
document.getElementById("allStories").addEventListener("click",()=>showToast("Stories will appear here when that feature is built."));
fetch("/api/health",{cache:"no-store"}).then(response=>response.json()).then(health=>{
  document.documentElement.dataset.database=health.database==="connected"?"connected":"disconnected";
}).catch(()=>{document.documentElement.dataset.database="disconnected";});
loadAccount().then(()=>loadPosts("all"));
