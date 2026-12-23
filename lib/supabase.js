function supabaseConfig() {
  return {
    url: process.env.SUPABASE_URL || "https://uvugbolmnevjkmfcjiyo.supabase.co",
    key: process.env.SUPABASE_ANON_KEY || "sb_publishable_ts7TWcza7HXvfvBPWxtvdA_XPUTGwZo"
  };
}

module.exports = { supabaseConfig };
