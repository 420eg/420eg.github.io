(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.VOID_CONFIG || {};
  const status = (el, msg, type = "") => { if(el){el.textContent=msg;el.className=`status ${type}`.trim();} };
  const validUrl = (v) => { try { const u=new URL(v); return ["http:","https:"].includes(u.protocol); } catch { return false; } };
  const ytId = (url) => { try { const u=new URL(url); if(u.hostname.includes("youtu.be")) return u.pathname.split("/").filter(Boolean)[0]||""; if(u.hostname.includes("youtube.com")){if(u.pathname==="/watch")return u.searchParams.get("v")||"";const p=u.pathname.split("/").filter(Boolean);if(["embed","shorts","live"].includes(p[0]))return p[1]||"";} } catch{} return ""; };
  const loginView=$("loginView"), dashboard=$("dashboardView"), loginForm=$("loginForm"), logout=$("logoutBtn");
  let db=null, works=[], editingId=null;
  if(window.supabase && cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY){db=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);}
  $("connectionState").textContent=db?"SUPABASE READY":"NOT CONFIGURED";

  function showDashboard(session){
    const yes=!!session; loginView.classList.toggle("hidden",yes);dashboard.classList.toggle("hidden",!yes);logout.classList.toggle("hidden",!yes);
    if(yes){loadSettings();loadWorks();loadBriefs();}
  }
  async function upload(file,folder,maxMB){
    if(!file) return "";
    if(file.size>maxMB*1024*1024) throw new Error(`File exceeds ${maxMB} MB limit.`);
    const ext=(file.name.split(".").pop()||"bin").toLowerCase().replace(/[^a-z0-9]/g,"");
    const path=`${folder}/${Date.now()}-${crypto.randomUUID()}.${ext}`;
    const {error}=await db.storage.from(cfg.STORAGE_BUCKET||"media").upload(path,file,{cacheControl:"3600",upsert:false});
    if(error)throw error;
    return db.storage.from(cfg.STORAGE_BUCKET||"media").getPublicUrl(path).data.publicUrl;
  }
  function preview(inputId,imgId){$(inputId)?.addEventListener("change",()=>{const f=$(inputId).files?.[0],img=$(imgId);if(!f){img.classList.add("hidden");return;}img.src=URL.createObjectURL(f);img.classList.remove("hidden");});}
  preview("heroPortraitFile","heroPortraitPreview");preview("imageFile","imagePreview");preview("thumbFile","thumbPreview");
  function mediaFields(){const t=$("mediaType").value;$("youtubeGroup").classList.toggle("hidden",t!=="youtube");$("videoUploadGroup").classList.toggle("hidden",t!=="video");$("imageGroup").classList.toggle("hidden",t!=="image");}
  $("mediaType").addEventListener("change",mediaFields);mediaFields();

  async function loadSettings(){
    const {data,error}=await db.from("site_settings").select("*").eq("id",1).maybeSingle();
    if(error){status($("settingsStatus"),error.message,"err");return;} if(!data)return;
    $("heroTitleInput").value=data.hero_title||"";$("heroSubtitleInput").value=data.hero_subtitle||"";
    $("heroDescInput").value=data.hero_description||"";$("aboutTextInput").value=data.about_text||"";
    const url=data.hero_image_url||"";if(url){$("heroPortraitUrlInput").value=url;$("heroPortraitPreview").src=url;$("heroPortraitPreview").classList.remove("hidden");}
  }
  $("settingsForm").addEventListener("submit",async e=>{
    e.preventDefault();const btn=e.submitter; if(btn)btn.disabled=true;status($("settingsStatus"),"Saving...");
    try{
      let image=$("heroPortraitUrlInput").value.trim();const file=$("heroPortraitFile").files[0];if(file)image=await upload(file,"hero",10);
      const payload={id:1,hero_title:$("heroTitleInput").value.trim(),hero_subtitle:$("heroSubtitleInput").value.trim(),hero_description:$("heroDescInput").value.trim(),about_text:$("aboutTextInput").value.trim(),hero_image_url:image||null,updated_at:new Date().toISOString()};
      const {error}=await db.from("site_settings").upsert(payload,{onConflict:"id"});if(error)throw error;
      $("heroPortraitUrlInput").value=image; $("heroPortraitFile").value="";status($("settingsStatus"),"Identity saved.","ok");
    }catch(err){status($("settingsStatus"),err.message||"Save failed.","err");}finally{if(btn)btn.disabled=false;}
  });

  function resetForm(){editingId=null;$("workForm").reset();$("formHeading").textContent="ADD NEW WORK";$("saveWorkBtn").textContent="SAVE WORK ↗";$("cancelEditBtn").classList.add("hidden");["imagePreview","thumbPreview"].forEach(id=>$(id).classList.add("hidden"));mediaFields();}
  $("resetWorkBtn").addEventListener("click",resetForm);$("cancelEditBtn").addEventListener("click",resetForm);
  function editWork(w){
    editingId=w.id;$("formHeading").textContent="EDIT WORK";$("saveWorkBtn").textContent="UPDATE WORK ↗";$("cancelEditBtn").classList.remove("hidden");
    $("workTitle").value=w.title||"";$("workCategory").value=w.category||"films";$("mediaType").value=w.media_type||"youtube";$("sortOrder").value=w.sort_order??0;$("workDescription").value=w.description||"";$("isPublished").checked=!!w.is_published;$("thumbUrl").value=w.thumbnail_url||"";
    if(w.media_type==="youtube")$("youtubeUrl").value=w.media_url||"";if(w.media_type==="video")$("videoUrlFallback").value=w.media_url||"";if(w.media_type==="image")$("imageUrlFallback").value=w.media_url||"";
    mediaFields();$("portfolio").scrollIntoView({behavior:"smooth"});
  }
  $("workForm").addEventListener("submit",async e=>{
    e.preventDefault();const btn=$("saveWorkBtn");btn.disabled=true;status($("formStatus"),"Saving work...");
    try{
      const type=$("mediaType").value;let media="";
      if(type==="youtube"){media=$("youtubeUrl").value.trim();if(!ytId(media))throw new Error("Enter a valid YouTube URL.");}
      if(type==="video"){const f=$("videoFile").files[0],url=$("videoUrlFallback").value.trim();media=f?await upload(f,"videos",150):url;if(!media||(!f&&!validUrl(media)))throw new Error("Choose a video or enter a valid URL.");}
      if(type==="image"){const f=$("imageFile").files[0],url=$("imageUrlFallback").value.trim();media=f?await upload(f,"images",10):url;if(!media||(!f&&!validUrl(media)))throw new Error("Choose an image or enter a valid URL.");}
      let thumb=$("thumbUrl").value.trim();const tf=$("thumbFile").files[0];if(tf)thumb=await upload(tf,"thumbnails",10);
      const payload={title:$("workTitle").value.trim(),category:$("workCategory").value,media_type:type,media_url:media,thumbnail_url:thumb||null,description:$("workDescription").value.trim()||null,sort_order:parseInt($("sortOrder").value||"0",10)||0,is_published:$("isPublished").checked};
      const result=editingId?await db.from("works").update(payload).eq("id",editingId):await db.from("works").insert(payload);
      if(result.error)throw result.error;status($("formStatus"),editingId?"Work updated.":"Work added.","ok");resetForm();await loadWorks();
    }catch(err){status($("formStatus"),err.message||"Could not save work.","err");}finally{btn.disabled=false;}
  });

  function thumb(w){if(w.thumbnail_url&&validUrl(w.thumbnail_url))return w.thumbnail_url;const id=ytId(w.media_url||"");if(id)return `https://img.youtube.com/vi/${encodeURIComponent(id)}/hqdefault.jpg`;if(w.media_type==="image")return w.media_url||"";return "";}
  function renderWorks(){
    const list=$("workList");list.replaceChildren();const cat=$("filterCategory").value,st=$("filterStatus").value;
    const rows=works.filter(w=>(cat==="all"||w.category===cat)&&(st==="all"||(st==="published"&&w.is_published)||(st==="hidden"&&!w.is_published)));
    status($("listStatus"),`Showing ${rows.length} of ${works.length} project(s).`);
    rows.forEach(w=>{
      const item=document.createElement("article");item.className="work-item";const left=document.createElement("div");left.className="work-item-left";
      const src=thumb(w);if(src){const img=document.createElement("img");img.className="work-thumb";img.src=src;img.alt="";left.append(img);}
      const meta=document.createElement("div");meta.className="work-meta";const badge=document.createElement("span");badge.className="badge";badge.textContent=(w.category||"work").toUpperCase();meta.append(badge);
      if(!w.is_published){const b=document.createElement("span");b.className="badge hidden-badge";b.textContent="HIDDEN";meta.append(b);}
      const title=document.createElement("h3");title.textContent=w.title||"Untitled";meta.append(title);left.append(meta);
      const actions=document.createElement("div");actions.className="work-actions";
      const edit=document.createElement("button");edit.className="btn btn-quiet small";edit.textContent="EDIT";edit.type="button";edit.onclick=()=>editWork(w);
      const toggle=document.createElement("button");toggle.className="btn btn-quiet small";toggle.textContent=w.is_published?"HIDE":"PUBLISH";toggle.type="button";toggle.onclick=async()=>{const {error}=await db.from("works").update({is_published:!w.is_published}).eq("id",w.id);if(error)status($("listStatus"),error.message,"err");else loadWorks();};
      const del=document.createElement("button");del.className="btn btn-quiet small";del.textContent="DELETE";del.type="button";del.onclick=async()=>{if(!confirm(`Permanently delete "${w.title}"?`))return;const {error}=await db.from("works").delete().eq("id",w.id);if(error)status($("listStatus"),error.message,"err");else loadWorks();};
      actions.append(edit,toggle,del);item.append(left,actions);list.append(item);
    });
  }
  async function loadWorks(){status($("listStatus"),"Loading projects...");const {data,error}=await db.from("works").select("*").order("sort_order",{ascending:true}).order("created_at",{ascending:false});if(error){status($("listStatus"),error.message,"err");return;}works=data||[];renderWorks();}
  $("filterCategory").addEventListener("change",renderWorks);$("filterStatus").addEventListener("change",renderWorks);$("refreshWorksBtn").addEventListener("click",loadWorks);

  async function loadBriefs(){
    status($("briefsStatus"),"Loading briefs...");const {data,error}=await db.from("briefs").select("*").order("created_at",{ascending:false});
    if(error){status($("briefsStatus"),error.message,"err");return;}const list=data||[];$("briefsList").replaceChildren();status($("briefsStatus"),list.length?`${list.length} brief(s) received.`:"No briefs yet.");
    list.forEach(b=>{const card=document.createElement("article");card.className="brief-item";const info=document.createElement("div");const h=document.createElement("h3");h.textContent=`${b.client_name||"Client"} — ${b.project_type||"Project"}`;const p=document.createElement("p");p.className="muted";p.textContent=[b.company_or_agency,b.contact_info,b.shoot_dates?`Timeline: ${b.shoot_dates}`:"",b.budget_range?`Budget: ${b.budget_range}`:""].filter(Boolean).join(" · ");info.append(h,p);
      const del=document.createElement("button");del.className="btn btn-quiet small";del.textContent="DELETE";del.type="button";del.onclick=async()=>{if(!confirm("Delete this brief?"))return;const {error}=await db.from("briefs").delete().eq("id",b.id);if(error)status($("briefsStatus"),error.message,"err");else loadBriefs();};
      const details=document.createElement("div");details.className="brief-details";details.textContent=b.brief_details||"";card.append(info,del,details);$("briefsList").append(card);
    });
  }
  $("refreshBriefsBtn").addEventListener("click",loadBriefs);
  loginForm.addEventListener("submit",async e=>{e.preventDefault();if(!db){status($("loginStatus"),"Supabase configuration missing.","err");return;}const btn=loginForm.querySelector("button");btn.disabled=true;status($("loginStatus"),"Signing in...");try{const {data,error}=await db.auth.signInWithPassword({email:$("loginEmail").value.trim(),password:$("loginPassword").value});if(error)throw error;status($("loginStatus"),"");showDashboard(data.session);}catch(err){status($("loginStatus"),err.message||"Login failed.","err");}finally{btn.disabled=false;}});
  logout.addEventListener("click",async()=>{await db.auth.signOut();showDashboard(null);});
  if(db){db.auth.getSession().then(({data})=>showDashboard(data.session));db.auth.onAuthStateChange((_event,session)=>showDashboard(session));}
  else{status($("loginStatus"),"Supabase is not configured. Check config.js.","err");}
})();
