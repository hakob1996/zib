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
    const door = path === "/login" || path === "/signup" || path === "/invite";
    if (!me && !door)
      try {
        me = await ask("/api/me");
        tellTimeZone();
      } catch {
        return;
      }
    document.title = { "/login": "Log in", "/signup": "Sign up", "/leads": "Leads", "/customers": "Customers", "/invite": "Ask for an invite", "/invites": "Invites", "/visitors": "Visitors", "/zib": "My Zib", "/account": "Account" }[path] || "Overview";
    document.title += " · Zib for owners";
    if (path === "/login") return logInPage();
    if (path === "/signup") return signUpPage();
    if (path === "/invite") return askPage();
    if (path === "/invites" && me.admin) return invitesPage();
    if (path === "/visitors" && me.admin) return visitorsPage();
    if (path === "/leads") return leadsPage();
    if (path === "/customers") return customersPage();
    if (path === "/zib") return zibPage();
    if (path === "/account") return accountPage();
    return overviewPage();
  }

  /* the morning's call-backs are sent when it is morning for the owner: the page says which time zone that is */
  function tellTimeZone() {
    let tz = "";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
    } catch {}
    if (tz && me.notify && me.notify.tz !== tz) ask("/api/notify", { tz }).then((r) => Object.assign(me.notify, r), () => {});
  }

  /* the frame of every page once logged in: the menu down the side, the page beside it */
  function frame(here, ...inside) {
    const tab = (path, words, icon) => link(path, { class: "go " + icon, "aria-current": here === path ? "page" : null }, words);
    const site = siteNow();
    /* choosing another website shows that website's page: from one customer's page, back to the list of them */
    const pick = (key) => ((chosen = key), go(location.pathname));
    const choice = (label) => el("select", { "aria-label": label, onchange: (e) => pick(e.target.value) }, me.sites.map((s) => el("option", { value: s.key, selected: site && s.key === site.key }, s.name)));
    /* with several websites, a page that is about one of them says which at its top, and it is changed right there */
    const which = me.sites.length > 1 && ["/overview", "/leads", "/customers"].includes(here) ? el("label", { class: "which" }, el("span", {}, "Showing"), choice("Showing which website")) : null;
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
            ? el("label", { class: "site" }, el("span", {}, "Website"), choice("Website"))
            : null,
          el("nav", { "aria-label": "Pages" }, tab("/overview", "Overview", "home"), tab("/leads", "Leads", "inbox"), tab("/customers", "Customers", "people"), tab("/zib", "My Zib", "code"), tab("/account", "Account", "lock"), me.admin ? tab("/invites", "Invites", "post") : null, me.admin ? tab("/visitors", "Visitors", "bars") : null),
          el("div", { class: "me" }, el("span", { class: "small" }, me.email), el("button", { class: "plain", onclick: logOut }, "Log out")),
        ),
        el("div", { class: "page" }, which, ...inside),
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
  /* the privacy policy and the terms live on the website; they open beside the account, so nothing typed here is lost */
  const onSite = (folder, words) => el("a", { href: `https://heyzib.com/${folder}/`, target: "_blank", rel: "noopener" }, words);
  const privacy = (words = "Privacy policy") => onSite("privacy", words);
  const terms = (words = "Terms") => onSite("terms", words);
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
      el("p", { class: "else small quiet" }, privacy(), " · ", terms()),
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
      invite ? null : el("p", { class: "else" }, "No code yet? ", link("/invite", {}, "Ask for one")),
      el("p", { class: "else" }, "Have an account? ", link("/login", {}, "Log in")),
      el("p", { class: "else small quiet" }, "By creating an account you agree to the ", terms("terms"), " and the ", privacy("privacy policy"), "."),
    );
  }

  /* ---------- asking for an invite: open to anyone ---------- */

  function askPage() {
    const optional = (label, name, set) => el("label", {}, label, el("small", {}, " if you have one"), el("input", { name, ...set }));
    door(
      "Ask for an invite",
      "Zib is by invitation while we try him out. Tell us about your business and we will email you a code.",
      form(
        "Ask for an invite",
        async (v) => {
          await ask("/api/invite/ask", v);
          door("You are on the list", `We will email your code to ${v.email}. It comes from a person, so give it a day or two.`, el("p", { class: "else" }, "Already have a code? ", link("/signup", {}, "Create your account")));
        },
        field("Your name", "name", { autocomplete: "name", maxLength: 80, autofocus: true }),
        field("Name of your business", "business", { autocomplete: "organization", maxLength: 80 }),
        optional("Website", "website", { inputMode: "url", autocomplete: "url", autocapitalize: "none", spellcheck: false, maxLength: 200, placeholder: "yourbusiness.com" }),
        field("Email", "email", { type: "email", autocomplete: "email", maxLength: 254 }),
        el("label", {}, "What does your business do?", el("textarea", { name: "about", maxLength: 600 })),
        /* a box no person sees, hears or reaches with the keyboard: only a program fills it in */
        el("div", { class: "unseen", "aria-hidden": "true" }, el("label", {}, "Leave this box empty", el("input", { name: "fax", tabIndex: -1, autocomplete: "off" }))),
      ),
      el("p", { class: "else small quiet" }, "We use this only to decide on your invite and to send it. ", privacy()),
      el("p", { class: "else" }, "Have a code? ", link("/signup", {}, "Create your account"), " · Have an account? ", link("/login", {}, "Log in")),
    );
  }

  /* ---------- handing out invites: Zib's own people only ---------- */

  let showCodeLater = null; /* a code just made, shown once the page has been drawn again around it */
  /* who came to Zib's own website, and from where: for Zib's own people */
  async function visitorsPage() {
    const body = el("div", {});
    frame("/visitors", el("header", {}, el("div", {}, el("h1", {}, "Visitors"), el("p", { class: "quiet" }, "Visits to heyzib.com, by where people came from. One visit is one person opening the website, however many pages they look at."))), body);
    let got;
    try {
      got = await ask("/api/admin/visits");
    } catch (e) {
      return put(body, el("p", { class: "wrong", role: "alert" }, e.message));
    }
    const NAMES = { instagram: "Instagram", google: "Google", facebook: "Facebook", tiktok: "TikTok", youtube: "YouTube", other: "Other websites", direct: "Straight to the address" };
    const spans = [
      ["Today", got.days.slice(0, 1)],
      ["7 days", got.days.slice(0, 7)],
      ["30 days", got.days.slice(0, 30)],
    ];
    const sum = (days, count) => days.reduce((n, d) => n + count(d), 0);
    const row = (name, count, cls) => el("tr", { class: cls || null }, el("th", { scope: "row" }, name), spans.map(([, days]) => el("td", {}, String(sum(days, count)))));
    /* Instagram and Google always have their row; the other places only once somebody came from them */
    const places = got.sources.filter((s) => s === "instagram" || s === "google" || sum(got.days, (d) => d.from[s] || 0));
    const dayName = (day) => new Date(day + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
    put(
      body,
      el(
        "div",
        { class: "card" },
        el(
          "table",
          { class: "counts" },
          el("thead", {}, el("tr", {}, el("th", {}, el("span", { class: "unseen" }, "Where from")), spans.map(([name]) => el("th", { scope: "col" }, name)))),
          el("tbody", {}, row("All visits", (d) => d.visits, "all"), places.map((s) => row(NAMES[s], (d) => d.from[s] || 0)), row("Asked for an invite", (d) => d.asked, "asked")),
        ),
      ),
      el(
        "div",
        { class: "card" },
        el("h2", {}, "Your Instagram link"),
        el("p", {}, "Put ", el("b", {}, "heyzib.com/ig"), " in your Instagram profile. Everyone who comes through that link is counted as Instagram, also when Instagram does not say where they came from."),
      ),
      el(
        "div",
        { class: "card" },
        el("h2", {}, "Day by day"),
        el(
          "table",
          { class: "counts days" },
          el("thead", {}, el("tr", {}, el("th", { scope: "col" }, "Day"), el("th", { scope: "col" }, "Visits"), el("th", { scope: "col" }, "Instagram"), el("th", { scope: "col" }, "Asked"))),
          el("tbody", {}, got.days.slice(0, 14).map((d) => el("tr", {}, el("th", { scope: "row" }, d.day === got.today ? "Today" : dayName(d.day)), el("td", {}, String(d.visits)), el("td", {}, String(d.from.instagram || 0)), el("td", {}, String(d.asked))))),
        ),
      ),
    );
  }

  async function invitesPage() {
    const made = el("div", {});
    const waiting = el("ul", { class: "clients" });
    const codes = el("ul", { class: "clients short" });
    const wrong = el("p", { class: "wrong", role: "alert", hidden: true });
    const fail = (e) => e.message && ((wrong.textContent = e.message), (wrong.hidden = false));
    frame(
      "/invites",
      el("header", {}, el("div", {}, el("h1", {}, "Invites"), el("p", { class: "quiet" }, "Who asked for a code, and the codes you have made."))),
      wrong,
      /* a code for someone who never asked: a friend, a business met in person */
      behind("Make a code for someone else", "plain", () =>
        form(
          "Make the code",
          async (v) => {
            showCodeLater = [await ask("/api/admin/invites/make", { note: v.note }), ""];
            await invitesPage();
          },
          field("Who is it for?", "note", { maxLength: 120, autocomplete: "off" }, "a name is enough"),
        ),
      ),
      made,
      el("section", { class: "card" }, el("h2", {}, "Waiting for a code"), waiting),
      el("section", { class: "card" }, el("h2", {}, "Codes made"), codes),
    );
    let got;
    try {
      got = await ask("/api/admin/invites");
    } catch (e) {
      return fail(e);
    }
    /* a code is shown once, here, with what is needed to send it: only its fingerprint is kept */
    function showCode(r, email) {
      const words = `Hi,\n\nHere is your invite to Zib. Open this link to create your account:\n${r.link}\n\nOr type this code on the sign-up page: ${r.code}\n`;
      const copied = el("span", { class: "quiet small", role: "status" });
      const copy = (text) => () => navigator.clipboard.writeText(text).then(() => (copied.textContent = "Copied"), () => (copied.textContent = "Select it and copy it by hand."));
      put(
        made,
        el(
          "section",
          { class: "card due" },
          el("h2", {}, "Code for " + r.note),
          el("p", { class: "quiet small" }, r.sent ? `Emailed to ${email}. It is shown this once, in case you want to send it yourself too.` : "It is shown this once. Send it now."),
          el("p", { class: "thecode" }, r.code),
          el("p", { class: "small" }, r.link),
          el("div", { class: "row" }, el("button", { class: "plain", onclick: copy(r.link) }, "Copy the link"), el("button", { class: "plain", onclick: copy(r.code) }, "Copy the code"), email ? el("a", { class: "plain", href: `mailto:${encodeURIComponent(email).replace(/%40/g, "@")}?subject=${encodeURIComponent("Your invite to Zib")}&body=${encodeURIComponent(words)}` }, "Write them an email") : null, copied),
        ),
      );
      made.scrollIntoView({ block: "nearest" });
    }
    const open = got.asks.filter((a) => !a.answered);
    put(
      waiting,
      open.length
        ? open.map((a) =>
            el(
              "li",
              { class: "person" },
              el("div", {}, el("div", { class: "who" }, el("span", { class: "name" }, a.business), el("span", { class: "quiet small" }, a.name)), el("div", { class: "reach" }, mailLink(a.email), a.website ? el("a", { href: "https://" + a.website, target: "_blank", rel: "noopener noreferrer" }, a.website) : null), a.about ? el("p", { class: "asked" }, a.about) : null),
              el("div", { class: "stands" }, el("button", { class: "plain", onclick: () => ask("/api/admin/invites/make", { email: a.email }).then((r) => ((showCodeLater = [r, a.email]), invitesPage()), fail) }, "Make their code")),
              el("div", { class: "side" }, el("span", { class: "quiet small" }, when(a.created)), el("button", { class: "link", onclick: () => confirm(`Remove the request from ${a.business}?`) && ask("/api/admin/invites/remove", { email: a.email }).then(invitesPage, fail) }, "Remove")),
            ),
          )
        : el("li", { class: "none quiet" }, "Nobody is waiting."),
    );
    put(codes, got.codes.length ? got.codes.map((c) => el("li", {}, el("span", { class: "name" }, c.note), el("span", { class: "quiet small" }, "made " + when(c.created)), el("span", { class: "state " + (c.used ? "fine" : "act") }, c.used ? "Used " + when(c.used) : "Not used yet"))) : el("li", { class: "none quiet" }, "No codes yet."));
    if (showCodeLater) showCode(...showCodeLater);
    showCodeLater = null;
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
    t.from
      ? el("span", { class: "state fine" }, "From a " + t.from)
      : t.form === "not sent"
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
    /* customers whose call-back day has come, above everything else on the page */
    try {
      const { due } = await ask(`/api/people?site=${encodeURIComponent(site.key)}&until=${endOfToday()}`);
      if (due.length)
        tiles.after(
          el(
            "section",
            { class: "card due" },
            el("div", { class: "head" }, el("h2", {}, due.length === 1 ? "1 call-back for today" : `${due.length} call-backs for today`), link("/customers", {}, "All customers")),
            el("ul", { class: "clients short" }, due.slice(0, 6).map((p) => el("li", {}, link("/customers?c=" + p.id, { class: "name" }, nameOf(p)), phoneLink(p.phone), callBack(p)))),
          ),
        );
    } catch {}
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
  async function openTalk(id, li, gone) {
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
        gone ? gone() : t.of > 1 ? leadsPage() : li.remove(); /* the talk's other requests are gone with it */
      } catch (e) {
        saved.textContent = e.message;
      }
    }
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", (e) => e.target === box && close()); /* a click beside the sheet closes it */
    document.body.append(box);
    box.showModal();
  }

  /* ---------- customers ---------- */

  const STANDS = [["new", "New"], ["called", "Called"], ["booked", "Booked"], ["won", "Won"], ["lost", "Lost"]];
  const inPlay = (p) => p.status !== "won" && p.status !== "lost"; /* still being worked on */
  const nameOf = (p) => p.name || p.phone || p.email || "No name given";
  const endOfToday = () => new Date().setHours(23, 59, 59, 999);
  /* a day and a time as the box for them wants it, in the owner's own time */
  const forBox = (ms) => {
    const d = new Date(ms - new Date(ms).getTimezoneOffset() * 60000);
    return d.toISOString().slice(0, 16);
  };
  /* when to call back, in coral once the day has come */
  const callBack = (p) => (p.callAt && inPlay(p) ? el("span", { class: "state " + (p.callAt <= endOfToday() ? "act" : "fine") }, (p.callAt < Date.now() ? "Call back was due " : "Call back ") + when(p.callAt)) : null);
  const savePerson = (p, what) => ask("/api/person", { id: p.id, ...what }).then((r) => Object.assign(p, r.person));
  const standBox = (p, then) =>
    el("select", { "aria-label": "Where it stands with " + nameOf(p), class: "stand is-" + p.status, onchange: (e) => savePerson(p, { status: e.target.value }).then(then, then) }, STANDS.map(([v, words]) => el("option", { value: v, selected: p.status === v }, words)));

  let standing = "all"; /* which customers are listed: all of them, or those at one stage */
  async function customersPage() {
    const one = new URLSearchParams(location.search).get("c");
    if (one) return personPage(one);
    const site = siteNow();
    const list = el("ul", { class: "clients" });
    const below = el("div", {});
    const tabs = el("div", { class: "tabs many" });
    const find = el("input", { type: "search", "aria-label": "Search customers", placeholder: "Search a name, number or note", oninput: narrow });
    frame(
      "/customers",
      el("header", {}, el("div", {}, el("h1", {}, "Customers"), el("p", { class: "quiet" }, "Everyone who left Zib a way to reach them, and anyone you add yourself.")), site ? el("button", { class: "btn", onclick: () => addPerson(site) }, "Add a customer") : null),
      el("div", { class: "tools" }, tabs, find),
      el("div", { class: "cols three", "aria-hidden": "true" }, el("span", {}, "Customer"), el("span", {}, "Where it stands"), el("span", {}, "Last heard from")),
      list,
      below,
    );
    if (!site) return;
    let got;
    try {
      got = await ask(`/api/people?site=${encodeURIComponent(site.key)}&until=${endOfToday()}`);
    } catch (e) {
      return e.message && put(below, el("p", { class: "wrong" }, e.message));
    }
    const rows = [];
    function narrow() {
      const words = find.value.toLowerCase().split(/\s+/).filter(Boolean);
      for (const { p, li } of rows) {
        const text = [p.name, p.phone, p.email, p.address, p.note].join(" ").toLowerCase();
        li.hidden = !words.every((w) => text.includes(w) || text.replace(/\D/g, "").includes(w.replace(/\D/g, "") || "?"));
      }
    }
    const total = Object.values(got.counts).reduce((a, b) => a + b, 0);
    const tab = (what, words, n) => el("button", { "aria-pressed": String(standing === what), onclick: () => ((standing = what), customersPage()) }, words, n ? el("small", {}, " " + n) : null);
    put(tabs, tab("all", "All", total), STANDS.map(([v, words]) => tab(v, words, got.counts[v] || 0)));
    for (const p of got.people) {
      if (standing !== "all" && p.status !== standing) continue;
      const li = el(
        "li",
        { class: "person" + (inPlay(p) ? "" : " done") },
        el(
          "div",
          {},
          el("div", { class: "who" }, link("/customers?c=" + p.id, { class: "name" }, nameOf(p)), p.unseen ? el("span", { class: "state act" }, p.status === "new" ? "New" : "New request") : null),
          el("div", { class: "reach" }, phoneLink(p.phone), mailLink(p.email)),
          p.note ? el("p", { class: "asked" }, p.note.length > 140 ? p.note.slice(0, 140) + "…" : p.note) : null,
        ),
        el("div", { class: "stands" }, standBox(p, customersPage), callBack(p)),
        el("div", { class: "side" }, el("span", { class: "quiet small" }, p.last ? when(p.last) : "Added " + when(p.created)), el("span", { class: "quiet small" }, p.requests === 1 ? "1 request" : `${p.requests || 0} requests`)),
      );
      rows.push({ p, li });
      list.append(li);
    }
    put(
      below,
      got.people.length >= got.most ? el("p", { class: "quiet small" }, `The ${got.most} heard from most lately are listed.`) : null,
      rows.length
        ? null
        : el(
            "div",
            { class: "nothing" },
            el("h2", {}, total ? "Nobody at this stage" : !site.website ? "Zib is not on your website yet" : "No customers yet"),
            el("p", { class: "quiet" }, total ? "Pick another stage above, or All." : "When a visitor leaves Zib a phone number or an email, they are listed here. Someone who called or walked in, you can add yourself."),
            !total && !site.website ? link("/zib", { class: "btn" }, "Get the line of code") : null,
          ),
    );
  }

  /* a customer added by hand: someone who called, or walked in */
  function addPerson(site) {
    const box = el("dialog", { "aria-label": "Add a customer" });
    const box1 = (label, name, set) => el("label", {}, label, el("input", { name, ...set }));
    box.append(
      el(
        "div",
        { class: "talk" },
        el("header", {}, el("div", {}, el("h2", {}, "Add a customer"), el("p", { class: "quiet small" }, "A name, a phone number or an email is enough.")), el("button", { class: "plain", onclick: () => box.close() }, "Close")),
        form(
          "Add customer",
          async (v) => {
            const r = await ask("/api/person/new", { site: site.key, ...v });
            box.close();
            go("/customers?c=" + r.person.id);
          },
          box1("Name", "name", { autocomplete: "off", maxLength: 80 }),
          box1("Phone", "phone", { type: "tel", autocomplete: "off", maxLength: 40 }),
          box1("Email", "email", { type: "email", autocomplete: "off", maxLength: 254 }),
          el("label", {}, "Note", el("textarea", { name: "note", maxLength: 2000, placeholder: "What they need, and how you heard from them" })),
        ),
      ),
    );
    box.addEventListener("close", () => box.remove());
    box.addEventListener("click", (e) => e.target === box && box.close());
    document.body.append(box);
    box.showModal();
    box.querySelector("input").focus();
  }

  /* one customer: where it stands, when to call back, a note, how to reach them, and every request they made */
  async function personPage(id) {
    let got;
    try {
      got = await ask("/api/person?id=" + encodeURIComponent(id));
    } catch {
      return go("/customers", true);
    }
    const p = got.person;
    /* a customer opened from an email may belong to another website than the one being looked at: the pages follow */
    if (p.site && me.sites.some((s) => s.key === p.site)) chosen = p.site;
    if (p.unseen) savePerson(p, { seen: true }).catch(() => {});
    const said = el("span", { class: "quiet small", role: "status" });
    const kept = (words = "Saved") => () => (said.textContent = words);
    const failed = (e) => (said.textContent = e.message || "Not saved. Try again.");
    const again = () => personPage(id);
    const callOn = el("input", { type: "datetime-local", "aria-label": "Call back on", value: p.callAt ? forBox(p.callAt) : "" });
    const note = el("textarea", { "aria-label": "Your notes", maxLength: 2000, placeholder: "What they want, what you agreed, what to remember" }, p.note);
    const fact = (label, value) => (value ? [el("dt", {}, label), el("dd", {}, value)] : []);
    const box1 = (label, name, value, set) => el("label", {}, label, el("input", { name, value, ...set }));
    frame(
      "/customers",
      el("p", { class: "back" }, link("/customers", {}, "All customers")),
      el("header", {}, el("div", {}, el("h1", {}, nameOf(p)), el("p", { class: "quiet" }, [got.requests.length === 1 ? "1 request" : `${got.requests.length} requests`, "customer since " + day(p.created)].join(" · "))), said),
      el(
        "div",
        { class: "two" },
        el(
          "section",
          { class: "card" },
          el("h2", {}, "Where it stands"),
          el("div", { class: "tabs many" }, STANDS.map(([v, words]) => el("button", { "aria-pressed": String(p.status === v), onclick: () => savePerson(p, { status: v }).then(again, failed) }, words))),
          el("h3", { class: "sub" }, "Call back on"),
          el(
            "div",
            { class: "row tight" },
            callOn,
            el("button", { class: "plain", onclick: () => (callOn.value ? savePerson(p, { callAt: +new Date(callOn.value) }).then(again, failed) : failed({ message: "Pick a day and a time first." })) }, "Set"),
            p.callAt ? el("button", { class: "link", onclick: () => savePerson(p, { callAt: 0 }).then(again, failed) }, "Clear") : null,
          ),
          callBack(p),
          el("h3", { class: "sub" }, "Your notes"),
          note,
          el("div", { class: "ends" }, el("button", { class: "plain", onclick: () => savePerson(p, { note: note.value }).then(kept("Notes saved"), failed) }, "Save notes")),
        ),
        el(
          "section",
          { class: "card" },
          el("h2", {}, "How to reach them"),
          p.phone || p.email || p.address ? el("dl", { class: "facts" }, fact("Phone", phoneLink(p.phone)), fact("Email", mailLink(p.email)), fact("Address", p.address)) : el("p", { class: "quiet" }, "No phone number or email yet."),
          behind("Edit details", "plain", () =>
            form(
              "Save details",
              (v) => savePerson(p, v).then(again),
              box1("Name", "name", p.name, { autocomplete: "off", maxLength: 80 }),
              box1("Phone", "phone", p.phone, { type: "tel", autocomplete: "off", maxLength: 40 }),
              box1("Email", "email", p.email, { type: "email", autocomplete: "off", maxLength: 254 }),
              box1("Address", "address", p.address, { autocomplete: "off", maxLength: 200 }),
            ),
          ),
        ),
      ),
      el(
        "section",
        { class: "card" },
        el("h2", {}, "What they asked for"),
        got.requests.length
          ? el(
              "ul",
              { class: "leads short" },
              got.requests.map((t) => {
                const li = el("li", { class: "lead" });
                li.append(el("time", { dateTime: new Date(t.started).toISOString() }, when(t.started)), el("div", {}, stateOf(t), gist(t.answers, t.from ? 12 : 5) ? el("div", { class: "want" }, gist(t.answers, t.from ? 12 : 5)) : el("p", { class: "asked" }, t.asked)), ...(t.from ? [] : [el("div", { class: "side" }, el("button", { class: "plain", onclick: () => openTalk(t.id, li, again) }, "Open"))]));
                return li;
              }),
            )
          : el("p", { class: "quiet" }, "Nothing through Zib yet. You added this customer yourself."),
      ),
      el("div", { class: "ends" }, el("button", { class: "plain danger", onclick: forget }, "Delete this customer"), el("span", { class: "quiet small" }, "Deleting is for good.")),
    );
    async function forget() {
      if (!confirm("Delete this customer for good? Their requests and the talks those were made in go too. It cannot be brought back.")) return;
      try {
        await ask("/api/person/forget", { id: p.id });
        go("/customers", true);
      } catch (e) {
        failed(e);
      }
    }
  }

  /* ---------- my Zib ---------- */

  /* An owner sets up their Zib: his name and look, his voice and manner, his greeting, what he should know.
     He is dressed in the maker on our own website, shown here in a frame: it tells this page every choice, and this
     page does the keeping. Nothing is listened to but that frame, and the server checks every value again. */
  const MAKER = "https://heyzib.com";
  function setupPart(s) {
    const box = el("div", { class: "setup" });
    const said = el("span", { class: "quiet small", role: "status" });
    const title = () => el("h3", {}, "How he looks, sounds and greets");
    let hear = null; /* listening to the frame, while it is open */
    function close() {
      if (hear) removeEventListener("message", hear);
      hear = null;
      put(
        box,
        el("div", { class: "head" }, title()),
        el("p", { class: "quiet" }, "His name, colors and clothes, his voice, his greeting, and what he should know about your business. You save it here and your website shows it. The line of code stays as it is."),
        el("div", { class: "row" }, el("button", { class: "btn", onclick: open }, "Set him up"), said),
      );
    }
    async function open() {
      let kept;
      try {
        kept = await ask("/api/site/setup?key=" + encodeURIComponent(s.key));
      } catch (e) {
        return (said.textContent = e.message);
      }
      let now = { look: kept.look, know: kept.know }; /* what is chosen at this moment */
      const frame = el("iframe", { class: "maker", title: "Dress the Zib of " + s.name, src: MAKER + "/make/?panel=" + encodeURIComponent(location.origin) });
      hear = (e) => {
        if (e.origin !== MAKER || e.source !== frame.contentWindow || !e.data) return;
        if (e.data.zib === "ready") frame.contentWindow.postMessage({ zib: "set", look: kept.look, know: kept.know }, MAKER);
        if (e.data.zib === "look" && e.data.look && typeof e.data.look === "object") now = { look: e.data.look, know: String(e.data.know || "") };
      };
      addEventListener("message", hear);
      const group = "greeting-" + s.key;
      const own = el("input", { type: "radio", name: group, checked: kept.greeting.own });
      const theirs = el("input", { type: "radio", name: group, checked: !kept.greeting.own });
      const words = el("input", { "aria-label": "Your greeting", maxLength: 160, value: kept.greeting.words, placeholder: "Welcome to Ann's Pipes. What can I help you with?", oninput: () => (theirs.checked = true) });
      const save = () =>
        ask("/api/site/setup", { key: s.key, look: now.look, know: now.know, greeting: { own: own.checked, words: words.value } }).then(
          () => (said.textContent = "Saved. Your website shows it within a couple of minutes."),
          (e) => (said.textContent = e.message),
        );
      said.textContent = "";
      put(
        box,
        el("div", { class: "head" }, title(), el("button", { class: "plain", onclick: close }, "Close")),
        frame,
        el(
          "fieldset",
          { class: "greet" },
          el("legend", {}, "His greeting"),
          el("label", { class: "tick" }, own, "He writes his own, from what your website says"),
          el("label", { class: "tick" }, theirs, "He always opens with my words:"),
          words,
        ),
        el("div", { class: "row" }, el("button", { class: "btn", onclick: save }, "Save"), said),
      );
    }
    close();
    return box;
  }

  /* leads from Google ads: the address and the key an owner pastes into their lead form in Google Ads */
  function adsPart(s) {
    const box = el("div", { class: "ads" });
    const said = el("span", { class: "quiet small", role: "status" });
    const copy = (text) => el("button", { class: "plain", onclick: () => navigator.clipboard.writeText(text).then(() => (said.textContent = "Copied"), () => (said.textContent = "Select it and copy it")) }, "Copy");
    const turn = (on) => () =>
      ask("/api/site/ads", { key: s.key, on }).then(
        (r) => ((s.ads = { on, tested: 0 }), draw(r.hook)),
        (e) => (said.textContent = e.message),
      );
    const look = () => ask("/api/me").then((m) => ((me = m), (s.ads = (m.sites.find((x) => x.key === s.key) || s).ads), draw()), (e) => (said.textContent = e.message));
    function draw(hook) {
      said.textContent = "";
      put(
        box,
        el("div", { class: "head" }, el("h3", {}, "Leads from Google ads"), el("span", { class: "pill " + (s.ads.on ? "on" : "") }, s.ads.on ? "On" : "Off")),
        el("p", { class: "quiet" }, "If you advertise on Google, the ad itself can ask people for their name and number. Each one lands in Customers, and you get the email, within a minute. Send a test lead to see one arrive."),
        hook
          ? el(
              "div",
              { class: "hook" },
              el("p", {}, el("b", {}, "Paste these two into Google Ads."), " In your lead form, open Export leads, choose Webhook, and paste them. Then press Send test data there."),
              el("label", {}, "Webhook URL", el("div", { class: "code" }, el("code", {}, hook.url), copy(hook.url))),
              el("label", {}, "Key", el("div", { class: "code" }, el("code", {}, hook.key), copy(hook.key))),
              el("p", { class: "quiet small" }, "The key is shown this once. If you lose it, make a new one here and paste that into Google Ads."),
            )
          : null,
        s.ads.on
          ? el(
              "p",
              { class: "small" },
              s.ads.tested ? el("span", { class: "state fine" }, "Google's test arrived " + when(s.ads.tested)) : el("span", { class: "quiet" }, "No test from Google yet."),
              " ",
              el("button", { class: "link", onclick: look }, "Check again"),
            )
          : null,
        el(
          "div",
          { class: "row" },
          s.ads.on
            ? [
                el("button", { class: "plain", onclick: () => confirm("Make a new key? The old one stops working, so paste the new one into Google Ads.") && turn(true)() }, "Make a new key"),
                el("button", { class: "plain", onclick: () => confirm("Turn off leads from Google ads for this Zib? Google's leads will be refused until you turn it on again.") && turn(false)() }, "Turn off"),
              ]
            : el("button", { class: "btn", onclick: turn(true) }, "Turn on"),
          el("button", { class: "plain", onclick: () => ask("/api/site/ads/try", { key: s.key }).then(() => said.replaceChildren("Sent. It is in ", el("a", { href: "/customers", onclick: (e) => (e.preventDefault(), (chosen = s.key), go("/customers")) }, "Customers"), " now, and the email comes within a minute."), (e) => (said.textContent = e.message)) }, "Send a test lead"),
          said,
        ),
      );
    }
    draw();
    return box;
  }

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
        setupPart(s),
        adsPart(s),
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

  /* ---------- account: what the owner is told by email ---------- */

  function notifyPart() {
    const n = me.notify;
    const said = el("span", { class: "quiet small", role: "status" });
    const choice = (what, words, more) => {
      const box = el("input", { type: "checkbox", checked: n[what], onchange: () => ask("/api/notify", { [what]: box.checked }).then((r) => (Object.assign(n, r), (said.textContent = "Saved")), (e) => ((box.checked = n[what]), (said.textContent = e.message || "Not saved. Try again."))) });
      return el("div", { class: "choice" }, el("label", { class: "tick" }, box, el("b", {}, words)), el("p", { class: "quiet small" }, more));
    };
    return [
      lock(
        "Emails from Zib",
        n.mail ? "On" : "Not on yet",
        n.mail ? `Sent to ${me.email}.` : "Zib cannot send email yet. Your choices are kept, and start working the day he can.",
        choice("alerts", "A new lead", "The moment a visitor leaves Zib a phone number or an email: who they are, what they want, and a link to call them back."),
        choice("remind", "The day's call-backs", n.tz ? `In the morning, the customers whose call-back day has come. Your mornings are counted in ${n.tz.replace(/_/g, " ")} time.` : "In the morning, the customers whose call-back day has come."),
        el("div", { class: "row" }, said),
      ),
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
        const { people } = await ask(`/api/people?site=${encodeURIComponent(s.key)}`);
        out.websites.push({ name: s.name, website: s.website, line: s.line, customers: people, talks });
      }
      const file = URL.createObjectURL(new Blob([JSON.stringify(out, null, 2)], { type: "application/json" }));
      el("a", { href: file, download: "zib-account.json" }).click();
      setTimeout(() => URL.revokeObjectURL(file), 10000);
    };
    return [
      lock("Download everything", "", "One file with your details, your websites, your customers, and every talk and lead Zib has kept for you.", el("div", { class: "row" }, doing("Download my data", "btn", everything))),
      lock(
        "What Zib keeps",
        "",
        "Plainly, so you can tell your own customers.",
        el("ul", { class: "plainlist" }, el("li", {}, "Every talk Zib has with a visitor on your website, so you can read it and call people back."), el("li", {}, "A talk stays until you delete it. Open a lead and press Delete this talk."), el("li", {}, "Your customers: their name, phone and email as they gave them, and the stage, notes and call-back day you set. Deleting a customer deletes their talks too."), el("li", {}, "Only you see your talks here. While Zib is being tested, his makers read talks too, to fix what he gets wrong."), el("li", {}, "Your password is never stored, only a fingerprint of it.")),
      ),
    ];
  }

  const PARTS = [["profile", "Profile", profilePart], ["security", "Security", securityPart], ["notify", "Notifications", notifyPart], ["plan", "Plan and usage", planPart], ["data", "Your data", dataPart]];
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
