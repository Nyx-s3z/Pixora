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


app.get("/api/posts",requireApiLogin,async(req,res)=>{
 const type=String(req.query.type||"all");
 if(!["all","post","spark"].includes(type))return res.status(400).json({error:"Invalid feed type."});
 const limit=Math.min(Math.max(Number(req.query.limit)||20,1),30);
 const before=req.query.before?String(req.query.before):null;
 try{
  const values=[];let where="";
  if(type!=="all"){values.push(type);where="WHERE content_type=$"+values.length;}
  if(before&&/^\\d+$/.test(before)){values.push(before);where+=(where?" AND ":"WHERE ")+"id<$"+values.length;}
  values.push(limit);
  const result=await pool.query("SELECT id,username,display_name,content_type,resource_type,secure_url,caption,overlay_text,created_at FROM pixora.posts "+where+" ORDER BY id DESC LIMIT $"+values.length,values);
  res.json({posts:result.rows.map(row=>({id:String(row.id),username:row.username,displayName:row.display_name,contentType:row.content_type,resourceType:row.resource_type,secureUrl:row.secure_url,caption:row.caption,overlayText:row.overlay_text,createdAt:row.created_at}))});
 }catch(error){console.error("Pixora posts query failed:",error.message);res.status(500).json({error:"Could not load Pixora posts."});}
});

app.post("/api/posts",requireApiLogin,async(req,res)=>{
 const user=req.session.user;
 const publicId=String(req.body.publicId||"");
 const resourceType=String(req.body.resourceType||"");
 const contentType=String(req.body.contentType||"");
 const caption=String(req.body.caption||"").trim().slice(0,2200);
 const overlayText=String(req.body.overlayText||"").trim().slice(0,100);
 if(!["image","video"].includes(resourceType)||!["post","spark"].includes(contentType))return res.status(400).json({error:"Choose a valid post type and media type."});
 if(contentType==="spark"&&resourceType!=="video")return res.status(400).json({error:"Sparks must contain a video."});
 if(!/^[A-Za-z0-9_-][A-Za-z0-9_./-]{0,240}$/.test(publicId)||publicId.includes(".."))return res.status(400).json({error:"That uploaded media could not be verified."});
 const cloudName=process.env.CLOUDINARY_CLOUD_NAME,apiKey=process.env.CLOUDINARY_API_KEY,apiSecret=process.env.CLOUDINARY_API_SECRET;
 if(!cloudName||!apiKey||!apiSecret)return res.status(503).json({error:"Cloudinary is not fully configured."});
 try{
  const encodedId=publicId.split("/").map(encodeURIComponent).join("/");
  const assetUrl="https://api.cloudinary.com/v1_1/"+encodeURIComponent(cloudName)+"/resources/"+resourceType+"/upload/"+encodedId;
  const assetResponse=await fetch(assetUrl,{headers:{Authorization:"Basic "+Buffer.from(apiKey+":"+apiSecret).toString("base64")}});
  if(!assetResponse.ok)return res.status(400).json({error:"Pixora couldn't verify the uploaded media. Please upload it again."});
  const asset=await assetResponse.json();
  const allowedFormats=["gif","jpg","jpeg","mov","mp4","png","webm","webp"];
  const inPixoraFolder=asset.asset_folder==="pixora"||asset.folder==="pixora"||publicId.startsWith("pixora/");
  const expectedPrefix="https://res.cloudinary.com/"+cloudName+"/";
  if(asset.public_id!==publicId||asset.resource_type!==resourceType||!inPixoraFolder||!String(asset.secure_url||"").startsWith(expectedPrefix)||!allowedFormats.includes(String(asset.format||"").toLowerCase())){
   return res.status(400).json({error:"The uploaded media doesn't match Pixora's upload requirements."});
  }
  if(Number(asset.bytes)>50*1024*1024)return res.status(413).json({error:"Media must be 50 MB or smaller."});
  const inserted=await pool.query(
   "INSERT INTO pixora.posts(author_id,username,display_name,content_type,resource_type,public_id,secure_url,format,bytes,duration,caption,overlay_text) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id",
   [String(user.id),String(user.username),String(user.displayName||user.username),contentType,resourceType,publicId,asset.secure_url,String(asset.format),Number(asset.bytes),asset.duration?Number(asset.duration):null,caption,overlayText]
  );
  res.status(201).json({ok:true,id:String(inserted.rows[0].id),contentType});
 }catch(error){
  if(error.code==="23505")return res.status(409).json({error:"This media has already been published."});
  console.error("Pixora publish failed:",error.message);res.status(500).json({error:"Could not publish your Pixora content."});
 }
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
  await pool.query("CREATE TABLE IF NOT EXISTS pixora.posts(id BIGSERIAL PRIMARY KEY,author_id TEXT NOT NULL,username VARCHAR(20) NOT NULL,display_name VARCHAR(32) NOT NULL,content_type VARCHAR(12) NOT NULL CHECK(content_type IN ('post','spark')),resource_type VARCHAR(8) NOT NULL CHECK(resource_type IN ('image','video')),public_id TEXT NOT NULL UNIQUE,secure_url TEXT NOT NULL,format VARCHAR(12) NOT NULL,bytes BIGINT NOT NULL,duration NUMERIC(12,3),caption VARCHAR(2200) NOT NULL DEFAULT '',overlay_text VARCHAR(100) NOT NULL DEFAULT '',created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),CHECK(content_type <> 'spark' OR resource_type='video'))");
  await pool.query('CREATE INDEX IF NOT EXISTS pixora_posts_feed_idx ON pixora.posts(content_type,id DESC)');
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
