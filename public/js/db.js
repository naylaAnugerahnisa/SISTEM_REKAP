/* ===============================
   DATABASE CONFIG (FINAL STABLE)
================================ */
const DB_NAME = "RuaRasaDB";
const DB_VERSION = 5;
const STORE_NAME = "transactions";

let db = null;

/* ===============================
   OPEN DATABASE
================================ */
function openDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (e) => {
      const dbx = e.target.result;
      let store;

      if (!dbx.objectStoreNames.contains(STORE_NAME)) {
        store = dbx.createObjectStore(STORE_NAME, {
          keyPath: "id",
          autoIncrement: true,
        });
      } else {
        store = e.target.transaction.objectStore(STORE_NAME);
      }

      if (!store.indexNames.contains("local_id")) {
        store.createIndex("local_id", "local_id", { unique: true });
      }
      if (!store.indexNames.contains("timestamp")) {
        store.createIndex("timestamp", "timestamp", { unique: false });
      }
      if (!store.indexNames.contains("synced")) {
        store.createIndex("synced", "synced", { unique: false });
      }
    };

    request.onsuccess = (e) => {
      db = e.target.result;
      console.log("✅ IndexedDB READY");
      resolve(db);
    };

    request.onerror = (e) => reject(e.target.error);
  });
}

/* ===============================
   ADD TRANSACTION (NEW)
================================ */
function addTransaction(data) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);

      const record = {
        local_id: crypto.randomUUID(), // 🔥 SELALU ADA
        product: data.product,
        quantity: Number(data.quantity || 0),
        phone: data.phone || null,
        unit_price: Number(data.unit_price || 0),
        total_price:
          Number(data.unit_price || 0) * Number(data.quantity || 0),
        payment: data.payment,
        cashier: data.cashier,
        timestamp: new Date().toISOString(),
        synced: false,
        closed_date: null,
      };

      const req = store.add(record);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   GET ALL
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
   UPDATE TRANSACTION
================================ */
function updateTransaction(data) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      if (!data.id || !data.local_id) {
        reject("Invalid update payload");
        return;
      }

      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(data);
      req.onsuccess = () => resolve(req.result);
      req.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   UPDATE MANY
================================ */
function updateTransactions(list) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);

      list.forEach((item) => {
        if (!item.local_id) item.local_id = crypto.randomUUID();
        store.put(item);
      });

      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   DELETE ONE
================================ */
function deleteTransaction(id) {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(Number(id));
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   CLEAR ALL
================================ */
function clearAllTransactions() {
  return openDB().then((db) => {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = (e) => reject(e.target.error);
    });
  });
}

/* ===============================
   DELETE DATABASE
================================ */
function deleteDatabase() {
  if (db) db.close();
  db = null;
  return indexedDB.deleteDatabase(DB_NAME);
}

window.RuaRasaDB = {
  openDB,
  addTransaction,
  getAllTransactions,
  updateTransaction,
  updateTransactions,
  deleteTransaction,
  clearAllTransactions,
  deleteDatabase,
};
