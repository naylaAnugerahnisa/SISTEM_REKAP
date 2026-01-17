document.addEventListener("DOMContentLoaded", function () {
  /* =========================
     AUTH CHECK
  ========================= */
  function ensureLoggedIn() {
    const name = localStorage.getItem("cashier_name");
    if (!name) {
      window.location.href = "login.html";
      return null;
    }
    return name;
  }
  ensureLoggedIn();

  // current editing transaction (used to preserve fields like phone)
  let currentEditTx = null;

  /* =========================
     UTILITIES
  ========================= */
  function formatRupiah(n) {
    return (Number(n) || 0).toLocaleString("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    });
  }

  /* =========================
     RENDER TABLE
  ========================= */
  async function render() {
    const tbody = document.getElementById("historyBody");
    if (!tbody) return;

    if (!window.RuaRasaDB) {
      tbody.innerHTML = `
        <tr>
            <td colspan="9" style="text-align:center;padding:18px">
            Database tidak tersedia
          </td>
        </tr>`;
      return;
    }

    try {
      await RuaRasaDB.openDB();
      let list = await RuaRasaDB.getAllTransactions();

      if (!list || !list.length) {
        tbody.innerHTML = `
          <tr>
            <td colspan="9" style="text-align:center;padding:18px">
              Belum ada transaksi
            </td>
          </tr>`;
        document.querySelector(".total-count").textContent = "0";
        return;
      }

      // ✅ INI SATU-SATUNYA PERBAIKAN
      // 🔥 DATA TERBARU DI ATAS (TANPA UBAH TAMPILAN)
      list.sort(function (a, b) {
        return new Date(b.timestamp || 0) - new Date(a.timestamp || 0);
      });

      renderListIntoTable(list);
    } catch (err) {
      console.error("[history] render failed", err);
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align:center;padding:18px">
            Gagal memuat riwayat
          </td>
        </tr>`;
    }
  }

  function renderListIntoTable(list) {
    const tbody = document.getElementById("historyBody");

    tbody.innerHTML = list
      .map((tx) => {
        const d = tx.timestamp ? new Date(tx.timestamp) : new Date();

        const time = d
          .toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
          .replace(":", ".");

        const date = d
          .toLocaleDateString("id-ID", {
            day: "2-digit",
            month: "short",
          })
          .toUpperCase();

        const qty = Number(tx.quantity || 0);
        const unit = Number(tx.unit_price || 0);
        const total = formatRupiah(tx.total_price || unit * qty);
        const status = tx.synced ? "SYNCED" : "LOCAL";
        const id = tx.id || tx.local_id;
        const paymentLabel = tx.payment || "-";
        const pLower = (paymentLabel || "").toString().toLowerCase();
        const methodClass =
          pLower === "cash" || pLower === "qash"
            ? "badge-method badge-cash"
            : "badge-method";

        return `
        <tr>
          <td data-label="TANGGAL">
            <div class="date-small">${date}</div>
          </td>

          <td data-label="WAKTU">
            <div class="time-large">${time}</div>
          </td>

          <td data-label="PRODUK">
            <strong>${tx.product || "-"}</strong>
          </td>

          <td data-label="NOMOR HP">
            ${tx.phone || tx.phone_number || "-"}
          </td>

          <td data-label="JUMLAH">
            <span class="hi-qty">${qty}</span>
          </td>

          <td data-label="TOTAL">
            ${total}
          </td>

          <td data-label="METODE">
            <span class="${methodClass}">${paymentLabel}</span>
          </td>

          <td data-label="STATUS">
            <span class="badge badge-local">${status}</span>
          </td>

          <td data-label="AKSI">
            <button class="btn small" data-action="edit" data-id="${id}">Edit</button>
            <button class="btn small outline danger" data-action="delete" data-id="${id}">Hapus</button>
          </td>
        </tr>`;
      })
      .join("");

    document.querySelector(".total-count").textContent = list.length;
  }

  /* =========================
     EDIT & DELETE
  ========================= */
  document.addEventListener("click", async function (e) {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const id = btn.dataset.id;

    await RuaRasaDB.openDB();
    const list = await RuaRasaDB.getAllTransactions();
    const tx = list.find(
      (t) => String(t.id) === String(id) || String(t.local_id) === String(id)
    );

    if (!tx) {
      if (window.AppUI && window.AppUI.showAlert)
        window.AppUI.showAlert("Transaksi tidak ditemukan");
      else alert("Transaksi tidak ditemukan");
      return;
    }

    if (action === "edit") {
      openEditModal(tx);
    }

    if (action === "delete") {
      if (window.AppUI && window.AppUI.showConfirm) {
        const ok = await window.AppUI.showConfirm("Yakin hapus transaksi ini?");
        if (!ok) return;
      } else {
        if (!confirm("Yakin hapus transaksi ini?")) return;
      }
      await RuaRasaDB.deleteTransaction(tx.id || tx.local_id);
      render();
    }
  });

  /* =========================
     EDIT MODAL
  ========================= */
  function openEditModal(tx) {
    const modal = document.getElementById("editModal");
    if (modal) {
      modal.style.display = "flex";
      modal.setAttribute("aria-hidden", "false");
      modal.classList.add("open");
    }

    document.getElementById("editId").value = tx.id || tx.local_id || "";
    document.getElementById("editProduct").value = tx.product;
    document.getElementById("editQty").value = tx.quantity;
    document.getElementById("editPayment").value = tx.payment;
    // populate phone input in modal and keep reference to original tx
    const editPhoneEl = document.getElementById("editPhone");
    if (editPhoneEl) editPhoneEl.value = tx.phone || tx.phone_number || "";
    currentEditTx = tx;

    // show delete button in modal and attach handler
    const editDelete = document.getElementById("editDelete");
    if (editDelete) {
      editDelete.style.display = "inline-block";
      editDelete.onclick = async function () {
        if (window.AppUI && window.AppUI.showConfirm) {
          const ok = await window.AppUI.showConfirm(
            "Yakin hapus transaksi ini?"
          );
          if (!ok) return;
        } else {
          if (!confirm("Yakin hapus transaksi ini?")) return;
        }
        await RuaRasaDB.deleteTransaction(tx.id || tx.local_id);
        const m = document.getElementById("editModal");
        if (m) {
          m.style.display = "none";
          m.setAttribute("aria-hidden", "true");
          m.classList.remove("open");
        }
        editDelete.style.display = "none";
        render();
      };
    }
  }

  document.getElementById("editCancel").onclick = () => {
    const m = document.getElementById("editModal");
    if (m) {
      m.style.display = "none";
      m.setAttribute("aria-hidden", "true");
      m.classList.remove("open");
    }
    const editDeleteBtn = document.getElementById("editDelete");
    if (editDeleteBtn) editDeleteBtn.style.display = "none";
  };

  document.getElementById("editForm").onsubmit = async function (e) {
    e.preventDefault();

    const id = document.getElementById("editId").value;
    const product = document.getElementById("editProduct").value;
    const qty = Number(document.getElementById("editQty").value);
    const payment = document.getElementById("editPayment").value;
    const phone =
      document.getElementById("editPhone") &&
      document.getElementById("editPhone").value
        ? document.getElementById("editPhone").value.trim()
        : (currentEditTx &&
            (currentEditTx.phone || currentEditTx.phone_number)) ||
          null;

    const priceMap = {
      "Immersive Studio": 25000,
      "Kid Zone": 20000,
    };

    const unit = priceMap[product] || 0;

    // preserve existing fields from the original tx (local_id, cashier, synced)
    const payload = {
      id: Number(id),
      local_id: currentEditTx.local_id, // ✅ JANGAN PERNAH DIUBAH
      product,
      quantity: qty,
      unit_price: unit,
      total_price: unit * qty,
      payment,
      phone: phone,
      cashier: currentEditTx.cashier,
      timestamp: new Date().toISOString(),
      synced: currentEditTx.synced,
      closed_date: currentEditTx.closed_date ?? null,
    };

    await RuaRasaDB.updateTransaction(payload);

    const m = document.getElementById("editModal");
    if (m) {
      m.style.display = "none";
      m.setAttribute("aria-hidden", "true");
      m.classList.remove("open");
    }
    // hide modal delete button after save
    const editDeleteBtn = document.getElementById("editDelete");
    if (editDeleteBtn) editDeleteBtn.style.display = "none";
    // clear currentEditTx reference and re-render
    currentEditTx = null;
    render();
  };

  // Hapus semua transaksi
  const deleteAllBtn = document.getElementById("deleteAllBtn");
  if (deleteAllBtn) {
    deleteAllBtn.onclick = async function () {
      if (window.AppUI && window.AppUI.showConfirm) {
        const ok = await window.AppUI.showConfirm(
          "Yakin hapus SEMUA transaksi? Tindakan ini tidak dapat dibatalkan."
        );
        if (!ok) return;
      } else {
        if (
          !confirm(
            "Yakin hapus SEMUA transaksi? Tindakan ini tidak dapat dibatalkan."
          )
        )
          return;
      }
      // try to delete entire DB for a full reset; fall back to clearing store
      if (RuaRasaDB.deleteDatabase) {
        try {
          await RuaRasaDB.deleteDatabase();
        } catch (e) {
          console.warn(
            "deleteDatabase failed, falling back to clearAllTransactions",
            e
          );
          await RuaRasaDB.clearAllTransactions();
        }
      } else {
        await RuaRasaDB.clearAllTransactions();
      }
      // reload the page to ensure UI + DB connection reset
      window.location.reload();
    };
  }

  /* =========================
     INIT
  ========================= */
  render();
});
