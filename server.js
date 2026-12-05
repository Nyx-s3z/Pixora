const express=require("express");
const path=require("path");
const crypto=require("crypto");
const session=require("express-session");
const {Pool}=require("pg");
const PgSession=require("connect-pg-simple")(session);

const app=express();
const PORT=Number(process.env.PORT)||3000;
const EMNITY_BASE_URL=(process.env.EMNITY_BASE_URL||"https://emnity-social-production.up.railway.app").replace(/\/$/,"");
const PIXORA_URL=(process.env.PIXORA_URL||"").replace(/\/$/,"");
const SSO_SECRET=process.env.PIXORA_SSO_SECRET||"";
if(!process.env.DATABASE_URL||!process.env.SESSION_SECRET||process.env.SESSION_SECRET.length<32||SSO_SECRET.length<32||!PIXORA_URL){
 console.error("Pixora requires DATABASE_URL, SESSION_SECRET (32+ chars), PIXORA_SSO_SECRET (32+ chars), and PIXORA_URL.");
 process.exit(1);
}
const pool=new Pool({connectionString:process.env.DATABASE_URL,max:5,connectionTimeoutMillis:5000,idleTimeoutMillis:30000});
app.set("trust proxy",1);
app.disable("x-powered-by");
app.use(express.json({limit:"1mb"}));
app.use(session({
 store:new PgSession({pool,schemaName:"pixora",tableName:"pixora_sessions",createTableIfMissing:true}),
 name:"pixora.sid",secret:process.env.SESSION_SECRET,resave:false,saveUninitialized:false,rolling:true,
 cookie:{httpOnly:true,secure:true,sameSite:"lax",maxAge:7*24*60*60*1000,path:"/"}
}));
app.use("/api",(_req,res,next)=>{res.set("Cache-Control","no-store");next();});

function requireLogin(req,res,next){if(!req.session.user)return res.redirect(303,"/login");next();}
function requireApiLogin(req,res,next){if(!req.session.user)return res.status(401).json({error:"Sign in to upload media."});next();}
app.get("/login",(_req,res)=>res.sendFile(path.join(__dirname,"public","login.html")));
app.get("/auth/start",(req,res)=>{
 const state=crypto.randomBytes(24).toString("hex");
 req.session.oauthState=state;
 req.session.save(error=>{
  if(error)return res.status(500).send("Could not start sign-in. Please refresh and try again.");
  const target=new URL(EMNITY_BASE_URL+"/api/pixora/authorize");
  target.searchParams.set("redirect_uri",PIXORA_URL+"/auth/callback");
  target.searchParams.set("state",state);
  res.redirect(303,target.toString());
 });
});
app.get("/auth/callback",async(req,res)=>{
 const code=String(req.query.code||""),state=String(req.query.state||"");
 if(!req.session.oauthState||state!==req.session.oauthState||!/^[a-f0-9]{64}$/.test(code)){
  req.session.destroy(()=>res.redirect(303,"/login?error=state"));
  return;
 }
 delete req.session.oauthState;
 try{
  const response=await fetch(EMNITY_BASE_URL+"/api/pixora/token",{
   method:"POST",headers:{"content-type":"application/json","x-pixora-sso-secret":SSO_SECRET},
   body:JSON.stringify({code})
  });
  const data=await response.json();
  if(!response.ok||!data.user)throw new Error(data.error||"Sign-in could not be completed.");
  req.session.regenerate(error=>{
   if(error)return res.status(500).send("Sign-in succeeded, but Pixora could not start your session.");
   req.session.user=data.user;
   req.session.save(saveError=>saveError?res.status(500).send("Could not save your Pixora session."):res.redirect(303,"/"));
  });
 }catch(error){
  console.error("Pixora sign-in callback failed:",error.message);
  res.redirect(303,"/login?error=exchange");
 }
});
app.post("/api/logout",(req,res)=>{
 req.session.destroy(error=>{
  if(error)return res.status(500).json({error:"Could not sign out."});
  res.clearCookie("pixora.sid",{httpOnly:true,secure:true,sameSite:"lax",path:"/"});
  res.json({ok:true});
 });
});
app.get("/api/me",requireLogin,(req,res)=>res.json({user:req.session.user}));

// Returns a short-lived Cloudinary signature. The API secret never leaves this server.
app.post("/api/cloudinary/signature",requireApiLogin,(req,res)=>{
 const cloudName=process.env.CLOUDINARY_CLOUD_NAME;
 const apiKey=process.env.CLOUDINARY_API_KEY;
 const apiSecret=process.env.CLOUDINARY_API_SECRET;
 const uploadPreset="Pixora_media";
 if(!cloudName||!apiKey||!apiSecret){
  return res.status(503).json({error:"Cloudinary is not fully configured on the server yet."});
 }
 const resourceType=req.body&&req.body.resourceType;
 if(resourceType!=="image"&&resourceType!=="video"){
  return res.status(400).json({error:"Choose an image or video upload."});
 }
 const timestamp=Math.floor(Date.now()/1000);
 const params={
  allowed_formats:"gif,jpg,jpeg,mov,mp4,png,webm,webp",
  folder:"pixora",
  timestamp,
  upload_preset:uploadPreset
 };
 const toSign=Object.keys(params).sort().map(key=>key+"="+params[key]).join("&");
 const signature=crypto.createHash("sha1").update(toSign+apiSecret).digest("hex");
 res.json({cloudName,apiKey,uploadPreset,resourceType,timestamp,folder:params.folder,allowedFormats:params.allowed_formats,signature});
});

app.get("/api/health",async(_req,res)=>{
 let database="unavailable";
 try{await pool.query("SELECT 1");database="connected";}catch(error){console.error("Pixora database health check failed:",error.message);}
 res.json({ok:true,app:"Pixora",stage:2,mode:"emnity-sso",database});
});
app.use((req,res,next)=>{if(req.path==="/index.html"&&!req.session.user)return res.redirect(303,"/login");next();});
app.use(express.static(path.join(__dirname,"public"),{index:false,etag:true,maxAge:process.env.NODE_ENV==="production"?"1h":0}));
app.get("/",requireLogin,(_req,res)=>res.sendFile(path.join(__dirname,"public","index.html")));
app.get("*",(_req,res)=>res.redirect(303,"/login"));
let server;
async function start(){
 try{
  await pool.query('CREATE SCHEMA IF NOT EXISTS "pixora"');
  server=app.listen(PORT,"0.0.0.0",()=>console.log("Pixora is running on port "+PORT));
 }catch(error){
  console.error("Pixora database initialization failed:",error.message);
  await pool.end();
  process.exit(1);
 }
}
async function shutdown(){
 if(!server){await pool.end();process.exit(0);return;}
 server.close(async()=>{await pool.end();process.exit(0);});
}
process.on("SIGTERM",shutdown);process.on("SIGINT",shutdown);
start();
