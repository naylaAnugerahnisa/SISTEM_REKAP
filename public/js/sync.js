// sync.js — IndexedDB -> Google Sheets (NO CORS, NO PREFLIGHT)
(function (window) {
  const GAS_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbxf4SugX_7y2Xum02di5YU7-IAgCn2ZcJwI2q3mcSqE6QP9ZVpRk5EWryqmPPsmiVo/exec";

  function isOnline() {
    return navigator.onLine;
  }

  async function getUnsynced() {
    const list = await RuaRasaDB.getAllTransactions();
    return (list || []).filter((t) => !t.synced);
  }

  async function markAsSynced(items) {
    items.forEach((it) => (it.synced = true));
    return RuaRasaDB.updateTransactions(items);
  }

  async function syncOnce() {
    console.log("🔄 Sync dipanggil");

    if (!isOnline()) {
      if (window.AppUI && window.AppUI.showAlert)
        window.AppUI.showAlert("❌ Tidak ada koneksi internet");
      else alert("❌ Tidak ada koneksi internet");
      return;
    }

    const unsynced = await getUnsynced();

    if (!unsynced.length) {
      if (window.AppUI && window.AppUI.showAlert)
        window.AppUI.showAlert("ℹ️ Tidak ada data untuk disinkronkan");
      else alert("ℹ️ Tidak ada data untuk disinkronkan");
      return;
    }

    if (window.AppUI && window.AppUI.showConfirm) {
      const ok = await window.AppUI.showConfirm(
        `Sinkronkan ${unsynced.length} transaksi ke Google Sheets?`
      );
      if (!ok) return;
    } else {
      if (!confirm(`Sinkronkan ${unsynced.length} transaksi ke Google Sheets?`))
        return;
    }

    try {
      await fetch(GAS_ENDPOINT, {
        method: "POST",
        mode: "no-cors",
        body: JSON.stringify({ transactions: unsynced }),
      });

      await markAsSynced(unsynced);

      if (window.AppUI && window.AppUI.showAlert)
        window.AppUI.showAlert("✅ Sinkronisasi berhasil");
      else alert("✅ Sinkronisasi berhasil");
      if (typeof window.render === "function") window.render();
    } catch (err) {
      console.error("SYNC ERROR", err);
      if (window.AppUI && window.AppUI.showAlert)
        window.AppUI.showAlert("❌ Gagal sinkronisasi");
      else alert("❌ Gagal sinkronisasi");
    }
  }

  function autoSync() {
    if (isOnline()) {
      setTimeout(syncOnce, 500);
    }
  }

  // ===============================
  // 🔥 PASANG EVENT KE TOMBOL
  // ===============================
  document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("syncBtn");
    if (!btn) {
      console.error("❌ Tombol syncBtn tidak ditemukan");
      return;
    }

    btn.addEventListener("click", syncOnce);
    console.log("✅ Tombol Sync siap");
  });

  window.RuaRasaSync = {
    syncOnce,
    autoSync,
  };
})(window);
