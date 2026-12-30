// 환타지 데이터 연결부 (Supabase)
(function () {
  const C = window.HT_CONFIG || {};
  const ok = !!(C.supabaseUrl && C.supabaseAnonKey && window.supabase);
  const sb = ok ? window.supabase.createClient(C.supabaseUrl, C.supabaseAnonKey) : null;

  const DEF = { site_name: '환타지', notice: '', min_amount: 10000, servers: [], hours: '' };
  const PUBLIC_COLS = 'id,site_name,notice,min_amount,hours,servers,biz_name,biz_owner,biz_no,mail_order_no,address,cs_phone,email';

  const fail = m => { throw new Error(m); };
  const need = () => { if (!sb) fail('서버에 연결하지 못했어요. 잠시 후 새로고침해 주세요.'); };
  const chk = r => { if (r.error) fail(r.error.message || '오류가 발생했어요'); return r.data; };

  window.HT = {
    ready: ok,
    phoneOk: p => /^01[0-9]-?\d{3,4}-?\d{4}$/.test(String(p).trim()),

    async getSettings(admin) {
      need();
      return { ...DEF, ...chk(await sb.from('settings').select(admin ? '*' : PUBLIC_COLS).eq('id', 1).single()) };
    },
    async placeOrder(o) {
      need();
      return chk(await sb.rpc('place_order', { p_server: o.server, p_character: o.character, p_amount: o.amount, p_phone: o.phone }));
    },
    async lookup(server, character, last4) {
      need();
      return chk(await sb.rpc('lookup_orders', { p_server: server, p_character: character, p_last4: last4 }));
    },
    async recentDone() {
      need();
      return chk(await sb.rpc('recent_done'));
    },

    // ---- 관리자 ----
    async session() {
      need();
      const { data } = await sb.auth.getSession();
      if (!data.session) return null;
      const a = await sb.from('admins').select('user_id').eq('user_id', data.session.user.id).maybeSingle();
      return { email: data.session.user.email, notAdmin: !a.data };
    },
    // 이메일로 로그인 링크 보내기 (등록된 관리자만)
    async sendLoginLink(email) {
      need();
      const to = location.href.split('#')[0].split('?')[0];
      chk(await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: to } }));
    },
    onAuth(cb) { if (sb) sb.auth.onAuthStateChange((ev) => cb(ev)); },
    async signOut() { if (sb) await sb.auth.signOut(); },

    async listOrders() {
      need();
      return chk(await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(1000));
    },
    async setStatus(id, status) {
      need();
      chk(await sb.from('orders').update({ status }).eq('id', id));
    },
    async saveSettings(s) {
      need();
      const { id, updated_at, ...rest } = s;
      chk(await sb.from('settings').update(rest).eq('id', 1));
    },
    onChange(cb) {
      if (!sb) return;
      sb.channel('orders-admin')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, p => cb(p.eventType, p.new))
        .subscribe();
    }
  };
})();
