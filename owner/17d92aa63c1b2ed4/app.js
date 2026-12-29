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
    if (res.status === 401 && !/^\/api\/(login|signup|password)$/.test(path)) {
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
    document.title = { "/login": "Log in", "/signup": "Sign up", "/zib": "My Zib", "/account": "Account" }[path] || "Leads";
    document.title += " · Zib for owners";
    if (path === "/login") return logInPage();
    if (path === "/signup") return signUpPage();
    if (path === "/zib") return zibPage();
    if (path === "/account") return accountPage();
    return leadsPage();
  }

  /* the bar on top of every page once logged in */
  function frame(here, ...inside) {
    const tab = (path, words) => link(path, { "aria-current": here === path ? "page" : null }, words);
    show(
      el("div", { class: "top" }, el("div", {}, link("/leads", { class: "mark" }, "Zib"), el("nav", { "aria-label": "Pages" }, tab("/leads", "Leads"), tab("/zib", "My Zib"), tab("/account", "Account")), el("div", { class: "who" }, el("span", { class: "quiet small" }, me.email), el("button", { class: "plain", onclick: logOut }, "Log out")))),
      el("div", { class: "page" }, ...inside),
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

  function logInPage() {
    show(
      el(
        "div",
        { class: "door" },
        el("a", { class: "mark", href: "https://heyzib.com/" }, "Zib"),
        el("h1", {}, "Log in"),
        el("p", { class: "quiet" }, "See who Zib talked to on your website."),
        form(
          "Log in",
          async (v) => {
            await ask("/api/login", v);
            go("/leads");
          },
          field("Email", "email", { type: "email", autocomplete: "username", autofocus: true }),
          field("Password", "password", { type: "password", autocomplete: "current-password" }),
        ),
        el("p", { class: "else" }, "New here? ", link("/signup", {}, "Sign up")),
      ),
    );
  }
  function signUpPage() {
    show(
      el(
        "div",
        { class: "door" },
        el("a", { class: "mark", href: "https://heyzib.com/" }, "Zib"),
        el("h1", {}, "Put Zib on your website"),
        el("p", { class: "quiet" }, "Sign up, paste one line of code, and read every talk Zib has with your visitors."),
        form(
          "Sign up",
          async (v) => {
            await ask("/api/signup", v);
            go("/zib");
          },
          field("Email", "email", { type: "email", autocomplete: "username", autofocus: true }),
          field("Password", "password", { type: "password", autocomplete: "new-password", minLength: 10 }, "at least 10 characters"),
          field("Name of your website", "website", { autocomplete: "organization", maxLength: 60 }),
          field("Invite code", "invite", { autocomplete: "off", autocapitalize: "characters", spellcheck: false }, "Zib is being tried out, so signing up needs one"),
        ),
        el("p", { class: "else" }, "Have an account? ", link("/login", {}, "Log in")),
      ),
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
      : t.form === "partly sent"
        ? el("span", { class: "state act" }, `${t.requests.filter((r) => r.sent).length} sent, ${t.requests.filter((r) => !r.sent).length} filled in and not sent: call back`)
        : t.form === "sent"
        ? el("span", { class: "state fine" }, t.requests.length > 1 ? `${t.requests.length} forms sent` : "Form sent")
        : t.contact.phone || t.contact.email
          ? el("span", { class: "state fine" }, "Left a way to reach them")
          : null;

  let chosen = "", /* which Zib's talks are shown */
    everything = false; /* all talks, or only the leads */
  async function leadsPage() {
    const sites = me.sites;
    if (!sites.some((s) => s.key === chosen)) chosen = (sites.find((s) => s.website) || sites[0] || {}).key || "";
    const site = sites.find((s) => s.key === chosen);
    const list = el("ul", { class: "leads" });
    const below = el("div", {});
    const pick =
      sites.length > 1
        ? el("select", { "aria-label": "Website", onchange: (e) => ((chosen = e.target.value), leadsPage()) }, sites.map((s) => el("option", { value: s.key, selected: s.key === chosen }, s.name + (s.website ? " · " + s.website : ""))))
        : null;
    const tab = (all, words) => el("button", { "aria-pressed": String(everything === all), onclick: () => ((everything = all), leadsPage()) }, words);
    frame("/leads", el("header", {}, el("div", {}, el("h1", {}, "Leads"), el("p", { class: "quiet" }, "Visitors who left a phone number or an email, or had Zib fill in a form.")), el("div", { class: "choose" }, pick, el("div", { class: "tabs" }, tab(false, "Leads"), tab(true, "All talks")))), list, below);
    if (!site) return;

    async function load(before) {
      let got;
      try {
        got = await ask(`/api/leads?site=${encodeURIComponent(site.key)}${everything ? "&all=1" : ""}${before ? "&before=" + before : ""}`);
      } catch (e) {
        return e.message && put(below, el("p", { class: "wrong" }, e.message));
      }
      for (const t of got.talks) list.append(row(t));
      put(
        below,
        got.more ? el("button", { class: "plain more", onclick: () => load(got.more) }, "Show older talks") : null,
        !list.children.length
          ? el(
              "div",
              { class: "nothing" },
              el("h2", {}, site.website ? (everything ? "No talks yet" : "No leads yet") : "Zib is not on your website yet"),
              el("p", { class: "quiet" }, site.website ? "When a visitor leaves a phone number or an email, or Zib fills in a form for them, they show up here." : "Paste one line of code into your website and Zib starts working. His talks will show up here."),
              site.website ? null : link("/zib", { class: "btn" }, "Get the line of code"),
            )
          : null,
      );
    }
    load();
  }
  function row(t) {
    const li = el("li", { class: "lead" + (t.handled ? " done" : "") });
    const done = el("input", { type: "checkbox", checked: t.handled, onchange: () => mark(t, { handled: done.checked }).then(() => li.classList.toggle("done", done.checked)) });
    li.append(
      el("time", { dateTime: new Date(t.started).toISOString() }, when(t.started)),
      el("div", {}, el("div", { class: "name" }, t.contact.name || (t.contact.phone || t.contact.email ? "No name given" : "A visitor")), el("div", { class: "reach" }, phoneLink(t.contact.phone), mailLink(t.contact.email)), el("p", { class: "asked" }, t.asked), stateOf(t)),
      el("div", { class: "side" }, el("button", { class: "plain", onclick: () => openTalk(t.id, li) }, "Read the talk"), el("label", { class: "tick small quiet" }, done, " Dealt with")),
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
        t.requests.map((r, i) =>
          el(
            "section",
            {},
            el("h3", {}, t.requests.length > 1 ? `Request ${i + 1}: ${r.sent ? "sent with the form" : "filled in, not sent"}` : "What Zib wrote in the form"),
            el("dl", { class: "facts" }, r.answers.map((a) => fact(a.field, a.value))),
          ),
        ),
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
      if (!confirm("Delete this talk for good? It cannot be brought back.")) return;
      try {
        await ask("/api/forget", { id: t.id });
        li.remove();
        close();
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

  function accountPage() {
    const done = el("p", { class: "quiet", role: "status" });
    frame(
      "/account",
      el("header", {}, el("div", {}, el("h1", {}, "Account"), el("p", { class: "quiet" }, me.email))),
      el(
        "div",
        { class: "narrow" },
        el("h2", {}, "Change your password"),
        el("p", { class: "quiet" }, "Every other device you are logged in on is logged out."),
        form(
          "Change password",
          async (v) => {
            await ask("/api/password", v);
            done.textContent = "Your password is changed.";
            for (const i of app.querySelectorAll("input[type=password]")) i.value = "";
          },
          field("Current password", "password", { type: "password", autocomplete: "current-password" }),
          field("New password", "next", { type: "password", autocomplete: "new-password", minLength: 10 }, "at least 10 characters"),
        ),
        done,
      ),
    );
  }

  draw();
})();
