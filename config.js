const URL_DB = 'https://ldewolnnciszdbxrsbed.supabase.co';
const PUBLIC_KEY = 'sb_publishable_j3hxLT14-22X_FHk-RzbrQ_dtgXQdOm';
const ADMIN_ID = '9f6bffce-6629-4c94-b80b-76fee1ee4781';

const db = URL_DB && PUBLIC_KEY
    ? supabase.createClient(URL_DB, PUBLIC_KEY)
    : null;
