/* Dashboard data + charts for RuaRasa */
(function () {
  function qs(s) {
    return document.querySelector(s);
  }
  function qsa(s) {
    return Array.from(document.querySelectorAll(s));
  }
  function fmt(n) {
    try {
      return (Number(n) || 0).toLocaleString("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
      });
    } catch (e) {
      return "Rp 0";
    }
  }

  function aggDays(list, days) {
    var out = [];
    for (var i = days - 1; i >= 0; i--) {
      var d = new Date();
      d.setHours(0, 0, 0, 0);
      d.setDate(d.getDate() - i);
      var key = d.toISOString().slice(0, 10);
      var sum = 0;
      list.forEach(function (t) {
        if ((t.timestamp || "").slice(0, 10) === key)
          sum += Number(t.total_price || 0);
      });
      out.push({ key: key, sum: sum });
    }
    return out;
  }

  function renderHistoryTable(list) {
    var tbody = document.getElementById("dashboardHistoryBody");
    if (!tbody) return;
    tbody.innerHTML = (list || [])
      .map(function (tx) {
        var d = tx.timestamp ? new Date(tx.timestamp) : new Date();
        var time = d
          .toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
          .replace(":", ".");
        var dateShort = d
          .toLocaleDateString("en-GB", { day: "2-digit", month: "short" })
          .toUpperCase();
        var amount = fmt(
          Number(
            tx.total_price ||
              (tx.unit_price && tx.quantity ? tx.unit_price * tx.quantity : 0)
          )
        );
        return (
          "<tr>" +
          '<td><div style="font-weight:700">' +
          time +
          '</div><div style="font-size:12px;color:#9fb0af">' +
          dateShort +
          "</div></td>" +
          '<td><div style="font-weight:800">' +
          (tx.product || "-") +
          '</div><div style="font-size:12px;color:#9fb0af">@ Rp ' +
          Number(tx.unit_price || 0).toLocaleString("id-ID") +
          "</div></td>" +
          '<td style="text-align:center">' +
          (tx.quantity || 0) +
          "</td>" +
          '<td style="text-align:right">' +
          amount +
          "</td>" +
          '<td style="text-align:center">' +
          (tx.payment || "-") +
          "</td>" +
          "</tr>"
        );
      })
      .join("");
  }

  function topByCashier(list) {
    var map = {};
    list.forEach((t) => {
      var c = t.cashier || "—";
      map[c] = (map[c] || 0) + Number(t.total_price || 0);
    });
    var arr = Object.keys(map).map((k) => ({
      k: (v = k),
      name: k,
      sum: map[k],
    }));
    arr.sort((a, b) => b.sum - a.sum);
    return arr[0] || { name: "-", sum: 0 };
  }

  function paymentStats(list) {
    var m = {};
    list.forEach((t) => {
      var p = t.payment || "Other";
      m[p] = (m[p] || 0) + 1;
    });
    return m;
  }

  document.addEventListener("DOMContentLoaded", function () {
    var incomeCtx = qs("#incomeChart");

    // hide Top Kasir and Tren Penjualan per user request
    var topEl = qs(".top-dark");
    if (topEl) topEl.style.display = "none";
    var chartCard = qs(".chart-card");
    if (chartCard) chartCard.style.display = "none";

    function render(list) {
      list = list || [];
      var today = new Date().toISOString().slice(0, 10);
      var todayList = list.filter(
        (t) => (t.timestamp || "").slice(0, 10) === today
      );
      var sumToday = todayList.reduce(
        (s, t) => s + (Number(t.total_price) || 0),
        0
      );
      var txCount = todayList.length;
      var tickets = todayList.reduce(
        (s, t) => s + (Number(t.quantity) || 0),
        0
      );
      var pending = list.filter((t) => t.synced === false).length;

      qs("#sumToday").textContent = fmt(sumToday);
      qs("#txToday").textContent = txCount;
      qs("#pendingSync").textContent = pending;

      // Top Kasir intentionally hidden (no display)

      // compute separate counts for QRIS and CASH, and collect other methods
      var qrisCount = 0;
      var cashCount = 0;
      var otherPayments = {};
      list.forEach(function (t) {
        var p = (t.payment || "").toString();
        var pn = p.toLowerCase();
        if (pn === "qris") qrisCount++;
        else if (pn === "cash" || pn === "qash") cashCount++;
        else if (p) otherPayments[p] = (otherPayments[p] || 0) + 1;
      });

      qs("#qrisCount").textContent = qrisCount;
      qs("#cashCount").textContent = cashCount;

      // determine popular method across all methods
      var paymentsAll = Object.assign({}, otherPayments);
      if (qrisCount) paymentsAll["QRIS"] = qrisCount;
      if (cashCount) paymentsAll["CASH"] = cashCount;
      var popular =
        Object.keys(paymentsAll).sort(
          (a, b) => paymentsAll[b] - paymentsAll[a]
        )[0] || "-";
      qs("#popularMethod").textContent = popular;

      // render other methods summary (excluding QRIS/CASH)
      var ms = qs("#methodsSummary");
      if (ms) {
        ms.innerHTML = "";
        Object.keys(otherPayments).forEach(function (k) {
          var el = document.createElement("div");
          el.style.padding = "6px 10px";
          el.style.borderRadius = "8px";
          el.style.background = "#f1fbf6";
          el.style.color = "#ba9e30";
          el.style.fontWeight = "800";
          el.textContent = k + " " + otherPayments[k];
          ms.appendChild(el);
        });
      }

      // Tren penjualan (chart) intentionally disabled
      renderHistoryTable(list);
    }

    if (window.RuaRasaDB && RuaRasaDB.getAllTransactions) {
      RuaRasaDB.openDB()
        .then(() => RuaRasaDB.getAllTransactions())
        .then((list) => render(list))
        .catch((e) => {
          console.error(e);
          render([]);
        });
    } else {
      console.warn("RuaRasaDB not available");
      render([]);
    }
  });
})();

// Also render the history table whenever the dashboard script loads (keeps data in-sync)
if (window.RuaRasaDB && RuaRasaDB.getAllTransactions) {
  RuaRasaDB.openDB()
    .then(() => RuaRasaDB.getAllTransactions())
    .then(function (list) {
      try {
        if (typeof window !== "undefined") {
          /* no-op */
        }
      } catch (e) {} /* keep compatibility */
    })
    .catch(() => {});
}
