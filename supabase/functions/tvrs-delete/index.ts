// Le serveur conserve la clé Auth Admin. Postgres décide sur la session de l'appelant.
import { createClient } from "npm:@supabase/supabase-js@2.110.0";
const headers = {
  "Access-Control-Allow-Origin": "https://maps.tvrs.fr",
  "Access-Control-Allow-Headers": "authorization, apikey, x-client-info, content-type",
  "Cache-Control":"no-store"
};
Deno.serve(async (req) => {
  if(req.method==="OPTIONS") return new Response(null,{headers});
  const reply=(status:number)=>Response.json({ok:status===200},{headers,status});
  const authorization=req.headers.get("Authorization");
  if(req.method!=="POST" || !authorization?.startsWith("Bearer ")) return reply(403);
  const url=Deno.env.get("SUPABASE_URL")!;
  const client=createClient(url,Deno.env.get("SUPABASE_ANON_KEY")!,{
    global:{headers:{Authorization:authorization}},auth:{persistSession:false}
  });
  const body=await req.json().catch(()=>null);
  if(typeof body?.id!=="string" || !Number.isSafeInteger(body.revision)) return reply(400);
  const {data,error}=await client.rpc("tvrs_admin",{
    op:"prepare_delete",args:{id:body.id,revision:body.revision}
  });
  if(error || data!==true) return reply(403);
  const admin=createClient(url,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false}});
  const deleted=await admin.auth.admin.deleteUser(body.id);
  return reply(deleted.error?502:200);
});
