/* Supabase admin starter. Requires URL + anon key in config.js and Auth enabled. */
(() => {
 const cfg=window.VOID_CONFIG||{}, status=document.getElementById('status');
 const login=document.getElementById('login-form'), dashboard=document.getElementById('dashboard');
 if(!cfg.SUPABASE_URL||!cfg.SUPABASE_ANON_KEY||!window.supabase){
   status.textContent='Supabase is not configured yet. Add the project URL and anon key to config.js.';
   return;
 }
 const client=window.supabase.createClient(cfg.SUPABASE_URL,cfg.SUPABASE_ANON_KEY);
 login.addEventListener('submit',async e=>{
   e.preventDefault(); status.textContent='Signing in…';
   const {error}=await client.auth.signInWithPassword({
     email:document.getElementById('email').value,
     password:document.getElementById('password').value
   });
   if(error){status.textContent=error.message;return;}
   login.hidden=true;dashboard.hidden=false;status.textContent='Signed in.';
 });
 document.getElementById('logout').addEventListener('click',async()=>{
   await client.auth.signOut();login.hidden=false;dashboard.hidden=true;status.textContent='Signed out.';
 });
})();
