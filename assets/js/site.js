/* YALE — shared behaviour. Small on purpose: nav toggle, shrinking header, directions and review menus, tap counting, footer year. */
(function () {
  "use strict";

  // Used by the accessibility pass at the bottom of this file.
  var markNewTab = function (root) {
    root.querySelectorAll('a[target="_blank"]').forEach(function (a) {
      if (a.hasAttribute("aria-describedby")) return;
      if (/google\.[a-z.]+\/maps/i.test(a.getAttribute("href") || "") && !a.closest(".dir-sheet")) return;
      a.setAttribute("aria-describedby", "new-tab-note");
    });
  };

  // Mobile nav
  var toggle = document.querySelector(".nav-toggle");
  var nav = document.getElementById("site-nav");

  if (toggle && nav) {
    toggle.addEventListener("click", function () {
      var open = nav.classList.toggle("is-open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });

    // Close the menu after tapping a link
    nav.addEventListener("click", function (e) {
      if (e.target.tagName === "A") {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
      }
    });
  }

  // Header shrinks on scroll: full-size lockup at the top of the page,
  // compact bar as soon as you start reading.
  //
  // The header is position:fixed (html.hdr-fixed) and the body reserves its
  // height (--hdr-h at rest, --hdr-c when compact, animated together with
  // the bar), so the page slides up smoothly instead of jumping, and the
  // toggle can't feed back into the scroll position.
  var header = document.querySelector(".site-header");
  if (header) {
    var root = document.documentElement;
    var ticking = false;

    // Measure the bar in a given state without disturbing the real one:
    // a hidden clone with transitions switched off.
    var measure = function (compact) {
      var c = header.cloneNode(true);
      c.classList.toggle("is-compact", compact);
      c.removeAttribute("id");
      c.style.cssText = "position:absolute;left:0;right:0;top:0;visibility:hidden;pointer-events:none;transition:none";
      c.querySelectorAll("*").forEach(function (el) {
        el.style.transition = "none";
        el.classList.remove("is-open");
        el.removeAttribute("id");
      });
      document.body.appendChild(c);
      var h = c.offsetHeight;
      c.remove();
      return h;
    };

    var calibrate = function () {
      var f = measure(false), k = measure(true);
      if (!f || !k) return;
      root.style.setProperty("--hdr-h", f + "px");
      root.style.setProperty("--hdr-c", k + "px");
    };

    var setCompact = function (on) {
      header.classList.toggle("is-compact", on);
      root.classList.toggle("hdr-compact", on);
    };
    // Compact a few pixels in; expand again only at the very top.
    var sync = function () {
      var y = window.scrollY || window.pageYOffset;
      if (y > 12) setCompact(true);
      else if (y < 4) setCompact(false);
      ticking = false;
    };
    var onScroll = function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(sync); }
    };

    root.classList.add("hdr-fixed");
    calibrate();
    sync();
    window.addEventListener("scroll", onScroll, { passive: true });

    // Re-measure when anything that changes the bar's height settles:
    // viewport resize, web fonts arriving, the logo image loading.
    var recal = function () { calibrate(); sync(); };
    var resizeTimer;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer); resizeTimer = setTimeout(recal, 120);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(recal);
    var logo = header.querySelector(".brand-word img");
    if (logo && !logo.complete) logo.addEventListener("load", recal);
    window.addEventListener("load", recal);
  }

  // "Get directions" chooser: every Google Maps directions link on the site
  // opens a small menu (Apple Maps / Google Maps / Waze) instead. Without JS
  // the links still go straight to Google Maps.
  var ADDR = "2500 Yale Blvd SE, Albuquerque, NM 87106";
  var LL = "35.0543,-106.6217";
  var sheet, lastTrigger;

  var buildSheet = function () {
    sheet = document.createElement("div");
    sheet.className = "dir-sheet";
    sheet.hidden = true;
    sheet.innerHTML =
      '<div class="dir-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="dir-sheet-title">' +
        '<p class="dir-sheet__kicker">Get directions</p>' +
        '<h2 class="dir-sheet__title" id="dir-sheet-title">Yale Landing</h2>' +
        '<p class="dir-sheet__addr">' + ADDR + '</p>' +
        '<div class="dir-sheet__opts">' +
          '<a class="dir-sheet__opt" data-app="apple" target="_blank" rel="noopener">Apple Maps<span aria-hidden="true">&rarr;</span></a>' +
          '<a class="dir-sheet__opt" data-app="google" target="_blank" rel="noopener">Google Maps<span aria-hidden="true">&rarr;</span></a>' +
          '<a class="dir-sheet__opt" data-app="waze" target="_blank" rel="noopener">Waze<span aria-hidden="true">&rarr;</span></a>' +
        '</div>' +
        '<button type="button" class="dir-sheet__cancel">Cancel</button>' +
      '</div>';
    document.body.appendChild(sheet);
    markNewTab(sheet);
    sheet.addEventListener("click", function (e) {
      if (e.target === sheet || e.target.closest(".dir-sheet__cancel")) closeSheet();
      else if (e.target.closest(".dir-sheet__opt")) setTimeout(closeSheet, 50);
    });
    sheet.addEventListener("keydown", function (e) {
      if (e.key === "Escape") { e.preventDefault(); closeSheet(); return; }
      if (e.key !== "Tab") return;
      var f = sheet.querySelectorAll("a, button");
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
  };

  var openSheet = function (link) {
    if (!sheet) buildSheet();
    var q = "";
    try { q = new URL(link.href).searchParams.get("query") || ""; } catch (err) {}
    if (!q) q = ADDR;
    // "Perico's 2500 Yale Blvd SE ..." -> "Perico's"; plain address -> "Yale Landing"
    var name = q.split(/\s+2500\b/)[0].trim();
    if (!name || /^2500\b/.test(q)) name = "Yale Landing";
    sheet.querySelector(".dir-sheet__title").textContent = name;
    sheet.querySelector('[data-app="apple"]').href =
      "https://maps.apple.com/?daddr=" + encodeURIComponent(ADDR) + "&dirflg=d";
    sheet.querySelector('[data-app="google"]').href =
      "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(q);
    sheet.querySelector('[data-app="waze"]').href =
      "https://waze.com/ul?ll=" + LL + "&navigate=yes&zoom=17";
    lastTrigger = link;
    sheet.hidden = false;
    document.documentElement.classList.add("dir-open");
    requestAnimationFrame(function () { sheet.classList.add("is-open"); });
    sheet.querySelector(".dir-sheet__opt").focus({ preventScroll: true });
  };

  var closeSheet = function () {
    if (!sheet || sheet.hidden) return;
    sheet.classList.remove("is-open");
    document.documentElement.classList.remove("dir-open");
    setTimeout(function () { sheet.hidden = true; }, 180);
    if (lastTrigger) lastTrigger.focus({ preventScroll: true });
  };

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href*="google.com/maps"]');
    if (!a || a.closest(".dir-sheet")) return;
    e.preventDefault();
    openSheet(a);
  });

  // "Leave a review" chooser (home page): one button, three places to leave
  // it. Same sheet as the directions chooser. Without JS the button goes
  // straight to the Google review box.
  var REVIEW_LINKS = [
    ["Google review", "https://g.page/r/Cah1nrSxJyJ2EBM/review"],
    ["Apple review", "https://maps.apple.com/place?place-id=ID226433CBF5A189E"],
    ["Yelp review", "https://www.yelp.com/writeareview/biz/lWxITJ22WFNme1Yuj4XdXQ"]
  ];
  var revSheet, revTrigger;

  var closeRev = function () {
    if (!revSheet || revSheet.hidden) return;
    revSheet.classList.remove("is-open");
    document.documentElement.classList.remove("dir-open");
    setTimeout(function () { revSheet.hidden = true; }, 180);
    if (revTrigger) revTrigger.focus({ preventScroll: true });
  };

  var openRev = function (trigger) {
    if (!revSheet) {
      revSheet = document.createElement("div");
      revSheet.className = "dir-sheet rev-sheet";
      revSheet.hidden = true;
      revSheet.innerHTML =
        '<div class="dir-sheet__panel" role="dialog" aria-modal="true" aria-labelledby="rev-sheet-title">' +
          '<p class="dir-sheet__kicker">Leave a review</p>' +
          '<h2 class="dir-sheet__title" id="rev-sheet-title">Yale Landing</h2>' +
          '<p class="dir-sheet__addr">Been here? Pick one. It takes about a minute.</p>' +
          '<div class="dir-sheet__opts">' +
            REVIEW_LINKS.map(function (r) {
              return '<a class="dir-sheet__opt" href="' + r[1] + '" target="_blank" rel="noopener">' + r[0] +
                     '<span aria-hidden="true">&rarr;</span></a>';
            }).join("") +
          '</div>' +
          '<button type="button" class="dir-sheet__cancel">Cancel</button>' +
        '</div>';
      document.body.appendChild(revSheet);
      markNewTab(revSheet);
      revSheet.addEventListener("click", function (e) {
        if (e.target === revSheet || e.target.closest(".dir-sheet__cancel")) closeRev();
        else if (e.target.closest(".dir-sheet__opt")) setTimeout(closeRev, 50);
      });
      revSheet.addEventListener("keydown", function (e) {
        if (e.key === "Escape") { e.preventDefault(); closeRev(); return; }
        if (e.key !== "Tab") return;
        var f = revSheet.querySelectorAll("a, button");
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      });
    }
    revTrigger = trigger;
    revSheet.hidden = false;
    document.documentElement.classList.add("dir-open");
    requestAnimationFrame(function () { revSheet.classList.add("is-open"); });
    revSheet.querySelector(".dir-sheet__opt").focus({ preventScroll: true });
  };

  document.addEventListener("click", function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var t = e.target.closest && e.target.closest("[data-reviews]");
    if (!t) return;
    e.preventDefault();
    openRev(t);
  });

  // What people tap. One small event per tap on a link or button goes to
  // Google Analytics: the kind of tap, its label, and the part of the page it
  // sits in (Google Analytics adds the page itself). Phone numbers and email
  // addresses are never sent, only who they belong to. The taps that matter
  // most also go out under their own names so they can be counted on their
  // own: generate_lead (a tap to call, text or email about leasing),
  // get_directions, call_click, review_click and brochure_open.
  // src/privacy.html tells visitors about this. Change the two together.
  var LEASE_TEL = "15059489171", MAIN_TEL = "15052260002";
  var TENANT_TEL = { "15052472503": "Perico's", "15055277100": "Paleter\u00eda Cuauht\u00e9moc", "15052266068": "FMV Brewing" };
  var LEASING_PAGE = /(^|\/)lease(\/|\.html|$)|space/.test(location.pathname);
  var tidy = function (s, n) {
    return String(s || "").replace(/[←-⇿›»]/g, "").replace(/\s+/g, " ").trim().slice(0, n || 60);
  };
  var headingNear = function (el) {
    var box = el.closest("article, li, .card, section");
    while (box) {
      var h = box.querySelector("h1, h2, h3, h4");
      if (h) return tidy(h.textContent, 40);
      box = box.parentElement ? box.parentElement.closest("article, li, .card, section") : null;
    }
    return "";
  };
  var areaOf = function (el) {
    if (!el || !el.closest) return "page body";
    if (el.closest(".site-nav")) return "menu bar";
    if (el.closest(".site-header")) return "top bar";
    if (el.closest(".site-footer")) return "footer";
    if (el.closest(".hero, .page-hero")) return "main banner";
    if (el.closest(".lease-strip")) return "leasing strip";
    return headingNear(el) || "page body";
  };
  var track = function (name, p) {
    try { if (typeof window.gtag === "function") window.gtag("event", name, p); } catch (err) {}
  };

  document.addEventListener("click", function (e) {
    if (e.button !== 0 || !e.target.closest) return;
    var el = e.target.closest("a, button, [data-reviews]");
    if (!el) return;
    var href = el.getAttribute("href") || "";
    var p = {
      click_type: "button",
      click_label: tidy(el.getAttribute("aria-label") || el.textContent),
      click_area: areaOf(el)
    };
    var also = "", num, u, lease;

    if (el.matches(".dir-sheet__cancel")) {
      p.click_type = "menu_closed";
      p.click_area = el.closest(".rev-sheet") ? "review menu" : "directions menu";
    } else if (el.matches(".dir-sheet__opt") && el.closest(".rev-sheet")) {
      p.click_type = "review";
      p.click_method = tidy(el.textContent).split(" ")[0];
      p.click_area = areaOf(revTrigger);
      also = "review_click";
    } else if (el.matches(".dir-sheet__opt")) {
      p.click_type = "directions";
      p.click_method = el.getAttribute("data-app") || "";
      p.click_label = tidy(sheet && sheet.querySelector(".dir-sheet__title").textContent) || "Yale Landing";
      p.click_area = areaOf(lastTrigger);
      also = "get_directions";
    } else if (el.hasAttribute("data-reviews")) {
      p.click_type = "review_menu";
    } else if (/^(tel|sms):/i.test(href)) {
      num = href.replace(/\D/g, "");
      p.click_type = /^sms:/i.test(href) ? "text" : "call";
      p.click_label = num === LEASE_TEL ? "Leasing contact" : num === MAIN_TEL ? "Main line" : (TENANT_TEL[num] || headingNear(el) || "Tenant");
      also = (num === LEASE_TEL || (LEASING_PAGE && num === MAIN_TEL)) ? "generate_lead" : "call_click";
    } else if (/^mailto:/i.test(href)) {
      lease = /coeandpeterson/i.test(href);
      p.click_type = "email";
      p.click_label = lease ? "Leasing contact" : (headingNear(el) || "Tenant");
      if (lease || LEASING_PAGE) also = "generate_lead";
    } else if (/google\.[a-z.]+\/maps|maps\.apple\.com|waze\.com/i.test(href)) {
      p.click_type = "directions_menu";
    } else if (/leasing-brochure/i.test(href)) {
      p.click_type = "brochure";
      also = "brochure_open";
    } else if (el.tagName === "A" && href) {
      try { u = new URL(el.href, location.href); } catch (err) {}
      if (u && u.host !== location.host) {
        p.click_type = /grubhub|order\.online|doordash|ubereats|toasttab/i.test(u.host) ? "order_online"
          : /instagram|tiktok|facebook|twitter|(^|\.)x\.com/i.test(u.host) ? "social" : "outside_link";
        p.link_url = (u.host + u.pathname).slice(0, 100);
      } else if (u) {
        p.click_type = (u.pathname === location.pathname && u.hash) ? "jump_link"
          : /\.pdf$/i.test(u.pathname) ? "file" : "page_link";
        p.link_url = (u.pathname + u.hash).slice(0, 100);
      }
    } else if (el.matches(".nav-toggle")) {
      p.click_type = "menu_button";
    }

    track("site_click", p);
    if (also) track(also, p);
  }, true);

  // Accessibility pass (Dec 15, 2026)
  // Phone menu: Escape closes it and puts focus back on the Menu button.
  if (toggle && nav) {
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) {
        nav.classList.remove("is-open");
        toggle.setAttribute("aria-expanded", "false");
        toggle.focus();
      }
    });
  }

  // Links that open a new tab say so to screen readers. The note is attached
  // with aria-describedby, so the link's own words (and the label the tap
  // counter records) stay exactly as written. Map links on the page are left
  // out: they open the directions menu, not a tab.
  var tabNote = document.createElement("span");
  tabNote.id = "new-tab-note";
  tabNote.hidden = true;
  tabNote.textContent = "Opens in a new tab";
  document.body.appendChild(tabNote);
  markNewTab(document);

  // Home page food clips: play only while on screen, never for people who ask for less motion.
  (function () {
    var vids = document.querySelectorAll("video[data-autoplay]");
    if (!vids.length) return;
    var calm = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (calm || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else { v.pause(); }
      });
    }, { threshold: 0.35 });
    vids.forEach(function (v) { io.observe(v); });
  })();

  // Leasing enquiry: opens the visitor's own email app, addressed to the leasing contact.
  (function () {
    var f = document.getElementById("lease-form");
    if (!f) return;
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var name = f.elements.name.value.trim(), contact = f.elements.contact.value.trim();
      var note = f.querySelector(".lease-form__note");
      if (!name || !contact) {
        if (note) note.textContent = "Please add your name and a phone number or email first.";
        (name ? f.elements.contact : f.elements.name).focus();
        return;
      }
      var body = "Name: " + name + "\nPhone or email: " + contact + "\nType of business: " + f.elements.business.value.trim() +
        "\nSpace: " + f.elements.space.value + "\n\nSent from yalelandingabq.com/lease";
      try { if (typeof window.gtag === "function") window.gtag("event", "lease_form_email", { space: f.elements.space.value }); } catch (err) {}
      window.location.href = "mailto:ted@coeandpeterson.com?subject=" + encodeURIComponent("Yale Landing leasing enquiry") + "&body=" + encodeURIComponent(body);
    });
  })();

  // Footer year
  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
