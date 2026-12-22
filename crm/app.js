(() => {
  "use strict";

  // ---------- setup ----------
  const cfg = window.CRM_CONFIG || {};
  const DEMO = !cfg.SUPABASE_URL || cfg.SUPABASE_URL.includes("YOUR-PROJECT");
  const sb = DEMO
    ? window.CRM_DEMO.createClient()
    : window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);

  const STAGES = [
    ["new", "New enquiry"],
    ["discovery", "Discovery"],
    ["proposal", "Proposal sent"],
    ["negotiating", "Negotiating"],
    ["won", "Won"],
    ["lost", "Lost"],
  ];
  const STAGE_LABEL = Object.fromEntries(STAGES);
  const CLOSED = ["won", "lost"];
  const CHANNELS = ["whatsapp", "phone", "email", "in person", "other"];
  const ACTIVITY_TYPES = ["whatsapp", "call", "email", "meeting", "note"];
  const VIEWS = { dashboard: "Dashboard", pipeline: "Pipeline", contacts: "Contacts", tasks: "Tasks" };
  const NEW_LABEL = { dashboard: "deal", pipeline: "deal", contacts: "contact", tasks: "task" };

  // ---------- helpers ----------
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
  const esc = (v) =>
    String(v ?? "").replace(/[&<>"']/g, (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = (n) => "₦" + Number(n || 0).toLocaleString("en-NG", { maximumFractionDigits: 0 });
  const fmtDate = (d) =>
    d ? new Date(d + (d.length === 10 ? "T00:00:00" : "")).toLocaleDateString("en-NG", { day: "numeric", month: "short" }) : "";
  const fmtTime = (d) =>
    d ? new Date(d).toLocaleString("en-NG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
  const ago = (d) => {
    const s = (Date.now() - new Date(d)) / 1000;
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " h ago";
    return fmtDate(d);
  };
  const initials = (name) =>
    (name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
  const options = (pairs, selected) =>
    pairs.map(([v, l]) => `<option value="${esc(v)}"${v === selected ? " selected" : ""}>${esc(l)}</option>`).join("");
  const sum = (arr, key) => arr.reduce((t, x) => t + Number(x[key] || 0), 0);
  const endOfToday = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d; };
  const isOverdue = (t) => !!t.due_at && new Date(t.due_at) < new Date();
  const nz = (v) => (String(v ?? "").trim() || null);
  const formActions = (label, left = "") =>
    `<div class="form-actions">${left}<span class="grow"></span>
       <button type="button" class="ghost" data-close>Cancel</button>
       <button type="submit" class="primary">${label}</button></div>`;
  const emptyState = (title, sub = "") =>
    `<li class="empty"><strong>${esc(title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ""}</li>`;

  // ---------- feedback ----------
  const toastEl = $("#toast");
  let toastTimer;
  function toast(message, isError = false) {
    toastEl.textContent = message;
    toastEl.className = "toast" + (isError ? " error" : "");
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toastEl.hidden = true), 3200);
  }
  function report(error) {
    console.error(error);
    toast(error.message || "Something went wrong", true);
  }

  // ---------- state ----------
  const state = { view: "dashboard", contacts: [], selectedContactId: null };

  // ---------- theme ----------
  function setTheme(t) {
    document.documentElement.dataset.theme = t;
    localStorage.setItem("crm-theme", t);
  }
  $("#theme-toggle").addEventListener("click", () =>
    setTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark"));

  // ---------- auth ----------
  async function boot() {
    if (DEMO) $("#demo-banner").hidden = false;
    if (DEMO) {
      sb.auth.onAuthStateChange((_e, s) => showSession(s));
      const { data } = await sb.auth.getSession();
      return showSession(data.session);
    }
    const { data } = await sb.auth.getSession();
    showSession(data.session);
    sb.auth.onAuthStateChange((_e, s) => showSession(s));
  }

  function showSession(session) {
    $("#login").hidden = !!session;
    $("#app").hidden = !session;
    if (session) show(state.view);
  }

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const { error } = await sb.auth.signInWithPassword({
      email: fd.get("email"),
      password: fd.get("password"),
    });
    const err = $("#login-error");
    err.hidden = !error;
    if (error) err.textContent = error.message;
  });

  $("#logout").addEventListener("click", () => sb.auth.signOut());

  // ---------- navigation ----------
  $$("[data-view]").forEach((btn) => btn.addEventListener("click", () => show(btn.dataset.view)));
  $("#new-btn").addEventListener("click", openNew);

  const RENDER = {};
  function show(view) {
    state.view = view;
    $$("[data-view]").forEach((b) => b.classList.toggle("active", b.dataset.view === view));
    $$("section[data-panel]").forEach((s) => (s.hidden = s.dataset.panel !== view));
    $("#page-title").textContent = VIEWS[view];
    $("#new-label").textContent = NEW_LABEL[view];
    $("#today").textContent = new Date().toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long" });
    RENDER[view]();
  }
  const refreshCurrent = () => show(state.view);

  function openNew() {
    if (state.view === "contacts") return openContactDialog();
    if (state.view === "tasks") return openTaskDialog(null);
    return openDealDialog(null);
  }

  // ---------- dialog ----------
  const dlg = $("#dlg");
  dlg.addEventListener("click", (e) => {
    if (e.target.closest("[data-close]")) dlg.close();
    else if (e.target === dlg) dlg.close(); // click on backdrop
  });

  function openDialog(title, html, mount) {
    $("#dlg-title").textContent = title;
    $("#dlg-body").innerHTML = html;
    mount($("#dlg-body").querySelector("form"));
    if (!dlg.open) dlg.showModal();
  }

  // ---------- data ----------
  async function loadContacts() {
    const { data, error } = await sb
      .from("crm_contacts")
      .select("id,name,company,phone,email,preferred_channel")
      .order("name");
    if (error) report(error);
    else state.contacts = data;
    return state.contacts;
  }
  const contactOptions = (selected) =>
    options([["", "No contact"], ...state.contacts.map((c) => [c.id, c.name + (c.company ? " · " + c.company : "")])], selected || "");

  // ---------- dashboard ----------
  const stat = (label, value, hint, accent = false) =>
    `<div class="stat${accent ? " accent" : ""}"><span>${esc(label)}</span><strong>${esc(value)}</strong><small>${esc(hint)}</small></div>`;

  RENDER.dashboard = async () => {
    await loadContacts();
    const [dealsRes, tasksRes, actsRes] = await Promise.all([
      sb.from("crm_deals").select("id,stage,value,updated_at"),
      sb.from("crm_tasks").select("id,title,due_at,crm_contacts(name)").eq("done", false).order("due_at", { ascending: true }),
      sb.from("crm_activities").select("id,type,direction,body,occurred_at,contact_id").order("occurred_at", { ascending: false }).limit(6),
    ]);
    const failed = [dealsRes, tasksRes, actsRes].find((r) => r.error);
    if (failed) return report(failed.error);

    const deals = dealsRes.data, tasks = tasksRes.data, acts = actsRes.data;
    const hour = new Date().getHours();
    $("#greeting").textContent = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

    const open = deals.filter((d) => !CLOSED.includes(d.stage));
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const wonMonth = deals.filter((d) => d.stage === "won" && new Date(d.updated_at) >= monthStart);
    const dueList = tasks.filter((t) => t.due_at && new Date(t.due_at) <= endOfToday());

    $("#stats").innerHTML = [
      stat("Pipeline value", money(sum(open, "value")), `${open.length} open deals`, true),
      stat("Won this month", money(sum(wonMonth, "value")), `${wonMonth.length} deals closed`),
      stat("Due or overdue", String(dueList.length), `${tasks.filter(isOverdue).length} overdue`),
      stat("Contacts", String(state.contacts.length), "in your CRM"),
    ].join("");

    const bars = STAGES.filter(([k]) => !CLOSED.includes(k)).map(([k, l]) => {
      const items = deals.filter((d) => d.stage === k);
      return { l, n: items.length, v: sum(items, "value") };
    });
    const max = Math.max(1, ...bars.map((b) => b.n));
    $("#dash-stages").innerHTML = bars.map((b) => `
      <div class="bar-row">
        <span>${esc(b.l)}</span>
        <div class="bar"><i style="width:${(b.n / max) * 100}%"></i></div>
        <b>${b.n}</b>
      </div>`).join("");

    $("#dash-tasks").innerHTML = dueList.length
      ? dueList.slice(0, 6).map(taskRow).join("")
      : emptyState("Nothing due", "You're all caught up.");
    bindTaskToggles($("#dash-tasks"));

    $("#dash-activity").innerHTML = acts.length
      ? acts.map((a) => `<li>
          <span class="tag">${esc(a.type)}</span>
          <div class="grow">
            <div class="tl-head"><strong>${esc(nameOf(a.contact_id))}</strong><small class="muted">${ago(a.occurred_at)}</small></div>
            <p class="clamp">${esc(a.body)}</p>
          </div></li>`).join("")
      : emptyState("No activity yet", "Log a WhatsApp message to see it here.");
  };

  const nameOf = (id) => state.contacts.find((c) => c.id === id)?.name || "Unknown contact";

  // ---------- pipeline ----------
  RENDER.pipeline = async () => {
    await loadContacts();
    const { data, error } = await sb
      .from("crm_deals")
      .select("*, crm_contacts(name,company)")
      .order("due_date", { ascending: true });
    if (error) return report(error);

    const board = $("#board");
    board.innerHTML = STAGES.map(([key, label]) => {
      const items = data.filter((d) => d.stage === key);
      return `<div class="col" data-stage="${key}">
        <header class="col-head">
          <span class="dot dot-${key}"></span>
          <h3>${esc(label)}</h3>
          <span class="count">${items.length}</span>
        </header>
        <p class="col-total">${money(sum(items, "value"))}</p>
        <div class="col-body">
          ${items.map(dealCard).join("") || '<p class="col-empty">Drop deals here</p>'}
        </div>
      </div>`;
    }).join("");

    $$(".deal", board).forEach((card) => {
      const deal = data.find((d) => d.id === card.dataset.deal);
      card.addEventListener("click", () => openDealDialog(deal));
      card.addEventListener("keydown", (e) => { if (e.key === "Enter") openDealDialog(deal); });
      card.addEventListener("dragstart", (e) => {
        e.dataTransfer.setData("text/plain", deal.id);
        e.dataTransfer.effectAllowed = "move";
        card.classList.add("dragging");
      });
      card.addEventListener("dragend", () => card.classList.remove("dragging"));
    });

    $$(".col", board).forEach((col) => {
      col.addEventListener("dragover", (e) => { e.preventDefault(); col.classList.add("over"); });
      col.addEventListener("dragleave", (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove("over"); });
      col.addEventListener("drop", (e) => {
        e.preventDefault();
        col.classList.remove("over");
        const id = e.dataTransfer.getData("text/plain");
        const deal = data.find((d) => d.id === id);
        if (deal && deal.stage !== col.dataset.stage) moveDeal(id, col.dataset.stage);
      });
    });
  };

  const dealCard = (d) => `
    <article class="deal" draggable="true" tabindex="0" data-deal="${d.id}">
      <strong>${esc(d.title)}</strong>
      <span class="muted">${esc(d.crm_contacts?.name || "No contact")}</span>
      <div class="deal-foot"><b>${money(d.value)}</b>${d.due_date ? `<small>${fmtDate(d.due_date)}</small>` : ""}</div>
    </article>`;

  async function moveDeal(id, stage) {
    const { error } = await sb
      .from("crm_deals")
      .update({ stage, updated_at: new Date().toISOString() })
      .eq("id", id);
    if (error) return report(error);
    toast(`Moved to ${STAGE_LABEL[stage]}`);
    refreshCurrent();
  }

  function openDealDialog(deal) {
    const isNew = !deal;
    const html = `
      <form class="form">
        <label>Title<input name="title" required value="${esc(deal?.title || "")}" placeholder="e.g. Umrah package for 4"></label>
        <div class="row2">
          <label>Contact<select name="contact_id">${contactOptions(deal?.contact_id)}</select></label>
          <label>Stage<select name="stage">${options(STAGES, deal?.stage || "new")}</select></label>
        </div>
        <div class="row2">
          <label>Value (₦)<input name="value" type="number" min="0" step="any" value="${Number(deal?.value || 0)}"></label>
          <label>Due date<input name="due_date" type="date" value="${esc(deal?.due_date || "")}"></label>
        </div>
        ${formActions(isNew ? "Add deal" : "Save changes",
          isNew ? "" : '<button type="button" class="ghost danger-ghost" id="delete-deal">Delete</button>')}
      </form>`;

    openDialog(isNew ? "New deal" : "Edit deal", html, (form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const row = {
          title: fd.get("title").trim(),
          contact_id: nz(fd.get("contact_id")),
          stage: fd.get("stage"),
          value: Number(fd.get("value") || 0),
          due_date: nz(fd.get("due_date")),
          updated_at: new Date().toISOString(),
        };
        const res = isNew
          ? await sb.from("crm_deals").insert(row)
          : await sb.from("crm_deals").update(row).eq("id", deal.id);
        if (res.error) return report(res.error);
        dlg.close();
        toast(isNew ? "Deal added" : "Deal saved");
        refreshCurrent();
      });
      $("#delete-deal", form)?.addEventListener("click", async () => {
        if (!confirm(`Delete "${deal.title}"? This cannot be undone.`)) return;
        const { error } = await sb.from("crm_deals").delete().eq("id", deal.id);
        if (error) return report(error);
        dlg.close();
        toast("Deal deleted");
        refreshCurrent();
      });
    });
  }

  // ---------- contacts ----------
  RENDER.contacts = async () => {
    await loadContacts();
    drawContactList();
    if (state.selectedContactId) renderDetail(state.selectedContactId);
  };

  $("#contact-search").addEventListener("input", drawContactList);

  function drawContactList() {
    const q = $("#contact-search").value.trim().toLowerCase();
    const list = state.contacts.filter((c) =>
      !q || [c.name, c.company, c.phone, c.email].some((v) => (v || "").toLowerCase().includes(q)));
    const ul = $("#contact-list");
    ul.innerHTML = list.length
      ? list.map((c) => `<li>
          <button type="button" class="contact-row${c.id === state.selectedContactId ? " active" : ""}" data-contact="${c.id}">
            <span class="avatar">${esc(initials(c.name))}</span>
            <span class="grow"><strong>${esc(c.name)}</strong><small>${esc(c.company || c.phone || "")}</small></span>
          </button></li>`).join("")
      : emptyState("No contacts", q ? "Try a different search." : "Add your first contact with + New contact.");
    $$("[data-contact]", ul).forEach((b) =>
      b.addEventListener("click", () => {
        state.selectedContactId = b.dataset.contact;
        drawContactList();
        renderDetail(b.dataset.contact);
      }));
  }

  async function renderDetail(contactId) {
    const c = state.contacts.find((x) => x.id === contactId);
    const el = $("#contact-detail");
    if (!c) {
      el.innerHTML = '<p class="empty-block">Select a contact to see the full history.</p>';
      return;
    }
    const [acts, tasks, deals] = await Promise.all([
      sb.from("crm_activities").select("*").eq("contact_id", contactId).order("occurred_at", { ascending: false }),
      sb.from("crm_tasks").select("*").eq("contact_id", contactId).eq("done", false).order("due_at", { ascending: true }),
      sb.from("crm_deals").select("*").eq("contact_id", contactId).order("updated_at", { ascending: false }),
    ]);
    const failed = [acts, tasks, deals].find((r) => r.error);
    if (failed) return report(failed.error);
    if (state.selectedContactId !== contactId) return; // user picked another contact meanwhile

    const digits = (c.phone || "").replace(/\D/g, "");
    el.innerHTML = `
      <header class="contact-head">
        <span class="avatar lg">${esc(initials(c.name))}</span>
        <div class="grow">
          <h2>${esc(c.name)}</h2>
          <p class="muted">${esc([c.company, c.preferred_channel && "prefers " + c.preferred_channel].filter(Boolean).join(" · "))}</p>
        </div>
      </header>

      <div class="chips">
        ${digits ? `<a class="chip wa" href="https://wa.me/${esc(digits)}" target="_blank" rel="noopener">WhatsApp</a>` : ""}
        ${c.phone ? `<a class="chip" href="tel:${esc(c.phone.replace(/\s/g, ""))}">Call</a>` : ""}
        ${c.email ? `<a class="chip" href="mailto:${esc(c.email)}">Email</a>` : ""}
        <button type="button" class="chip" id="add-task-for">+ Task</button>
      </div>

      <div class="detail-grid">
        <div>
          <h3>Log an interaction</h3>
          <form id="log-form" class="log-form">
            <div class="row2">
              <select name="type">${options(ACTIVITY_TYPES.map((t) => [t, t]), c.preferred_channel === "whatsapp" ? "whatsapp" : "call")}</select>
              <select name="direction">
                <option value="in">Received from them</option>
                <option value="out">Sent by me</option>
              </select>
            </div>
            <textarea name="body" required placeholder="Paste or summarise the conversation"></textarea>
            <button type="submit" class="primary">Log interaction</button>
          </form>

          <h3>Open tasks</h3>
          <ul class="task-list">${tasks.data.map(taskRow).join("") || emptyState("No open tasks")}</ul>

          <h3>Deals</h3>
          <ul class="deal-mini">${deals.data.map((d) => `
            <li><span class="grow">${esc(d.title)}</span>
              <span class="pill s-${d.stage}">${esc(STAGE_LABEL[d.stage])}</span>
              <b>${money(d.value)}</b></li>`).join("") || '<li class="muted">No deals yet</li>'}</ul>
        </div>

        <div>
          <h3>History</h3>
          <ul class="timeline">${acts.data.map((a) => `
            <li>
              <div class="tl-head">
                <span class="tag">${esc(a.type)}</span>
                ${a.direction ? `<span class="muted">${a.direction === "in" ? "← received" : "→ sent"}</span>` : ""}
                <small class="muted">${fmtTime(a.occurred_at)}</small>
              </div>
              <p>${esc(a.body)}</p>
            </li>`).join("") || emptyState("No history yet", "Log your first message or call.")}</ul>
        </div>
      </div>

      <footer class="contact-foot">
        <button type="button" class="ghost danger-ghost" id="delete-contact">Delete contact</button>
      </footer>`;

    $("#log-form", el).addEventListener("submit", async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const { error } = await sb.from("crm_activities").insert({
        contact_id: contactId,
        type: fd.get("type"),
        direction: fd.get("direction"),
        body: fd.get("body").trim(),
        occurred_at: new Date().toISOString(),
      });
      if (error) return report(error);
      toast("Interaction logged");
      renderDetail(contactId);
    });

    $("#add-task-for", el).addEventListener("click", () => openTaskDialog(contactId));
    bindTaskToggles(el);

    $("#delete-contact", el).addEventListener("click", async () => {
      if (!confirm(`Delete ${c.name} and their history? This cannot be undone.`)) return;
      const { error } = await sb.from("crm_contacts").delete().eq("id", contactId);
      if (error) return report(error);
      state.selectedContactId = null;
      toast("Contact deleted");
      refreshCurrent();
    });
  }

  function openContactDialog() {
    const html = `
      <form class="form">
        <label>Full name<input name="name" required></label>
        <div class="row2">
          <label>Company<input name="company"></label>
          <label>Phone<input name="phone" placeholder="+234…"></label>
        </div>
        <div class="row2">
          <label>Email<input name="email" type="email"></label>
          <label>Preferred channel<select name="preferred_channel">${options(CHANNELS.map((c) => [c, c]), "whatsapp")}</select></label>
        </div>
        <label>Where they came from<input name="source" placeholder="Instagram, referral, website…"></label>
        <label>Notes<textarea name="notes"></textarea></label>
        ${formActions("Save contact")}
      </form>`;

    openDialog("New contact", html, (form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const { data, error } = await sb
          .from("crm_contacts")
          .insert({
            name: fd.get("name").trim(),
            company: nz(fd.get("company")),
            phone: nz(fd.get("phone")),
            email: nz(fd.get("email")),
            preferred_channel: fd.get("preferred_channel"),
            source: nz(fd.get("source")),
            notes: nz(fd.get("notes")),
          })
          .select("id")
          .single();
        if (error) return report(error);
        dlg.close();
        state.selectedContactId = data.id;
        toast("Contact saved");
        show("contacts");
      });
    });
  }

  // ---------- tasks ----------
  const taskRow = (t) => `
    <li class="task${isOverdue(t) ? " overdue" : ""}">
      <label>
        <input type="checkbox" data-task="${t.id}" aria-label="Mark done">
        <span class="grow">
          <strong>${esc(t.title)}</strong>
          <small>${esc(t.crm_contacts?.name || "")}${t.due_at ? (t.crm_contacts?.name ? " · " : "") + fmtTime(t.due_at) : ""}</small>
        </span>
      </label>
    </li>`;

  function bindTaskToggles(root) {
    $$("input[data-task]", root).forEach((cb) =>
      cb.addEventListener("change", async () => {
        const { error } = await sb.from("crm_tasks").update({ done: true }).eq("id", cb.dataset.task);
        if (error) return report(error);
        toast("Task completed");
        refreshCurrent();
      }));
  }

  RENDER.tasks = async () => {
    await loadContacts();
    const { data, error } = await sb
      .from("crm_tasks")
      .select("id,title,due_at,crm_contacts(name)")
      .eq("done", false)
      .order("due_at", { ascending: true });
    if (error) return report(error);

    const now = new Date(), eod = endOfToday();
    const groups = [
      ["Overdue", data.filter((t) => t.due_at && new Date(t.due_at) < now)],
      ["Today", data.filter((t) => t.due_at && new Date(t.due_at) >= now && new Date(t.due_at) <= eod)],
      ["Upcoming", data.filter((t) => t.due_at && new Date(t.due_at) > eod)],
      ["No date", data.filter((t) => !t.due_at)],
    ].filter(([, items]) => items.length);

    const root = $("#task-groups");
    root.innerHTML = groups.length
      ? groups.map(([title, items]) => `
          <section class="card-panel task-group">
            <h3>${title} <span class="count">${items.length}</span></h3>
            <ul class="task-list">${items.map(taskRow).join("")}</ul>
          </section>`).join("")
      : `<div class="card-panel"><ul class="task-list">${emptyState("No open tasks", "Add one with + New task.")}</ul></div>`;
    bindTaskToggles(root);
  };

  function openTaskDialog(contactId) {
    const html = `
      <form class="form">
        <label>What needs doing?<input name="title" required placeholder="e.g. Send revised quote"></label>
        <div class="row2">
          <label>Due<input name="due_at" type="datetime-local"></label>
          <label>Contact<select name="contact_id">${contactOptions(contactId)}</select></label>
        </div>
        ${formActions("Add task")}
      </form>`;

    openDialog("New task", html, (form) => {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const fd = new FormData(e.target);
        const { error } = await sb.from("crm_tasks").insert({
          title: fd.get("title").trim(),
          due_at: fd.get("due_at") ? new Date(fd.get("due_at")).toISOString() : null,
          contact_id: nz(fd.get("contact_id")),
        });
        if (error) return report(error);
        dlg.close();
        toast("Task added");
        refreshCurrent();
      });
    });
  }

  // ---------- start ----------
  boot();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  }
})();
