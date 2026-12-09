/* Фэнтези-штаб AREAL FFC: обзор, турниры, данные; выбор профиля участника. Без сборщика — чистый JS. */
(() => {
  "use strict";
  const TZ = "Europe/Moscow";
  const ORDER = ["russia", "england", "spain", "champions-league"];
  const b10 = (x) => num(x, 2);
  const s1 = (x) => num(x, 1);   // рейтинг — сумма баллов туров   // баллы рейтинга AREAL: 0–10 за тур, 5 — медиана sports.ru
  const LG_ABBR = { russia: "РПЛ", england: "АПЛ", spain: "ЛЛ", "champions-league": "ЛЧ" };
  const TABS = [
    ["summary", "Сводка"], ["players", "Игроки"], ["scenarios", "Сценарии"], ["squad", "Мой состав"], ["ideal", "Сильнейший"], ["fixtures", "Календарь"],
    ["retro", "Ретро"], ["top", "Топ-100"], ["injuries", "Травмы"], ["report", "Отчёт"],
  ];
  const cache = {};
  const app = document.getElementById("app");
  const nav = document.getElementById("nav");
  const foot = document.getElementById("foot");
  const whoWrap = document.getElementById("who-wrap");
  const whoBtn = document.getElementById("who-btn");
  const whoList = document.getElementById("who-list");

  // ---------- профиль участника (выбор хранится в браузере) ----------
  const PKEY = "areal.profile";
  const store = {
    get() { try { return localStorage.getItem(PKEY); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem(PKEY, v); } catch (e) { /* приватный режим — живём без памяти */ } },
  };
  let PROFILE = null; // объект профиля из overview.profiles
  const ava = (p, cls = "ava") => (p?.avatar ? `<img class="${cls}" src="${esc(p.avatar)}" alt="">` : `<span class="${cls} ava-empty">${esc((p?.name || "?")[0])}</span>`);
  function pickProfile(ov) {
    const requested = new URLSearchParams(location.search).get("profile");
    const saved = ov.profiles.some(p => p.id === requested) ? requested : store.get();
    PROFILE = ov.profiles.find((p) => p.id === saved) || ov.profiles.find((p) => p.main) || ov.profiles[0] || null;
    if (ov.profiles.length < 2) return;
    whoWrap.hidden = false;
    whoBtn.innerHTML = `${ava(PROFILE)}<span>${esc(PROFILE.name)}</span>`;
    whoList.innerHTML = ov.profiles.map((p) => `<li role="option" tabindex="-1" data-id="${esc(p.id)}" aria-selected="${p === PROFILE}">${ava(p)}<span>${esc(p.name)}<small>${esc(Object.values(p.tournaments)[0]?.squad?.name || "")}</small></span></li>`).join("");
  }
  const openList = (on) => {
    whoList.hidden = !on; whoBtn.setAttribute("aria-expanded", String(on));
    if (on) (whoList.querySelector('[aria-selected="true"]') || whoList.firstElementChild)?.focus();
  };
  whoBtn.addEventListener("click", () => openList(whoList.hidden));
  whoList.addEventListener("click", (e) => {
    const li = e.target.closest("li[data-id]"); if (!li) return;
    store.set(li.dataset.id); openList(false); whoBtn.focus(); render();
  });
  whoList.addEventListener("keydown", (e) => {
    const items = [...whoList.children]; const i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown") { e.preventDefault(); items[Math.min(i + 1, items.length - 1)].focus(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); items[Math.max(i - 1, 0)].focus(); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); document.activeElement.click(); }
    else if (e.key === "Escape") { openList(false); whoBtn.focus(); }
  });
  document.addEventListener("click", (e) => { if (!whoWrap.contains(e.target)) openList(false); });
  document.addEventListener("click", (e) => document.querySelectorAll(".club-dd[open]").forEach((d) => { if (!d.contains(e.target)) d.open = false; }));
  const mine = () => (PROFILE ? PROFILE.tournaments : {});

  // ---------- утилиты ----------
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const num = (x, d = 1) => (x == null || isNaN(x) ? "—" : Number(x).toLocaleString("ru-RU", { minimumFractionDigits: d, maximumFractionDigits: d }));
  const int = (x) => (x == null ? "—" : Number(x).toLocaleString("ru-RU"));
  const pct = (x) => (x == null ? "—" : Math.round(x * 100) + "%");
  const fmt = (iso, o) => (iso ? new Intl.DateTimeFormat("ru-RU", { timeZone: TZ, ...o }).format(new Date(iso)) : "—");
  const dateTime = (iso) => fmt(iso, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
  const weekdayTime = (iso) => fmt(iso, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
  function left(iso) {
    if (!iso) return "";
    const ms = new Date(iso) - Date.now();
    if (ms <= 0) return "прошёл";
    const h = Math.floor(ms / 36e5), m = Math.floor((ms % 36e5) / 6e4);
    if (h >= 48) return `${Math.floor(h / 24)} д ${h % 24} ч`;
    return h ? `${h} ч ${m} мин` : `${m} мин`;
  }
  function ago(iso) {
    if (!iso) return "нет данных";
    const m = Math.round((Date.now() - new Date(iso)) / 6e4);
    if (m < 60) return `${Math.max(m, 0)} мин назад`;
    const h = Math.round(m / 60);
    if (h < 48) return `${h} ч назад`;
    return `${Math.round(h / 24)} д назад`;
  }
  const cd = (iso) => {
    const soon = iso && new Date(iso) - Date.now() < 864e5 && new Date(iso) > Date.now();
    return `<span class="cd${soon ? " soon" : ""}" data-cd="${esc(iso)}">${left(iso)}</span>`;
  };
  async function get(name) {
    if (!cache[name]) cache[name] = fetch(`data/${name}.json`, { cache: "no-cache" }).then((r) => {
      if (!r.ok) throw new Error(`data/${name}.json: HTTP ${r.status}`);
      return r.json();
    });
    return cache[name];
  }
  let CUR = null; // данные открытого турнира: логотипы клубов и фото игроков
  const crest = (team, cls = "crest") => {
    const u = CUR?.logos?.[team];
    return u ? `<img class="${cls}" src="${esc(u)}" alt="${esc(team)}" title="${esc(team)}" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
  };
  // позиция — цветной квадратик: ВР жёлтый, ЗЩ синий, ПЗ зелёный, НП красный
  const POS_CLS = { ВР: "gk", ЗЩ: "df", ПЗ: "mf", НП: "fw" };
  const posb = (pos) => `<span class="pos pos-${POS_CLS[pos] || "x"}">${esc(pos)}</span>`;
  const face = (id, cls = "face") => {
    const u = id != null && CUR?.photos?.[String(id)];
    return u ? `<img class="${cls}" src="${esc(u)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : "";
  };
  const lastName = (n) => { const p = String(n || "").split(" "); return p.length > 1 ? p.slice(1).join(" ") : p[0]; };
  const placeDiff = (d) => (!d ? "" : d > 0 ? `<span class="up">▲ ${int(d)}</span>` : `<span class="down">▼ ${int(-d)}</span>`);

  // ---------- навигация ----------
  function renderNav(ov, route) {
    const items = [["#/", "AREAL", route.page === "areal"], ["#/me", "Мои команды", route.page === "home"]]
      .concat(ORDER.filter((s) => mine()[s]).map((s) => {
        const t = ov.tournaments.find((x) => x.slug === s);
        return [`#/t/${s}`, t ? t.short : s, route.slug === s];
      }))
      .concat([["#/data", "Данные", route.page === "data"], ["#/rules", "Правила", route.page === "rules"]]);
    nav.innerHTML = items.map(([h, l, on]) => `<a href="${h}"${on ? ' aria-current="page"' : ""}>${esc(l)}</a>`).join("");
  }
  function parse() {
    const p = location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
    if (p[0] === "t" && ORDER.includes(p[1])) return { page: "t", slug: p[1], tab: TABS.some(([k]) => k === p[2]) ? p[2] : "summary" };
    if (p[0] === "data") return { page: "data" };
    if (p[0] === "me") return { page: "home" };
    if (p[0] === "franchise" || p[0] === "areal") {
      if (p[1] === "opponents") return { page: "areal", tab: "opponents", season: p[2], opponent: p[3] };
      if (p[1] === "hall-of-fame") return { page: "areal", tab: "hall-of-fame", player: p[2] };
      const tab = ["matches", "analytics", "hall-of-fame"].includes(p[1]) ? p[1] : p[1] === "season" || p[0] === "franchise" ? "season" : "overview";
      return { page: "areal", tab, league: p[2] || "all", view: p[3], season: p[4] };
    }
    if (p[0] === "rules") return { page: "rules", tab: p[1] === "method" ? "method" : "rules" };
    return { page: "areal", tab: "overview" };
  }

  // ---------- лента: 10 дней, дорожка на турнир ----------
  const KIND = { deadline: "Дедлайн", update: "Обновление данных", post: "Статистика тура", final: "Итоговые очки", top: "Составы топ-100" };
  function strip(ov, all = false) {
    const days = 10;
    const start = new Date(); start.setUTCHours(start.getUTCHours() - 18, 0, 0, 0);
    const startMsk = new Date(fmt(start.toISOString(), { year: "numeric", month: "2-digit", day: "2-digit" }).split(".").reverse().join("-") + "T00:00:00+03:00");
    const t0 = +startMsk, span = days * 864e5;
    const x = (iso) => ((new Date(iso) - t0) / span) * 100;
    const todayKey = fmt(new Date().toISOString(), { day: "numeric", month: "numeric" });
    const dayCells = Array.from({ length: days }, (_, i) => {
      const iso = new Date(t0 + i * 864e5 + 6e4).toISOString();
      const key = fmt(iso, { day: "numeric", month: "numeric" });
      return `<span class="${key === todayKey ? "today" : ""}">${fmt(iso, { weekday: "short", day: "numeric" })}</span>`;
    }).join("");
    const lanes = ORDER.filter((s) => all || mine()[s]).map((slug) => {
      const t = ov.tournaments.find((z) => z.slug === slug);
      const evs = ov.schedule.events.filter((e) => e.t === slug && x(e.at) >= 0 && x(e.at) <= 100);
      const marks = evs.map((e) => {
        const tip = `${e.tour}: ${e.label} — ${dateTime(e.at)}${e.kind !== "deadline" ? (e.done ? " · выполнено" : new Date(e.at) < Date.now() ? " · не запускалось" : " · запланировано") : ""}`;
        return `<button class="mark ${e.kind}${e.done ? " done" : ""}" style="left:${x(e.at).toFixed(2)}%" title="${esc(tip)}" aria-label="${esc(tip)}"></button>`;
      }).join("");
      return `<div class="lane"><a class="who" href="#/t/${slug}">${esc(t ? t.short : slug)}</a><div class="track">${marks}</div></div>`;
    }).join("");
    const now = x(new Date().toISOString());
    return `<div class="strip">
      <div class="strip-head"><h2>Ближайшие 10 дней</h2>
        <div class="legend"><span><i style="background:var(--yellow)"></i>дедлайн</span>
        <span><i style="border:2px solid var(--pitch);border-radius:50%"></i>обновление данных</span>
        <span><i style="border:2px solid var(--ink);transform:rotate(45deg) scale(.8)"></i>статистика и итоговые очки</span>
        <span><i style="width:2px;background:var(--muted)"></i>составы топ-100</span></div></div>
      <div class="lane-grid"><div class="lanes">
        <div class="days"><span></span><div class="track" style="grid-template-columns:repeat(${days},1fr)">${dayCells}</div></div>
        <div style="position:relative">${lanes}
          <div style="position:absolute;inset:0 0 0 92px;pointer-events:none"><div class="now-line" style="left:${now.toFixed(2)}%"></div></div>
        </div>
      </div></div></div>`;
  }

  // ---------- обзор ----------
  async function home(ov) {
    const my = mine();
    const tours = ov.tournaments.filter((t) => my[t.slug]).map((t) => ({ ...t, ...my[t.slug] }));
    const next = tours.filter((t) => t.nextTour.deadline && new Date(t.nextTour.deadline) > Date.now())
      .sort((a, b) => new Date(a.nextTour.deadline) - new Date(b.nextTour.deadline))[0];
    const hero = next
      ? `<div class="hero"><h1>${esc(next.name)}, ${esc(next.nextTour.name)}<span class="when">дедлайн через ${left(next.nextTour.deadline)}</span></h1>
         <p class="meta">${esc(weekdayTime(next.nextTour.deadline))} МСК<br>Модель советует капитаном <b>${esc(next.pick.captain || "—")}</b></p></div>`
      : `<div class="hero"><h1>Открытых туров нет<span class="when">ждём календарь</span></h1></div>`;
    const rows = tours.slice().sort((a, b) => ORDER.indexOf(a.slug) - ORDER.indexOf(b.slug)).map((t) => {
      const p = t.pick || {};
      const tr = (p.transfers || []).map((x) => `<span class="tr-out">${esc(lastName(x.out))}</span> → <span class="tr-in">${esc(lastName(x.in))}</span>`).join("<br>");
      return `<tr class="tourn-row">
        <td><a href="#/t/${t.slug}">${esc(t.name)}</a><span class="sub">${esc(t.squad.name || "")}</span></td>
        <td class="num place"><b>${int(t.squad.place)}</b><span class="sub">из ${int(t.squad.total)} ${placeDiff(t.squad.placeDiff)}</span></td>
        <td class="num"><b>${int(t.squad.score)}</b><span class="sub">${esc(t.squad.lastTourName || "прошлый тур")}: ${int(t.squad.lastTour)}</span></td>
        <td>${esc(t.nextTour.name || "—")}<span class="sub">${esc(dateTime(t.nextTour.deadline))} · ${cd(t.nextTour.deadline)}</span></td>
        <td>${p.captain ? `<b>${esc(p.captain)}</b><span class="sub">вице ${esc(p.vice || "—")} · ${num(p.xiPoints)} xPts</span>` : '<span class="sub">нет расчёта</span>'}</td>
        <td>${tr || '<span class="sub">без трансферов</span>'}</td>
        <td>${p.flags ? `<span class="pill warn">${p.flags} проверить</span>` : p.captain ? '<span class="pill ok">ок</span>' : ""}<span class="sub">${p.builtAt ? "расчёт " + ago(p.builtAt) : ""}</span></td>
      </tr>`;
    }).join("");
    const stale = ov.sources.filter((s) => !s.ok);
    app.innerHTML = `${hero}${strip(ov)}
      <section><h2 class="who-head">${ava(PROFILE, "ava lg")}<span>Команды · <span class="who-name">${esc(PROFILE?.name || "")}</span></span></h2>
        <p class="lede">Место и очки — с sports.ru; совет — нормальный сценарий модели: капитан, трансферы и число пунктов, которые стоит перепроверить.</p>
        <div class="table-wrap"><table class="stack"><thead><tr><th>Турнир</th><th class="num">Место</th><th class="num">Очки</th><th>Следующий тур</th><th>Капитан по модели</th><th>Трансферы</th><th></th></tr></thead>
        <tbody>${rows || '<tr><td colspan="7" class="empty">У профиля нет команд в наших турнирах.</td></tr>'}</tbody></table></div></section>
      ${stale.length ? `<section><div class="callout">Ошибки при последней выгрузке: ${stale.map((s) => esc(s.name)).join("; ")}. Подробности — на странице <a href="#/data">Данные</a>.</div></section>` : ""}`;
  }

  // ---------- АРЕАЛ: сводка команды ----------
  const arealRoute = (tab, league = "all") => tab === "overview" ? "#/" : `#/areal/${tab}${league === "all" ? "" : "/" + encodeURIComponent(league)}`;
  const opponentRoute = (season, club) => `#/areal/opponents${season ? "/" + encodeURIComponent(season) : ""}${club ? "/" + encodeURIComponent(club) : ""}`;
  function arealTabs(tab, league) {
    return `<nav class="tabs areal-tabs" aria-label="Разделы AREAL">${[
      ["overview", "Рейтинг"], ["season", "Сезон франшизы"], ["matches", "Ближайшие матчи"], ["opponents", "Соперники"],
      ["analytics", "Аналитика"], ["hall-of-fame", "Зал славы"],
    ].map(([id, label]) => `<a href="${id === "opponents" ? opponentRoute() : arealRoute(id, league)}"${id === tab ? ' aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`;
  }

  function arealPage(ov) {
    const A = ov.areal || { rows: [], leaders: {} };
    const leagues = ORDER.filter((s) => A.rows.some((r) => r.leagues[s]));
    const short = Object.fromEntries(ov.tournaments.map((t) => [t.slug, t.short]));
    const pc = (x, d = 1) => (x == null ? "—" : num(x * 100, d));
    const best = Math.max(...A.rows.map((r) => r.rating || 0), 0.0001);
    const lead = A.rows[0];
    const head = leagues.map((s) => `<th class="num lg-col">${esc(short[s])}<span class="sub">лидер ${int(A.leaders[s]?.score)}</span></th>`).join("");
    const rows = A.rows.map((r) => {
      const cells = leagues.map((s) => {
        const l = r.leagues[s];
        if (!l) return `<td class="num lg-col"><span class="sub">—</span></td>`;
        return `<td class="num lg-col"><b>${int(l.score)}</b><span class="sub" title="${pc(l.norm, 1)}% от лидера общего зачёта sports.ru">${pc(l.norm, 0)}% · ${int(l.place)} м.</span></td>`;
      }).join("");
      const me = r.id === PROFILE?.id;
      return `<tr class="ar-row${me ? " mine" : ""}" data-pid="${esc(r.id)}" tabindex="0" title="Открыть команды: ${esc(r.name)}">
        <td class="num rk">${r.rank}</td>
        <td><div class="who-cell">${ava(r)}<span><b>${esc(r.name)}</b>${r.trophies?.length ? `<i class="cup" title="Игрок месяца: ${esc(r.trophies.join(", "))}">🏆${r.trophies.length > 1 ? `<b>×${r.trophies.length}</b>` : ""}</i>` : ""}<span class="sub">${Object.keys(r.leagues).length} ${Object.keys(r.leagues).length === 1 ? "лига" : "лиги"}</span></span></div></td>
        <td class="rt"><div class="rt-bar"><i style="width:${Math.max(0, (r.rating || 0) / (10 * (A.tours || 1)) * 100).toFixed(1)}%"></i></div><b>${s1(r.rating)}</b></td>
        ${cells}
        <td class="num"><b>${int(r.total)}</b><span class="sub">${r.lastTour == null ? "за тур —" : "+" + int(r.lastTour) + " за тур"}</span></td>
        <td class="num"><span title="Средняя доля обойдённых соперников по всем лигам">${pc(r.byPlace)}</span><span class="sub">${r.rankByPlace}-е место</span></td>
      </tr>`;
    }).join("");
    const leadersLine = leagues.map((s) => `${esc(short[s])} — ${int(A.leaders[s]?.score)} («${esc(A.leaders[s]?.name || "")}», из ${int(A.leaders[s]?.total)})`).join("; ");
    app.innerHTML = `<div class="hero areal-hero">
        <div class="crest-big"><img src="logo.png" alt="AREAL FFC"></div>
        <h1>Рейтинг ${esc(ov.team || "AREAL FFC")}${lead ? `<span class="when">лидирует ${esc(lead.name)} · ${s1(lead.rating)}</span>` : ""}</h1>
        <p class="meta">${A.rows.length} участников · ${leagues.length} лиги${A.snapshotAt ? ` · данные на ${esc(dateTime(A.snapshotAt))} МСК` : ""}<br>Нажмите на строку, чтобы открыть команды участника</p></div>
      ${arealTabs("overview")}
      <div class="ar-grid"><div class="ar-main"><div class="table-wrap"><table class="areal">
        <thead><tr><th class="num">#</th><th>Участник</th><th>Рейтинг</th>${head}<th class="num">Всего ФО</th><th class="num">По месту</th></tr></thead>
        <tbody>${rows}</tbody></table></div>
      <p class="lede" style="margin-top:12px">Рейтинг — баллы от 0 до 10 за каждый тур сезона всех четырёх лиг: 10 — лучшая команда тура, 5 — медианная команда sports.ru, то есть 5 + 5 × (очки − медиана) ÷ (лучший − медиана). Тур, где у участника нет команды, — медиана (5 баллов). Итог — сумма баллов по всем ${A.tours || ""} турам (максимум ${10 * (A.tours || 0)}); туров у всех поровну. Под очками лиги — процент от лидера общего зачёта и место. «По месту» — какую долю соперников лиги участник опережает, тоже в среднем по лигам. Лидеры: ${leadersLine}.</p>
      ${strip(ov, true)}</div>${monthsAside(A.months || [], short)}</div>`;
    app.querySelectorAll(".mo-row").forEach((el) => el.addEventListener("click", () => { store.set(el.dataset.pid); location.hash = "#/me"; }));
    app.querySelectorAll(".ar-row").forEach((tr) => {
      const go = () => { store.set(tr.dataset.pid); location.hash = "#/me"; };
      tr.addEventListener("click", go);
      tr.addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
    });
  }

  // Игрок месяца: тот же рейтинг, но только по турам, начавшимся в календарном месяце; каждый месяц с нуля
  function monthsAside(months, short) {
    if (!months.length) return "";
    const pc = (x) => (x == null ? "—" : num(x * 100, 1));
    const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
    // мини-значки лиг в постоянном порядке: играет — цветной, не играет — пунктир (в турах засчитана медиана sports.ru = 0)
    const lgMarks = (r, m) => `<span class="lg-marks">${ORDER.filter((s) => m.tours[s]).map((s) => {
      const l = r.leagues[s];
      const tip = l ? `${short[s]}: ${b10(l.rel)} — среднее туров: ${l.list.map((x) => `${x.tour} ${x.pts} (медиана ${x.med}, лучший ${x.max}) → ${b10(x.rel)}`).join("; ")}` : `${short[s]}: не играет — в каждом туре засчитана медиана sports.ru (5 баллов)`;
      return `<i class="lg lg-${s} ${l ? "on" : "pad"}" title="${esc(tip)}">${LG_ABBR[s]}</i>`;
    }).join("")}</span>`;
    // расшифровка рейтинга месяца: вклад каждого тура (индекс тура; нет команды — медиана = 0) и итог
    const breakdown = (r, m) => {
      let sum = 0;
      const lines = ORDER.filter((s) => m.tours[s]).flatMap((s) => m.tours[s].map((name) => {
        const x = r.leagues[s]?.list.find((y) => y.tour === name);
        if (!x) { sum += 5; return `${short[s]}, ${name}: нет команды — медиана → 5,00`; }
        sum += x.rel;
        return `${short[s]}, ${name}: ${x.pts} очк. (медиана ${x.med}, лучший ${x.max}) → ${b10(x.rel)}`;
      }));
      return `${lines.join("\n")}\n—\nСумма за ${m.n} тур. = ${s1(sum)}`;
    };
    const list = (m) => {
      const top = m.rows[0]?.rating || 1;
      return `<ol class="mo-list">${m.rows.map((r) => `<li class="mo-row${m.winners.includes(r.id) ? " win" : ""}${r.id === PROFILE?.id ? " mine" : ""}" data-pid="${esc(r.id)}">
        <span class="mo-rk">${r.rank}</span>${ava(r)}<span class="mo-nm"><span class="mo-line"><b>${esc(r.name)}</b>${lgMarks(r, m)}</span><span class="rt-bar"><i style="width:${Math.max(0, r.rating / (10 * m.n) * 100).toFixed(1)}%"></i></span></span><span class="mo-v" title="${esc(breakdown(r, m))}"><b>${s1(r.rating)}</b><span class="sub">${int(r.pts)} ФО</span></span></li>`).join("")}</ol>`;
    };
    const champ = (m) => {
      const w = m.rows.filter((r) => m.winners.includes(r.id));
      if (!w.length) return "";
      return `<div class="mo-champ${m.final ? " final" : ""}">
        <div class="mo-avas">${w.map((r) => ava(r, "ava mo-ava")).join("")}<span class="mo-crown" aria-hidden="true">${m.final ? "🏆" : "👑"}</span></div>
        <p class="mo-kicker">${m.final ? "Игрок месяца" : "Лидер месяца"}</p>
        <p class="mo-name">${w.map((r) => esc(r.name)).join(" и ")}</p>
        <p class="mo-score">${s1(w[0].rating)}<span>${m.final ? "итог" : "пока"}</span></p></div>`;
    };
    const tours = (m) => Object.entries(m.tours).map(([s, t]) => `${short[s]} ${t.length}`).join(" · ");
    const [cur, ...past] = months;
    const note = (m) => (m.missing ? `<p class="sub mo-note">Нет лучшего результата для ${m.missing} тур. — они пока не в зачёте</p>` : "");
    return `<aside class="ar-side" aria-label="Игрок месяца">
      <h2>Игрок месяца</h2>
      <div class="mo-card cur">
        <div class="mo-head"><b>${cap(cur.label)}</b><span class="pill ${cur.final ? "ok" : "warn"}">${cur.final ? "итог" : "идёт"}</span></div>
        <p class="sub">Туры: ${tours(cur)}</p>
        ${champ(cur)}${cur.rows.length ? list(cur) : '<p class="empty">Пока нет данных за этот месяц.</p>'}${note(cur)}
      </div>
      ${past.map((m) => {
        const w = m.rows.filter((r) => m.winners.includes(r.id));
        return `<details class="mo-card">
        <summary><span class="mo-head"><b>${cap(m.label)}</b>${m.final ? "" : '<span class="pill warn">подсчёт</span>'}</span>
          <span class="mo-sum">${w.length ? `${w.map((r) => ava(r, "ava sm")).join("")}<span>${m.final ? "🏆" : "👑"} ${w.map((r) => esc(r.name)).join(" и ")} · ${s1(w[0].rating)}</span>` : '<span class="sub">нет данных</span>'}</span></summary>
        <p class="sub">Туры: ${tours(m)}</p>${champ(m)}${list(m)}${note(m)}</details>`;
      }).join("")}
      <p class="sub mo-how">Только туры, которые начались в этом месяце (МСК); каждый месяц все стартуют с нуля. Считается так же, как общий рейтинг, но по турам месяца. Итог — после заморозки очков последнего тура месяца.</p>
    </aside>`;
  }

  // ---------- турнир ----------
  const man = (p, sc = {}) => `<div class="p-man${p.name === sc.captain ? " c" : ""}${p.pStart != null && p.pStart < 0.6 ? " low" : ""}${p.new ? " new" : ""}" title="${esc(`${p.name} · ${p.pos || ""} · ${p.team} · ${p.price} млн · старт ${pct(p.pStart)}${p.new ? " · новичок" : ""}`)}">
      <div class="shirt">${face(p.id, "ph") || crest(p.team, "ph crest-only") || num(p.xPts?.[0], 0)}${p.name === sc.captain ? '<i class="badge">К</i>' : p.name === sc.vice ? '<i class="badge v">В</i>' : ""}${face(p.id, "ph") ? crest(p.team, "mini") : ""}</div>${p.new ? '<i class="new-tag">новый</i>' : ""}<b>${esc(lastName(p.name))}</b>${p.pts !== undefined ? int(p.pts) : num(p.xPts?.[0])}</div>`;
  function pitch(sc, bench = sc.bench) {
    const lines = { ВР: [], ЗЩ: [], ПЗ: [], НП: [] };
    (sc.xi || []).forEach((p) => (lines[p.pos] || (lines[p.pos] = [])).push(p));
    const field = `<div class="pitch${sc.full ? " full" : ""}" aria-label="Схема ${esc(sc.formation || "")}">${["ВР", "ЗЩ", "ПЗ", "НП"].map((k) => `<div class="p-line">${lines[k].map((p) => man(p, sc)).join("")}</div>`).join("")}</div>`;
    return bench?.length ? `<div>${field}<div class="bench-row" aria-label="Скамейка по порядку автозамен">${bench.map((p, i) => `<div class="b-slot"><i class="b-no">${i + 1}</i>${man(p, sc)}</div>`).join("")}</div></div>` : field;
  }
  const bdelta = (t) => { const d = (t.out?.price ?? 0) - (t.in?.price ?? 0); return `${d >= 0 ? "+" : "−"}${num(Math.abs(d))}`; };
  function scenarioMatchRisk(sc) {
    const risk = sc.h2h;
    if (!risk) return "";
    const opponents = risk.opponents || [];
    const tradeoff = risk.baselineXPts != null ? sc.xiPoints - risk.baselineXPts : 0;
    return `<div class="scen-h2h"><h4>Очная дуэль H2H</h4>
      ${opponents.length ? `<p class="sub">${risk.changed
        ? `Сценарий скорректирован под соперников · xPts ${num(risk.baselineXPts)} → ${num(sc.xiPoints)}${tradeoff < -0.005 ? " · уступаем немного в ожидаемых ФО" : ""}.`
        : "Проверили варианты соперников: базовый совет остался без изменений."}</p>
        <ul>${opponents.map((row) => `<li><span><strong>${esc(row.name || row.team)}</strong>
          <small>${esc(row.team)} · ${esc(row.tournament)} · ${row.published ? "доска" : "ожидаемая доска"} № ${int(row.board)} · вариантов ${int(row.variants)}</small>
          ${row.alternatives?.length ? `<small>Проверены соседние доски: ${row.alternatives.map(esc).join(", ")}</small>` : ""}</span>
          <span class="scen-h2h-risk"><strong>${risk.changed ? `${pct(row.baselineRisk)} → ${pct(row.lossRisk)}` : pct(row.lossRisk)}</strong>
            <small>риск проиграть</small></span></li>`).join("")}</ul>
        <p class="sub">Модельная оценка. Учтены перестановки, автозамены, капитан и возможные трансферы соперника без доплаты.</p>` : ""}
      ${(risk.unavailable || []).map((row) => `<p class="sub">${esc(row.team)} · ${esc(row.tournament)}: ${esc(row.reason)}.</p>`).join("")}</div>`;
  }
  function scenarioDetail(sc) {
    const trs = (sc.transfers || []).map((t) => `<div class="callout" style="border-left-color:var(--pitch)">
        <p class="tr-line">${face(t.out?.id, "face sm out")}<span class="tr-out">${esc(t.out?.name)}</span> → ${face(t.in?.id, "face sm")}${crest(t.in?.team)}<b>${esc(t.in?.name)}</b> <span class="sub">${esc(t.type || "")} · +${num(t.gainTour)} на тур, +${num(t.gainHorizon)} за 3 тура · бюджет ${bdelta(t)} → в банке ${num(t.bankAfter)}</span></p>
        ${(t.whyIn || []).length ? `<ul style="margin:8px 0 0;padding-left:18px">${t.whyIn.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
        ${t.whyOut ? `<p class="sub" style="margin-top:6px">Почему продаём: ${esc(t.whyOut)}</p>` : ""}</div>`).join("");
    const plan = (sc.futurePlan || []).map((f) => `<p><b>N+${f.tour}:</b> ${(f.transfers || []).map((t) => `<span class="tr-out">${esc(lastName(t.out?.name))}</span> → ${esc(lastName(t.in?.name))}`).join(", ") || "без трансферов"}</p>`).join("");
    return `<div class="pitch-wrap">${pitch(sc)}<div>
        <h3 style="margin-bottom:8px">${esc(sc.title)} · ${esc(sc.formation)}</h3><p class="lede" style="margin:0 0 14px">${esc(sc.about || "")}</p>
        ${scenarioMatchRisk(sc)}
        ${trs || '<p class="sub" style="margin-bottom:14px">Трансферов в этом сценарии нет.</p>'}
        ${plan ? `<h3 style="margin:16px 0 8px">План на следующие туры</h3>${plan}` : ""}
        <h3 style="margin:18px 0 8px">Игроки: основа и скамейка</h3>
        <div class="pl-cards">${(sc.xi || []).concat(sc.bench || []).map((p) => plCard({ ...p, name: p.name + (p.captain ? " (К)" : p.vice ? " (В)" : "") + (p.new ? " · новичок" : "") })).join("")}</div>
        <p class="sub" style="margin-top:10px">Бюджет после трансферов: ${num(sc.budget?.costAfter)} из ${num(sc.budget?.limit, 0)}, в банке ${num(sc.bankAfter)}.</p>
      </div></div>`;
  }
  function insightBlock(t) {
    const L = t.insightLeague, me = t.insightMe;
    if (!L && !me) return "";
    const source = L?.by === "openclaw" ? "OpenClaw" : L?.by === "openai" ? "OpenAI API" : "Claude";
    const timing = { pre1: "за час до дедлайна", pre3: "за 3 часа", pre12: "после обновления прогнозных составов", pre24: "за сутки" };
    return `<section class="callout insight" style="margin-top:0;border-left-color:var(--pitch)"><h2 style="margin-top:0">🧠 Разбор тура${L?.tour ? ` · ${esc(L.tour)}` : ""}</h2>
      ${L ? `<p class="sub">${esc([timing[L.window], dateTime(L.builtAt) + " МСК", source].filter(Boolean).join(" · "))}</p><div class="md">${insightMarkdown(L.league)}</div>` : ""}
      ${me ? `<h3>Твой состав</h3><div class="md">${insightMarkdown(me)}</div>` : ""}</section>`;
  }
  function insightMarkdown(text) {
    // У сгенерированных текстов разрешены только абзацы, списки и жирное выделение.
    const inline = (s) => esc(s).replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>");
    const out = [];
    let list = [];
    const flush = () => {
      if (list.length) out.push(`<ul>${list.map((line) => `<li>${inline(line)}</li>`).join("")}</ul>`);
      list = [];
    };
    for (const line of String(text || "").split(/\r?\n/)) {
      const item = /^\s*(?:[-*]|\d+\.)\s+(.+)/.exec(line);
      if (item) { list.push(item[1]); continue; }
      flush();
      if (line.trim()) out.push(`<p>${inline(line.trim().replace(/^#{1,4}\s+/, ""))}</p>`);
    }
    flush();
    return out.join("");
  }
  function tabScenarios(t, state) {
    return h2hScenario(t.franchise, PROFILE?.id) + insightBlock(t) + tabScenariosModel(t, state);
  }
  function tabScenariosModel(t, state) {
    const r = t.rec;
    if (!r || !r.scenarios) return `<p class="empty">Рекомендаций пока нет — они считаются за сутки, за 3 часа и за час до дедлайна.</p>`;
    const keys = ["safe", "normal", "risky", "extreme"].filter((k) => r.scenarios[k]);
    const sel = state.sc && r.scenarios[state.sc] ? state.sc : "normal";
    const cols = keys.map((k) => {
      const s = r.scenarios[k];
      const tr = (s.transfers || []).map((x) => `<li><span class="tr-out">${esc(x.out?.name)}</span><span class="tr-in"> → ${esc(x.in?.name)}</span> <span class="sub" style="display:inline">${bdelta(x)}</span></li>`).join("");
      const risks = (s.h2h?.opponents || []).map((opponent) => opponent.lossRisk).filter(Number.isFinite);
      return `<div><h3>${esc(s.title)}</h3>
        <p class="pts">${num(s.xiPoints)} <small>xPts основы с капитаном</small></p>
        ${risks.length ? `<p class="sub"><b>${pct(Math.max(...risks))}</b> · ${risks.length > 1 ? "максимальный риск поражения в H2H" : "модельный риск поражения в H2H"}</p>` : ""}
        <p class="cap">Капитан <b>${esc(s.captain)}</b>, вице ${esc(s.vice)} · ${esc(s.formation)}</p>
        <ul>${tr || '<li class="sub">Без трансферов</li>'}</ul>
        <p class="sub">Итог: состав ${num(s.budget?.costAfter)} из ${num(s.budget?.limit, 0)}, в банке <b>${num(s.bankAfter)}</b></p>
        ${(s.flags || []).length ? `<div class="flags">${s.flags.map((f) => `<p>${esc(f)}</p>`).join("")}</div>` : ""}
        <button class="pick" data-sc="${k}" aria-pressed="${k === sel}">${k === sel ? "Показан на поле" : "Показать на поле"}</button></div>`;
    }).join("");
    return `<p class="lede">Расчёт ${esc(dateTime(r.builtAt))} МСК (${ago(r.builtAt)}). Трансферов в туре: ${r.transfersLeft ?? 3}, банк ${num(r.bank)}.</p>
      <div class="scen">${cols}</div>${scenarioDetail(r.scenarios[sel])}`;
  }
  const noteHtml = (n) => (n ? `<p>${esc(n.text)}</p>${n.pros?.length ? `<p class="up">+ ${n.pros.map(esc).join("; ")}</p>` : ""}${n.cons?.length ? `<p class="down">− ${n.cons.map(esc).join("; ")}</p>` : ""}` : "");
  function tabSquad(t) {
    const list = t.rec?.mySquadNow;
    if (!list) return `<p class="empty">Нет расчёта по текущему составу.</p>`;
    const rank = { ВР: 0, ЗЩ: 1, ПЗ: 2, НП: 3 };
    const all = list.slice().sort((a, b) => rank[a.pos] - rank[b.pos] || (b.xPts?.[0] ?? 0) - (a.xPts?.[0] ?? 0));
    const cards = all.map(plCard).join("");
    return `<p class="lede">Все 15 игроков: на поле — ожидаемые очки на этот тур; ниже — коротко про каждого: какое он место среди всех игроков своей позиции в лиге, кто на позиции сильнейший, что за и что против. Справа в карточке — очки на этот и два следующих тура.</p>
      <div class="pitch-wrap">${pitch({ xi: all, formation: "2-5-5-3", full: true }, [])}<div class="pl-cards">${cards}</div></div>`;
  }
  const plCard = (p) => `<div class="pl-card"><div class="who-cell">${posb(p.pos)}${face(p.id) || crest(p.team, "face crest-only")}<span><b>${esc(p.name)}</b><span class="sub">${crest(p.team, "crest xs")}${num(p.price)} млн · старт ${pct(p.pStart)}</span></span>
        <span class="pl-x"><b>${num(p.xPts?.[0])}</b><span class="sub">${num(p.xPts?.[1])} · ${num(p.xPts?.[2])}</span></span></div>${noteHtml(p.note)}</div>`;
  function tabIdeal(t) {
    const r = t.rec, idl = r?.ideal;
    if (!idl) return `<p class="empty">Сильнейший состав считается вместе с рекомендациями — пока его нет.</p>`;
    const n = r.scenarios?.normal || {};
    return `<div class="stat-line"><div><span>Сила вашего состава</span><b>${r.strength ? Math.round(r.strength * 100) + "%" : "—"}</b></div>
        <div><span>Ваш план на тур</span><b>${num(n.xiPoints)}</b></div><div><span>Сильнейший возможный</span><b>${num(idl.xiPoints)}</b></div>
        <div><span>Стоимость</span><b>${num(idl.cost)}</b></div></div>
      <p class="lede">Лучший состав на этот тур из всех игроков лиги — только с базовыми правилами: 15 игроков 2/5/5/3, бюджет ${num(idl.budget, 0)}, не больше 3 из клуба. Сила — ожидаемые очки нормального сценария (основа с капитаном) против этого состава.</p>
      <div class="pitch-wrap">${pitch(idl)}<div><h3 style="margin-bottom:8px">${esc(idl.formation)} · капитан ${esc(idl.captain)}, вице ${esc(idl.vice)}</h3>
        <p class="sub">Игроки отбираются только из тех, у кого в туре есть матч и кто регулярно играет (фильтр минут).</p>
        <p class="sub" style="margin-top:8px">Все игроки лиги с ожидаемыми очками — на вкладке <a href="#/t/${esc(t.slug)}/players">Игроки</a>.</p></div></div>`;
  }
  // ретро тура (tools/retro.py): основа с фактическими очками на поле
  const rPitch = (l) => pitch({ xi: (l?.xi || []).map((x) => ({ ...x, pts: x.pts ?? null })), captain: l?.captain }, []);
  const rTotal = (l) => `${l.forecast != null ? `прогноз ${num(l.forecast)} → ` : ""}факт <b>${int(l.actual)}</b>${l.unknown ? ` <span class="sub">(очки ${l.unknown} игр. неизвестны)</span>` : ""}`;
  const mdh = (s) => (window.marked ? window.marked.parse(s) : `<p>${esc(s)}</p>`);
  function tabRetro(t, st) {
    const R = t.retro || [];
    if (!R.length) return `<p class="empty">Ретро появится после первого завершённого тура с сохранённым советом тренера.</p>`;
    const r = R.find((x) => x.tour.id === st.rt) || R[0];
    const me = PROFILE && r.members?.[PROFILE.id];
    const seg = `<div class="seg mt-tabs" role="tablist">${R.map((x) => `<button data-rt="${esc(x.tour.id)}" aria-pressed="${x === r}">${esc(x.tour.name)}</button>`).join("")}</div>`;
    const trs = (list, f) => (list?.length ? `<p class="sub">${list.map(f).join(", ")}</p>` : "");
    const mine = me ? `<section><h2>Совет тренера и твой выбор</h2><div class="split">
        <div><h3>1. Что предлагал тренер</h3>${me.advice ? `<p>${rTotal(me.advice)} · капитан ${esc(me.advice.captain || "—")}</p>
          ${trs(me.advice.transfers, (x) => `<span class="tr-out">${esc(lastName(x.out))}</span> → ${esc(lastName(x.in))}`)}${rPitch(me.advice)}` : '<p class="sub">Совета на этот тур не было.</p>'}</div>
        <div><h3>2. Что выбрал ты</h3><p>${rTotal(me.chosen)} · капитан ${esc(me.chosen.captain || "—")}${me.points != null && me.points !== me.chosen.actual ? ` · в зачёте ${int(me.points)}` : ""}</p>
          ${trs(me.transfers ? me.transfers.out.map((o, i) => [o, me.transfers.in[i]]) : [], ([o, i]) => `<span class="tr-out">${esc(lastName(o))}</span> → ${esc(lastName(i || ""))}`)}${rPitch(me.chosen)}</div></div>
        <div class="callout"><h3 style="margin-top:0">3. Тренер: что сработало и что надо было иначе</h3>${me.comment ? `<div class="md">${mdh(me.comment)}</div>` : '<p class="sub">Комментария пока нет.</p>'}</div></section>`
      : `<p class="empty">Выбери профиль вверху, чтобы увидеть совет и свой выбор.</p>`;
    const mb = r.modelBest, rb = r.realBest, a = r.accuracy, M = t.retroModel;
    const best = `<section><h2>Сильнейший состав</h2><div class="split">
        <div><h3>4. Сильнейший по модели перед туром</h3>${mb ? `<p>${rTotal(mb)} · капитан ${esc(mb.captain)}</p>${rPitch(mb)}` : '<p class="sub">Не сохранён.</p>'}</div>
        <div><h3>5. Реально сильнейший по набранным ФО</h3>${rb ? `<p>факт <b>${int(rb.actual)}</b> · капитан ${esc(rb.captain)} · стоимость 15 игроков ${num(rb.cost)}${rb.overlap != null ? ` · совпало с моделью ${rb.overlap} из 11` : ""}</p>${rPitch(rb)}` : '<p class="sub">Нет данных об очках.</p>'}</div></div>
        <p class="sub">Те же правила: 15 игроков 2/5/5/3, бюджет 100, не больше 3 из клуба; на поле — фактические очки за тур (капитан ×2 в сумме).</p></section>`;
    const bias = a ? Object.entries(a.bias).map(([k, b]) => `<tr><td>${posb(k)}</td><td class="num">${num(b.pred)}</td><td class="num">${num(b.act, 0)}</td><td class="num">${b.pred ? Math.round((100 * b.act) / b.pred) + "%" : "—"}</td></tr>`).join("") : "";
    const miss = (l) => (l || []).map((x) => `<li>${esc(x.name)} <span class="sub">${esc(x.team || "")} · прогноз ${num(x.x)} → факт ${int(x.pts ?? 0)}</span></li>`).join("");
    const model = `<section><h2>6. Тренер против факта: точность и дообучение</h2>
        ${r.comment ? `<div class="callout"><div class="md">${mdh(r.comment)}</div></div>` : ""}
        ${a ? `<div class="stat-line"><div><span>Ошибка на игрока</span><b>${num(a.mae, 2)}</b></div><div><span>Корреляция рангов</span><b>${num(a.rho, 2)}</b></div>
          <div><span>Угадано из топ-20</span><b>${a.top20} из 20</b></div>${a.start ? `<div><span>Выход: прогноз / факт</span><b>${pct(a.start.pred)} / ${pct(a.start.act)}</b></div>` : ""}</div>
          <div class="split"><div><h3>Переоценили</h3><ul>${miss(a.over)}</ul><h3>Недооценили</h3><ul>${miss(a.under)}</ul></div>
          <div><h3>Сумма очков по амплуа</h3><table><thead><tr><th>Поз.</th><th class="num">Прогноз</th><th class="num">Факт</th><th class="num">Факт/прогноз</th></tr></thead><tbody>${bias}</tbody></table></div></div>`
          : '<p class="sub">Полного прогноза по всем игрокам на этот тур не сохранилось — точность считается с туров после 20.10.2026.</p>'}
        ${M ? `<p class="sub" style="margin-top:12px">Дообучение: накоплено туров с прогнозом — ${M.toursCount} (средняя ошибка ${num(M.mae, 2)}, корреляция ${num(M.rho, 2)}). ${Object.keys(M.factors || {}).length
          ? "Поправки модели по амплуа: " + Object.entries(M.factors).map(([k, f]) => `${k} ×${num(f, 2)}`).join(", ") + "."
          : `Поправки включатся с ${M.minTours}-го тура: модель будет умножать прогноз амплуа на накопленное «факт/прогноз» (со сжатием, не больше ±15%).`}</p>` : ""}</section>`;
    return `${seg}<p class="lede">${esc(r.tour.name)}${r.interim ? " · промежуточные очки (могут поправить в течение 72 ч)" : ""} · обновлено ${esc(dateTime(r.builtAt))} МСК</p>${mine}${best}${model}`;
  }
  const COMP = [["minutes", "Мин", "минуты на поле"], ["goals", "Голы", "голы"], ["assists", "Асс", "голевые передачи"],
    ["fantasyAssists", "Ф-асс", "фэнтези-ассисты"], ["cleanSheet", "Сух", "сухой матч"], ["conceded", "Пропущ", "пропущенные (−1 за 2)"],
    ["saves", "Сэйвы", "сэйвы"], ["recoveries", "Возвр", "возвраты владения"], ["cards", "Карт", "карточки и пенальти"]];
  // колонки таблицы игроков: [ключ, заголовок, подсказка, значение для сортировки, по умолчанию по убыванию]
  const PCOLS = [
    ["rank", "#", "место среди всех", (p) => p.rank, false], ["posRank", "# поз.", "место среди игроков позиции", (p) => p.posRank, false],
    ["name", "Игрок", "", (p) => p.name, false], ["price", "Цена", "", (p) => p.price, true],
    ["x0", "xPts", "ожидаемые очки на тур", (p) => p.x?.[0] ?? 0, true],
    ["fo", "ФО", "фэнтези-очки за сезон (sports.ru)", (p) => p.fo ?? -1, true], ["avg", "Ср.", "среднее за матч (sports.ru)", (p) => p.avg ?? -1, true],
    ["form", "Форма", "форма (sports.ru)", (p) => p.form ?? -1, true], ["sel", "Попул.", "популярность: % всех команд sports.ru", (p) => p.sel ?? -1, true],
    ["dsel", "Δ", "изменение популярности с прошлого тура, п.п. (чистые трансферы)", (p) => p.dsel ?? 0, true],
    ["opp", "Соперник", "число матчей в туре", (p) => (p.m || []).length, true],
    ["st", "Старт", "вероятность выйти в старте", (p) => p.st ?? 0, true], ["app", "Выход", "вероятность выйти на поле", (p) => p.app ?? 0, true],
    ["min", "~мин", "ожидаемые минуты", (p) => p.min ?? 0, true],
    ["xg", "xG", "ожидаемые голы за сезон (FotMob, все турниры)", (p) => p.xg ?? -1, true],
    ["xa", "xA", "ожидаемые ассисты за сезон (FotMob, все турниры)", (p) => p.xa ?? -1, true],
    ["xgxa", "xG+xA", "сумма за сезон (FotMob, все турниры)", (p) => (p.xg == null ? -1 : p.xg + p.xa), true],
    ...COMP.map(([k, l, tip]) => [`c.${k}`, l, tip, (p) => p.c?.[k] ?? 0, k !== "conceded" && k !== "cards"]),
    ["x1", "N+1", "ожидаемые очки на следующий тур", (p) => p.x?.[1] ?? 0, true], ["x2", "N+2", "через тур", (p) => p.x?.[2] ?? 0, true],
    ["own", "Топ-100", "владение в топ-100 общего зачёта", (p) => p.own ?? 0, true],
  ];
  const PAGE = 50;
  const dsel = (d) => (d == null ? "—" : Math.abs(d) < 0.05 ? '<span class="sub">0</span>' : `<span class="${d > 0 ? "up" : "down"}">${d > 0 ? "+" : "−"}${num(Math.abs(d))}</span>`);
  const pname = (p) => `<span class="who-cell">${posb(p.pos)}${face(p.id, "face sm") || crest(p.team, "face sm crest-only")}${crest(p.team, "crest xs")}<span><b>${esc(p.name)}</b></span></span>`;
  function transfersBlock(t, k = 15) {
    const T = t.transfers;
    if (!T) return `<p class="empty">Данных о трансферах к туру пока нет — они собираются при выгрузках перед дедлайном.</p>`;
    const top = new Set(T.sportsTop || []);
    const list = (rows) => `<table class="tr-top"><thead><tr><th>Игрок</th><th class="num">Цена</th><th class="num">Попул.</th><th class="num">Δ, п.п.</th></tr></thead><tbody>${rows.slice(0, k).map((p) => `<tr><td>${pname(p)}${top.has(p.id) ? ' <span class="pill ok" title="в топ-3 трансферов тура на sports.ru">топ sports.ru</span>' : ""}</td>
        <td class="num">${num(p.price)}</td><td class="num">${num(p.sel)}%</td><td class="num"><b>${dsel(p.dsel)}</b></td></tr>`).join("") || '<tr><td class="empty">Нет</td></tr>'}</tbody></table>`;
    return `<p class="lede">Как изменилась популярность (доля всех ~${int(t.summary?.squads)} команд турнира) с ${esc(T.since || "прошлого тура")} — это чистые трансферы: покупки минус продажи. Данные на ${esc(dateTime(T.at))} МСК.</p>
      <div class="split"><section style="margin-top:0"><h3 style="margin-bottom:8px">Покупают</h3><div class="table-wrap">${list(T.buys)}</div></section>
        <section style="margin-top:0"><h3 style="margin-bottom:8px">Продают</h3><div class="table-wrap">${list(T.sells)}</div></section></div>`;
  }
  function xgxBlock(t) {
    const X = t.xgx;
    if (!X || (!X.under?.length && !X.over?.length)) return "";
    const list = (rows) => `<table class="tr-top"><thead><tr><th>Игрок</th><th class="num">Цена</th><th class="num" title="голы + ассисты за сезон">Г+А</th><th class="num" title="ожидаемые голы + ожидаемые ассисты">xG+xA</th><th class="num" title="Г+А минус xG+xA">Разница</th></tr></thead><tbody>${rows.map((p) => `<tr><td>${pname(p)}</td>
        <td class="num">${num(p.price)}</td><td class="num">${int(p.ga)}</td><td class="num">${num(p.xg + p.xa)}</td><td class="num"><b class="${p.diff > 0 ? "up" : "down"}">${p.diff > 0 ? "+" : "−"}${num(Math.abs(p.diff))}</b></td></tr>`).join("") || '<tr><td class="empty">Нет</td></tr>'}</tbody></table>`;
    return `<section><h2>Реализация: голы и ассисты против xG+xA</h2>
      <p class="lede">Сезон, все турниры (FotMob), полевые игроки от ${int(X.minMinutes)} минут. Недобирают — моменты есть, а голов и передач меньше ожидаемого: часто это невезение, которое выравнивается. Перебирают — реализуют выше ожидаемого: возможен спад.</p>
      <div class="split"><section style="margin-top:0"><h3 style="margin-bottom:8px">Недобирают</h3><div class="table-wrap">${list(X.under)}</div></section>
        <section style="margin-top:0"><h3 style="margin-bottom:8px">Перебирают</h3><div class="table-wrap">${list(X.over)}</div></section></div></section>`;
  }
  function diffsBlock(t) {
    const D = t.diffs?.list, top = t.diffs?.top100;
    if (!D?.length) return "";
    return `<section><h3 style="margin-bottom:8px">Диффы против топ-100</h3>
      <p class="sub" style="margin-bottom:8px">${top ? "Почти нет в топ-100 (владение до 10%)" : "Составов топ-100 к расчёту ещё не было — владение по всем командам (до 10%)"}, но модель ждёт много очков на этот и следующий тур — шанс обойти соперников.</p>
      <div class="table-wrap"><table class="tr-top"><thead><tr><th>Игрок</th><th class="num">Цена</th>${top ? '<th class="num" title="владение в топ-100">Топ-100</th>' : ""}<th class="num" title="популярность среди всех команд">Попул.</th><th class="num" title="ожидаемые очки на тур">xPts</th><th class="num" title="xPts на этот и следующий тур">2 тура</th><th>Почему</th></tr></thead><tbody>${D.map((p) => `<tr><td>${pname(p)}</td>
        <td class="num">${num(p.price)}</td>${top ? `<td class="num">${num(p.own)}%</td>` : ""}<td class="num">${p.selectedBy == null ? "—" : num(p.selectedBy) + "%"}</td><td class="num"><b>${num(p.x)}</b></td><td class="num">${num(p.sum2)}</td><td class="sub">${esc(p.why || "")}</td></tr>`).join("")}</tbody></table></div></section>`;
  }
  function tabPlayers(t) {
    return `<section style="margin-top:0"><h2>Трансферы к туру</h2>${transfersBlock(t)}</section>${xgxBlock(t)}${diffsBlock(t)}${playersSection(t) || '<p class="empty">Таблица игроков считается вместе с рекомендациями — пока её нет.</p>'}`;
  }
  function tabSummary(t) {
    return insightBlock(t) + tabSummaryModel(t);
  }
  function tabSummaryModel(t) {
    const S = t.summary;
    if (!S) return `<p class="empty">Сводки пока нет.</p>`;
    const n = t.rec?.scenarios?.normal;
    const plan = n ? `<div class="callout" style="border-left-color:var(--pitch)">Модель советует: капитан <b>${esc(n.captain)}</b>, вице ${esc(n.vice)}; ${(n.transfers || []).length ? "трансферы " + n.transfers.map((x) => `<span class="tr-out">${esc(lastName(x.out?.name))}</span> → <b>${esc(lastName(x.in?.name))}</b>`).join(", ") : "без трансферов"} · ${num(n.xiPoints)} xPts. <a href="#/t/${esc(t.slug)}/scenarios">Сценарии</a></div>` : "";
    const mrows = (list) => (list || []).map((m) => `<tr><td class="num">${esc(fmt(m.date, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }))}</td>
        <td><span class="match-teams"><span class="team-name">${crest(m.home)}${esc(m.home)}</span><span>—</span><span class="team-name">${crest(m.away)}${esc(m.away)}</span></span>${m.moved ? ` <span class="pill warn" title="перенесённый матч">из ${esc(m.moved)}</span>` : ""}${m.score && m.status !== "CLOSED" ? ' <span class="pill bad">идёт</span>' : ""}</td>
        <td class="num score">${m.score ? `<b>${int(m.score[0])} : ${int(m.score[1])}</b>${m.xf == null ? "" : `<span class="sub">xG ${num(m.xf)} : ${num(m.xa)}</span>`}` : m.xf == null ? "—" : `${num(m.xf)} : ${num(m.xa)}`}</td></tr>`).join("");
    const ms = mrows(S.matches);
    const best = ["ВР", "ЗЩ", "ПЗ", "НП"].filter((k) => S.bestByPos?.[k]).map((k) => { const p = { ...S.bestByPos[k], pos: k }; return `<tr><td>${pname(p)}</td><td class="num"><b>${num(p.x)}</b></td></tr>`; }).join("");
    const T = t.transfers;
    const mini = (rows) => (rows || []).slice(0, 5).map((p) => `<tr><td>${pname(p)}</td><td class="num">${dsel(p.dsel)}</td></tr>`).join("");
    const L = S.lastTop;
    return `<div class="stat-line">
        <div><span>Тур</span><b>${esc(S.tour || "—")}</b></div>
        <div><span>Дедлайн, МСК</span><b>${esc(dateTime(S.deadline))}</b><span class="sub">${cd(S.deadline)}</span></div>
        <div><span>Трансферов</span><b>${int(S.transfers)}</b></div><div><span>Из одного клуба</span><b>до ${int(S.maxClub)}</b></div>
        <div><span>Матчей</span><b>${(S.matches || []).length}</b></div><div><span>Команд в турнире</span><b>${int(S.squads)}</b></div>
        <div><span>${esc(S.nextTour || "Следующий тур")}</span><b>${esc(dateTime(S.nextDeadline))}</b></div></div>
      ${plan}
      ${S.double?.length || S.blank?.length || S.pending?.length ? `<div class="callout">${S.double?.length ? `Спарка (2 матча): <b>${S.double.map(esc).join(", ")}</b>. ` : ""}${S.blank?.length ? `Не играют: <b>${S.blank.map(esc).join(", ")}</b>. ` : ""}${S.pending?.length ? `Перенесены без даты: ${S.pending.map(esc).join("; ")}.` : ""}</div>` : ""}
      <div class="split">
        <section style="margin-top:0"><h2>Матчи</h2>
          <div class="seg mt-tabs" role="tablist">${S.live?.matches?.length ? `<button data-mt="live" aria-pressed="${S.live.inProgress}">${esc(S.live.tour)}${S.live.inProgress ? " · идёт" : " · прошлый"}</button>` : ""}<button data-mt="next" aria-pressed="${!S.live?.inProgress}">${esc(S.tour || "")} · ${S.live?.inProgress ? "следующий" : "текущий"}</button></div>
          <p class="sub" style="margin-bottom:8px">Справа — счёт, если матч сыгран; под ним — прогноз модели до матча (ожидаемые голы хозяев и гостей).</p>
          <div class="table-wrap" data-mtp="next"${S.live?.inProgress ? " hidden" : ""}><table><tbody>${ms || '<tr><td class="empty">Матчей нет</td></tr>'}</tbody></table></div>
          ${S.live?.matches?.length ? `<div class="table-wrap" data-mtp="live"${S.live.inProgress ? "" : " hidden"}><table><tbody>${mrows(S.live.matches)}</tbody></table></div>` : ""}</section>
        <section style="margin-top:0"><h2>Лучшие по позициям</h2><p class="sub" style="margin-bottom:8px">Максимум ожидаемых очков на тур. <a href="#/t/${esc(t.slug)}/players">Все игроки</a></p>
          <div class="table-wrap"><table><tbody>${best}</tbody></table></div>
          ${T ? `<h2 style="margin-top:24px">Трансферы к туру</h2><p class="sub" style="margin-bottom:8px">Изменение популярности с ${esc(T.since || "прошлого тура")}, п.п.</p>
          <div class="split" style="gap:12px"><div class="table-wrap"><table><tbody>${mini(T.buys)}</tbody></table></div><div class="table-wrap"><table><tbody>${mini(T.sells)}</tbody></table></div></div>` : ""}
        </section></div>
      ${L ? `<section><h2>Топ-100 в прошлом туре · ${esc(L.name)}</h2>
        <div class="stat-line"><div><span>Среднее</span><b>${num(L.mean)}</b></div><div><span>Медиана</span><b>${num(L.median)}</b></div>
          <div><span>Лучший</span><b>${int(L.max)}</b></div><div><span>Команд</span><b>${int(L.squads)}</b></div>
          ${t.squad?.byTour?.[L.name] != null ? `<div><span>Мои очки</span><b class="${t.squad.byTour[L.name] >= (L.mean || 0) ? "up" : "down"}">${int(t.squad.byTour[L.name])}</b></div>` : ""}</div>
        <div class="split"><section style="margin-top:0"><h3 style="margin-bottom:10px">Капитаны</h3>${bars(L.captains || [], "pct", "c")}
            ${(L.bought || []).length ? `<h3 style="margin:22px 0 10px">Покупали чаще всего</h3>${bars(L.bought, "pct")}` : ""}</section>
          <section style="margin-top:0"><h3 style="margin-bottom:10px">Владение</h3>${bars(L.own || [], "pct")}</section></div>
        <p class="sub" style="margin-top:10px"><a href="#/t/${esc(t.slug)}/top">Подробнее о топ-100</a></p></section>` : ""}`;
  }
  function playersSection(t) {
    const P = t.players;
    if (!P?.list?.length) return "";
    return `<section><h2>Все игроки по ожидаемым очкам${P.tour ? " · " + esc(P.tour) : ""}</h2>
      <p class="lede">Все игроки лиги. «#» — место среди всех по xPts, «# поз.» — среди игроков своей позиции. Нажмите на заголовок колонки, чтобы отсортировать (повторно — в обратную сторону). Очки — сумма составляющих; в спарке — за оба матча. Старт и выход — вероятности на первый матч тура.</p>
      <div class="pl-filters">
        <div class="seg pos-filter" role="group" aria-label="Позиции"><button data-pos="" aria-pressed="false">Все</button>${["ВР", "ЗЩ", "ПЗ", "НП"].map((k) => `<button data-pos="${k}" aria-pressed="false">${posb(k)}</button>`).join("")}</div>
        <details class="club-dd"><summary>Клубы: <b id="club-label">все</b></summary><div class="club-list">
          <button type="button" class="link" data-clubs="none">Сбросить</button>
          ${[...new Set(P.list.map((p) => p.team))].sort((a, b) => a.localeCompare(b, "ru")).map((c) => `<label><input type="checkbox" value="${esc(c)}">${crest(c, "crest xs")}${esc(c)}</label>`).join("")}</div></details>
        <label class="rng">Цена <input type="number" step="0.5" min="0" data-f="priceMin" placeholder="от"> – <input type="number" step="0.5" min="0" data-f="priceMax" placeholder="до"></label>
        <label class="rng">Популярность, % <input type="number" step="1" min="0" max="100" data-f="selMin" placeholder="от"> – <input type="number" step="1" min="0" max="100" data-f="selMax" placeholder="до"></label>
        <button type="button" class="link" id="pl-reset">Сбросить фильтры</button>
      </div>
      <div class="table-wrap"><table class="plt"><thead><tr>${PCOLS.map(([k, l, tip], i) => `<th class="${i === 2 || k === "opp" ? "" : "num"}" data-col="${k}"${tip ? ` title="${esc(tip)}"` : ""}><button class="sort" data-sort="${k}">${l}<i></i></button></th>`).join("")}</tr></thead>
        <tbody id="plt-body"></tbody></table></div><div class="pager" id="plt-pager"></div></section>`;
  }
  function fillPlayers(t, st) {
    const body = document.getElementById("plt-body");
    if (!body) return;
    const sel = st.pos || new Set();
    document.querySelectorAll(".pos-filter [data-pos]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.pos ? sel.has(b.dataset.pos) : !sel.size)));
    const sort = st.sort || { k: "x0", desc: true };
    const col = PCOLS.find((c) => c[0] === sort.k) || PCOLS[4];
    document.querySelectorAll(".plt th[data-col]").forEach((th) => th.setAttribute("aria-sort", th.dataset.col === col[0] ? (sort.desc ? "descending" : "ascending") : "none"));
    const val = col[3], dir = sort.desc ? -1 : 1;
    const f = st.f || {}, clubs = st.clubs || new Set();
    const inR = (v, lo, hi) => (lo == null || (v ?? -1) >= lo) && (hi == null || (v ?? Infinity) <= hi);
    const lbl = document.getElementById("club-label");
    if (lbl) lbl.textContent = !clubs.size ? "все" : clubs.size === 1 ? [...clubs][0] : `${clubs.size} выбрано`;
    const list = t.players.list.filter((p) => (!sel.size || sel.has(p.pos)) && (!clubs.size || clubs.has(p.team))
        && inR(p.price, f.priceMin, f.priceMax) && inR(p.sel, f.selMin, f.selMax)).slice()
      .sort((a, b) => { const x = val(a), y = val(b); return (typeof x === "string" ? x.localeCompare(y, "ru") : x - y) * dir || a.rank - b.rank; });
    const pages = Math.max(1, Math.ceil(list.length / PAGE));
    st.page = Math.min(Math.max(st.page || 1, 1), pages);
    const rows = list.slice((st.page - 1) * PAGE, st.page * PAGE);
    body.innerHTML = rows.map((p) => {
      const opp = (p.m || []).map((m) => `${crest(m.opp, "crest xs") || esc(m.opp) + " "}${m.h ? "д" : "г"}`).join(" ") + ((p.m || []).length > 1 ? ' <span class="pill">×2</span>' : "") || '<span class="sub">нет матча</span>';
      const flag = p.status === "INJURY" ? ' <span class="pill warn" title="травма">травма</span>' : p.status ? ' <span class="pill warn">не играет</span>' : "";
      return `<tr class="${p.mine ? "mine" : ""}${p.ok ? "" : " dim"}"><td class="num">${p.rank}</td><td class="num">${posb(p.pos)} ${p.posRank}</td>
        <td><div class="who-cell">${face(p.id, "face sm") || crest(p.team, "face sm crest-only")}${crest(p.team, "crest xs")}<span><b>${esc(p.name)}</b>${p.mine ? ' <span class="pill ok">мой</span>' : ""}${flag}</span></div></td>
        <td class="num">${num(p.price)}</td><td class="num"><b>${num(p.x?.[0])}</b>${p.sd != null ? `<span class="sub">± ${num(p.sd)}</span>` : ""}</td>
        <td class="num">${int(p.fo)}</td><td class="num">${num(p.avg)}</td><td class="num">${int(p.form)}</td><td class="num">${p.sel == null ? "—" : num(p.sel) + "%"}</td><td class="num">${dsel(p.dsel)}</td>
        <td class="opp">${opp}</td><td class="num">${pct(p.st)}</td><td class="num">${pct(p.app)}</td><td class="num">${int(p.min)}</td>
        <td class="num">${p.xg == null ? "—" : num(p.xg)}</td><td class="num">${p.xa == null ? "—" : num(p.xa)}</td><td class="num">${p.xg == null ? "—" : `<b>${num(p.xg + p.xa)}</b>`}</td>
        ${COMP.map(([k]) => `<td class="num c-cell">${p.c?.[k] ? num(p.c[k]) : '<span class="sub">·</span>'}</td>`).join("")}
        <td class="num">${num(p.x?.[1])}</td><td class="num">${num(p.x?.[2])}</td><td class="num">${num(p.own)}%</td></tr>`;
    }).join("") || `<tr><td colspan="${PCOLS.length}" class="empty">Нет игроков.</td></tr>`;
    const pager = document.getElementById("plt-pager");
    const nums = [...new Set([1, st.page - 2, st.page - 1, st.page, st.page + 1, st.page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
    pager.innerHTML = pages < 2 ? `<span class="sub">${list.length} игроков</span>` :
      `<button data-page="${st.page - 1}" ${st.page === 1 ? "disabled" : ""} aria-label="Предыдущая страница">‹</button>`
      + nums.map((n, i) => (i && n - nums[i - 1] > 1 ? '<span class="gap">…</span>' : "") + `<button data-page="${n}"${n === st.page ? ' aria-current="page"' : ""}>${n}</button>`).join("")
      + `<button data-page="${st.page + 1}" ${st.page === pages ? "disabled" : ""} aria-label="Следующая страница">›</button>`
      + `<span class="sub">${(st.page - 1) * PAGE + 1}–${Math.min(st.page * PAGE, list.length)} из ${list.length}</span>`;
  }
  function tabFixtures(t, state) {
    const fx = t.fixtures;
    if (!fx || !fx.teams?.length) return `<p class="empty">Календарь сложности ещё не посчитан.</p>`;
    const mode = state.fx || "attack";
    const key = mode === "attack" ? "da" : "dd";
    const sum = (r) => r.tours.reduce((s, tr) => s + tr.m.reduce((a, m) => a + (m[key] || 3), 0) + (tr.m.length ? 0 : 6), 0);
    const teams = fx.teams.slice().sort((a, b) => sum(a) - sum(b));
    const head = (fx.tours || []).map((x) => `<th>${esc(x.name)}<span class="sub">${esc(fmt(x.deadline, { day: "numeric", month: "short" }))}</span></th>`).join("");
    const rows = teams.map((r) => `<tr><td><b class="team-name">${crest(r.team)}${esc(r.team)}</b><span class="sub">${mode === "attack" ? `xG ${num(r.horizon?.xgFor)}` : `сухих ≈ ${num(r.horizon?.csExpected)}`}</span></td>
      ${r.tours.map((tr) => `<td class="cell">${tr.m.length ? tr.m.map((m) => `<span class="c lvl${m[key] || 0}" title="${esc(`${m.opp} (${m.home ? "дома" : "в гостях"}) · голы ${num(m.xf, 2)}:${num(m.xa, 2)} · сухой ${pct(m.cs)} · ${m.src === "odds" ? "по коэффициентам" : "по модели"}`)}">${crest(m.opp, "crest xs")}${esc(m.opp)} ${m.home ? "(д)" : "(г)"}<small>${mode === "attack" ? `xG ${num(m.xf)}` : `сухой ${pct(m.cs)}`}</small></span>`).join("") : `<span class="c lvl0">нет матча</span>`}</td>`).join("")}</tr>`).join("");
    return `<div class="seg" role="group" aria-label="Режим"><button data-fx="attack" aria-pressed="${mode === "attack"}">Для атаки</button><button data-fx="defence" aria-pressed="${mode !== "attack"}">Для обороны</button></div>
      <p class="lede">Сложность соперника от 1 (зелёный, легко) до 5 (красный, тяжело) на 5 туров вперёд; сверху — команды с самым удобным отрезком. Ближайший тур — по коэффициентам букмекеров, дальше — по модели рейтингов.</p>
      <div class="table-wrap"><table class="fdr"><thead><tr><th>Команда</th>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
  }
  // «Имя (Клуб, ПЗ, 11.5)» → фото, иконка клуба, имя, позиция, цена; клуб без игрока — иконка и название
  const who = (x) => {
    const m = String(x.player || "").match(/^(.*) \(([^,]+), ([^,]+), ([^)]+)\)$/);
    if (!m) return `${crest(x.player, "face sm crest-only")}<span>${esc(x.player)}</span>`;
    return `${posb(m[3])}${face(x.id, "face sm") || crest(m[2], "face sm crest-only")}${crest(m[2], "crest xs")}<span class="nm">${esc(m[1])}</span><span class="pr">${esc(m[4])}</span>`;
  };
  const bars = (list, f, cls = "") => `<div class="bars">${list.map((x) => `<div class="bar"><span class="who-cell">${who(x)}</span><span class="fill"><i class="${cls}" style="width:${Math.min(100, x[f] || 0)}%"></i></span><span class="num">${num(x[f], 0)}%</span></div>`).join("")}</div>`;
  function tabTop(t) {
    const tp = t.top;
    if (!tp || !tp.last) return `<p class="empty">Данных топ-100 пока нет.</p>`;
    const l = tp.last;
    const showMine = t.mainProfile; // сравнение «мои очки» в сводке топа считается только для основного профиля
    const forms = Object.entries(l.formations || {}).slice(0, 5).map(([k, v]) => ({ player: k, pct: v }));
    const tripled = Object.entries(l.clubs?.tripledClubs || {}).slice(0, 6).map(([k, v]) => ({ player: k, pct: (v / (l.squadsWithData || tp.topN || 100)) * 100 }));
    const hist = (tp.tours || []).map((x) => `<tr><td>${esc(x.name)}</td><td class="num">${num(x.tourScore?.mean)}</td><td class="num">${num(x.tourScore?.max, 0)}</td><td class="num">${!showMine || x.mySquad == null ? "—" : `<b class="${x.mySquad >= (x.tourScore?.mean || 0) ? "up" : "down"}">${int(x.mySquad)}</b>`}</td></tr>`).join("");
    const missing = showMine ? l.mySquad?.topTemplateMissing || [] : [];
    return `<p class="lede">${esc(l.name)}: ${int(l.squadsWithData)} команд из топ-${int(tp.topN)} общего зачёта. Обновлено ${esc(dateTime(tp.generatedAt))} МСК.</p>
      <div class="stat-line"><div><span>Среднее в топе</span><b>${num(l.tourScore?.mean)}</b></div><div><span>Медиана</span><b>${num(l.tourScore?.median)}</b></div>
        <div><span>Лучший</span><b>${int(l.tourScore?.max)}</b></div>${showMine ? `<div><span>Мои очки</span><b class="${(l.mySquad?.score ?? 0) >= (l.tourScore?.mean ?? 0) ? "up" : "down"}">${int(l.mySquad?.score)}</b></div>` : ""}
        <div><span>Трансферов в среднем</span><b>${num(l.transfers?.perSquadMean)}</b></div></div>
      ${missing.length ? `<div class="callout">Популярные в топе, но нет у меня: ${missing.map(esc).join(", ")}.</div>` : ""}
      <div class="split"><section style="margin-top:0"><h2>Владение</h2>${bars((l.ownership || []).slice(0, 15), "pct")}</section>
        <section style="margin-top:0"><h2>Капитаны</h2>${bars((l.captains || []).slice(0, 8), "pct", "c")}
          <h2 style="margin-top:28px">Покупали чаще всего</h2>${bars((l.transfers?.mostBought || []).slice(0, 8), "pct")}</section></div>
      <div class="split"><section><h2>Схемы</h2>${bars(forms, "pct")}</section><section><h2>Три игрока одного клуба</h2>${bars(tripled, "pct")}</section></div>
      <section><h2>По турам</h2><div class="table-wrap"><table><thead><tr><th>Тур</th><th class="num">Среднее топ-100</th><th class="num">Максимум</th><th class="num">${showMine ? "Мои очки" : ""}</th></tr></thead><tbody>${hist}</tbody></table></div></section>`;
  }
  function tabInjuries(t) {
    const inj = t.injuries;
    if (!inj || !inj.teams?.length) return `<p class="empty">Выбывших нет или данные ещё не собраны.</p>`;
    const RU = { injury: "травма", suspension: "дисквалификация", red_card: "дисквалификация" };
    return `<p class="lede">Травмы и дисквалификации по данным FotMob, обновлено ${esc(dateTime(inj.fetchedAt))} МСК (${ago(inj.fetchedAt)}). Жёлтым — дисквалификации.</p>
      <div class="inj">${inj.teams.map((tm) => `<div><h3>${crest(tm.team)}${esc(tm.team)}</h3><ul>${tm.players.map((p) => `<li><span class="dot${p.type !== "injury" ? " s" : ""}"></span><span>${esc(p.name)}<span class="sub">${esc(p.reason || RU[p.type] || p.type || "")}${p.expectedReturn ? " · вернётся: " + esc(p.expectedReturn) : ""}</span></span></li>`).join("")}</ul></div>`).join("")}</div>`;
  }
  function tabReport(t) {
    if (!t.report) return `<p class="empty">Отчёта пока нет.</p>`;
    const html = window.marked ? window.marked.parse(t.report) : `<pre style="white-space:pre-wrap">${esc(t.report)}</pre>`;
    return `<article class="report">${html}</article>`;
  }
  const state = {};
  async function tournamentPage(route) {
    const sh = await get(`t/${route.slug}`);
    let pers = null;
    if (PROFILE?.tournaments[route.slug]) {
      try { pers = await get(`p/${PROFILE.id}/${route.slug}`); } catch (e) { pers = null; }
    }
    const t = { ...sh, ...(pers || {}), photos: { ...(sh.photos || {}), ...(pers?.photos || {}) }, mainProfile: !!PROFILE?.main, hasSquad: !!pers };
    CUR = t;
    const st = (state[route.slug] = state[route.slug] || {});
    const s = t.squad || {};
    const personalTab = ["scenarios", "squad", "ideal", "report"].includes(route.tab);
    const body = personalTab && !t.hasSquad ? `<p class="empty">У профиля «${esc(PROFILE?.name || "")}» нет команды в этом турнире.</p>` : { summary: tabSummary, players: tabPlayers, scenarios: tabScenarios, squad: tabSquad, ideal: tabIdeal, fixtures: tabFixtures, retro: tabRetro, top: tabTop, injuries: tabInjuries, report: tabReport }[route.tab](t, st);
    app.innerHTML = `<div class="t-head"><h1>${esc(t.name)}</h1><div class="t-facts">
        <div><span>Место</span><b>${int(s.place)} ${placeDiff(s.placeDiff)}</b></div><div><span>Очки</span><b>${int(s.score)}</b></div>
        <div><span>${esc(t.nextTour?.name || "Тур")}</span><b>${t.nextTour?.deadline ? cd(t.nextTour.deadline) : "—"}</b></div></div></div>
      <nav class="tabs" aria-label="Разделы турнира">${TABS.map(([k, l]) => `<a href="#/t/${route.slug}/${k}"${k === route.tab ? ' aria-current="page"' : ""}>${l}</a>`).join("")}</nav>
      <div id="tab">${body}</div>`;
    app.querySelectorAll("[data-sc]").forEach((b) => b.addEventListener("click", () => { st.sc = b.dataset.sc; tournamentPage(route); }));
    app.querySelectorAll("[data-rt]").forEach((b) => b.addEventListener("click", () => { st.rt = b.dataset.rt; tournamentPage(route); }));
    app.querySelectorAll("[data-fx]").forEach((b) => b.addEventListener("click", () => { st.fx = b.dataset.fx; tournamentPage(route); }));
    app.querySelectorAll("[data-mt]").forEach((b) => b.addEventListener("click", () => {
      app.querySelectorAll("[data-mt]").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      app.querySelectorAll("[data-mtp]").forEach((x) => { x.hidden = x.dataset.mtp !== b.dataset.mt; });
    }));
    if (route.tab === "players" && t.players?.list?.length) {
      st.pos = st.pos || new Set();
      fillPlayers(t, st);
      app.querySelectorAll(".pos-filter [data-pos]").forEach((b) => b.addEventListener("click", () => {
        const k = b.dataset.pos;
        if (!k) st.pos.clear(); else if (st.pos.has(k)) st.pos.delete(k); else st.pos.add(k);
        st.page = 1; fillPlayers(t, st);
      }));
      app.querySelectorAll(".plt [data-sort]").forEach((b) => b.addEventListener("click", () => {
        const c = PCOLS.find((x) => x[0] === b.dataset.sort);
        st.sort = st.sort?.k === c[0] ? { k: c[0], desc: !st.sort.desc } : { k: c[0], desc: c[4] };
        st.page = 1; fillPlayers(t, st);
      }));
      st.clubs = st.clubs || new Set(); st.f = st.f || {};
      const dd = app.querySelector(".club-dd");
      dd.querySelectorAll("input").forEach((i) => { i.checked = st.clubs.has(i.value); });
      dd.addEventListener("change", (e) => {
        if (e.target.checked) st.clubs.add(e.target.value); else st.clubs.delete(e.target.value);
        st.page = 1; fillPlayers(t, st);
      });
      dd.querySelector("[data-clubs]").addEventListener("click", () => {
        st.clubs.clear(); dd.querySelectorAll("input").forEach((i) => { i.checked = false; }); st.page = 1; fillPlayers(t, st);
      });
      app.querySelectorAll("[data-f]").forEach((i) => {
        if (st.f[i.dataset.f] != null) i.value = st.f[i.dataset.f];
        i.addEventListener("input", () => {
          const v = i.value.trim() === "" ? null : Number(i.value.replace(",", "."));
          st.f[i.dataset.f] = Number.isFinite(v) ? v : null; st.page = 1; fillPlayers(t, st);
        });
      });
      document.getElementById("pl-reset").addEventListener("click", () => {
        st.pos.clear(); st.clubs.clear(); st.f = {}; st.page = 1;
        dd.querySelectorAll("input").forEach((i) => { i.checked = false; });
        app.querySelectorAll("[data-f]").forEach((i) => { i.value = ""; });
        fillPlayers(t, st);
      });
      document.getElementById("plt-pager").addEventListener("click", (e) => {
        const b = e.target.closest("[data-page]"); if (!b || b.disabled) return;
        st.page = +b.dataset.page; fillPlayers(t, st);
        document.querySelector(".plt").closest("section").scrollIntoView({ block: "start" });
      });
    }
  }

  // ---------- данные ----------
  function dataPage(ov) {
    const groups = [...new Set(ov.sources.map((s) => s.group))];
    const src = groups.map((g) => `<tr><th colspan="3" style="position:static;color:var(--ink);font-weight:600">${esc(g)}</th></tr>` + ov.sources.filter((s) => s.group === g).map((s) => {
      const stale = !s.at || Date.now() - new Date(s.at) > 48 * 36e5;
      const cls = !s.ok ? "" : stale ? "stale" : "ok";
      return `<tr><td><span class="dot ${cls}"></span> ${esc(s.name)}${s.note ? `<span class="sub">${esc(s.note)}</span>` : ""}</td><td class="num">${esc(ago(s.at))}</td><td class="num">${esc(s.at ? dateTime(s.at) : "—")}</td></tr>`;
    }).join("")).join("");
    const short = Object.fromEntries(ov.tournaments.map((t) => [t.slug, t.short]));
    const evs = ov.schedule.events.map((e) => {
      const past = new Date(e.at) < Date.now();
      const status = e.kind === "deadline" ? (past ? "закрыт" : cd(e.at)) : e.done ? '<span class="pill ok">выполнено</span>' : past ? '<span class="pill">не запускалось</span>' : '<span class="pill warn">запланировано</span>';
      return `<div class="ev${past ? " past" : ""}"><span>${esc(dateTime(e.at))}</span><span class="k">${esc(short[e.t] || e.t)}</span><span class="t">${esc(e.label)} · ${esc(e.tour)}</span><span>${status}</span></div>`;
    }).join("");
    app.innerHTML = `<div class="t-head"><h1>Данные</h1><div class="t-facts"><div><span>Последние данные</span><b>${esc(ago(ov.builtAt))}</b></div><div><span>Календарь sports.ru</span><b>${esc(ago(ov.schedule.calendarAt))}</b></div></div></div>
      <p class="lede">Зелёный — свежие данные, жёлтый — старше двух суток (для статистики это нормально между турами), красный — ошибка последней выгрузки.</p>
      <div class="table-wrap"><table><thead><tr><th>Источник</th><th class="num">Обновлено</th><th class="num">Когда, МСК</th></tr></thead><tbody>${src}</tbody></table></div>
      <section><h2>Расписание обновлений</h2>
        <p class="lede">Планировщик проверяет календарь каждые 15 минут: за сутки, за 3 часа и за час до дедлайна — данные sports.ru, коэффициенты, составы, травмы и пересчёт рекомендаций; через час после дедлайна — составы топ-100; утром после тура — статистика матчей; после заморозки очков — итоговые очки топ-100.</p>
        <div class="ev-list">${evs || '<p class="empty">Событий в ближайшие дни нет.</p>'}</div></section>`;
  }

  // ---------- правила и методика ----------
  async function rulesPage(route) {
    const g = await get("guide");
    const md = g[route.tab] || "";
    const html = window.marked ? window.marked.parse(md) : `<pre style="white-space:pre-wrap">${esc(md)}</pre>`;
    app.innerHTML = `<div class="t-head"><h1>Правила</h1></div>
      <nav class="tabs" aria-label="Разделы"><a href="#/rules"${route.tab === "rules" ? ' aria-current="page"' : ""}>Правила игры</a><a href="#/rules/method"${route.tab === "method" ? ' aria-current="page"' : ""}>Как считает модель</a></nav>
      <article class="report guide">${html}</article>`;
  }

  // ---------- франшиза Fantasy H2H ----------
  const h2hSummary = (r) => `${int(r.wins)}–${int(r.draws)}–${int(r.losses)}`;
  const h2hTitle = (c) => c.league === "champions-league" || !Object.hasOwn(LG_ABBR, c.league)
    ? c.title || c.country : `${c.country} · ${c.kind === "cup" ? "Кубок" : (c.division ? "Дивизион " + c.division : "Лига")}`;
  const h2hScore = (s) => s.every((x) => x != null) ? s.map(int).join(" : ") : "—";
  const h2hHomeScore = (m, score) => h2hScore(m.home ? score : [score[1], score[0]]);
  const h2hRound = (m) => [m.stage, `тур ${m.tour}`].filter(Boolean).join(" · ");
  const h2hPoints = new Intl.PluralRules("ru");
  const pointsText = (n) => `${int(n)} ${{ one: "очко", few: "очка" }[h2hPoints.select(n)] || "очков"}`;
  const h2hOutcome = (m) => m.score[0] > m.score[1] ? "win" : m.score[0] < m.score[1] ? "loss" : "draw";
  const h2hOutcomeLabels = { win: "Победа", draw: "Ничья", loss: "Поражение" };
  const h2hOutcomeMarks = { win: "В", draw: "Н", loss: "П" };
  function h2hOutcomeChip(outcome, count) {
    const label = count == null ? h2hOutcomeLabels[outcome] + (outcome === "draw" ? "" : " AREAL")
      : `${{ win: "Победы", draw: "Ничьи", loss: "Поражения" }[outcome]}: ${int(count)}`;
    return `<abbr class="h2h-form-chip h2h-outcome-mark ${outcome}" title="${label}" aria-label="${label}">
      ${h2hOutcomeMarks[outcome]}${count == null ? "" : " " + int(count)}</abbr>`;
  }
  const h2hOutcomeTally = (r) => `<span class="h2h-outcome-tally">
    ${h2hOutcomeChip("win", r.wins)}${h2hOutcomeChip("draw", r.draws)}${h2hOutcomeChip("loss", r.losses)}</span>`;
  const h2hStage = (stage) => stage ? stage[0].toLocaleUpperCase("ru") + stage.slice(1) : "";
  const h2hCupStatus = (m) => m.series?.result === "eliminated" ? (m.finished ? "Вылет из кубка" : "Матч после вылета") : "";
  const h2hMatchKey = (c, m) => JSON.stringify([c.id, m.stageId, m.tour, m.opponent.id, m.start, m.home]);
  const h2hArchiveKey = (c, m) => [c.id, m.stageId, m.tour, m.opponent.id].join(":");
  const h2hMatchTrigger = (c, m) => `type="button" aria-haspopup="dialog" data-h2h-match="${esc(h2hMatchKey(c, m))}"`;
  const h2hCrestUrl = /^https:\/\/fantasy-h2h\.ru\/files\/uploads\/image\/[\w./-]+\.(?:png|jpe?g|webp|gif|avif)$/i;

  function h2hCrest(team, logos, own = false) {
    const url = own ? "logo.png" : team.logo || logos?.[team.id];
    const logo = own || h2hCrestUrl.test(url || "");
    const initials = (team.name || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
    return `<span class="h2h-crest" aria-hidden="true">${esc(initials)}${logo ? `<img src="${esc(url)}" alt="" loading="lazy"
      referrerpolicy="no-referrer" onerror="this.remove()">` : ""}</span>`;
  }

  function h2hStatus(m) {
    if (!m.start || m.start === m.end) return { type: "scheduled", text: "Время уточняется" };
    if (Date.parse(m.start) > Date.now()) return { type: "scheduled", text: fmt(m.start, { hour: "2-digit", minute: "2-digit" }) + " МСК" };
    return m.end && Date.parse(m.end) < Date.now() ? { type: "pending", text: "Ждём результата" } : { type: "live", text: "Идёт матч" };
  }

  function h2hMatchBoards(m) {
    if (m.boards.length) return m.boards;
    const ours = new Map((m.preview?.ours || []).map((p) => [p.number, p]));
    const theirs = new Map((m.preview?.theirs || []).map((p) => [p.number, p]));
    return [...new Set([...ours.keys(), ...theirs.keys()])].sort((a, b) => a - b)
      .map((number) => ({ number, ours: ours.get(number), theirs: theirs.get(number) }));
  }

  function h2hParticipant(player, team, match, profiles) {
    if (!player?.name) return '<strong>—</strong>';
    const { name, id } = player;
    const local = team.own && (profiles.find((p) => p.id === id) || profiles.find((p) => p.name === name));
    const protocol = match.avatars?.[team.key] || {};
    const url = local?.avatar || (Object.hasOwn(protocol, name) && protocol[name]) || player.avatar || "";
    const image = /^avatars\/[\w.-]+\.(?:png|jpe?g|webp)$/i.test(url) || h2hCrestUrl.test(url)
      || /^https:\/\/photobooth\.cdn\.sports\.ru\/preset\/[\w/%.-]+(?:\?[^\s"#]*)?$/.test(url)
      || /^https:\/\/(?:pictures\.sports\.ru\/|s5o\.ru\/(?:storage\/simple|build\/images\/design\/avatars|common\/images\/blank_icons)\/)[\w./%-]+\.(?:png|jpe?g|webp)(?:\?[^\s"#]*)?$/i.test(url);
    return `<span class="h2h-participant"><span class="h2h-player-avatar" aria-hidden="true">${esc([...name][0].toUpperCase())}
      ${image ? `<img src="${esc(url)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"
        onload="this.dataset.loaded='true'" onerror="this.remove()">` : ""}</span>
      <strong>${esc(name)}</strong></span>`;
  }

  function h2hMatchBoardChart(m, boards, live, fetchedAt) {
    const scores = new Map(boards.map((board) => [board.number, m.finished
      ? [board.ours?.fo, board.theirs?.fo] : [live.get(board.number)?.ours, live.get(board.number)?.theirs]]));
    if (!m.finished) {
      for (const [number, board] of live) scores.set(number, [board.ours, board.theirs]);
    }
    const rows = Array.from({ length: 6 }, (_, index) => {
      const source = scores.get(index + 1) || [null, null];
      const pair = m.home ? source : source.slice().reverse();
      return { number: index + 1, pair, delta: h2hDelta(pair) };
    });
    const compared = rows.filter(({ delta }) => delta != null);
    if (!compared.length) return "";
    const scale = Math.max(1, ...compared.map(({ delta }) => Math.abs(delta)));
    const asOf = !m.finished && fetchedAt ? ` · ${fmt(fetchedAt, { hour: "2-digit", minute: "2-digit" })} МСК` : "";
    return `<section class="h2h-board-chart">
      <div class="h2h-match-lineup"><h3>${m.finished ? "Итог по доскам" : "Промежуточные ФО"}</h3>
        <small>Досок с ФО · ${int(compared.length)} из 6${asOf}</small></div>
      <table class="h2h-board-chart-table">
        <thead><tr><th scope="col">№</th><th scope="col">${m.home ? "AREAL" : "Соперник"}</th>
          <th scope="col">Разница ФО</th><th scope="col">${m.home ? "Соперник" : "AREAL"}</th></tr></thead>
        <tbody>${rows.map(({ number, pair, delta }) => {
          const direction = delta > 0 ? "to-home" : "to-away";
          const leader = (delta > 0) === m.home ? "AREAL" : "Соперник";
          const margin = Math.abs(delta);
          const label = delta == null ? "Нет данных для сравнения" : delta === 0 ? "Ровно" : `${leader}: +${int(margin)} ФО`;
          const mark = delta == null ? "" : delta === 0 ? '<i class="h2h-board-chart-tie"></i>'
            : `<i class="${direction} ${leader === "AREAL" ? "ours" : "theirs"}" style="--margin:${margin / scale * 50}%"></i>`;
          return `<tr><th scope="row"><span class="h2h-board-index">${int(number)}</span></th><td>${int(pair[0])}</td>
            <td><span class="h2h-board-chart-track" aria-hidden="true">${mark}</span><small>${label}</small></td>
            <td>${int(pair[1])}</td></tr>`;
        }).join("")}</tbody>
      </table></section>`;
  }

  function h2hMatchDetails(c, m, data, profiles, season) {
    const ours = { name: data.team || "AREAL FFC", key: "ours", own: true };
    const opponent = { ...m.opponent, name: m.opponent.name || "Соперник уточняется", key: "theirs" };
    const [home, away] = m.home ? [ours, opponent] : [opponent, ours];
    const strength = m.strength;
    const sideStats = (team) => strength?.[team.key];
    const heading = (t, venue) => `<div class="h2h-side">${h2hCrest(t, data.logos, t.own)}
      <small>${venue}</small><strong>${esc(t.name)}</strong></div>`;
    const teamFo = (team) => {
      const { fo, count, covered } = sideStats(team) || {};
      if (fo == null) return "—";
      const scope = covered != null && covered < count ? `${int(covered)} из ${int(count)} уч.` : `${int(count)} уч.`;
      return `<strong>${int(fo)}</strong><small>${scope}</small>`;
    };
    const teamPlace = (team) => {
      const table = sideStats(team)?.table;
      if (!table) return "—";
      const place = table.first === table.last ? `№ ${int(table.first)} из ${int(table.size)}`
        : `${int(table.first)}–${int(table.last)}-е место`;
      return `<strong>${place}</strong><small>${pointsText(table.points)}</small>`;
    };
    const comparisonRow = (label, metric) => `<div class="h2h-match-comparison-row h2h-match-grid">
      <div>${metric(home)}</div><span>${label}</span><div>${metric(away)}</div></div>`;
    const playerStats = (row) => strength?.overallDate ? `<span class="h2h-player-stats">
      <span>${int(row?.fo)} ФО</span><span>ОЗ: ${int(row?.place)}</span></span>` : "";
    const boards = h2hMatchBoards(m);
    const live = new Map((m.liveBoards || []).map((p) => [p.number, p]));
    const status = h2hStatus(m);
    const orderScore = (score) => h2hHomeScore(m, score);
    const comparable = [...live.values()].filter((p) => p.ours != null && p.theirs != null);
    const total = m.finished ? orderScore(m.fo) : comparable.length === 6
      ? orderScore(["ours", "theirs"].map((key) => comparable.reduce((sum, p) => sum + p[key], 0))) : null;
    const score = m.finished ? orderScore(m.score) : comparable.length
      ? orderScore([comparable.filter((p) => p.ours > p.theirs).length, comparable.filter((p) => p.theirs > p.ours).length])
      : "— : —";
    const lineup = m.finished ? "Итог по доскам" : live.size ? "Промежуточные ФО" : m.boards.length || m.preview?.mode === "published"
      ? "Опубликованная заявка" : boards.length ? "Прогноз по общим ФО" : "Заявка ожидается";
    const chart = h2hMatchBoardChart(m, boards, live, data.fetchedAt);
    const outcome = m.finished && h2hDelta(m.score) != null ? h2hOutcome(m) : null;
    const playerCell = (board, team, opponentTeam, side) => {
      const player = board[team.key];
      const points = m.finished ? board[team.key]?.fo : live.get(board.number)?.[team.key];
      const other = m.finished ? board[opponentTeam.key]?.fo : live.get(board.number)?.[opponentTeam.key];
      const leads = points != null && other != null && points > other;
      return `<td class="h2h-board-cell ${side}"><span class="h2h-board-player">
        <span class="h2h-board-profile">${h2hParticipant(player, team, m, profiles)}
          ${player?.id ? playerStats(sideStats(team)?.players?.[player.id]) : ""}</span>
        <b class="h2h-board-fo${leads ? " h2h-board-lead" : ""}"
          ${leads ? `aria-label="${int(points)} ФО, больше очков на доске"` : ""}>${int(points)}</b></span></td>`;
    };
    const bench = (team, side) => {
      const projected = m.preview?.mode === "projected" && m.preview[team.key]?.length
        && (team.own ? m.preview.bench : m.preview.opponentBench);
      const players = m.reserves?.[team.key]?.map((name) => ({ name })) ?? (projected ? projected.filter((p) => p.name) : null);
      return `<section class="h2h-match-bench ${side}" aria-label="Запасные · ${esc(team.name)}"><h3>Запасные</h3>
        ${players?.length ? `<ul>${players.map((p, i) => `<li>${h2hParticipant(p, team, m, profiles)}
          ${playerStats(sideStats(team)?.reserves?.[i])}</li>`).join("")}</ul>`
          : `<p>${players ? "Резерв пуст" : "Резерв уточняется"}</p>`}</section>`;
    };
    return `<p class="h2h-match-meta">${esc(h2hTitle(c))} · ${esc(h2hRound(m))}${m.start && m.start !== m.end ? " · " + dateTime(m.start) + " МСК" : ""}${h2hCupStatus(m) ? ` · <strong class="h2h-cup-status">${h2hCupStatus(m)}</strong>` : ""}</p>
      <div class="h2h-match-heading h2h-match-grid">${heading(home, "Хозяева")}
        <div class="h2h-match-score"><strong>${score}</strong>
          ${total && total !== "—" ? `<small>${total} ФО за тур</small>` : ""}
          ${outcome ? `<span class="h2h-form-chip ${outcome}">${h2hOutcomeLabels[outcome]}${outcome === "draw" ? "" : " AREAL"}</span>`
            : !m.finished ? `<small>${status.text}</small>` : ""}</div>
        ${heading(away, "Гости")}</div>
      ${chart}
      ${h2hAssessment(m, true)}
      <details class="h2h-match-comparison"><summary>К старту тура</summary>
        ${comparisonRow("ФО заявки", teamFo)}
        ${comparisonRow(c.kind === "cup" ? "Этап кубка" : "Таблица", teamPlace)}
        <p>${strength?.overallDate
          ? `ФО и места в ОЗ на ${fmt(strength.overallDate, { day: "numeric", month: "long" })}. ФО заявки включают запасных с данными.`
          : "Срез общего зачёта к старту тура недоступен."}
          ${[home, away].some((team) => {
            const table = sideStats(team)?.table;
            return table && table.first !== table.last;
          }) ? "Диапазон мест при равенстве очков." : ""}</p>
      </details>
      ${boards.length ? `<details class="h2h-match-lineups"${chart ? "" : " open"}><summary>Составы и запасные</summary>
        <div class="h2h-match-lineup"><h3>${chart ? "Игроки по доскам" : lineup}</h3></div>
        <table class="h2h-board-table"><colgroup><col><col class="h2h-board-number"><col></colgroup><thead><tr>
        <th scope="col" class="h2h-board-cell home" aria-label="Основа и ФО за тур хозяев">Основа <span>ФО тура</span></th><th scope="col">Доска</th>
        <th scope="col" class="h2h-board-cell away" aria-label="Основа и ФО за тур гостей"><span>ФО тура</span> Основа</th>
      </tr></thead><tbody>${boards.map((board) => `<tr>${playerCell(board, home, away, "home")}
        <th scope="row"><span class="h2h-board-index">${int(board.number)}</span></th>${playerCell(board, away, home, "away")}</tr>`).join("")}</tbody></table>
        <div class="h2h-match-reserves h2h-match-grid">${bench(home, "home")}${bench(away, "away")}</div></details>`
        : `<p class="h2h-match-empty h2h-match-lineup">${m.finished ? "Составы по доскам не опубликованы." : "Составы появятся после публикации Fantasy H2H."}</p>`}
      ${h2hPastMeetings(m, data, season)}`;
  }

  function bindH2hMatchDialog(competitions, data, profiles) {
    const dialog = app.querySelector("#h2h-match-dialog");
    const content = dialog.querySelector(".h2h-match-content");
    const close = dialog.querySelector(".h2h-match-close");
    const matches = new Map(Object.entries(data.history).flatMap(([season, archived]) =>
      Object.values(archived.matches).map(({ competition: c, match: m }) => [h2hMatchKey(c, m), [c, m, season]])));
    for (const c of competitions) {
      for (const m of c.matches) matches.set(h2hMatchKey(c, m), [c, m, data.season]);
    }
    let opener;
    const open = (button) => {
      const entry = matches.get(button.dataset.h2hMatch);
      if (!entry) return;
      const [c, m, season] = entry;
      opener = button;
      content.innerHTML = h2hMatchDetails(c, m, data, profiles, season);
      dialog.showModal();
      dialog.scrollTop = 0;
      close.focus({ preventScroll: true });
    };
    const dynamicResults = app.querySelector(".h2h-analytics, .h2h-hall-profile");
    app.querySelectorAll("[data-h2h-match]").forEach((button) => {
      if (dynamicResults?.contains(button)) return;
      button.addEventListener("click", () => open(button));
    });
    dynamicResults?.addEventListener("click", (e) => {
      const button = e.target.closest("[data-h2h-match]");
      if (button) open(button);
    });
    close.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target.closest('a[href^="#/areal/opponents"]')) {
        dialog.close();
        return;
      }
      const box = dialog.getBoundingClientRect();
      if (e.target === dialog && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom)) dialog.close();
    });
    dialog.addEventListener("close", () => opener?.focus({ preventScroll: true }));
  }

  function h2hScenario(context, profile) {
    if (!context?.matches?.length) return "";
    return `<section class="callout insight"><h2>Соперники по H2H</h2>${context.matches.map((m) => {
      const p = m.preview;
      const rank = p?.ours.find((row) => row.id === String(profile));
      const rival = p?.theirs.find((row) => row.number === rank?.number);
      const reserve = p?.bench.find((row) => row.id === String(profile));
      const mode = p?.mode === "published" ? "Опубликованная заявка" : "Прогноз по общим ФО";
      const hist = rival && p.opponentRosters?.[rival.id];
      const trend = p?.trends;
      return `<h3 class="h2h-person">${h2hCrest(m.opponent)}${esc(m.opponent.name || "Соперник уточняется")} · ${m.kind === "cup" ? "Кубок" : "Лига"}</h3>
        ${p ? `<p class="sub">${mode}</p>` : ""}
        <p>${rank ? `Доска ${int(rank.number)}${rival ? " · " + esc(rival.name) : " · соперник уточняется"}`
          : reserve ? `Резерв · ${int(reserve.rank)}-е место в команде по ФО` : "Пара по доске уточняется."}</p>
        ${hist?.start?.length ? `<details class="h2h-result"><summary>Последний состав соперника · тур ${int(hist.tour)}</summary>
          <p>${esc(hist.start.join(", "))}${hist.captain ? ` · Капитан ${esc(hist.captain)}` : ""}</p>
          ${hist.recentTransfers.length ? `<p class="sub">Новых футболистов в последних переходах между турами · ${hist.recentTransfers.map(int).join(" и ")}</p>` : ""}
        </details>` : ""}
        ${trend?.popular?.length ? `<p class="sub">Частые выборы у соперника за тур ${int(trend.tour)} · ${trend.popular.slice(0, 5).map((v) => esc(v.player) + " " + int(v.count) + "/" + int(trend.covered)).join(", ")}${trend.avgTransfers != null ? " · В среднем " + num(trend.avgTransfers) + " новых футболиста за тур" : ""}</p>` : ""}`;
    }).join("")}</section>`;
  }

  function h2hStanding(c, logos) {
    const s = c.standing;
    return `${s ? `<details class="h2h-card-detail"><summary>Таблица этапа</summary>
      <div class="table-wrap"><table><thead><tr><th>Место</th><th>Франшиза</th><th class="num">Очки</th></tr></thead><tbody>
      ${s.rows.map((r) => `<tr${r.id === c.teamId ? ' class="h2h-own-row"' : ""}><td>${int(r.place)}</td><td><span class="h2h-person">
        ${h2hCrest(r, logos, r.id === c.teamId)}${esc(r.name)}</span></td><td class="num">${int(r.points)}</td></tr>`).join("")}</tbody></table></div>
      ${/^https:\/\/fantasy-h2h\.ru\//.test(s.source || "") ? `<a class="h2h-source" href="${esc(s.source)}">Таблица на Fantasy H2H</a>` : ""}
      </details>` : ""}
      ${c.ranking?.length ? `<details class="h2h-card-detail"><summary>Рейтинг по общим ФО</summary>
        <div class="table-wrap"><table><thead><tr><th>Место</th><th>Игрок AREAL</th><th class="num">Общие ФО</th><th>Позиция</th></tr></thead><tbody>
          ${c.ranking.map((p) => `<tr><td>${int(p.rank)}</td><td>${esc(p.name)}</td><td class="num">${int(p.fo)}</td><td>${p.rank <= 6 ? "Топ-6" : "Резерв"}</td></tr>`).join("")}
        </tbody></table></div></details>` : ""}`;
  }

  function h2hGoal(goal) {
    const gap = goal.gap;
    const series = goal.series;
    const eliminated = series?.result === "eliminated";
    let detail = "";
    if (gap?.kind === "limit") detail = `До «${gap.name}» ${pointsText(gap.value)}. За оставшиеся матчи этапа можно набрать ${pointsText(gap.available)}.`;
    else if (gap?.value === 0) detail = `Равенство по очкам с «${gap.name}» на границе зоны.`;
    else if (gap?.kind === "lead") detail = `Запас над «${gap.name}» · ${pointsText(gap.value)}.`;
    else if (gap?.kind === "chase") detail = `До «${gap.name}» ${pointsText(gap.value)}.`;
    else if (series && (series.wins || series.draws || series.losses)) {
      detail = `Против «${series.name}» · ${series.wins}–${series.draws}–${series.losses} (В–Н–П).`;
      if (eliminated && series.decidedByTable) detail += " Соперник прошёл по итоговой таблице.";
      if (eliminated && series.remaining) {
        detail += series.total === 3 && series.remaining === 1 ? " Третий матч остаётся в расписании." : " Оставшиеся матчи сыграем по расписанию.";
      }
    }
    if (goal.fixedPlace) detail = `${int(goal.fixedPlace)}-е место уже обеспечено. ${detail}`;
    return `<span class="h2h-goal${eliminated ? " eliminated" : ""}">
      <strong>${esc(goal.label)}${eliminated && series.stage ? " · " + esc(h2hStage(series.stage)) : ""}</strong>
      ${detail ? `<small>${esc(detail)}</small>` : ""}</span>`;
  }

  function h2hLeagueLogo(c) {
    return Object.hasOwn(LG_ABBR, c.league) ? `<span class="h2h-league-logo" aria-hidden="true">
      <img src="league-logos/${c.league}.png" width="24" height="24" alt="">
      ${c.kind === "cup" ? `<svg class="h2h-league-cup" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">
        <path d="M5 3h6v4a3 3 0 0 1-6 0ZM5 4H2.5v1.5A2.5 2.5 0 0 0 5 8m6-4h2.5v1.5A2.5 2.5 0 0 1 11 8m-3 2v3m-2.5 0h5"/>
      </svg>` : ""}</span>` : "";
  }

  function h2hTournament(c, logos) {
    const s = c.standing;
    const p = c.progress;
    const next = c.matches.find((m) => !m.finished);
    const played = c.matches.filter((m) => m.finished);
    const form = played.slice(-5).map((m) => {
      const state = h2hOutcome(m);
      const caption = `${h2hOutcomeLabels[state]} · ${m.opponent.name} · ${h2hScore(m.score)}`;
      return `<span class="h2h-form-chip ${state}" title="${esc(caption)}" aria-label="${esc(caption)}">${h2hScore(m.score)}</span>`;
    }).join("");
    const top = s ? `${int(s.own.place)}<span> / ${int(s.size)}</span>` : "—";
    const status = next && h2hStatus(next);
    const stage = c.kind === "league" && new Set(c.matches.map((m) => m.stageId)).size > 1
      ? `Этап ${p.stageId} · ${h2hStage(p.stage)}` : h2hStage(p.stage);
    const position = c.kind === "cup" ? stage : s ? `${int(s.own.place)}-е место из ${int(s.size)}` : stage;
    return `<details class="h2h-card">
      <summary class="h2h-tournament-row">
        <span class="h2h-tournament-name">${h2hLeagueLogo(c)}<span><strong>${esc(h2hTitle(c))}</strong><small>${esc(position || "Место уточняется")}</small></span></span>
        ${h2hGoal(p.goal)}
        <span class="h2h-tournament-form"><small>Последние матчи</small><span>${form || "—"}</span></span>
        <span class="h2h-tournament-chevron" aria-hidden="true"></span>
      </summary>
      <div class="h2h-tournament-details">
      ${stage || c.captain ? `<p class="h2h-stage-label">${[stage, c.captain && "Капитан " + c.captain].filter(Boolean).map(esc).join(" · ")}</p>` : ""}
      <dl class="h2h-card-metrics"><div><dt>Место${c.kind === "cup" ? " на этапе" : ""}</dt><dd>${top}</dd></div>
        <div><dt>Очки${c.kind === "cup" ? " этапа" : ""}</dt><dd>${int(s?.own.points)}</dd></div>
        <div><dt>Матчей осталось</dt><dd>${int(p.remaining)}</dd></div></dl>
      ${c.matches.length ? `<progress value="${played.length}" max="${c.matches.length}" aria-label="Сыграно матчей"></progress>
        <p class="h2h-meter-label">${int(played.length)} из ${int(c.matches.length)} матчей по расписанию${p.stageRemaining < p.remaining ? ` · на этапе осталось ${int(p.stageRemaining)}` : ""}</p>` : ""}
      ${c.record.scored ? `<p class="h2h-card-fo">ФО сезона <b>${h2hScore([c.record.ownFo, c.record.oppFo])}</b> · ${num(c.record.avgFo)} за матч</p>` : ""}
      ${next ? `<button class="h2h-card-next h2h-match-trigger" ${h2hMatchTrigger(c, next)}>${h2hCrest(next.opponent, logos)}<span>
        <small>${h2hCupStatus(next) || (status.type === "scheduled" ? "Следующий матч" : status.text)} · ${fmt(next.start, { day: "numeric", month: "short" })}</small>
        <strong>${esc(next.opponent.name || "Соперник уточняется")}</strong></span><span class="h2h-open-icon" aria-hidden="true">›</span></button>` : ""}
      <div class="h2h-card-details">${h2hStanding(c, logos)}</div>
      </div>
    </details>`;
  }

  function h2hSeasonResults(results, competitions, logos) {
    if (!results.length) return '<p class="empty">Сыгранных матчей пока нет.</p>';
    const row = ({ c, m }) => {
      const score = h2hScore(m.score);
      return `<button class="h2h-season-match h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
        ${h2hCrest(m.opponent, logos)}<span><strong>${esc(m.opponent.name || "Соперник уточняется")}</strong>
          <small>${h2hDate(m.start)} · ${esc(h2hRound(m))}</small></span>
        <span class="h2h-season-match-tournament">${h2hLeagueLogo(c)}<small>${esc(h2hTitle(c))}</small></span>
        <span class="h2h-season-match-score">
          ${score === "—" ? score : `<span class="h2h-form-chip ${h2hOutcome(m)}" aria-label="${h2hOutcomeLabels[h2hOutcome(m)]} ${score}">${h2hOutcomeMarks[h2hOutcome(m)]} ${score}</span>`}
          <small>${h2hScore(m.fo)} ФО</small></span><span class="h2h-open-icon" aria-hidden="true">›</span>
      </button>`;
    };
    const archive = competitions.map((c) => {
      const matches = results.filter((result) => result.c === c);
      if (!matches.length) return "";
      return `<details class="h2h-card"><summary class="h2h-season-disclosure">
        ${h2hLeagueLogo(c)}<span><strong>${esc(h2hTitle(c))}</strong><small>Матчей · ${int(matches.length)}</small></span>
        ${h2hOutcomeTally(c.record)}<span class="h2h-tournament-chevron" aria-hidden="true"></span></summary>
        <div class="h2h-season-entries">${matches.map(row).join("")}</div></details>`;
    }).join("");
    return `<p class="lede">Счёт и ФО указаны в порядке «AREAL : соперник».</p>
      <div class="h2h-season-entries">${results.slice(0, 4).map(row).join("")}</div>
      <details class="h2h-season-archive"><summary class="h2h-season-disclosure">
        <strong>Все результаты по турнирам</strong><span class="h2h-tournament-chevron" aria-hidden="true"></span>
      </summary><div class="h2h-cards">${archive}</div></details>`;
  }

  function h2hDuelRecord(duels) {
    const record = { played: duels.length, wins: 0, draws: 0, losses: 0, ownFo: 0 };
    for (const { board, outcome } of duels) {
      record[{ win: "wins", draw: "draws", loss: "losses" }[outcome]]++;
      record.ownFo += board.ours.fo;
    }
    return record;
  }

  function h2hDuelRow(c, m, board, outcome, tournament = "") {
    const score = outcome ? `${h2hScore([board.ours.fo, board.theirs.fo])} ФО` : "Нет результата";
    return `<button class="h2h-season-duel h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
      <span><strong>${esc(board?.theirs?.name || "Игрок соперника")}</strong>
        <small>${esc(m.opponent.name || "Соперник")}${board ? ` · доска ${int(board.number)}` : ""}</small>
        <small>${h2hDate(m.start)} · ${tournament ? esc(tournament) + " · " : ""}${esc(h2hRound(m))}</small></span>
      <span class="h2h-season-match-score"><span class="h2h-form-chip ${outcome || ""}" aria-label="${outcome ? h2hOutcomeLabels[outcome] + " " : ""}${score}">
        ${outcome ? h2hOutcomeMarks[outcome] + " " : ""}${score}</span></span>
      <span class="h2h-open-icon" aria-hidden="true">›</span></button>`;
  }

  function h2hSeasonMembers(results, members, profiles) {
    const byPlayer = new Map();
    for (const { c, m } of results) {
      for (const board of m.boards) {
        const id = String(board.ours.id || "");
        if (!id || !Number.isFinite(board.ours.fo) || !Number.isFinite(board.theirs.fo)) continue;
        const tournaments = byPlayer.get(id) || new Map();
        const duels = tournaments.get(c) || [];
        duels.push({ m, board, outcome: h2hOutcome({ score: [board.ours.fo, board.theirs.fo] }) });
        tournaments.set(c, duels);
        byPlayer.set(id, tournaments);
      }
    }
    const rows = members.map((member) => {
      const tournaments = [...(byPlayer.get(String(member.id))?.entries() || [])];
      return { member, tournaments, record: h2hDuelRecord(tournaments.flatMap(([, duels]) => duels)) };
    }).sort((a, b) => b.record.wins - a.record.wins || a.member.name.localeCompare(b.member.name, "ru"));
    if (!rows.length) return '<p class="empty">Данные об участниках пока недоступны.</p>';
    return `<p class="lede">Дуэль — сравнение ФО двух игроков на одной доске. Считаются завершённые дуэли с ФО обоих игроков. Лига и кубок учитываются отдельно.</p>
      <div class="h2h-cards">${rows.map(({ member, tournaments, record }) => {
        const who = profiles.find((p) => String(p.id) === String(member.id)) || member;
        const identity = `<span class="h2h-season-member-name">${ava(who)}<span><strong>${esc(member.name)}</strong>
          <small>Дуэлей · ${int(record.played)}</small></span></span>`;
        if (!record.played) return `<div class="h2h-card h2h-season-member">${identity}</div>`;
        const avg = num(record.ownFo / record.played);
        return `<details class="h2h-card"><summary class="h2h-season-member h2h-season-disclosure">${identity}
          <span class="h2h-season-member-balance">${h2hBalanceBar(record)}${h2hOutcomeTally(record)}</span>
          <span class="h2h-duel-average"><strong>${avg}</strong><small>ФО за дуэль</small></span>
          <span class="h2h-tournament-chevron" aria-hidden="true"></span></summary>
          <div class="h2h-member-tournaments"><p class="h2h-member-total">Всего ФО · ${int(record.ownFo)}. Счёт дуэли указан в порядке «игрок AREAL : соперник».</p>
            ${tournaments.map(([c, duels]) => {
            const r = h2hDuelRecord(duels);
            return `<details class="h2h-card"><summary class="h2h-season-disclosure">
              ${h2hLeagueLogo(c)}<span><strong>${esc(h2hTitle(c))}</strong>
                <small>Дуэлей · ${int(r.played)} · ${int(r.ownFo)} ФО · ${num(r.ownFo / r.played)} в среднем</small></span>
              ${h2hOutcomeTally(r)}<span class="h2h-tournament-chevron" aria-hidden="true"></span></summary>
              <div class="h2h-season-entries">${duels.map(({ m, board, outcome }) => h2hDuelRow(c, m, board, outcome)).join("")}</div></details>`;
          }).join("")}</div></details>`;
      }).join("")}</div>`;
  }

  function h2hBalanceBar({ wins, draws, losses }) {
    const outcomes = [["win", wins], ["draw", draws], ["loss", losses]];
    return `<span class="h2h-season-bar" aria-hidden="true">${outcomes.filter(([, count]) => count > 0).map(([state, count]) =>
      `<span class="${state}" style="flex-grow:${Number(count)}"></span>`).join("")}</span>`;
  }

  function h2hResultsBalance(record) {
    const outcomes = [["win", "Победы", record.wins], ["draw", "Ничьи", record.draws], ["loss", "Поражения", record.losses]];
    return `<div class="h2h-season-results"><strong>Сыграно матчей · ${int(record.played)}</strong>
      ${h2hBalanceBar(record)}
      <dl class="h2h-season-legend">${outcomes.map(([state, label, count]) =>
        `<div class="${state}"><dt>${label}</dt><dd>${int(count)}</dd></div>`).join("")}</dl>
    </div>`;
  }

  function h2hSeason(data, selected, competitions, profiles) {
    const overall = selected === "all" ? data.record : competitions.reduce((acc, c) => {
      for (const k of ["played", "wins", "draws", "losses", "ownFo", "oppFo", "scored"]) acc[k] += c.record[k];
      return acc;
    }, { played: 0, wins: 0, draws: 0, losses: 0, ownFo: 0, oppFo: 0, scored: 0 });
    const results = competitions.flatMap((c) => c.matches.filter((m) => m.finished).map((m) => ({ c, m })))
      .sort((a, b) => (Date.parse(b.m.start) || 0) - (Date.parse(a.m.start) || 0));
    return `<div class="h2h-season-summary">
      ${h2hResultsBalance(overall)}
      <dl class="h2h-season-points">
        <div><dt>Разница ФО</dt><dd>${overall.scored ? (overall.ownFo >= overall.oppFo ? "+" : "") + int(overall.ownFo - overall.oppFo) : "—"}</dd></div>
        <div><dt>ФО за матч</dt><dd>${num(overall.scored ? overall.ownFo / overall.scored : null)}</dd></div>
      </dl></div>
      <section><h2>Турниры</h2><div class="h2h-cards">${competitions.map((c) => h2hTournament(c, data.logos)).join("")}</div></section>
      <section id="h2h-season-members"><h2>Участники</h2>${h2hSeasonMembers(results, data.members, profiles)}</section>
      <section id="h2h-season-results"><h2>Результаты по турам</h2>${h2hSeasonResults(results, competitions, data.logos)}</section>`;
  }

  const h2hAssessmentLabels = { favorite: "Соперник — фаворит", underdog: "AREAL — фаворит", even: "Равный матч" };
  function h2hAssessment(m, detailed = false) {
    const saved = m.preMatchAssessment;
    const liveOrFinished = m.finished || (m.start && Date.parse(m.start) <= Date.now());
    const a = liveOrFinished && saved ? saved.estimate : m.matchup || saved?.estimate;
    if (!a || !Object.hasOwn(h2hAssessmentLabels, a.verdict)) return "";
    return `<span class="h2h-assessment"><span class="h2h-assessment-label ${a.verdict}">${h2hAssessmentLabels[a.verdict]}</span>
      ${detailed ? `<small>AREAL / соперник · места ${int(a.ourPlace)} / ${int(a.theirPlace)}<br>
          ФО основы за последние ${int(a.rounds)} тур${a.rounds < 5 ? "а" : "ов"} · ${num(a.ourFo)} / ${num(a.theirFo)} в среднем
          ${a === saved?.estimate ? `<br>Оценка сохранена ${dateTime(saved.recordedAt)} МСК` : ""}</small>` : ""}</span>`;
  }

  function h2hMatches(competitions, data) {
    const pending = competitions.flatMap((c) => c.matches.filter((m) => !m.finished).map((m) => ({ c, m, status: h2hStatus(m) })))
      .sort((a, b) => (Date.parse(a.m.start) || Infinity) - (Date.parse(b.m.start) || Infinity));
    if (!pending.length) return '<p class="empty">Fantasy H2H пока не опубликовал ближайшие матчи.</p>';
    const featured = pending.find(({ status }) => status.type === "live")
      || pending.find(({ m, status }) => m.start && m.start !== m.end && status.type === "scheduled")
      || pending[0];
    const seen = new Set();
    const preview = ({ c, m }) => {
      const insight = data.insights?.[c.league];
      if (!insight?.franchiseStarts?.includes(m.start) || seen.has(c.league)) return "";
      seen.add(c.league);
      return `<details class="h2h-fixture-preview"><summary>Предматчевый разбор</summary>
        <p class="sub">${dateTime(insight.builtAt)} МСК</p><div class="md">${insightMarkdown(insight.franchise)}</div></details>`;
    };
    const place = (m) => m.home ? "Дома" : "В гостях";
    const opponent = (m) => esc(m.opponent.name || "Соперник уточняется");
    const round = (m) => [esc(h2hRound(m)), h2hCupStatus(m)].filter(Boolean).join(" · ");
    const { c, m, status } = featured;
    const date = m.start && fmt(m.start, { weekday: "long", day: "numeric", month: "long" });
    const timing = [date, status.type === "scheduled" && status.text].filter(Boolean).join(" · ");
    const headline = status.type === "live" ? status.text : status.type === "pending" ? status.text : "Следующий матч";
    const highlight = `<button class="h2h-fixture h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
      <span class="h2h-fixture-head">${h2hLeagueLogo(c)}<span><strong>${esc(h2hTitle(c))}</strong><small>${round(m)}</small></span></span>
      <span class="h2h-featured-match">${h2hCrest(m.opponent, data.logos)}<span>
        <small>${headline} · ${place(m)}</small>
        <strong>${opponent(m)}</strong>
        ${timing ? `<small>${timing}</small>` : ""}
      </span><span class="h2h-fixture-more">Составы и доски <span aria-hidden="true">›</span></span></span>
      ${h2hAssessment(m, true)}
    </button>${preview(featured)}`;
    const days = new Map();
    for (const fixture of pending) {
      if (fixture === featured) continue;
      const day = fmt(fixture.m.start, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      if (!days.has(day)) days.set(day, []);
      days.get(day).push(fixture);
    }
    return highlight + (days.size ? `<section class="h2h-calendar"><h2>Расписание</h2>${[...days].map(([day, matches]) => `
      <section class="h2h-day"><h3>${day === "—" ? "Дата уточняется" : day}</h3><div class="h2h-calendar-list">
        ${matches.map((fixture) => {
          const { c, m, status } = fixture;
          return `<button class="h2h-calendar-row h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
            ${h2hLeagueLogo(c)}
            <span class="h2h-calendar-opponent">${h2hCrest(m.opponent, data.logos)}<span><strong>${opponent(m)}</strong>
              <small>${esc(h2hTitle(c))} · ${place(m)}</small>${h2hAssessment(m)}</span></span>
            <span class="h2h-calendar-status">${status.text}</span>
            <span class="h2h-open-icon" aria-hidden="true">›</span>
          </button>${preview(fixture)}`;
        }).join("")}</div></section>`).join("")}</section>` : "");
  }

  const h2hOpponentKey = (team, data) => {
    const club = team.franchiseId || data.clubIds?.[team.id];
    return club ? `club-${club}` : team.id ? `team-${team.id}` : "";
  };
  const h2hDate = (at) => fmt(at, { day: "numeric", month: "short", year: "numeric" });

  function h2hSeasonMeetings(data, season, upcoming = false) {
    const entries = new Map(Object.entries(data.history[season]?.matches || {}));
    if (season === data.season) {
      for (const c of data.competitions) {
        for (const m of c.matches) {
          if (m.finished || upcoming) entries.set(h2hArchiveKey(c, m), { competition: c, match: m });
        }
      }
    }
    return [...entries.values()].sort((a, b) => (a.match.start || "").localeCompare(b.match.start || ""));
  }

  function h2hMeetingsRecord(meetings) {
    const r = { played: 0, wins: 0, draws: 0, losses: 0, ownFo: 0, oppFo: 0, scored: 0 };
    for (const { match: m } of meetings) {
      if (!m.finished || m.score.some((v) => v == null)) continue;
      r.played++;
      r[{ win: "wins", draw: "draws", loss: "losses" }[h2hOutcome(m)]]++;
      if (m.fo.every((v) => v != null)) {
        r.ownFo += m.fo[0];
        r.oppFo += m.fo[1];
        r.scored++;
      }
    }
    return r;
  }

  function h2hPastMeetings(match, data, season) {
    const key = h2hOpponentKey(match.opponent, data);
    if (!key) return "";
    const deadline = match.start || data.fetchedAt || "";
    const prior = [...new Set([data.season, ...Object.keys(data.history)])].flatMap((year) => h2hSeasonMeetings(data, year))
      .filter(({ match: m }) => m.finished && m.start && m.start < deadline && h2hOpponentKey(m.opponent, data) === key)
      .sort((a, b) => b.match.start.localeCompare(a.match.start));
    const r = h2hMeetingsRecord(prior);
    const row = ({ competition: c, match: m }) => {
      const areal = data.team || "AREAL FFC";
      const rival = m.opponent.name || match.opponent.name || "Соперник";
      const [home, away] = m.home ? [areal, rival] : [rival, areal];
      const score = h2hHomeScore(m, m.score);
      return `<li><div class="h2h-past-meta"><div><b>${h2hDate(m.start)}</b>
        <small>${esc(h2hTitle(c))} · ${m.home ? "дома" : "в гостях"}</small></div>
        ${score === "—" ? "" : h2hOutcomeChip(h2hOutcome(m))}</div>
        <div class="h2h-past-score"><span>${esc(home)}</span><strong>${score}</strong><span>${esc(away)}</span></div></li>`;
    };
    return `<details class="h2h-past-meetings"><summary>Очные встречи${r.played ? ` · ${int(r.played)}` : ""}</summary>
      <div class="h2h-section-head"><a href="${opponentRoute(season, key)}">Открыть историю</a></div>
      ${prior.length ? `<p class="h2h-match-meta h2h-past-summary">Сыграно ${int(r.played)} ${h2hOutcomeTally(r)}</p>
        <ul>${prior.slice(0, 3).map(row).join("")}</ul>`
        : '<p class="h2h-match-empty">Предыдущих встреч в архиве пока нет.</p>'}</details>`;
  }

  function h2hOpponentStats(meetings) {
    const overall = h2hMeetingsRecord(meetings);
    if (!overall.played) return '<p class="empty">Сыгранных встреч в этом сезоне пока нет.</p>';
    const byCompetition = new Map();
    for (const row of meetings) {
      if (row.match.finished) {
        if (!byCompetition.has(row.competition.id)) byCompetition.set(row.competition.id, []);
        byCompetition.get(row.competition.id).push(row);
      }
    }
    const statsRow = (title, rows) => {
      const r = h2hMeetingsRecord(rows);
      return `<tr><th scope="row">${esc(title)}</th><td class="num">${int(r.played)}</td><td class="num">${h2hOutcomeTally(r)}</td>
        <td class="num">${r.scored ? h2hScore([r.ownFo, r.oppFo]) : "—"}</td></tr>`;
    };
    return `<div class="h2h-season-summary">
      ${h2hResultsBalance(overall)}
      <dl class="h2h-season-points">
        <div><dt>Разница ФО</dt><dd>${overall.scored ? (overall.ownFo > overall.oppFo ? "+" : "") + int(overall.ownFo - overall.oppFo) : "—"}</dd></div>
        <div><dt>ФО AREAL за матч</dt><dd>${num(overall.scored ? overall.ownFo / overall.scored : null)}</dd></div>
      </dl></div>
      <details class="h2h-opponent-breakdown"><summary>Статистика по турнирам и полю</summary><div class="table-wrap"><table>
        <thead><tr><th>Турнир / поле</th><th class="num">Матчи</th><th class="num">Баланс</th><th class="num">ФО AREAL : соперник</th></tr></thead><tbody>
        ${[...byCompetition.values()].map((rows) => statsRow(h2hTitle(rows[0].competition), rows)).join("")}
        ${statsRow("Дома", meetings.filter(({ match }) => match.home))}
        ${statsRow("В гостях", meetings.filter(({ match }) => !match.home))}</tbody></table></div></details>`;
  }

  function h2hOpponentPage(data, route) {
    const seasons = [...new Set([data.season, ...Object.keys(data.history)])].filter(Boolean).sort().reverse();
    const year = seasons.includes(route.season) ? route.season : data.season;
    const meetings = h2hSeasonMeetings(data, year, true);
    const clubs = new Map();
    for (const entry of meetings) {
      const team = entry.match.opponent;
      const key = h2hOpponentKey(team, data);
      if (key) {
        const club = clubs.get(key) || { meetings: [] };
        club.team = { ...team, name: team.name || club.team?.name || "Соперник уточняется" };
        club.meetings.push(entry);
        clubs.set(key, club);
      }
    }
    const selected = clubs.get(route.opponent);
    const selectors = `<nav class="h2h-filters" aria-label="Сезон">${seasons.map((s) => `<a href="${opponentRoute(s, route.opponent && h2hSeasonMeetings(data, s, true)
      .some(({ match }) => h2hOpponentKey(match.opponent, data) === route.opponent) ? route.opponent : "")}"${s === year ? ' aria-current="page"' : ""}>
      ${esc(data.history[s]?.title || data.title)}</a>`).join("")}</nav>`;
    if (!selected) {
      const rows = [...clubs].map(([key, club]) => ({
        key, ...club, record: h2hMeetingsRecord(club.meetings),
        next: club.meetings.find(({ match }) => !match.finished && match.start && h2hStatus(match).type !== "pending"),
      })).sort((a, b) => a.team.name.localeCompare(b.team.name, "ru"));
      const upcoming = rows.filter((entry) => entry.next)
        .sort((a, b) => Date.parse(a.next.match.start) - Date.parse(b.next.match.start)).slice(0, 3);
      const featured = upcoming.length ? `<section class="h2h-opponents-upcoming" id="h2h-opponents-upcoming">
        <h2>Ближайшие соперники</h2><div class="h2h-opponent-cards">${upcoming.map(({ team, key, next }) =>
          `<a href="${opponentRoute(year, key)}">${h2hCrest(team, data.logos)}
            <span><strong>${esc(team.name)}</strong><small>${fmt(next.match.start, { day: "numeric", month: "short" })} · ${esc(h2hTitle(next.competition))}</small></span>
            <span class="h2h-open-icon" aria-hidden="true">›</span></a>`).join("")}</div></section>` : "";
      return `${selectors}<label class="h2h-opponent-search">Поиск по названию <input type="search" id="h2h-opponent-search" autocomplete="off"></label>
        ${featured}<section class="h2h-opponent-directory"><h2>Все соперники</h2>
        <div class="h2h-opponent-cards">${rows.map(({ key, team, record, meetings }) => {
          const scored = meetings.filter(({ match }) => match.finished && match.score.every((v) => v != null));
          const last = scored.at(-1)?.match;
          const detail = record.played > 1 ? `${int(record.played)} матч. ${h2hOutcomeTally(record)}`
            : last ? `${h2hOutcomeLabels[h2hOutcome(last)]} ${h2hScore(last.score)}` : "Нет сыгранных встреч";
          return `<a href="${opponentRoute(year, key)}" data-opponent-name="${esc(team.name.toLocaleLowerCase("ru"))}">
            ${h2hCrest(team, data.logos)}<span><strong>${esc(team.name)}</strong><small>${detail}</small></span>
            <span class="h2h-open-icon" aria-hidden="true">›</span></a>`;
        }).join("")}</div><p class="empty" id="h2h-opponent-empty" role="status" ${rows.length ? "hidden" : ""}>Соперники не найдены.</p></section>`;
    }
    const team = selected.team;
    const todo = selected.meetings.filter(({ match }) => !match.finished);
    const played = selected.meetings.filter(({ match }) => match.finished).slice().reverse();
    const row = ({ competition: c, match: m }) => {
      const score = m.finished ? h2hScore(m.score) : "›";
      return `<button class="h2h-history-match h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
        <span class="h2h-opponent-match">${h2hLeagueLogo(c)}<span><strong>${h2hDate(m.start)}</strong>
        <small>${esc(h2hTitle(c))} · ${m.home ? "дома" : "в гостях"}</small></span></span>
        <span class="h2h-history-result">${m.finished && score !== "—" ? h2hOutcomeChip(h2hOutcome(m)) : ""}
        <span class="h2h-open-icon">${score}</span></span></button>`;
    };
    const source = /^club-\d+$/.test(route.opponent) ? `<a href="https://fantasy-h2h.ru/franchise/view/${route.opponent.slice(5)}">Профиль на Fantasy H2H</a>` : "";
    return `${selectors}<div class="h2h-section-head"><a href="${opponentRoute(year)}">← Все соперники</a>${source}</div>
      <div class="h2h-opponent-heading">${h2hCrest(team, data.logos)}<h2>${esc(team.name)}</h2></div>
      ${h2hOpponentStats(selected.meetings)}
      ${todo.length ? `<section class="h2h-opponent-history"><h2>Ближайшие встречи</h2>${todo.map(row).join("")}</section>` : ""}
      ${played.length ? `<section class="h2h-opponent-history"><h2>Сыгранные матчи</h2><p class="lede">Счёт указан в порядке «AREAL : соперник».</p>${played.map(row).join("")}</section>` : ""}`;
  }

  const H2H_ANALYTICS = [
    ["boards", "Доски"], ["form", "Форма"], ["players", "Игроки"],
    ["conversion", "ФО и счёт"], ["meetings", "Очные встречи"],
    ["forecasts", "Прогнозы"], ["recap", "Итоги тура"],
  ];
  const h2hAnalyticsRoute = (league, view, season) =>
    `#/areal/analytics/${encodeURIComponent(league)}/${encodeURIComponent(view)}${season ? "/" + encodeURIComponent(season) : ""}`;
  const h2hSigned = (n) => (n > 0 ? "+" : "") + int(n);
  const h2hDelta = (pair) => pair?.length === 2 && pair.every(Number.isFinite) ? pair[0] - pair[1] : null;
  const analyticsEmpty = '<p class="empty">В выбранной выборке пока нет данных.</p>';

  function h2hAnalyticsOptions(rows) {
    return rows.map(([value, name]) => `<option value="${esc(value)}">${esc(name)}</option>`).join("");
  }

  function h2hTieCost(match, deltas) {
    const gap = -h2hDelta(match.score);
    if (gap <= 0 || deltas.includes(null) || deltas.filter((n) => n > 0).length !== match.score[0]
      || deltas.filter((n) => n < 0).length !== match.score[1]) return null;
    let costs = [0, ...Array(gap).fill(Infinity)];
    for (const delta of deltas.filter((n) => n <= 0)) {
      const next = costs.slice();
      for (let gained = 0; gained < gap; gained++) {
        const one = gained + 1;
        const two = Math.min(gap, gained + 2);
        next[one] = Math.min(next[one], costs[gained] + Math.max(1, -delta));
        if (delta < 0) next[two] = Math.min(next[two], costs[gained] - delta + 1);
      }
      costs = next;
    }
    return costs[gap];
  }

  function h2hBoardMap(matches, logos) {
    const row = ({ c, m }) => {
      const deltas = Array.from({ length: 6 }, (_, index) => {
        const board = m.boards.find((b) => b.number === index + 1);
        return h2hDelta([board?.ours.fo, board?.theirs.fo]);
      });
      const tie = h2hTieCost(m, deltas);
      return `<button class="h2h-heatmap-row h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
      <span class="h2h-analysis-team">${h2hCrest(m.opponent, logos)}<span><strong>${esc(m.opponent.name || "Соперник")}</strong>
        <small>${dateTime(m.start)} · ${esc(h2hTitle(c))}</small></span></span>
      <span class="h2h-heatmap-cells">${deltas.map((delta, index) => {
        const tone = delta == null ? "unknown" : delta > 0 ? "win" : delta < 0 ? "loss" : "draw";
        const label = `Доска ${index + 1}: ${delta == null ? "нет данных" : h2hSigned(delta) + " ФО"}`;
        return `<span class="${tone}" aria-label="${esc(label)}" title="${esc(label)}">${delta == null ? "—" : h2hSigned(delta)}</span>`;
      }).join("")}</span>
      <span class="h2h-heatmap-score"><strong>${h2hScore(m.score)}</strong>
        ${tie == null ? "" : `<small>Отыграть разницу · ${int(tie)} ФО</small>`}</span>
    </button>`;
    };
    const table = (games) => `<div class="h2h-analysis-table"><div class="h2h-heatmap-row h2h-heatmap-head">
        <span>Соперник</span><span class="h2h-heatmap-cells">${[1, 2, 3, 4, 5, 6].map((n) => `<span>${n}</span>`).join("")}</span><span>Счёт</span>
      </div>${games.map(row).join("")}</div>`;
    const recent = matches.slice().reverse();
    return `<h2>Где решается матч</h2><p class="lede">В ячейках — разница ФО на каждой доске с позиции AREAL. Для поражений показан минимум дополнительных ФО на нужных досках, чтобы сравнять счёт или выйти вперёд. Нажмите на матч, чтобы открыть протокол.</p>
      ${table(recent.slice(0, 12))}${recent.length > 12 ? `<details class="h2h-analysis-details"><summary>Более ранние матчи · ${int(recent.length - 12)}</summary>${table(recent.slice(12))}</details>` : ""}`;
  }

  function h2hPlot(points, { limit, xStart, xEnd, leftLabel, rightLabel, average, label }) {
    const x = (n) => xStart === xEnd ? 50 : 2 + 96 * (n - xStart) / (xEnd - xStart);
    const y = (n) => 50 - 46 * n / limit;
    const path = (rows) => rows.map((p) => `${x(p.x)},${y(p.y)}`).join(" ");
    const ticks = [...new Set([limit, 0, -limit])];
    return `<div class="h2h-plot" role="img" aria-label="${esc(label)}">
      <div class="h2h-plot-y">${ticks.map((n) => `<span>${h2hSigned(n)}</span>`).join("")}</div>
      <div class="h2h-plot-area">${xStart < 0 && xEnd > 0 ? '<span class="h2h-plot-x-zero"></span>' : ""}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          ${average?.length > 1 ? `<polyline class="h2h-plot-average" points="${path(average)}"/>` : ""}</svg>
        ${points.map((p) => `<span class="h2h-plot-point ${p.tone || ""}" style="left:${x(p.x)}%;top:${y(p.y)}%" title="${esc(p.tip || "")}"></span>`).join("")}
      </div><div class="h2h-plot-x"><span>${esc(leftLabel)}</span><span>${esc(rightLabel)}</span></div></div>`;
  }

  function h2hAnalyticsMatchList(rows, label, describe) {
    return `<details class="h2h-analysis-details"><summary>${esc(label)}</summary><div class="h2h-analysis-table">
      ${rows.slice().reverse().map(({ c, m, ...extra }) => `<button class="h2h-analysis-list-row h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
        <span><strong>${esc(m.opponent.name || "Соперник")}</strong><small>${h2hDate(m.start)} · ${esc(h2hTitle(c))}</small></span>
        <span>${describe(m, extra)}</span><span class="h2h-open-icon" aria-hidden="true">›</span></button>`).join("")}</div></details>`;
  }

  function h2hFormAnalysis(matches) {
    const series = new Map();
    for (const entry of matches) {
      if (h2hDelta(entry.m.fo) == null) continue;
      if (!series.has(entry.c)) series.set(entry.c, []);
      series.get(entry.c).push(entry);
    }
    if (!series.size) return analyticsEmpty;
    return `<h2>Форма по турнирам</h2><p class="lede">Точка — разница в ФО за матч. Жёлтая линия — средняя за пять последних матчей с известными ФО. Масштаб подбирается для каждого турнира.</p>
      <div class="h2h-analysis-series">${[...series].map(([c, rows]) => {
        const points = rows.map(({ m }, x) => ({ x, y: h2hDelta(m.fo), tip: `${m.opponent.name} · ${h2hSigned(h2hDelta(m.fo))} ФО` }));
        const limit = Math.max(20, ...points.map(({ y }) => Math.ceil(Math.abs(y) / 20) * 20));
        const average = points.slice(4).map(({ x }) => ({ x, y: points.slice(x - 4, x + 1).reduce((sum, p) => sum + p.y, 0) / 5 }));
        return `<article class="h2h-analysis-panel"><h3>${h2hLeagueLogo(c)}${esc(h2hTitle(c))}</h3>
          ${h2hPlot(points, { limit, xStart: 0, xEnd: points.length - 1, average, leftLabel: h2hDate(rows[0].m.start),
            rightLabel: rows.length > 1 ? h2hDate(rows.at(-1).m.start) : "", label: `Разница ФО, ${h2hTitle(c)}` })}
          ${h2hAnalyticsMatchList(rows, "Матчи на графике", (m) => `${h2hSigned(h2hDelta(m.fo))} ФО`)}</article>`;
      }).join("")}</div>`;
  }

  function h2hPlayerAnalysis(matches, player, boardNumber) {
    const duels = matches.flatMap(({ c, m }) => m.boards
      .filter((b) => String(b.ours.id) === player && (!boardNumber || b.number === boardNumber)
        && h2hDelta([b.ours.fo, b.theirs.fo]) != null)
      .map((board) => ({ c, m, board, outcome: h2hOutcome({ score: [board.ours.fo, board.theirs.fo] }) })));
    if (!duels.length) return analyticsEmpty;
    const record = h2hDuelRecord(duels);
    const points = duels.map(({ m, board }, x) => ({ x, y: board.ours.fo - board.theirs.fo,
      tip: `${board.theirs.name || m.opponent.name} · ${h2hScore([board.ours.fo, board.theirs.fo])} ФО` }));
    const limit = Math.max(10, ...points.map(({ y }) => Math.ceil(Math.abs(y) / 10) * 10));
    return `<h2>Дуэли игрока</h2><div class="h2h-season-summary"><div class="h2h-season-results"><strong>Дуэлей · ${int(record.played)}</strong>
        ${h2hBalanceBar(record)}${h2hOutcomeTally(record)}</div>
        <dl class="h2h-season-points"><div><dt>ФО за дуэль</dt><dd>${num(record.ownFo / record.played)}</dd></div></dl></div>
      <p class="lede">Точка выше нуля — победа на доске, ниже — поражение. Средние ФО и график учитывают выбранную доску, турнир и период.</p>
      ${h2hPlot(points, { limit, xStart: 0, xEnd: points.length - 1, leftLabel: h2hDate(duels[0].m.start),
        rightLabel: duels.length > 1 ? h2hDate(duels.at(-1).m.start) : "", label: "Разница ФО игрока и соперника по дуэлям" })}
      ${h2hAnalyticsMatchList(duels, "Дуэли на графике", (_m, { board }) => `Доска ${int(board.number)} · ${h2hScore([board.ours.fo, board.theirs.fo])} ФО`)}`;
  }

  function h2hConversion(matches) {
    const scored = matches.filter(({ m }) => h2hDelta(m.fo) != null && h2hDelta(m.score) != null);
    if (!scored.length) return analyticsEmpty;
    const conflicts = scored.filter(({ m }) => h2hDelta(m.fo) * h2hDelta(m.score) < 0);
    const xLimit = Math.max(20, ...scored.map(({ m }) => Math.ceil(Math.abs(h2hDelta(m.fo)) / 20) * 20));
    const yLimit = Math.max(1, ...scored.map(({ m }) => Math.abs(h2hDelta(m.score))));
    const points = scored.map(({ m }) => {
      const x = h2hDelta(m.fo), y = h2hDelta(m.score);
      return { x, y, tone: x * y < 0 ? "conflict" : "", tip: `${m.opponent.name} · ${h2hSigned(x)} ФО · ${h2hSigned(y)} досок` };
    });
    const describe = (m) => `${h2hSigned(h2hDelta(m.fo))} ФО · ${h2hScore(m.score)}`;
    return `<h2>Как ФО превращаются в счёт</h2><p class="lede">По горизонтали — разница ФО, по вертикали — разница выигранных досок. Жёлтым отмечены матчи, где знаки разошлись: выиграли при меньших ФО или проиграли при больших.</p>
      ${h2hPlot(points, { limit: yLimit, xStart: -xLimit, xEnd: xLimit,
        leftLabel: `${h2hSigned(-xLimit)} ФО`, rightLabel: `${h2hSigned(xLimit)} ФО`,
        label: `Матчей на графике: ${points.length}. Матчей с противоположными знаками: ${conflicts.length}` })}
      ${conflicts.length ? h2hAnalyticsMatchList(conflicts, `Победа или поражение вопреки ФО · ${int(conflicts.length)}`, describe) : ""}
      ${h2hAnalyticsMatchList(scored, `Все матчи на графике · ${int(scored.length)}`, describe)}`;
  }

  function h2hRivalAnalysis(matches, key, data, season) {
    const rows = matches.filter(({ m }) => h2hOpponentKey(m.opponent, data) === key);
    if (!rows.length) return analyticsEmpty;
    const r = h2hMeetingsRecord(rows.map(({ m }) => ({ match: m })));
    const maxFo = Math.max(1, ...rows.flatMap(({ m }) => m.fo.filter(Number.isFinite)));
    return `<h2>История встреч</h2><p class="lede">Зелёная полоса — ФО AREAL, нейтральная — ФО соперника. Масштаб одинаков для всех матчей выбранной пары.</p>
      <div class="h2h-season-summary">${h2hResultsBalance(r)}<a class="h2h-analytics-link" href="${opponentRoute(season, key)}">Профиль соперника</a></div>
      <div class="h2h-analysis-table">${rows.slice().reverse().map(({ c, m }) => `
        <button class="h2h-rival-row h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
          <span><strong>${h2hDate(m.start)}</strong><small>${esc(h2hTitle(c))} · ${m.home ? "Дома" : "В гостях"}</small></span>
          <span class="h2h-rival-bars">${m.fo.map((fo, idx) => `<span><i style="width:${Number.isFinite(fo) ? Math.max(0, fo) / maxFo * 100 : 0}%" aria-hidden="true"></i>
            <b aria-label="${idx ? "Соперник" : "AREAL"}: ${int(fo)} ФО">${int(fo)}</b></span>`).join("")}</span>
          <strong>${h2hScore(m.score)}</strong><span class="h2h-open-icon" aria-hidden="true">›</span>
        </button>`).join("")}</div>`;
  }

  function h2hSavedForecast(match) {
    const saved = match.preMatchAssessment;
    return saved?.estimate && Object.hasOwn(h2hAssessmentLabels, saved.estimate.verdict)
      && Date.parse(saved.recordedAt) < Date.parse(match.start) ? saved : null;
  }

  function h2hForecastVerdict(m, forecast) {
    if (forecast === "even") return ["even", "Равная пара"];
    const outcome = h2hOutcome(m);
    if (outcome === "draw") return ["draws", "Ничья"];
    return (outcome === "win") === (forecast === "underdog")
      ? ["wins", "Фаворит выиграл"] : ["losses", "Фаворит проиграл"];
  }

  function h2hForecastAnalysis(fixtures) {
    const snapshots = fixtures.filter(({ m }) => h2hSavedForecast(m));
    const results = snapshots.filter(({ m }) => m.finished && h2hDelta(m.score) != null);
    const waiting = snapshots.filter(({ m }) => !m.finished || h2hDelta(m.score) == null);
    const stats = { wins: 0, draws: 0, losses: 0 };
    const verdictOf = (m) => h2hForecastVerdict(m, m.preMatchAssessment.estimate.verdict);
    const equal = results.filter(({ m }) => verdictOf(m)[0] === "even").length;
    for (const { m } of results) {
      const [key] = verdictOf(m);
      if (Object.hasOwn(stats, key)) stats[key]++;
    }
    const total = results.length - equal;
    const breakdown = `<div class="h2h-season-summary"><div class="h2h-season-results"><strong>Победы фаворита</strong>
      ${h2hBalanceBar(stats)}<dl class="h2h-season-legend">
        <div class="win"><dt>Выиграл</dt><dd>${int(stats.wins)}</dd></div><div class="draw"><dt>Ничья</dt><dd>${int(stats.draws)}</dd></div>
        <div class="loss"><dt>Проиграл</dt><dd>${int(stats.losses)}</dd></div></dl></div>
      <dl class="h2h-season-points"><div><dt>Побед фаворита</dt><dd>${pct(stats.wins / total)}</dd></div>
        <div><dt>Матчей с фаворитом</dt><dd>${int(total)}</dd></div></dl></div>`;
    const describe = (m) => {
      const saved = m.preMatchAssessment;
      return `<strong>${h2hAssessmentLabels[saved.estimate.verdict]}</strong>
        <small>${m.finished && h2hDelta(m.score) != null ? `${h2hScore(m.score)} · ${verdictOf(m)[1]}<br>` : ""}
          Сохранено ${dateTime(saved.recordedAt)} МСК</small>`;
    };
    return `<h2>Проверка предматчевых оценок</h2><p class="lede">В зачёт идут только оценки, сохранённые до старта. Равные пары видны в списке, но не влияют на долю побед фаворитов.</p>
      ${total ? breakdown : '<p class="empty">В выбранной выборке пока нет завершённых матчей с заранее назначенным фаворитом.</p>'}
      ${equal ? `<p class="lede">Завершённых матчей с равной оценкой · ${int(equal)}</p>` : ""}
      ${results.length ? h2hAnalyticsMatchList(results, `Проверенные оценки · ${int(results.length)}`, describe) : ""}
      ${waiting.length ? h2hAnalyticsMatchList(waiting, `Сохранённые оценки без итога · ${int(waiting.length)}`, describe) : ""}`;
  }

  function h2hWeekKey(start) {
    if (!start || !Number.isFinite(Date.parse(start))) return "";
    const localDate = fmt(start, { year: "numeric", month: "2-digit", day: "2-digit" }).split(".").reverse().join("-");
    const monday = new Date(localDate + "T00:00:00Z");
    monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
    return monday.toISOString().slice(0, 10);
  }

  function h2hWeekLabel(key) {
    const sunday = new Date(key + "T00:00:00Z");
    sunday.setUTCDate(sunday.getUTCDate() + 6);
    return `${fmt(key, { day: "numeric", month: "short" })} – ${h2hDate(sunday.toISOString())}`;
  }

  function h2hRecapPlace(c, match, fetchedAt) {
    if (c.kind !== "league") return "";
    const before = match.strength?.ours?.table;
    const position = (table) => table.first === table.last ? int(table.first) : `${int(table.first)}–${int(table.last)}`;
    if (!Number.isFinite(before?.first) || !Number.isFinite(before.last)) return "";
    const next = c.matches.find((m) => m.stageId === match.stageId && m.tour === match.tour + 1);
    const after = next?.strength?.ours?.table;
    if (Number.isFinite(after?.first) && Number.isFinite(after.last) && after.size === before.size) {
      return `Место: ${position(before)} → ${position(after)} к следующему туру`;
    }
    const latest = c.standing?.own?.place;
    const latestForStage = Number.isFinite(latest) && String(c.progress?.stageId) === String(match.stageId)
      && c.standing.size === before.size && !c.matches.some((m) => m.stageId === match.stageId && m.tour > match.tour
        && (m.finished || (m.start && Date.parse(m.start) <= Date.parse(fetchedAt))));
    return latestForStage ? `Место: ${position(before)} → ${int(latest)} по свежей таблице`
      : `Место перед матчем: ${position(before)}`;
  }

  function h2hWeekRecap(fixtures, data) {
    const completed = fixtures.filter(({ m }) => m.finished);
    if (!completed.length) return analyticsEmpty;
    const record = h2hMeetingsRecord(completed.map(({ m }) => ({ match: m })));
    const participants = new Map(), narrow = [];
    const matches = completed.slice().reverse().map(({ c, m }) => {
      const score = h2hDelta(m.score);
      const outcome = score == null ? "" : h2hOutcome(m);
      const boards = [];
      for (const board of m.boards || []) {
        const delta = h2hDelta([board.ours?.fo, board.theirs?.fo]);
        const id = board.ours?.id && String(board.ours.id);
        const entry = { c, m, board, delta };
        if (id && delta != null) {
          const player = participants.get(id) || { id, name: board.ours.name || id, points: 0, count: 0 };
          player.points += board.ours.fo;
          player.count++;
          participants.set(id, player);
          if (delta > 0) narrow.push(entry);
        }
        if (delta != null) boards.push(entry);
      }
      const decisive = Math.abs(score) === 1 && boards.length === 6
        && boards.filter((b) => b.delta > 0).length === m.score[0] && boards.filter((b) => b.delta < 0).length === m.score[1]
        ? boards.filter((b) => Math.sign(b.delta) === Math.sign(score)).sort((a, b) => Math.abs(a.delta) - Math.abs(b.delta))[0] : null;
      const best = decisive || boards.reduce((top, b) => !top || Math.abs(b.delta) > Math.abs(top.delta) ? b : top, null);
      const keyBoard = best && best.delta !== 0 ? `${decisive ? "Самая близкая доска победителя" : "Наибольший перевес"} · № ${int(best.board.number)}
        · ${best.delta > 0 ? "AREAL" : "соперник"} +${int(Math.abs(best.delta))} ФО` : "";
      const forecast = h2hSavedForecast(m);
      const forecastNote = forecast && score != null ? `Оценка до старта: ${h2hForecastVerdict(m, forecast.estimate.verdict)[1].toLocaleLowerCase("ru")}` : "";
      const place = h2hRecapPlace(c, m, data.fetchedAt);
      return `<button class="h2h-recap-match h2h-match-trigger" ${h2hMatchTrigger(c, m)}>
        ${h2hCrest(m.opponent, data.logos)}<span class="h2h-recap-match-text"><strong>${esc(m.opponent.name || "Соперник")}</strong>
          <small>${esc(h2hTitle(c))} · ${h2hDate(m.start)}</small>
          ${[keyBoard, place, forecastNote].filter(Boolean).map((text) => `<small>${esc(text)}</small>`).join("")}</span>
        <span class="h2h-season-match-score"><span class="h2h-form-chip ${outcome}">${h2hScore(m.score)}</span>
          <small>${h2hScore(m.fo)} ФО</small></span><span class="h2h-open-icon" aria-hidden="true">›</span></button>`;
    }).join("");
    const highest = Math.max(-Infinity, ...[...participants.values()].map((p) => p.points));
    const leaders = [...participants.values()].filter((p) => p.points === highest);
    const closest = narrow.sort((a, b) => a.delta - b.delta).slice(0, 3);
    const pending = fixtures.length - completed.length;
    return `<h2>Как сыграли</h2><p class="lede">Матчи сгруппированы по неделе старта, с понедельника по воскресенье по МСК. Счёт и ФО указаны в порядке «AREAL : соперник».</p>
      <div class="h2h-season-summary">${h2hResultsBalance(record)}
        <dl class="h2h-season-points"><div><dt>Разница ФО</dt><dd>${record.scored ? h2hSigned(record.ownFo - record.oppFo) : "—"}</dd></div></dl></div>
      ${pending ? `<p class="lede">Матчей этой недели без финального счёта · ${int(pending)}</p>` : ""}
      <div class="h2h-season-entries">${matches}</div>
      ${leaders.length ? `<section class="h2h-recap-leaders"><h2>Больше всего ФО</h2>
        <div class="h2h-analysis-table">${leaders.map((p) => `<a href="${h2hHallPlayerRoute(p.id)}"><span><strong>${esc(p.name)}</strong>
          <small>Дуэлей · ${int(p.count)}</small></span><strong>${int(p.points)} ФО</strong><span class="h2h-open-icon" aria-hidden="true">›</span></a>`).join("")}</div></section>` : ""}
      ${closest.length ? `<section class="h2h-recap-close"><h2>Самые близкие победы на досках</h2>
        <div class="h2h-season-entries">${closest.map(({ c, m, board }) => h2hDuelRow(c, m, board, "win", h2hTitle(c))).join("")}</div></section>` : ""}`;
  }

  function h2hAnalyticsSeason(data, competitions, profiles, requested) {
    const seasons = [[data.season, data.title], ...Object.entries(data.history)
      .filter(([year, entry]) => year !== data.season && Object.keys(entry.matches || {}).length)
      .sort(([a], [b]) => Number(b) - Number(a)).map(([year, entry]) => [year, entry.title])];
    const archived = requested !== data.season && seasons.some(([year]) => year === requested);
    if (!archived) return { year: data.season, title: data.title, archived, seasons, competitions, profiles };
    const byCompetition = new Map(), players = new Map();
    for (const { competition, match } of h2hSeasonMeetings(data, requested)) {
      if (!byCompetition.has(competition.id)) byCompetition.set(competition.id, { ...competition, matches: [] });
      byCompetition.get(competition.id).matches.push(match);
      for (const { ours } of match.boards) {
        if (ours.id) players.set(String(ours.id), { id: String(ours.id), name: ours.name || String(ours.id) });
      }
    }
    return { year: requested, title: data.history[requested].title, archived, seasons,
      competitions: [...byCompetition.values()], profiles: [...players.values()].sort((a, b) => a.name.localeCompare(b.name, "ru")) };
  }

  function h2hAnalytics(selection, view, league) {
    const { competitions, profiles, seasons, year, archived } = selection;
    const matches = archived ? competitions.flatMap((c) => c.matches) : [];
    const complete = matches.filter((m) => m.boards.filter((b) => Number.isInteger(b.number) && b.number >= 1 && b.number <= 6
      && h2hDelta([b.ours.fo, b.theirs.fo]) != null).length === 6).length;
    return `<div class="h2h-analytics" data-view="${view}">
      ${seasons.length > 1 ? `<nav class="h2h-filters" aria-label="Сезон для аналитики">${seasons.map(([id, title]) =>
        `<a href="${h2hAnalyticsRoute("all", view, id)}"${id === year ? ' aria-current="page"' : ""}>${esc(title || id)}</a>`).join("")}</nav>` : ""}
      ${archived ? `<p class="lede h2h-archive-coverage">${competitions.length === 1 ? esc(h2hTitle(competitions[0])) : `Турниров · ${int(competitions.length)}`}.
        Матчей в архиве · ${int(matches.length)}. Полные протоколы · ${int(complete)} из ${int(matches.length)}.</p>` : ""}
      <nav class="h2h-filters" aria-label="Виды аналитики">${H2H_ANALYTICS.map(([id, name]) =>
        `<a href="${h2hAnalyticsRoute(league, id, archived ? year : "")}"${id === view ? ' aria-current="page"' : ""}>${name}</a>`).join("")}</nav>
      <div class="h2h-analysis-controls">
        <label>Турнир<select name="competition">${h2hAnalyticsOptions([["all", "Все турниры"], ...competitions.map((c) => [c.id, h2hTitle(c)])])}</select></label>
        ${view === "recap" ? '<label>Неделя старта<select name="week"></select></label>' : `<label>Период<select name="period">${h2hAnalyticsOptions([["all", "Весь сезон"],
          ["30", archived ? "Последние 30 дней сезона" : "Последние 30 дней"], ["90", archived ? "Последние 90 дней сезона" : "Последние 90 дней"]])}</select></label>
        `}
        ${view === "players" ? `<label>Игрок<select name="player">${h2hAnalyticsOptions(profiles.map((p) => [p.id, p.name]))}</select></label>
          <label>Доска<select name="board">${h2hAnalyticsOptions([["", "Все доски"], ...[1, 2, 3, 4, 5, 6].map((n) => [n, n])])}</select></label>` : ""}
        ${view === "meetings" ? '<label>Соперник<select name="rival"></select></label>' : ""}
      </div><section class="h2h-analytics-content"></section></div>`;
  }

  function bindH2hAnalytics(selection, data) {
    const root = app.querySelector(".h2h-analytics");
    const controls = root.querySelector(".h2h-analysis-controls");
    const output = root.querySelector(".h2h-analytics-content");
    const value = (name) => controls.querySelector(`[name="${name}"]`)?.value;
    const all = selection.competitions.flatMap((c) => c.matches.filter((m) => m.finished || ["forecasts", "recap"].includes(root.dataset.view)).map((m) => ({ c, m })))
      .sort((a, b) => (Date.parse(a.m.start) || 0) - (Date.parse(b.m.start) || 0));
    const latest = Date.parse(selection.archived ? all.at(-1)?.m.start : data.fetchedAt) || Date.now();
    const update = () => {
      const tournament = value("competition");
      const week = controls.querySelector('[name="week"]');
      if (week) {
        const entries = all.filter(({ c }) => tournament === "all" || String(c.id) === tournament);
        const previous = week.value;
        const weeks = [...new Set(entries.filter(({ m }) => m.finished).map(({ m }) => h2hWeekKey(m.start)).filter(Boolean))].sort().reverse();
        week.innerHTML = h2hAnalyticsOptions(weeks.map((key) => [key, h2hWeekLabel(key)]));
        week.disabled = !weeks.length;
        if (weeks.includes(previous)) week.value = previous;
        output.innerHTML = week.value ? h2hWeekRecap(entries.filter(({ m }) => h2hWeekKey(m.start) === week.value), data) : analyticsEmpty;
        return;
      }
      const cutoff = value("period") === "all" ? -Infinity : latest - Number(value("period")) * 864e5;
      const matches = all.filter(({ c, m }) => (tournament === "all" || String(c.id) === tournament)
        && (Date.parse(m.start) || 0) >= cutoff);
      const rival = controls.querySelector('[name="rival"]');
      if (rival) {
        const previous = rival.value;
        const clubs = new Map();
        for (const { m } of matches) {
          const key = h2hOpponentKey(m.opponent, data);
          if (key) clubs.set(key, { name: m.opponent.name || "Соперник", count: (clubs.get(key)?.count || 0) + 1 });
        }
        const ordered = [...clubs].sort((a, b) => a[1].name.localeCompare(b[1].name, "ru"));
        const options = ordered.map(([key, info]) => [key, `${info.name} · ${int(info.count)}`]);
        rival.innerHTML = h2hAnalyticsOptions(options);
        rival.disabled = !options.length;
        if (clubs.has(previous)) rival.value = previous;
        else if (options.length) rival.value = ordered.reduce((top, pair) => pair[1].count > top[1].count ? pair : top)[0];
      }
      const renderView = {
        boards: () => h2hBoardMap(matches, data.logos),
        form: () => h2hFormAnalysis(matches),
        players: () => h2hPlayerAnalysis(matches, value("player"), Number(value("board"))),
        conversion: () => h2hConversion(matches),
        meetings: () => h2hRivalAnalysis(matches, value("rival"), data, selection.year),
        forecasts: () => h2hForecastAnalysis(matches),
      };
      output.innerHTML = matches.length || root.dataset.view === "forecasts" ? renderView[root.dataset.view]() : analyticsEmpty;
    };
    const player = controls.querySelector('[name="player"]');
    if (player && PROFILE && [...player.options].some((option) => option.value === String(PROFILE.id))) player.value = PROFILE.id;
    controls.addEventListener("change", update);
    update();
  }

  function h2hHallRecords(data, profiles) {
    const active = new Map(profiles.map((profile) => [String(profile.id), profile]));
    const games = [...new Set([data.season, ...Object.keys(data.history)])].filter(Boolean)
      .flatMap((year) => h2hSeasonMeetings(data, year).map((entry) => ({ ...entry, year })))
      .sort((a, b) => (Date.parse(a.match.start) || 0) - (Date.parse(b.match.start) || 0));
    const players = new Map();
    const empty = () => ({ matches: 0, wins: 0, draws: 0, losses: 0, unknown: 0 });
    const outcomeKeys = { win: "wins", draw: "draws", loss: "losses" };
    for (const { competition, match, year } of games) {
      if (!match.finished) continue;
      const boardByPlayer = new Map();
      for (const board of match.boards || []) {
        const id = board.ours?.id && String(board.ours.id);
        if (!id) continue;
        // An ambiguous protocol still proves participation, but cannot award a second result.
        boardByPlayer.set(id, boardByPlayer.has(id) ? null : board);
      }
      for (const [id, board] of boardByPlayer) {
        const player = players.get(id) || { id, ...empty(), seasons: new Map(), duels: [], cupWins: 0, closeWins: 0, bestFo: null };
        player.name = active.get(id)?.name || board?.ours.name || player.name || id;
        player.matches++;
        const season = player.seasons.get(year) || empty();
        season.matches++;
        const delta = h2hDelta([board?.ours.fo, board?.theirs?.fo]);
        const outcome = delta == null ? null : h2hOutcome({ score: [board.ours.fo, board.theirs.fo] });
        const result = outcomeKeys[outcome] || "unknown";
        player[result]++;
        season[result]++;
        if (result === "wins" && competition.kind === "cup") player.cupWins++;
        if (result === "wins" && delta <= 3) player.closeWins++;
        if (Number.isFinite(board?.ours.fo)) player.bestFo = Math.max(player.bestFo ?? -Infinity, board.ours.fo);
        player.seasons.set(year, season);
        player.duels.push({ year, c: competition, m: match, board, outcome });
        players.set(id, player);
      }
    }
    const compare = (a, b) => b.wins - a.wins || b.draws - a.draws || b.matches - a.matches;
    const rows = [...players.values()].sort((a, b) => compare(a, b) || a.name.localeCompare(b.name, "ru"));
    let rank = 0;
    rows.forEach((row, i) => {
      if (!i || compare(rows[i - 1], row)) rank = i + 1;
      row.rank = rank;
    });
    return { rows, active, seasons: new Set(rows.flatMap((row) => [...row.seasons.keys()])).size,
      games: games.filter(({ match }) => match.finished).length };
  }

  const h2hHallPlayerRoute = (id) => `#/areal/hall-of-fame/${encodeURIComponent(id)}`;
  const h2hSeasonName = (data, year) => data.history[year]?.title || (year === data.season ? data.title : year);

  function h2hHallOfFame(data, hall, playerId) {
    const { rows, active, seasons, games } = hall;
    if (!rows.length) return '<p class="empty">В архиве пока нет протоколов с данными об участниках AREAL.</p>';
    if (playerId) {
      const selected = rows.find((p) => p.id === playerId);
      return selected ? h2hHallProfile(selected, active.get(selected.id), data)
        : '<p class="empty">Игрок не найден. <a href="#/areal/hall-of-fame">Вернуться в Зал славы</a>.</p>';
    }
    const appearances = (p) => p.matches - p.unknown;
    const nominations = [
      ["Ветеран AREAL", "Матчей за команду", (p) => p.matches, int,
        "M8 3h8l-1 6h-6L8 3ZM12 10a5 5 0 1 0 0 10 5 5 0 0 0 0-10Zm0 3v4"],
      ["Лучшая доля побед", "Среди игроков с 10 дуэлями и более", (p) => appearances(p) >= 10 ? p.wins / appearances(p) : null, pct,
        "M12 3a9 9 0 1 0 9 9m-9-5a5 5 0 1 0 5 5m-5 0 9-9m-4 0h4v4"],
      ["Кубковый боец", "Побед на досках в кубках", (p) => p.cupWins || null, int,
        "M7 4h10v6a5 5 0 0 1-10 0V4Zm0 1H3v2a4 4 0 0 0 4 4m10-6h4v2a4 4 0 0 1-4 4m-5 4v5m-4 0h8"],
      ["Мастер близких дуэлей", "Побед с перевесом в 1–3 ФО", (p) => p.closeWins || null, int,
        "M12 4v16m-4 0h8M5 8h14M5 8l-3 7h6L5 8Zm14 0-3 7h6l-3-7Z"],
      ["Рекорд на доске", "ФО за одну дуэль", (p) => p.bestFo, int,
        "m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9L12 3Z"],
    ].map(([label, detail, value, format, icon]) => {
      const candidates = rows.map((p) => ({ player: p, value: value(p) })).filter((p) => p.value != null);
      if (!candidates.length) return "";
      const best = Math.max(...candidates.map((p) => p.value));
      const names = candidates.filter((p) => p.value === best).map((p) => esc(p.player.name)).join(", ");
      return `<div class="h2h-hall-award"><dt><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"
        stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icon}"/></svg>
        ${label}</dt><dd><strong>${names}</strong><b>${format(best)}</b></dd><dd class="h2h-hall-award-note">${detail}</dd></div>`;
    }).join("");
    const counts = (p) => `<span>${int(p.matches)}</span><strong class="h2h-hall-wins">${int(p.wins)}</strong><span>${int(p.draws)}</span><span>${int(p.losses)}</span>`;
    return `<div class="h2h-hall">
      <section><h2>За всё время</h2><p class="lede">Сезонов · ${int(seasons)}. Матчей в архиве · ${int(games)}.
        Матч засчитывается игроку, если он сыграл на доске за AREAL. Порядок в таблице: победы, ничьи, затем сыгранные матчи.</p>
        <div class="h2h-cards"><div class="h2h-hall-row h2h-hall-columns" aria-hidden="true">
          <span>№</span><span>Игрок</span><span>Матчи</span><span>В</span><span>Н</span><span>П</span><span></span>
        </div>${rows.map((p) => `<details class="h2h-card">
          <summary class="h2h-hall-row" aria-label="${esc(`${p.rank}. ${p.name}. Матчи: ${p.matches}, победы: ${p.wins}, ничьи: ${p.draws}, поражения: ${p.losses}`)}">
            <span class="h2h-hall-rank">${int(p.rank)}</span><span class="h2h-season-member-name">${ava(active.get(p.id) || p)}<span><strong>${esc(p.name)}</strong>
              ${active.has(p.id) ? "" : '<small>Из архива</small>'}</span></span>
            ${counts(p)}<span class="h2h-tournament-chevron" aria-hidden="true"></span>
          </summary>
          <div class="h2h-hall-player"><div class="h2h-hall-player-balance">${h2hBalanceBar(p)}${h2hOutcomeTally(p)}</div>
            ${p.unknown ? `<p class="lede">Матчей без результата на доске · ${int(p.unknown)}</p>` : ""}
            <table><thead><tr><th>Сезон</th><th class="num">Матчи</th><th class="num">В</th><th class="num">Н</th><th class="num">П</th></tr></thead>
              <tbody>${[...p.seasons].sort(([a], [b]) => Number(b) - Number(a)).map(([year, r]) => `<tr>
                <th scope="row">${esc(h2hSeasonName(data, year))}</th>
                <td class="num">${int(r.matches)}</td><td class="num">${int(r.wins)}</td><td class="num">${int(r.draws)}</td><td class="num">${int(r.losses)}</td></tr>`).join("")}</tbody></table>
            <a class="h2h-analytics-link" href="${h2hHallPlayerRoute(p.id)}">Все дуэли игрока</a>
          </div></details>`).join("")}</div></section>
      <section><h2>Номинации</h2><dl class="h2h-hall-awards">${nominations}</dl></section>
    </div>`;
  }

  function h2hHallProfile(player, active, data) {
    const seasonOptions = [["all", "Все сезоны"], ...[...player.seasons.keys()].sort().reverse().map((year) => [year, h2hSeasonName(data, year)])];
    return `<div class="h2h-hall-profile">
      <a class="h2h-analytics-link" href="#/areal/hall-of-fame">← Зал славы</a>
      <div class="h2h-opponent-heading">${ava(active || player)}<h2>${esc(player.name)}</h2></div>
      <div class="h2h-season-summary"><div class="h2h-season-results"><strong>Матчей за AREAL · ${int(player.matches)}</strong>
        ${h2hBalanceBar(player)}${h2hOutcomeTally(player)}</div>
        <dl class="h2h-season-points"><div><dt>Место в зачёте</dt><dd>${int(player.rank)}</dd></div>
          <div><dt>Рекорд на доске</dt><dd>${player.bestFo == null ? "—" : `${int(player.bestFo)} ФО`}</dd></div></dl></div>
      <section><h2>История дуэлей</h2>
        <div class="h2h-analysis-controls">
          <label>Сезон<select name="season">${h2hAnalyticsOptions(seasonOptions)}</select></label>
          <label>Турнир<select name="competition"></select></label>
          <label>Результат<select name="outcome">${h2hAnalyticsOptions([["all", "Все исходы"], ["win", "Победы"], ["draw", "Ничьи"], ["loss", "Поражения"], ["unknown", "Без результата"]])}</select></label>
        </div><div class="h2h-hall-duels" aria-live="polite"></div></section></div>`;
  }

  function bindH2hHallProfile(player) {
    const root = app.querySelector(".h2h-hall-profile");
    const controls = root.querySelector(".h2h-analysis-controls");
    const season = controls.querySelector('[name="season"]');
    const competition = controls.querySelector('[name="competition"]');
    const outcome = controls.querySelector('[name="outcome"]');
    const output = root.querySelector(".h2h-hall-duels");
    const update = () => {
      const available = player.duels.filter((duel) => season.value === "all" || duel.year === season.value);
      const selected = competition.value;
      const options = new Map(available.map(({ c }) => [String(c.id), h2hTitle(c)]));
      competition.innerHTML = h2hAnalyticsOptions([["all", "Все турниры"], ...options]);
      if (options.has(selected)) competition.value = selected;
      const rows = available.filter(({ c, outcome: result }) => (competition.value === "all" || String(c.id) === competition.value)
        && (outcome.value === "all" || (result || "unknown") === outcome.value)).reverse();
      const list = (games) => `<div class="h2h-season-entries">${games.map(({ c, m, board, outcome: result }) =>
        h2hDuelRow(c, m, board, result, h2hTitle(c))).join("")}</div>`;
      output.innerHTML = rows.length ? `<p class="lede">Найдено · ${int(rows.length)}. Счёт указан в порядке «игрок AREAL : соперник».</p>
        ${list(rows.slice(0, 12))}${rows.length > 12 ? `<details class="h2h-analysis-details">
          <summary>Более ранние дуэли · ${int(rows.length - 12)}</summary>${list(rows.slice(12))}</details>` : ""}`
        : '<p class="empty">Нет дуэлей с выбранными фильтрами.</p>';
    };
    controls.addEventListener("change", update);
    update();
  }

  async function franchisePage(ov, route) {
    const [snapshot, history] = await Promise.all([get("franchise"), get("franchise-history").catch(() => ({}))]);
    const data = { ...snapshot, competitions: snapshot.competitions || [], history };
    const order = (league) => ORDER.includes(league) ? ORDER.indexOf(league) : ORDER.length;
    const sorted = (data.competitions || []).slice().sort((a, b) => Number(a.kind === "cup") - Number(b.kind === "cup") || order(a.league) - order(b.league));
    const leagues = new Map([["all", "Все турниры"], ...sorted.map((c) => [c.league, LG_ABBR[c.league] || c.country])]);
    const selected = leagues.has(route.league) ? route.league : "all";
    const competitions = sorted.filter((c) => selected === "all" || c.league === selected);
    const analytics = route.tab === "analytics" ? h2hAnalyticsSeason(data, competitions, ov.profiles, route.season) : null;
    const hall = route.tab === "hall-of-fame" ? h2hHallRecords(data, ov.profiles) : null;
    const hasData = analytics ? analytics.competitions.length || analytics.seasons.length > 1
      : competitions.length || (["opponents", "hall-of-fame"].includes(route.tab) && Object.keys(history).length);
    const seasonTitle = analytics?.title || (route.tab === "opponents" && history[route.season]?.title) || data.title;
    const filters = [...leagues].map(([id, label]) => `<a href="${arealRoute(route.tab, id)}"${id === selected ? ' aria-current="page"' : ""}>${esc(label)}</a>`).join("");
    const source = /^https:\/\/fantasy-h2h\.ru\/api\/franchise\/season_info\/\d+\/566$/.test(data.source || "") ? data.source : "https://fantasy-h2h.ru/h2h";
    const view = H2H_ANALYTICS.some(([id]) => id === route.view) ? route.view : "boards";
    const heading = { matches: "Ближайшие матчи", opponents: "Соперники", analytics: "Аналитика H2H", "hall-of-fame": "Зал славы" }[route.tab] || "Сезон франшизы";
    app.innerHTML = `<div class="h2h-hero">${h2hCrest({ name: data.team || ov.team }, data.logos, true)}
        <div><p>${esc(data.team || ov.team)}${route.tab === "hall-of-fame" ? " · Все сезоны" : seasonTitle ? " · " + esc(seasonTitle) : ""}</p>
        <h1>${heading}</h1></div></div>
      ${arealTabs(route.tab, selected)}
      ${hasData ? `${hall ? h2hHallOfFame(data, hall, route.player) : route.tab === "opponents" ? h2hOpponentPage(data, route) : route.tab === "analytics"
        ? h2hAnalytics(analytics, view, selected) : `
        <nav class="h2h-filters" aria-label="Турниры франшизы">${filters}</nav>
        ${route.tab === "matches" ? h2hMatches(competitions, data) : h2hSeason(data, selected, competitions, ov.profiles)}`}
        <p class="h2h-source"><a href="${source}">Fantasy H2H</a> · ${dateTime(data.fetchedAt)} МСК</p>
        <dialog id="h2h-match-dialog" class="h2h-match-dialog" aria-labelledby="h2h-match-title">
          <div class="h2h-match-top"><h2 id="h2h-match-title">Составы и доски</h2>
            <button type="button" class="h2h-match-close" aria-label="Закрыть окно">×</button></div>
          <div class="h2h-match-content"></div></dialog>`
        : '<p class="empty">Данные Fantasy H2H пока не загружены.</p>'}`;
    if (app.querySelector("#h2h-match-dialog")) bindH2hMatchDialog(competitions, data, ov.profiles);
    if (app.querySelector(".h2h-analytics")) bindH2hAnalytics(analytics, data);
    if (app.querySelector(".h2h-hall-profile")) bindH2hHallProfile(hall.rows.find((p) => p.id === route.player));
    const search = app.querySelector("#h2h-opponent-search");
    if (search) search.addEventListener("input", () => {
      const query = search.value.trim().toLocaleLowerCase("ru").replace(/ё/g, "е");
      const rows = [...app.querySelectorAll("[data-opponent-name]")];
      rows.forEach((row) => { row.hidden = !row.dataset.opponentName.replace(/ё/g, "е").includes(query); });
      const upcoming = app.querySelector("#h2h-opponents-upcoming");
      if (upcoming) upcoming.hidden = Boolean(query);
      app.querySelector("#h2h-opponent-empty").hidden = rows.some((row) => !row.hidden);
    });
  }

  // ---------- роутер ----------
  async function render() {
    const route = parse();
    try {
      const ov = await get("overview");
      pickProfile(ov);
      renderNav(ov, route);
      foot.innerHTML = `Последнее обновление данных ${esc(dateTime(ov.builtAt))} МСК · время везде московское`;
      app.classList.toggle("wide", route.page === "areal" && route.tab === "overview");
      if (route.page === "t") await tournamentPage(route);
      else if (route.page === "areal" && route.tab !== "overview") await franchisePage(ov, route);
      else if (route.page === "data") dataPage(ov);
      else if (route.page === "rules") await rulesPage(route);
      else if (route.page === "areal") arealPage(ov);
      else await home(ov);
      document.title = `${route.page === "t" ? (ov.tournaments.find((x) => x.slug === route.slug)?.name + " — ") : route.tab === "season" ? "Сезон франшизы — " : route.tab === "matches" ? "Ближайшие матчи — " : route.tab === "opponents" ? "Соперники — " : route.tab === "analytics" ? "Аналитика H2H — " : route.tab === "hall-of-fame" ? "Зал славы — " : route.page === "data" ? "Данные — " : route.page === "rules" ? "Правила — " : route.page === "home" ? "Мои команды — " : ""}${ov.team || "AREAL FFC"}`;
    } catch (e) {
      app.innerHTML = `<div class="callout">Не удалось загрузить данные: ${esc(e.message)}. Обновите страницу через минуту — сайт мог как раз пересобираться.</div>`;
    }
  }
  let lastPage = "";
  window.addEventListener("hashchange", () => {
    const p = parse(); const key = p.page + (p.slug || (p.page === "areal" ? p.tab : ""))
      + (p.tab === "opponents" ? (p.season || "") + (p.opponent || "") : p.player || "");
    render().then(() => { if (key !== lastPage) { window.scrollTo(0, 0); app.focus({ preventScroll: true }); } lastPage = key; });
  });
  setInterval(() => document.querySelectorAll("[data-cd]").forEach((el) => {
    el.textContent = left(el.dataset.cd);
    const ms = new Date(el.dataset.cd) - Date.now();
    el.classList.toggle("soon", ms > 0 && ms < 864e5);
  }), 30000);
  render();
})();
