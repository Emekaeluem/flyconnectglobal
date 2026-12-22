/* Demo mode: a stand-in for Supabase so the CRM can be viewed before config.js is filled in.
   Sample data is saved in this browser only. Not used once Supabase is configured. */
(() => {
  "use strict";

  const DATA_KEY = "fcg-crm-demo-data-v2";
  const AUTH_KEY = "fcg-crm-demo-signed-in";

  const uid = () =>
    window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
  const hoursAgo = (h) => new Date(Date.now() - h * 3600e3).toISOString();
  const at = (days, hour = 10) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(hour, 0, 0, 0);
    return d.toISOString();
  };
  const dayOnly = (days) => at(days).slice(0, 10);

  function seed() {
    const a = uid(), t = uid(), n = uid(), f = uid(), c = uid();
    return {
      crm_contacts: [
        { id: a, name: "Adaeze Okafor", company: "Okafor Travel Ltd", phone: "+234 803 555 0101", email: "adaeze@example.com", preferred_channel: "whatsapp", source: "Instagram", notes: "Prefers short voice notes.", created_at: hoursAgo(900) },
        { id: t, name: "Tunde Bakare", company: "Bakare Events", phone: "+234 806 555 0142", email: "tunde@example.com", preferred_channel: "email", source: "Referral", notes: "", created_at: hoursAgo(500) },
        { id: n, name: "Ngozi Eze", company: "Eze & Partners", phone: "+234 809 555 0177", email: "ngozi@example.com", preferred_channel: "whatsapp", source: "Website", notes: "", created_at: hoursAgo(200) },
        { id: f, name: "Fatima Musa", company: "Musa Foods", phone: "+234 702 555 0199", email: "", preferred_channel: "phone", source: "Walk-in", notes: "", created_at: hoursAgo(120) },
        { id: c, name: "Chidi Nwosu", company: "Nwosu Realty", phone: "+234 805 555 0123", email: "chidi@example.com", preferred_channel: "whatsapp", source: "Referral", notes: "", created_at: hoursAgo(40) },
      ],
      crm_deals: [
        { id: uid(), contact_id: a, title: "Umrah package for 4", value: 1850000, stage: "new", due_date: dayOnly(7), notes: "", created_at: hoursAgo(20), updated_at: hoursAgo(20) },
        { id: uid(), contact_id: t, title: "Corporate retreat, Abuja", value: 4200000, stage: "discovery", due_date: dayOnly(14), notes: "", created_at: hoursAgo(90), updated_at: hoursAgo(30) },
        { id: uid(), contact_id: n, title: "Brand video package", value: 950000, stage: "proposal", due_date: dayOnly(3), notes: "", created_at: hoursAgo(200), updated_at: hoursAgo(8) },
        { id: uid(), contact_id: c, title: "Website redesign", value: 2600000, stage: "negotiating", due_date: dayOnly(5), notes: "", created_at: hoursAgo(300), updated_at: hoursAgo(4) },
        { id: uid(), contact_id: f, title: "Catering contract", value: 1200000, stage: "won", due_date: null, notes: "", created_at: hoursAgo(400), updated_at: hoursAgo(2) },
        { id: uid(), contact_id: a, title: "Diaspora travel bundle", value: 600000, stage: "lost", due_date: null, notes: "", created_at: hoursAgo(700), updated_at: hoursAgo(100) },
      ],
      crm_activities: [
        { id: uid(), contact_id: a, deal_id: null, type: "whatsapp", direction: "in", body: "Hi, how much is the Umrah package for four people in January?", occurred_at: hoursAgo(20) },
        { id: uid(), contact_id: a, deal_id: null, type: "whatsapp", direction: "out", body: "Sent the 2026 price sheet and the hotel options.", occurred_at: hoursAgo(18) },
        { id: uid(), contact_id: n, deal_id: null, type: "call", direction: "out", body: "Walked through the storyboard. She wants two cutdowns for social.", occurred_at: hoursAgo(8) },
        { id: uid(), contact_id: c, deal_id: null, type: "whatsapp", direction: "in", body: "Can we get the homepage done before the end of the month?", occurred_at: hoursAgo(4) },
        { id: uid(), contact_id: f, deal_id: null, type: "meeting", direction: null, body: "Signed the catering contract at the Surulere office.", occurred_at: hoursAgo(2) },
        { id: uid(), contact_id: t, deal_id: null, type: "email", direction: "out", body: "Sent the retreat outline and a rough budget range.", occurred_at: hoursAgo(30) },
      ],
      crm_tasks: [
        { id: uid(), contact_id: n, deal_id: null, title: "Send revised quote to Ngozi", due_at: at(0, 16), done: false, created_at: hoursAgo(8) },
        { id: uid(), contact_id: a, deal_id: null, title: "Follow up on the Umrah deposit", due_at: at(-1, 9), done: false, created_at: hoursAgo(40) },
        { id: uid(), contact_id: c, deal_id: null, title: "Call Chidi about the contract", due_at: at(2, 11), done: false, created_at: hoursAgo(10) },
        { id: uid(), contact_id: t, deal_id: null, title: "Draft the retreat proposal", due_at: at(5, 10), done: false, created_at: hoursAgo(30) },
        { id: uid(), contact_id: f, deal_id: null, title: "Confirm the first invoice is paid", due_at: null, done: false, created_at: hoursAgo(2) },
      ],
    };
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(DATA_KEY));
      if (saved) return saved;
    } catch (_) { /* fall through to seed */ }
    const fresh = seed();
    localStorage.setItem(DATA_KEY, JSON.stringify(fresh));
    return fresh;
  }

  const db = load();
  const save = () => localStorage.setItem(DATA_KEY, JSON.stringify(db));
  const ok = (data) => Promise.resolve({ data, error: null });

  function contactFor(id) {
    const c = db.crm_contacts.find((x) => x.id === id);
    return c ? { name: c.name, company: c.company } : null;
  }

  class Query {
    constructor(table) {
      this.table = table;
      this.op = "select";
      this.cols = "*";
      this.filters = [];
      this.sorts = [];
      this.lim = null;
      this.one = false;
    }
    select(cols = "*") { this.cols = cols; return this; }
    order(col, opts = {}) { this.sorts.push({ col, asc: opts.ascending !== false }); return this; }
    eq(col, val) { this.filters.push((r) => r[col] === val); return this; }
    limit(n) { this.lim = n; return this; }
    insert(row) { this.op = "insert"; this.payload = row; return this; }
    update(patch) { this.op = "update"; this.payload = patch; return this; }
    delete() { this.op = "delete"; return this; }
    single() { this.one = true; return this; }
    then(resolve, reject) { return this.exec().then(resolve, reject); }

    exec() {
      const rows = db[this.table];
      if (this.op === "insert") {
        const now = new Date().toISOString();
        const row = { id: uid(), created_at: now, ...this.payload };
        if (this.table === "crm_deals") row.updated_at = row.updated_at || now;
        rows.push(row);
        save();
        return ok(this.one ? row : [row]);
      }

      const matched = rows.filter((r) => this.filters.every((f) => f(r)));

      if (this.op === "update") {
        matched.forEach((r) => Object.assign(r, this.payload));
        save();
        return ok(matched);
      }

      if (this.op === "delete") {
        matched.forEach((r) => rows.splice(rows.indexOf(r), 1));
        if (this.table === "crm_contacts") {
          const gone = new Set(matched.map((r) => r.id));
          db.crm_activities = db.crm_activities.filter((x) => !gone.has(x.contact_id));
          db.crm_tasks = db.crm_tasks.filter((x) => !gone.has(x.contact_id));
          db.crm_deals.forEach((d) => { if (gone.has(d.contact_id)) d.contact_id = null; });
        }
        save();
        return ok(matched);
      }

      let res = matched.map((r) =>
        this.cols.includes("crm_contacts")
          ? { ...r, crm_contacts: r.contact_id ? contactFor(r.contact_id) : null }
          : { ...r });

      for (const s of this.sorts.slice().reverse()) {
        res.sort((a, b) => {
          const x = a[s.col], y = b[s.col];
          if (x == null && y == null) return 0;
          if (x == null) return 1;
          if (y == null) return -1;
          return (x < y ? -1 : x > y ? 1 : 0) * (s.asc ? 1 : -1);
        });
      }
      if (this.lim) res = res.slice(0, this.lim);
      return ok(this.one ? res[0] ?? null : res);
    }
  }

  // Minimal auth so the sign-in screen works in demo mode.
  const listeners = [];
  const session = () => (localStorage.getItem(AUTH_KEY) === "0" ? null : { user: { email: "demo@flyconnect.local" } });
  const notify = () => listeners.forEach((cb) => cb("demo", session()));

  const auth = {
    getSession: async () => ({ data: { session: session() }, error: null }),
    onAuthStateChange(cb) { listeners.push(cb); return { data: { subscription: {} } }; },
    async signInWithPassword() { localStorage.setItem(AUTH_KEY, "1"); notify(); return { data: {}, error: null }; },
    async signOut() { localStorage.setItem(AUTH_KEY, "0"); notify(); return { error: null }; },
  };

  window.CRM_DEMO = {
    createClient: () => ({ from: (table) => new Query(table), auth }),
  };
})();
