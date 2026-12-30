/* Zib for owners: the pages.

   One rule runs through this file: nothing that came from a visitor, or from anywhere else, is ever put on the page
   as HTML. Every word goes in as text (see `el`). A visitor who types a script into Zib has typed some odd words. */
(() => {
  "use strict";
  const app = document.getElementById("app");

  /* ---------- building the page ---------- */

  /* an element: its tag, what is set on it, and what goes inside (text or other elements, never HTML) */
  function el(tag, set, ...inside) {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(set || {})) {
      if (v === false || v === null || v === undefined) continue;
      if (k === "class") e.className = v;
      else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
      else if (k in e && k !== "list" && k !== "form") e[k] = v;
      else e.setAttribute(k, v === true ? "" : v);
    }
    put(e, inside);
    return e;
  }
  /* puts these inside an element in place of what was there: lists within lists are laid flat, nothing is skipped over */
  function put(e, ...inside) {
    e.replaceChildren(...inside.flat(Infinity).filter((c) => c !== null && c !== undefined && c !== false).map((c) => (c.nodeType ? c : document.createTextNode(String(c)))));
  }
  const show = (...inside) => put(app, inside);

  /* ---------- asking the program ---------- */

  async function ask(path, body) {
    let res;
    try {
      res = await fetch(path, body === undefined ? { credentials: "same-origin" } : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    } catch {
      throw new Error("No connection. Check the internet and try again.");
    }
    let data = {};
    try {
      data = await res.json();
    } catch {}
    if (res.status === 401 && !/^\/api\/(login|signup|password|passkey|email|forgot|reset)/.test(path)) {
      me = null;
      go("/login");
      throw new Error("");
    }
    if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
    return data;
  }

  /* ---------- moving between pages ---------- */

  let me = null; /* the owner who is logged in, with their Zibs */
  function go(path, replace) {
    if (location.pathname + location.search !== path) history[replace ? "replaceState" : "pushState"]({}, "", path);
    draw();
  }
  const link = (path, set, ...inside) =>
    el("a", { href: path, ...set, onclick: (e) => (e.metaKey || e.ctrlKey || e.shiftKey ? 0 : (e.preventDefault(), go(path))) }, ...inside);
  addEventListener("popstate", () => draw());

  async function draw() {
    const path = location.pathname;
    const door = path === "/login" || path === "/signup";
    if (!me && !door)
      try {
        me = await ask("/api/me");
      } catch {
        return;
      }
    document.title = { "/login": "Log in", "/signup": "Sign up", "/leads": "Leads", "/zib": "My Zib", "/account": "Account" }[path] || "Overview";
    document.title += " · Zib for owners";
    if (path === "/login") return logInPage();
    if (path === "/signup") return signUpPage();
    if (path === "/leads") return leadsPage();
    if (path === "/zib") return zibPage();
    if (path === "/account") return accountPage();
    return overviewPage();
  }

  /* the frame of every page once logged in: the menu down the side, the page beside it */
  function frame(here, ...inside) {
    const tab = (path, words, icon) => link(path, { class: "go " + icon, "aria-current": here === path ? "page" : null }, words);
    const site = siteNow();
    show(
      el(
        "div",
        { class: "shell" },
        el(
          "aside",
          { class: "menu" },
          link("/overview", { class: "mark light" }, "Zib"),
          /* which website the pages are about; with one website there is nothing to choose */
          me.sites.length > 1
            ? el("label", { class: "site" }, el("span", {}, "Website"), el("select", { "aria-label": "Website", onchange: (e) => ((chosen = e.target.value), draw()) }, me.sites.map((s) => el("option", { value: s.key, selected: site && s.key === site.key }, s.name))))
            : null,
          el("nav", { "aria-label": "Pages" }, tab("/overview", "Overview", "home"), tab("/leads", "Leads", "people"), tab("/zib", "My Zib", "code"), tab("/account", "Account", "lock")),
          el("div", { class: "me" }, el("span", { class: "small" }, me.email), el("button", { class: "plain", onclick: logOut }, "Log out")),
        ),
        el("div", { class: "page" }, ...inside),
      ),
    );
  }
  async function logOut() {
    try {
      await ask("/api/logout", {});
    } catch {}
    me = null;
    go("/login");
  }

  /* a form that asks the program something: shows what went wrong under it, and cannot be sent twice at once */
  function form(button, send, ...fields) {
    const wrong = el("p", { class: "wrong", role: "alert", hidden: true });
    const press = el("button", { class: "btn", type: "submit" }, button);
    const f = el(
      "form",
      {
        novalidate: true,
        onsubmit: async (e) => {
          e.preventDefault();
          if (press.disabled) return;
          wrong.hidden = true;
          press.disabled = true;
          try {
            await send(Object.fromEntries(new FormData(f)));
          } catch (err) {
            if (err.message) {
              wrong.textContent = err.message;
              wrong.hidden = false;
            }
          }
          press.disabled = false;
        },
      },
      ...fields,
      wrong,
      press,
    );
    return f;
  }
  const field = (label, name, set, hint) => el("label", {}, label, hint ? el("small", {}, " " + hint) : null, el("input", { name, required: true, ...set }));

  /* ---------- logging in and signing up ---------- */

  /* the two halves of the pages before logging in: what Zib is on the left, the form on the right */
  const door = (title, words, ...inside) =>
    show(
      el(
        "div",
        { class: "door" },
        el(
          "div",
          { class: "about" },
          el("a", { class: "mark light", href: "https://heyzib.com/" }, "Zib"),
          el("p", { class: "pitch" }, "The salesman who lives on your website."),
          el("ul", {}, el("li", {}, "Talks to every visitor, by voice or by typing"), el("li", {}, "Shows them the right thing and fills in your form"), el("li", {}, "Hands you each lead, with who to call back")),
        ),
        el("div", { class: "entry" }, el("div", {}, el("h1", {}, title), el("p", { class: "quiet" }, words), ...inside)),
      ),
    );
  /* a password box with a button that shows what was typed, for whoever wants to check it.
     Show is offered only for what a person typed into this box. A password the browser filled in by itself stays
     covered, so nobody who sits down at an unlocked computer can read it off the page with one press. */
  function secret(label, name, set, hint) {
    const box = el("input", { name, required: true, type: "password", ...set });
    const see = el("button", { type: "button", class: "see", "aria-pressed": "false", hidden: true, onclick: () => cover(box.type === "text") }, "Show");
    const cover = (on) => ((box.type = on ? "password" : "text"), (see.textContent = on ? "Show" : "Hide"), see.setAttribute("aria-pressed", String(!on)));
    /* `known` is what the box held after the last thing typed. Anything else found in it was put there by the
       browser or a password manager, and from then on the box stays covered until it is emptied. */
    let known = "";
    let filled = false;
    box.addEventListener("beforeinput", () => (filled = filled || box.value !== known));
    box.addEventListener("input", (e) => {
      const typed = e.isTrusted && typeof e.inputType === "string" && /^(insert|delete)/.test(e.inputType) && e.inputType !== "insertReplacementText";
      filled = box.value ? filled || !typed : false;
      known = box.value;
      see.hidden = filled || !box.value;
      if (see.hidden) cover(true);
    });
    return el("label", {}, label, hint ? el("small", {}, " " + hint) : null, el("span", { class: "secret" }, box, see));
  }
  /* something asked for only when wanted: a button, and behind it a form that is not on the page until then.
     A browser that remembers the password finds no box to fill in on arrival. */
  function behind(words, cls, inside) {
    const box = el("div", { class: "row" });
    const shut = () => ((box.className = "row"), put(box, el("button", { type: "button", class: cls, onclick: open }, words)));
    const open = () => {
      box.className = "opened";
      put(box, inside(), el("button", { type: "button", class: "link", onclick: shut }, "Cancel"));
      box.querySelector("input").focus();
    };
    shut();
    return box;
  }
  const withPassword = (words, act) => () => form(words, (v) => act(v.password), secret("Your password", "password", { autocomplete: "off" }));
  /* bytes to text and back, the way passkeys are passed along */
  const to64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const from64 = (text) => Uint8Array.from(atob(text.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
  const canPasskey = () => !!(window.PublicKeyCredential && navigator.credentials);
  /* asks the device for its passkey; a person who cancels is told so plainly */
  async function device(act, options) {
    try {
      return await navigator.credentials[act]({ publicKey: options });
    } catch (e) {
      throw new Error(e && e.name === "InvalidStateError" ? "This device already has a passkey for this account." : "That was cancelled, or this device has no passkey for Zib yet.");
    }
  }
  /* logging in with Face ID, a fingerprint or the device's PIN: nothing to type */
  async function logInWithPasskey() {
    const q = await ask("/api/passkey/ask", {});
    const c = await device("get", { challenge: from64(q.challenge), rpId: q.rp, userVerification: "required", timeout: 120000 });
    letIn(await ask("/api/passkey/login", { step: q.step, id: c.id, client: to64(c.response.clientDataJSON), auth: to64(c.response.authenticatorData), sig: to64(c.response.signature), device: known() }));
  }
  /* a button that does something that can go wrong: what went wrong is said under it */
  function doing(words, cls, act) {
    const wrong = el("p", { class: "wrong", role: "alert", hidden: true });
    const press = el("button", { type: "button", class: cls, onclick: async () => {
      wrong.hidden = press.disabled = true;
      try {
        await act();
      } catch (e) {
        if (e.message) (wrong.textContent = e.message), (wrong.hidden = false);
      }
      press.disabled = false;
    } }, words);
    return [press, wrong];
  }
  /* the token this browser is known by: with it, an owner who logged in here lately is not asked for a code again */
  const known = () => {
    try {
      return localStorage.getItem("zib-device") || "";
    } catch {
      return "";
    }
  };
  /* once let in: the browser keeps its token, and the owner's pages open */
  function letIn(r, where = "/overview") {
    try {
      if (r.device) localStorage.setItem("zib-device", r.device);
    } catch {}
    go(where);
  }
  const codeField = () => field("Code", "code", { inputMode: "numeric", autocomplete: "one-time-code", maxLength: 6, pattern: "[0-9]{6}", title: "The 6 digits from the email", spellcheck: false, autofocus: true });
  const startAgain = () => el("p", { class: "else" }, "No email? Look in spam, or ", el("a", { href: "/login", onclick: (e) => (e.preventDefault(), logInPage()) }, "start again"), ".");
  /* the step between a right password and being let in: the code that was sent to the owner's email */
  function codePage(r, where) {
    door("Check your email", `We sent a 6-digit code to ${r.to}. It works for 10 minutes.`, form("Continue", async (v) => letIn(await ask("/api/login/code", { step: r.step, code: v.code }), where), codeField()), startAgain());
  }
  function forgotPage() {
    door(
      "Forgot your password?",
      "Type the email of your account. We send a code to it, and with the code you set a new password.",
      form("Send the code", async (v) => resetPage(await ask("/api/forgot", v)), field("Email", "email", { type: "email", autocomplete: "username", autofocus: true })),
      el("p", { class: "else" }, el("a", { href: "/login", onclick: (e) => (e.preventDefault(), logInPage()) }, "Back to log in")),
    );
  }
  function resetPage(r) {
    door(
      "Set a new password",
      `If ${r.to} has an account, a 6-digit code is on its way to it. It works for 10 minutes.`,
      form("Set password and log in", async (v) => letIn(await ask("/api/reset", { step: r.step, code: v.code, next: v.next })), codeField(), secret("New password", "next", { autocomplete: "new-password", minLength: 10 }, "at least 10 characters")),
      startAgain(),
    );
  }
  function logInPage() {
    door(
      "Log in",
      "Welcome back. Your leads are waiting.",
      form(
        "Log in",
        async (v) => {
          const r = await ask("/api/login", { ...v, device: known() });
          r.code ? codePage(r, "/overview") : letIn(r);
        },
        field("Email", "email", { type: "email", autocomplete: "username", autofocus: true }),
        secret("Password", "password", { autocomplete: "current-password" }),
      ),
      el("p", { class: "forgot" }, el("a", { href: "/login", onclick: (e) => (e.preventDefault(), forgotPage()) }, "Forgot your password?")),
      canPasskey() ? el("div", { class: "or" }, el("span", {}, "or"), doing("Use Face ID or fingerprint", "plain wide", logInWithPasskey)) : null,
      el("p", { class: "else" }, "New to Zib? ", link("/signup", {}, "Create an account")),
    );
  }
  function signUpPage() {
    const invite = new URLSearchParams(location.search).get("invite") || "";
    /* how good a password is, said plainly as it is typed: its length is what matters most */
    const strength = el("small", { class: "strength", role: "status" });
    const grade = (e) => {
      const n = e.target.value.length,
        kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^\w\s]/].filter((k) => k.test(e.target.value)).length;
      const level = !n ? 0 : n < 10 ? 1 : n < 14 && kinds < 3 ? 2 : 3;
      strength.dataset.level = level;
      strength.textContent = ["", `${10 - n} more to go`, "Good. Longer is stronger.", "Strong"][level];
    };
    door(
      "Create your account",
      "Paste one line of code and Zib starts working on your website.",
      form(
        "Create account",
        async (v) => {
          const r = await ask("/api/signup", v);
          r.code ? codePage(r, "/zib") : letIn(r, "/zib");
        },
        field("Name of your business", "website", { autocomplete: "organization", maxLength: 60, autofocus: true }),
        field("Email", "email", { type: "email", autocomplete: "username" }),
        secret("Password", "password", { autocomplete: "new-password", minLength: 10, oninput: grade }, "at least 10 characters"),
        strength,
        /* an invitation link brings its code with it; without one, the code is asked for */
        invite ? el("input", { type: "hidden", name: "invite", value: invite }) : field("Invite code", "invite", { autocomplete: "off", autocapitalize: "characters", spellcheck: false }, "Zib is by invitation for now"),
      ),
      el("p", { class: "else" }, "Have an account? ", link("/login", {}, "Log in")),
    );
  }

  /* ---------- the leads ---------- */

  const when = (ms) => {
    const d = new Date(ms),
      days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(ms).setHours(0, 0, 0, 0)) / 86400000),
      hour = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return (days === 0 ? "Today" : days === 1 ? "Yesterday" : d.toLocaleDateString([], { month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" })) + ", " + hour;
  };
  const lasted = (s) => (s < 60 ? "under a minute" : Math.round(s / 60) + " min");
  /* a phone number and an email as links that call and write, built from what is safe in them */
  const phoneLink = (p) => (p ? el("a", { href: "tel:" + p.replace(/[^\d+]/g, "") }, p) : null);
  const mailLink = (m) => (m ? el("a", { href: "mailto:" + encodeURIComponent(m).replace(/%40/g, "@") }, m) : null);
  const stateOf = (t) =>
    t.form === "not sent"
      ? el("span", { class: "state act" }, "Form filled in, not sent: call back")
      : t.form === "sent"
        ? el("span", { class: "state fine" }, "Form sent")
        : t.contact.phone || t.contact.email
          ? el("span", { class: "state fine" }, "Left a way to reach them")
          : null;

  /* a date or a time as people say it: "2026-12-31" is Dec 31, "23:30" is 11:30 PM; anything else as it is */
  const pretty = (v) => {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v),
      time = /^(\d{1,2}):(\d{2})$/.exec(v);
    if (day) {
      const d = new Date(+day[1], +day[2] - 1, +day[3]);
      return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric", year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric" });
    }
    if (time && +time[1] < 24) return new Date(2000, 0, 1, +time[1], +time[2]).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    return v;
  };
  /* what a request is about, short enough to read down a list: the name, phone and email stand above it already */
  const WHO = /\bname\b|phone|mobile|\btel|e-?mail/i;
  const gist = (answers, most = 5) => {
    const facts = answers.filter((a) => a.value && !WHO.test(a.field));
    if (!facts.length) return null;
    return el("p", { class: "gist" }, facts.slice(0, most).map((a) => el("span", {}, el("small", {}, a.field), " ", pretty(a.value))), facts.length > most ? el("span", { class: "quiet" }, `+${facts.length - most} more`) : null);
  };

  let chosen = "", /* which Zib's talks are shown */
    showing = "leads"; /* "todo": leads still to call back; "leads": leads not dealt with yet; "done": leads dealt with; "all": every talk */
  const siteNow = () => {
    if (!me.sites.some((s) => s.key === chosen)) chosen = (me.sites.find((s) => s.website) || me.sites[0] || {}).key || "";
    return me.sites.find((s) => s.key === chosen);
  };
  const toCall = (t) => !t.handled && t.form === "not sent";
  /* a card is one request; when a visitor made several in one talk, each card says which it is */
  /* a lead ticked as dealt with leaves the open lists and is kept under Dealt with */
  const belongs = (t) => (showing === "todo" ? toCall(t) : showing === "leads" ? !t.handled : showing === "done" ? t.handled : true);
  const whichOf = (t) => (t.of > 1 ? el("span", { class: "quiet small" }, `Request ${t.part + 1} of ${t.of} in one talk`) : null);
  async function leadsPage() {
    const site = siteNow();
    const list = el("ul", { class: "leads" });
    const below = el("div", {});
    const week = el("ul", { class: "week" });
    const moved = el("p", { class: "moved", role: "status" });
    const tab = (what, words) => el("button", { "aria-pressed": String(showing === what), onclick: () => ((showing = what), leadsPage()) }, words);
    const find = el("input", { type: "search", "aria-label": "Search these talks", placeholder: "Search a name, number or word", oninput: narrow });
    const save = el("button", { class: "plain", onclick: download }, "Download as a spreadsheet");
    frame(
      "/leads",
      el("header", {}, el("div", {}, el("h1", {}, "Leads"), el("p", { class: "quiet" }, "Visitors who left a phone number or an email, or had Zib fill in a form.")), site && site.website ? el("p", { class: "quiet small" }, site.website) : null),
      week,
      el("div", { class: "tools" }, el("div", { class: "tabs" }, tab("todo", "To call back"), tab("leads", "Open leads"), tab("done", "Dealt with"), tab("all", "All talks")), find, save),
      moved,
      el("div", { class: "cols", "aria-hidden": "true" }, el("span", {}, "When"), el("span", {}, "Who and what they want"), el("span", {}, "")),
      list,
      below,
    );
    if (!site) return;

    const shown = []; /* every talk loaded so far, with its row */
    /* the search box hides the rows that do not hold its words, wherever in the lead they are */
    function narrow() {
      const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
      for (const { t, li } of shown) {
        const text = [t.contact.name, t.contact.phone, t.contact.email, t.contact.address, t.asked, t.note, ...t.answers.map((a) => a.value)].join(" ").toLowerCase();
        li.hidden = !words.every((w) => text.includes(w) || text.replace(/\D/g, "").includes(w.replace(/\D/g, "") || "?"));
      }
    }
    /* after a tick: a lead that no longer belongs in this list leaves it, and a line says where it went, with a way back */
    function place(t, li) {
      li.classList.toggle("done", t.handled);
      if (belongs(t)) return;
      li.remove();
      shown.splice(shown.findIndex((x) => x.li === li), 1);
      put(moved, t.handled ? "Moved to Dealt with. " : "Moved back to the open leads. ", el("button", { class: "link", onclick: () => mark(t, { handled: !t.handled }).then(leadsPage) }, "Undo"));
      if (!list.children.length) leadsPage();
    }
    const page = (before) => ask(`/api/leads?site=${encodeURIComponent(site.key)}${showing === "all" ? "&all=1" : ""}${before ? "&before=" + before : ""}`);
    async function load(before) {
      let got;
      try {
        got = await page(before);
      } catch (e) {
        return e.message && put(below, el("p", { class: "wrong" }, e.message));
      }
      if (got.week)
        put(
          week,
          el("li", { class: got.week.toCall ? "act" : "" }, el("b", {}, String(got.week.toCall)), el("span", {}, "to call back")),
          el("li", {}, el("b", {}, String(got.week.leads)), el("span", {}, got.week.leads === 1 ? "lead this week" : "leads this week")),
          el("li", {}, el("b", {}, String(got.week.talks)), el("span", {}, got.week.talks === 1 ? "talk this week" : "talks this week")),
        );
      for (const t of got.talks) {
        if (!belongs(t)) continue;
        const li = row(t, place);
        shown.push({ t, li });
        list.append(li);
      }
      narrow();
      const none = !list.children.length;
      save.hidden = none;
      put(
        below,
        got.more ? el("button", { class: "plain more", onclick: () => load(got.more) }, "Show older talks") : null,
        none
          ? el(
              "div",
              { class: "nothing" },
              el("h2", {}, !site.website ? "Zib is not on your website yet" : showing === "todo" ? "Nobody is waiting for a call" : showing === "done" ? "Nothing dealt with yet" : showing === "all" ? "No talks yet" : "No open leads"),
              el(
                "p",
                { class: "quiet" },
                !site.website
                  ? "Paste one line of code into your website and Zib starts working. His talks will show up here."
                  : showing === "todo"
                    ? "A visitor who had Zib fill in a form and never sent it shows up here until you tick Dealt with."
                    : showing === "done"
                      ? "Tick Dealt with on a lead and it moves here, out of your way."
                      : "When a visitor leaves a phone number or an email, or Zib fills in a form for them, they show up here.",
              ),
              site.website ? null : link("/zib", { class: "btn" }, "Get the line of code"),
            )
          : null,
      );
    }
    /* every lead of this website as a file a spreadsheet opens: one row a request */
    async function download() {
      save.disabled = true;
      const rows = [["When", "Name", "Phone", "Email", "Address", "Form", "Dealt with", "Asked", "Details", "Your note"]];
      /* a cell that starts like a formula is written as plain text, so a spreadsheet never runs what a visitor typed */
      const cell = (v) => `"${String(v == null ? "" : v).replace(/^([=+\-@\t\r])/, "'$1").replace(/"/g, '""')}"`;
      try {
        for (let before = 0, turn = 0; turn < 25; turn++) {
          const got = await page(before);
          for (const t of got.talks) {
            if (!belongs(t)) continue;
            rows.push([new Date(t.started).toLocaleString(), t.contact.name, t.contact.phone, t.contact.email, t.contact.address, t.form === "sent" ? "Sent" : t.form === "not sent" ? "Not sent" : "", t.handled ? "Yes" : "No", t.asked, t.answers.map((a) => `${a.field}: ${a.value}`).join("; "), t.note]);
          }
          if (!(before = got.more)) break;
        }
        const file = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
        const a = el("a", { href: file, download: `zib-leads-${(site.name || "website").replace(/[^\w-]+/g, "-").slice(0, 40)}.csv` });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(file), 5000);
      } catch (e) {
        put(below, el("p", { class: "wrong" }, e.message || "The file could not be made. Try again."));
      }
      save.disabled = false;
    }
    load();
  }
  /* ---------- the overview ---------- */

  async function overviewPage() {
    const site = siteNow();
    const tiles = el("ul", { class: "tiles" });
    const chart = el("div", { class: "chart" });
    const waiting = el("ul", { class: "leads short" });
    const latest = el("ul", { class: "leads short" });
    const wrong = el("p", { class: "wrong", role: "alert", hidden: true });
    frame(
      "/overview",
      el("header", {}, el("div", {}, el("h1", {}, "Overview"), el("p", { class: "quiet" }, site ? (site.website ? `${site.name} · ${site.website}` : site.name) : "")), site && !site.website ? link("/zib", { class: "btn" }, "Put Zib on your website") : null),
      wrong,
      tiles,
      el("section", { class: "card" }, el("h2", {}, "Talks in the last 14 days"), el("p", { class: "quiet small key" }, el("i", { class: "k all" }), "talks ", el("i", { class: "k won" }), "of them leads"), chart),
      el("div", { class: "two" }, el("section", { class: "card" }, el("div", { class: "head" }, el("h2", {}, "Waiting for a call"), link("/leads", {}, "All leads")), waiting), el("section", { class: "card" }, el("h2", {}, "Latest leads"), latest)),
    );
    if (!site) return;
    let got;
    try {
      got = await ask(`/api/leads?site=${encodeURIComponent(site.key)}`);
    } catch (e) {
      if (e.message) (wrong.textContent = e.message), (wrong.hidden = false);
      return;
    }
    const w = got.week || { toCall: 0, leads: 0, talks: 0 };
    const tile = (n, words, cls) => el("li", { class: cls || "" }, el("b", {}, String(n)), el("span", {}, words));
    put(tiles, tile(w.toCall, "to call back", w.toCall ? "act" : ""), tile(w.leads, "leads this week"), tile(w.talks, "talks this week"), tile(w.talks ? Math.round((w.leads / w.talks) * 100) + "%" : "0%", "of talks became leads"));
    /* the last 14 days, each day a bar: how many talks, and how many of them leads */
    const days = [...Array(14)].map((_, i) => {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - (13 - i));
      return { d, talks: 0, leads: 0 };
    });
    for (const [started, leads] of got.spread || []) {
      const day = days.find((x) => started >= +x.d && started < +x.d + 86400000);
      if (day) (day.talks += 1), (day.leads += leads ? 1 : 0);
    }
    const most = Math.max(1, ...days.map((x) => x.talks));
    put(
      chart,
      days.map((x) =>
        el(
          "div",
          { class: "day", title: `${x.d.toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}: ${x.talks} ${x.talks === 1 ? "talk" : "talks"}, ${x.leads} ${x.leads === 1 ? "lead" : "leads"}` },
          el("span", { class: "n" }, x.talks ? String(x.talks) : ""),
          el("div", { class: "bar", style: `height:${(x.talks / most) * 100}%` }, el("i", { style: `height:${x.talks ? (x.leads / x.talks) * 100 : 0}%` })),
          el("span", { class: "d" }, x.d.toLocaleDateString([], { weekday: "narrow" }), el("small", {}, String(x.d.getDate()))),
        ),
      ),
    );
    const short = (list, cards, none) => put(list, cards.length ? cards.slice(0, 5).map((t) => row(t, () => overviewPage())) : el("li", { class: "none quiet" }, none));
    short(waiting, got.talks.filter(toCall), "Nobody is waiting. Leads whose form was never sent show up here.");
    short(latest, got.talks, "No leads yet. They show up here as visitors leave a name or a number.");
  }

  function row(t, place) {
    const li = el("li", { class: "lead" + (t.handled ? " done" : "") });
    const done = el("input", { type: "checkbox", checked: t.handled, onchange: () => mark(t, { handled: done.checked }).then(() => place(t, li)) });
    li.append(
      el("time", { dateTime: new Date(t.started).toISOString() }, when(t.started)),
      el(
        "div",
        {},
        el("div", { class: "who" }, el("span", { class: "name" }, t.contact.name || (t.contact.phone || t.contact.email ? "No name given" : "A visitor")), stateOf(t)),
        el("div", { class: "reach" }, phoneLink(t.contact.phone), mailLink(t.contact.email)),
        /* closed, a lead is what they want in a few facts; the talk itself is read by opening it */
        gist(t.answers) ? el("div", { class: "want" }, gist(t.answers)) : el("p", { class: "asked" }, t.asked),
        whichOf(t),
      ),
      el("div", { class: "side" }, el("button", { class: "plain", onclick: () => openTalk(t.id, li) }, "Open"), el("label", { class: "tick small quiet" }, done, " Dealt with")),
    );
    return li;
  }
  /* "dealt with" and the note are told apart, so that ticking the one never wipes the other */
  const mark = (t, what) => ask("/api/mark", { id: t.id, ...what }).then(() => Object.assign(t, what));

  /* one talk, opened at the side */
  async function openTalk(id, li) {
    let t;
    try {
      t = await ask("/api/talk?id=" + encodeURIComponent(id));
    } catch {
      return;
    }
    const box = el("dialog", { "aria-label": "Talk" });
    const close = () => box.close();
    const note = el("textarea", { "aria-label": "Your note", placeholder: "A note for yourself: called back, booked for Friday", maxLength: 500 }, t.note);
    const saved = el("span", { class: "quiet small", role: "status" });
    const fact = (label, value) => (value ? [el("dt", {}, label), el("dd", {}, value)] : []);
    box.append(
      el(
        "div",
        { class: "talk" },
        el("header", {}, el("div", {}, el("h2", {}, t.contact.name || "A visitor"), el("p", { class: "quiet small" }, [when(t.started), t.spoken ? "spoken" : "typed", lasted(t.seconds), t.device].filter(Boolean).join(", "))), el("button", { class: "plain", onclick: close }, "Close")),
        stateOf(t),
        el("section", {}, el("h3", {}, "How to reach them"), t.contact.phone || t.contact.email || t.contact.address ? el("dl", { class: "facts" }, fact("Phone", phoneLink(t.contact.phone)), fact("Email", mailLink(t.contact.email)), fact("Address", t.contact.address)) : el("p", { class: "quiet" }, "They did not leave a phone number or an email.")),
        t.answers.length
          ? el("section", { class: "request" + (t.form === "not sent" ? " todo" : "") }, el("h3", {}, "What Zib wrote in the form"), el("dl", { class: "facts two" }, t.answers.map((a) => fact(a.field, pretty(a.value)))), whichOf(t))
          : null,
        el("section", {}, el("h3", {}, "Your note"), note, el("div", { class: "ends" }, el("button", { class: "plain", onclick: () => mark(t, { note: note.value }).then(() => (saved.textContent = "Saved"), (e) => (saved.textContent = e.message)) }, "Save note"), saved)),
        el("section", {}, el("h3", {}, "The talk"), el("div", { class: "story" }, t.story.map((s) => (s.who === "did" ? el("p", { class: "did" }, s.words) : el("p", { class: "said by-" + s.who }, s.words))))),
        el(
          "section",
          {},
          el("div", { class: "ends" }, el("button", { class: "plain danger", onclick: forget }, "Delete this talk"), el("span", { class: "quiet small" }, "Deleting is for good.")),
        ),
      ),
    );
    async function forget() {
      if (!confirm(t.of > 1 ? `Delete this talk for good? All ${t.of} requests in it go with it. It cannot be brought back.` : "Delete this talk for good? It cannot be brought back.")) return;
      try {
        await ask("/api/forget", { id: t.id });
        close();
        t.of > 1 ? leadsPage() : li.remove(); /* the talk's other requests are gone with it */
      } catch (e) {
        saved.textContent = e.message;
      }
    }
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", (e) => e.target === box && close()); /* a click beside the sheet closes it */
    document.body.append(box);
    box.showModal();
  }

  /* ---------- my Zib ---------- */

  function zibPage() {
    const one = (s) => {
      const name = el("input", { value: s.name, maxLength: 60, "aria-label": "Name" });
      const copied = el("span", { class: "quiet small", role: "status" });
      const said = el("span", { class: "quiet small", role: "status" });
      return el(
        "section",
        { class: "zib" },
        el("header", {}, el("h2", {}, s.name), el("p", { class: "quiet" }, s.website ? "Working on " + s.website : "Not on a website yet")),
        el(
          "div",
          { class: "code" },
          el("code", {}, s.line),
          el("button", { class: "btn", onclick: () => navigator.clipboard.writeText(s.line).then(() => (copied.textContent = "Copied"), () => (copied.textContent = "Select the line and copy it")) }, "Copy the line"),
        ),
        copied,
        s.website
          ? null
          : el("ol", { class: "steps" }, el("li", {}, "Copy the line."), el("li", {}, "Paste it once, where your website keeps code for all pages. Website builders call it Custom code or Footer code, and it puts the line on every page for you. On a hand-made website it goes just before </body> in the part every page shares."), el("li", {}, "Open your website. Zib is there, and from then on this line works on that website only.")),
        el("div", { class: "rename" }, name, el("button", { class: "plain", onclick: () => ask("/api/site", { key: s.key, name: name.value }).then((r) => ((me.sites = r.sites), zibPage()), (e) => (said.textContent = e.message)) }, "Rename"), said),
      );
    };
    const wrong = el("span", { class: "quiet small", role: "status" });
    frame(
      "/zib",
      el("header", {}, el("div", {}, el("h1", {}, "My Zib"), el("p", { class: "quiet" }, "One line of code puts Zib on your website. Each website gets its own line."))),
      me.sites.map(one),
      el("div", { class: "zib" }, el("button", { class: "plain", onclick: () => ask("/api/sites", { name: "Another website" }).then((r) => ((me.sites = r.sites), zibPage()), (e) => (wrong.textContent = e.message)) }, "Add a Zib for another website"), " ", wrong),
    );
  }

  /* ---------- account ---------- */

  const day = (ms) => new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  const lock = (title, state, words, ...inside) => el("section", { class: "card lock" }, el("div", { class: "head" }, el("h2", {}, title), state ? el("span", { class: "pill " + (state === "On" ? "on" : "") }, state) : null), el("p", { class: "quiet" }, words), ...inside);

  /* passkeys: this device's Face ID, fingerprint or PIN */
  function passkeyLock() {
    const keys = me.locks.passkeys;
    const add = async (password) => {
      const q = await ask("/api/passkey/start", { password });
      const c = await device("create", {
        challenge: from64(q.challenge),
        rp: { id: q.rp, name: "Zib" },
        user: { id: from64(q.user), name: q.name, displayName: q.name },
        pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
        authenticatorSelection: { residentKey: "required", userVerification: "required" },
        excludeCredentials: q.have.map((id) => ({ type: "public-key", id: from64(id) })),
        attestation: "none",
        timeout: 120000,
      });
      const r = await ask("/api/passkey/finish", { step: q.step, id: c.id, client: to64(c.response.clientDataJSON), auth: to64(c.response.getAuthenticatorData()), key: to64(c.response.getPublicKey()), alg: c.response.getPublicKeyAlgorithm() });
      me.locks = { ...me.locks, ...r };
      accountPage();
    };
    const remove = (k) => async (password) => ((me.locks = { ...me.locks, ...(await ask("/api/passkey/remove", { password, id: k.id })) }), accountPage());
    return lock(
      "Face ID or fingerprint",
      keys.length ? "On" : "Off",
      "Log in with this device's Face ID, fingerprint or PIN instead of typing. It only ever works on this address, so a fake Zib page cannot trick you out of it.",
      keys.length ? el("ul", { class: "keys" }, keys.map((k) => el("li", {}, el("div", {}, el("b", {}, k.name), el("span", { class: "quiet small" }, `Added ${day(k.created)}` + (k.used ? `, last used ${day(k.used)}` : ""))), behind("Remove", "plain", withPassword("Remove", remove(k)))))) : null,
      canPasskey() ? behind("Add this device", "btn", withPassword("Add this device", add)) : el("p", { class: "quiet" }, "This browser cannot use passkeys."),
    );
  }

  /* where the owner is logged in */
  function devicesLock() {
    const list = el("ul", { class: "keys" });
    const fill = (r) => put(list, r.devices.map((d) => el("li", {}, el("div", {}, el("b", {}, d.device), el("span", { class: "quiet small" }, `Logged in ${day(d.since)}`)), d.here ? el("span", { class: "pill on" }, "This one") : null)));
    ask("/api/devices").then(fill, () => {});
    return lock("Where you are logged in", "", "Every browser that is logged in to your account now.", list, el("div", { class: "row" }, doing("Log out everywhere else", "plain", async () => fill(await ask("/api/devices/end", {})))));
  }

  /* ---------- account: who the owner is ---------- */

  function profilePart() {
    const saved = el("p", { class: "fine", role: "status" });
    /* a new email is proved from its own inbox: the first form asks for it, the second for the code sent there */
    const emailBox = behind("Change email", "plain", () => {
      const holder = el("div", {});
      const done = (r) => ((me.email = r.email), accountPage());
      const prove = (r) => {
        put(holder, el("p", { role: "status" }, `We sent a 6-digit code to ${r.to}. Type it here to finish.`), form("Confirm new email", async (v) => done(await ask("/api/email/confirm", { step: r.step, code: v.code })), codeField()));
        holder.querySelector("input").focus();
      };
      put(
        holder,
        form(
          "Change email",
          async (v) => {
            const r = await ask("/api/email", v);
            r.code ? prove(r) : done(r);
          },
          field("New email", "email", { type: "email", autocomplete: "off" }),
          secret("Your password", "password", { autocomplete: "off" }),
        ),
      );
      return holder;
    });
    return [
      lock(
        "About you",
        "",
        "Who to ask for when Zib's makers need to reach this account.",
        form(
          "Save",
          async (v) => {
            Object.assign(me, await ask("/api/profile", v));
            saved.textContent = "Saved.";
          },
          field("Your name", "name", { value: me.name, autocomplete: "name", maxLength: 60, required: false }),
          field("Phone number", "phone", { value: me.phone, type: "tel", autocomplete: "tel", maxLength: 30, required: false }, "optional"),
        ),
        saved,
      ),
      lock("Email", "", `You log in with ${me.email}.`, emailBox),
    ];
  }

  /* ---------- account: the locks ---------- */

  let securityDone = "";
  function securityPart() {
    const done = el("p", { class: "fine", role: "status" }, securityDone);
    securityDone = "";
    return [
      passkeyLock(),
      lock(
        "Password",
        "",
        "Changing it logs out every other device.",
        behind("Change password", "plain", () =>
          form(
            "Change password",
            async (v) => {
              await ask("/api/password", v);
              securityDone = "Your password is changed.";
              accountPage();
            },
            secret("Current password", "password", { autocomplete: "off" }),
            secret("New password", "next", { autocomplete: "new-password", minLength: 10 }, "at least 10 characters"),
          ),
        ),
        done,
      ),
      devicesLock(),
    ];
  }

  /* ---------- account: the plan, and how much of it is used ---------- */

  function planPart() {
    const rows = el("ul", { class: "keys" });
    const line = (name, words, tag) => el("li", {}, el("div", {}, el("b", {}, name), el("span", { class: "quiet small" }, words)), tag || null);
    put(rows, me.sites.map((s) => line(s.name, s.website || "Not on a website yet")));
    /* the last seven days of each website, asked for one by one */
    me.sites.forEach((s, i) =>
      ask(`/api/leads?site=${encodeURIComponent(s.key)}`).then(
        (got) => rows.children[i] && rows.children[i].replaceWith(line(s.name, s.website || "Not on a website yet", el("span", { class: "quiet small" }, `${got.week.talks} ${got.week.talks === 1 ? "talk" : "talks"}, ${got.week.leads} ${got.week.leads === 1 ? "lead" : "leads"} this week`))),
        () => {},
      ),
    );
    return [
      lock("Plan", "Free", "Early access. Zib is free while it is being tried out: nothing is charged and no card is asked for. Paid plans are not open yet.", el("ul", { class: "keys" }, line("Member since", day(me.created)), line("Zibs", `${me.sites.length} of ${me.maxSites} used`))),
      lock("Usage", "", "Each website with a Zib, and what he did there in the last seven days.", rows, el("div", { class: "row" }, link("/zib", { class: "plain" }, "Manage my Zibs"))),
    ];
  }

  /* ---------- account: the owner's data ---------- */

  function dataPart() {
    /* everything kept for this account, gathered into one file on the owner's own computer */
    const everything = async () => {
      const out = { made: new Date().toISOString(), account: { email: me.email, name: me.name, phone: me.phone, since: new Date(me.created).toISOString() }, websites: [] };
      for (const s of me.sites) {
        const talks = [];
        for (let before = 0, turn = 0; turn < 25; turn++) {
          const got = await ask(`/api/leads?site=${encodeURIComponent(s.key)}&all=1${before ? "&before=" + before : ""}`);
          talks.push(...got.talks);
          if (!(before = got.more)) break;
        }
        out.websites.push({ name: s.name, website: s.website, line: s.line, talks });
      }
      const file = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
      el("a", { href: file, download: "zib-account.json" }).click();
      setTimeout(() => URL.revokeObjectURL(file), 10000);
    };
    return [
      lock("Download everything", "", "One file with your details, your websites, and every talk and lead Zib has kept for you.", el("div", { class: "row" }, doing("Download my data", "btn", everything))),
      lock(
        "What Zib keeps",
        "",
        "Plainly, so you can tell your own customers.",
        el("ul", { class: "plainlist" }, el("li", {}, "Every talk Zib has with a visitor on your website, so you can read it and call people back."), el("li", {}, "A talk stays until you delete it. Open a lead and press Delete this talk."), el("li", {}, "Only you see your talks here. While Zib is being tested, his makers read talks too, to fix what he gets wrong."), el("li", {}, "Your password is never stored, only a fingerprint of it.")),
      ),
    ];
  }

  const PARTS = [["profile", "Profile", profilePart], ["security", "Security", securityPart], ["plan", "Plan and usage", planPart], ["data", "Your data", dataPart]];
  function accountPage() {
    const asked = new URLSearchParams(location.search).get("tab");
    const part = PARTS.find((p) => p[0] === asked) || PARTS[0];
    frame(
      "/account",
      el("header", {}, el("div", {}, el("h1", {}, "Account"), el("p", { class: "quiet" }, me.name ? `${me.name} · ${me.email}` : me.email))),
      el("nav", { class: "parts", "aria-label": "Account" }, PARTS.map((p) => link(`/account?tab=${p[0]}`, { "aria-current": p === part ? "page" : null }, p[1]))),
      el("div", { class: "locks" }, part[2]()),
    );
  }

  draw();
})();
