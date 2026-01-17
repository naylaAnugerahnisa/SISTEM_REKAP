// sync.js — IndexedDB -> Google Sheets (NO CORS, NO PREFLIGHT)
(function (window) {
  const GAS_ENDPOINT =
    "https://script.google.com/macros/s/AKfycbybnFOS762R_4LgKhHEesJeh7DXgI11lp2OKSu_Gx40uqNpC2ejlc-706cnvh6_iimb/exec";

  function isOnline() {
    return navigator.onLine;
  }

  async function getUnsynced() {
    const list = await RuaRasaDB.getAllTransactions();
    return (list || []).filter((t) => !t.synced);
  }

 async function markAsSynced(items) {
  items.forEach((it) => {
    it.synced = true;

    // 🔥 PENTING: jangan pernah simpan local_id null
    if (it.local_id == null) {
      delete it.local_id;
    }
  });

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
      const payload = {
  transactions: unsynced.map(t => ({
    local_id: t.local_id,
    cashier: t.cashier,
    no_telp: t.phone || "", // ⬅️ INI KUNCI
    product: t.product,
    quantity: t.quantity,
    payment: t.payment,
    timestamp: t.timestamp
  }))
};

console.log("DATA DIKIRIM:", payload);

await fetch(GAS_ENDPOINT, {
  method: "POST",
  mode: "no-cors",
  body: JSON.stringify(payload),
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
