const URL_DB=''; const PUBLIC_KEY=''; const ADMIN_ID='';
const db=URL_DB&&PUBLIC_KEY?supabase.createClient(URL_DB,PUBLIC_KEY):null;
