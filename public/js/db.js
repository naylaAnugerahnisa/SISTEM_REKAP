/* ===============================
   DATABASE CONFIG
================================ */
const DB_NAME = "RuaRasaDB";
const DB_VERSION = 3;
const STORE_NAME = "transactions";

let db = null;

/* ===============================
   OPEN DATABASE
================================ */
function openDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = function (event) {
      const dbx = event.target.result;
      const tx = event.target.transaction;

      if (!dbx.objectStoreNames.contains(STORE_NAME)) {
        const store = dbx.createObjectStore(STORE_NAME, {
          keyPath: "id",
          autoIncrement: true,
        });

        store.createIndex("product", "product", { unique: false });
        store.createIndex("payment", "payment", { unique: false });
        store.createIndex("cashier", "cashier", { unique: false });
        store.createIndex("timestamp", "timestamp", { unique: false });
        store.createIndex("synced", "synced", { unique: false });
        store.createIndex("closed_date", "closed_date", { unique: false });
        store.createIndex("local_id", "local_id", { unique: true });
      } else {
        // ensure missing indexes are created during upgrade
        const store = tx.objectStore(STORE_NAME);
        if (!store.indexNames.contains("closed_date")) {
          store.createIndex("closed_date", "closed_date", { unique: false });
        }
        if (!store.indexNames.contains("local_id")) {
          store.createIndex("local_id", "local_id", { unique: true });
        }
      }
    };

    request.onsuccess = function (event) {
      db = event.target.result;
      console.log("✅ IndexedDB siap");
      resolve(db);
    };

    request.onerror = function (event) {
      reject(event.target.error);
    };
  });
}

/* ===============================
   ADD TRANSACTION
================================ */
function addTransaction(data) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);

      const record = {
        product: data.product,
        quantity: Number(data.quantity),
        unit_price: data.unit_price
          ? Number(data.unit_price)
          : data.unitPrice
          ? Number(data.unitPrice)
          : 0,
        total_price: data.total_price
          ? Number(data.total_price)
          : data.unit_price || data.unitPrice
          ? Number(data.unit_price || data.unitPrice) *
            Number(data.quantity || 0)
          : 0,
        payment: data.payment,
        cashier: data.cashier,
        timestamp: data.timestamp || new Date().toISOString(),
        synced: data.synced ?? false,
        closed_date: data.closed_date ?? null,
        local_id: data.local_id || null,
      };

      // if local_id provided, check for existing record to avoid duplicates
      if (record.local_id) {
        try {
          const idxReq = store.index("local_id").get(record.local_id);
          idxReq.onsuccess = function (ev) {
            const existing = ev.target.result;
            if (existing) {
              // merge and update
              const merged = Object.assign({}, existing, record);
              const putReq = store.put(merged);
              putReq.onsuccess = function (ev2) {
                resolve(existing.id);
              };
              putReq.onerror = function (ev2) {
                reject(ev2.target.error);
              };
            } else {
              const addReq = store.add(record);
              addReq.onsuccess = function (ev2) {
                resolve(addReq.result);
              };
              addReq.onerror = function (ev2) {
                reject(ev2.target.error);
              };
            }
          };
          idxReq.onerror = function (ev) {
            reject(ev.target.error);
          };
        } catch (err) {
          // fallback: try add
          const addReq = store.add(record);
          addReq.onsuccess = () => resolve(addReq.result);
          addReq.onerror = (e) => reject(e.target.error);
        }
      } else {
        const addReq = store.add(record);
        addReq.onsuccess = () => resolve(addReq.result);
        addReq.onerror = (e) => reject(e.target.error);
      }
    });
  });
}

/* ===============================
   GET ALL TRANSACTIONS
================================ */
function getAllTransactions() {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();

      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   DELETE TRANSACTION
================================ */
function deleteTransaction(id) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   CLEAR ALL TRANSACTIONS
================================ */
function clearAllTransactions() {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = function () {
        // resolve when clear completes
      };
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
      req.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   DELETE ENTIRE DATABASE
   Use when user wants to purge DB metadata and all stores.
================================ */
function deleteDatabase() {
  return new Promise((resolve, reject) => {
    // close existing connection first
    try {
      if (db) {
        db.close();
        db = null;
      }
    } catch (e) {}

    const req = indexedDB.deleteDatabase(DB_NAME);
    req.onsuccess = function () {
      resolve();
    };
    req.onblocked = function () {
      // if blocked, still resolve but warn
      resolve();
    };
    req.onerror = function (e) {
      reject(e.target.error);
    };
  });
}

/* ===============================
   UPDATE TRANSACTION
================================ */
function updateTransaction(data) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(data);
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   UPDATE MANY TRANSACTIONS
================================ */
function updateTransactions(list = []) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      list.forEach((item) => store.put(item));
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   EXPOSE TO GLOBAL (WAJIB)
================================ */
window.RuaRasaDB = {
  openDB,
  addTransaction,
  getAllTransactions,
  deleteTransaction,
  clearAllTransactions,
  deleteDatabase,
  updateTransaction,
  updateTransactions,
};
