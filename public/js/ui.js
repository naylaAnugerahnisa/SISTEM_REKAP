// Lightweight UI helpers: profile dropdown and counter buttons
(function () {
  function qs(sel, root) {
    return (root || document).querySelector(sel);
  }
  function qsa(sel, root) {
    return (root || document).querySelectorAll(sel);
  }

  var profileBtn = qs(".profile-btn");
  var profileDropdown = qs(".profile-dropdown");

  function openDropdown() {
    if (!profileDropdown) return;
    profileDropdown.classList.add("open");
    profileBtn && profileBtn.setAttribute("aria-expanded", "true");
  }
  function closeDropdown() {
    if (!profileDropdown) return;
    profileDropdown.classList.remove("open");
    profileBtn && profileBtn.setAttribute("aria-expanded", "false");
  }
  function toggleDropdown() {
    if (!profileDropdown) return;
    profileDropdown.classList.toggle("open");
    profileBtn &&
      profileBtn.setAttribute(
        "aria-expanded",
        profileDropdown.classList.contains("open") ? "true" : "false"
      );
  }

  document.addEventListener(
    "click",
    function (e) {
      if (profileBtn && profileBtn.contains(e.target)) {
        toggleDropdown();
        return;
      }
      if (profileDropdown && profileDropdown.contains(e.target)) return;
      closeDropdown();
    },
    { passive: true }
  );

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeDropdown();
  });

  // simple counter delegate for plus/minus buttons
  document.addEventListener("click", function (e) {
    var inc = e.target.closest('[data-action="inc"]');
    var dec = e.target.closest('[data-action="dec"]');
    if (!inc && !dec) return;
    var counter = e.target.closest(".counter");
    if (!counter) return;
    var input = counter.querySelector("input[type=number]");
    if (!input) return;
    var step = Number(input.step || 1);
    var min = Number(input.min || 0);
    var val = Number(input.value) || 0;
    if (inc) val = val + step;
    if (dec) val = Math.max(min, val - step);
    input.value = val;
    input.dispatchEvent(new Event("input"));
  });

  document.addEventListener("DOMContentLoaded", function () {
    /* ======================
     GREETING + PROFILE BADGE (2 HURUF)
  ====================== */
    const name = localStorage.getItem("cashier_name") || "";
    const greeting = document.getElementById("greeting");
    const badge = document.querySelector(".profile-badge");

    if (name) {
      if (greeting) greeting.textContent = "Halo, " + name;

      if (badge) {
        const parts = name.trim().split(/\s+/);

        let initials = "";

        if (parts.length >= 2) {
          // Ambil huruf pertama kata pertama & kedua
          initials =
            parts[0].charAt(0).toUpperCase() + parts[1].charAt(0).toUpperCase();
        } else {
          // Jika cuma 1 kata, ambil 2 huruf pertama
          initials = parts[0].substring(0, 2).toUpperCase();
        }

        badge.textContent = initials;
      }
    }

    /* ======================
     LOGOUT
  ====================== */
    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        localStorage.clear();
        window.location.href = "login.html";
      });
    }
    // Dropdown logout links: clear cashier_name then navigate to login
    const logoutLinks = document.querySelectorAll(".logout-link");
    if (logoutLinks && logoutLinks.length) {
      logoutLinks.forEach(function (lnk) {
        lnk.addEventListener("click", function (ev) {
          ev.preventDefault && ev.preventDefault();
          try {
            localStorage.removeItem("cashier_name");
          } catch (e) {}
          window.location.href = "login.html";
        });
      });
    }

    // Highlight profile dropdown item that matches current page
    try {
      const currentFile =
        (window.location.pathname || "").split("/").pop() || "index.html";
      const pdItems = document.querySelectorAll(".pd-card .pd-item");
      if (pdItems && pdItems.length) {
        pdItems.forEach(function (item) {
          const href = item.getAttribute("href") || "";
          const target = href.split("/").pop();
          if (target === currentFile) item.classList.add("active");
          else item.classList.remove("active");
        });
      }
    } catch (e) {
      // ignore
    }
  });

  // expose
  // simple centered alert / confirm UI
  let _overlay = null;

  function _createOverlay() {
    if (_overlay) return _overlay;
    const el = document.createElement("div");
    el.className = "app-alert-overlay";
    el.innerHTML = `
      <div class="app-alert-box" role="dialog" aria-modal="true">
        <div class="app-alert-body"></div>
        <div class="app-alert-actions"></div>
      </div>`;
    document.body.appendChild(el);
    _overlay = el;
    return el;
  }

  function showAlert(message, opts) {
    opts = opts || {};
    const overlay = _createOverlay();
    const body = overlay.querySelector(".app-alert-body");
    const actions = overlay.querySelector(".app-alert-actions");
    body.innerHTML = message;
    actions.innerHTML = '<button class="btn" data-ok>OK</button>';
    overlay.style.display = "flex";
    return new Promise((resolve) => {
      const ok = overlay.querySelector("[data-ok]");
      function cleanup() {
        overlay.style.display = "none";
        ok.removeEventListener("click", onOk);
      }
      function onOk() {
        cleanup();
        resolve();
      }
      ok.addEventListener("click", onOk);
    });
  }

  function showConfirm(message) {
    const overlay = _createOverlay();
    const body = overlay.querySelector(".app-alert-body");
    const actions = overlay.querySelector(".app-alert-actions");
    body.innerHTML = message;
    actions.innerHTML =
      '<button class="btn outline" data-no>Tidak</button><button class="btn" data-yes>Ya</button>';
    overlay.style.display = "flex";
    return new Promise((resolve) => {
      const yes = overlay.querySelector("[data-yes]");
      const no = overlay.querySelector("[data-no]");
      function cleanup() {
        overlay.style.display = "none";
        yes.removeEventListener("click", onYes);
        no.removeEventListener("click", onNo);
      }
      function onYes() {
        cleanup();
        resolve(true);
      }
      function onNo() {
        cleanup();
        resolve(false);
      }
      yes.addEventListener("click", onYes);
      no.addEventListener("click", onNo);
    });
  }

  window.AppUI = {
    openDropdown,
    closeDropdown,
    toggleDropdown,
    showAlert,
    showConfirm,
  };
})();
