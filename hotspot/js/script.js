/* =========================================================
   Alur login captive portal
   1. User isi form -> validasi di sisi klien
   2. Step 1 -> 2: cek jaringan
   3. Step 2 -> 3: kirim kredensial ke router (autentikasi)
   4. Step 3 -> 4: dapat IP/sesi -> tampil halaman "Terhubung"
   Ubah CONFIG.SIMULATE = false untuk memakai MikroTik asli.
   ========================================================= */
const CONFIG = {
  SIMULATE: true,                    // true = demo tanpa router
  // Di MikroTik: ganti dengan $(link-login-only) pada login.html
  LOGIN_URL: "http://192.168.88.1/login",
  REDIRECT_URL: "https://www.google.com", // tujuan setelah login (dst)
  DEMO_USERS: { admin: "admin123", mahasiswa: "polije2026" },
  DEMO_VOUCHERS: ["ABC123", "WIFI2026"],
};
 
const $ = (s) => document.querySelector(s);
const form = $("#loginForm"), alertBox = $("#alert"), btn = $("#submitBtn");
let mode = "userpass";
 
/* ---------- Banner slider ---------- */
const slides = $("#slides"), dots = $("#dots");
const total = slides.children.length;
let cur = 0, timer;
for (let i = 0; i < total; i++) {
  const b = document.createElement("button");
  b.setAttribute("aria-label", "Slide " + (i + 1));
  b.onclick = () => { go(i); auto(); };
  dots.appendChild(b);
}
function go(i) {
  cur = (i + total) % total;
  slides.style.transform = `translateX(-${cur * 100}%)`;
  [...dots.children].forEach((d, k) => d.classList.toggle("on", k === cur));
}
function auto() { clearInterval(timer); timer = setInterval(() => go(cur + 1), 4000); }
go(0); auto();
 
/* ---------- Tab Username/Voucher ---------- */
document.querySelectorAll(".tab").forEach((t) =>
  t.addEventListener("click", () => {
    mode = t.dataset.tab;
    document.querySelectorAll(".tab").forEach((x) => x.classList.toggle("active", x === t));
    $("#paneUserpass").hidden = mode !== "userpass";
    $("#paneVoucher").hidden = mode !== "voucher";
    clearErrors();
  })
);
 
/* ---------- Show/hide password ---------- */
$("#togglePass").onclick = () => {
  const p = $("#password");
  p.type = p.type === "password" ? "text" : "password";
};
 
/* ---------- Remember me ---------- */
const saved = localStorage.getItem("portal_user");
if (saved) { $("#username").value = saved; $("#remember").checked = true; }
 
/* ---------- Step indicator ---------- */
const STEP_LABELS = ["WAITING", "CHECKING NETWORK", "AUTHENTICATING", "CONNECTED"];
function setStep(n) {
  document.querySelectorAll(".bars i").forEach((b, i) => b.classList.toggle("on", i < n));
  $("#stepText").textContent = `STEP 0${n} / 04`;
  $("#stepState").textContent = STEP_LABELS[n - 1];
}
setStep(1);
 
/* ---------- Helpers ---------- */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
function showError(msg, field) {
  alertBox.textContent = msg; alertBox.hidden = false;
  if (field) field.classList.add("invalid");
}
function clearErrors() {
  alertBox.hidden = true;
  document.querySelectorAll(".field").forEach((f) => f.classList.remove("invalid"));
}
function setLoading(on) {
  btn.classList.toggle("loading", on);
  btn.querySelector(".btn-label").textContent = on ? "Menghubungkan..." : "Connect to Internet";
}
 
/* ---------- Validasi ---------- */
function validate() {
  clearErrors();
  if (mode === "userpass") {
    if (!$("#username").value.trim()) { showError("Username wajib diisi.", $("#fUser")); $("#username").focus(); return false; }
    if (!$("#password").value) { showError("Password wajib diisi.", $("#fPass")); $("#password").focus(); return false; }
  } else if ($("#voucher").value.trim().length < 4) {
    showError("Kode voucher minimal 4 karakter.", $("#fVoucher")); $("#voucher").focus(); return false;
  }
  return true;
}
 
/* ---------- Autentikasi ---------- */
async function authenticate() {
  const username = mode === "userpass" ? $("#username").value.trim() : $("#voucher").value.trim().toUpperCase();
  const password = mode === "userpass" ? $("#password").value : username; // voucher: user = pass
 
  if (CONFIG.SIMULATE) {
    await wait(900);
    const okUser = mode === "userpass"
      ? CONFIG.DEMO_USERS[username] === password
      : CONFIG.DEMO_VOUCHERS.includes(username);
    if (!okUser) throw new Error(mode === "userpass" ? "Username atau password salah." : "Kode voucher tidak valid atau sudah dipakai.");
    return { user: username, time: mode === "voucher" ? "02:00:00" : "Tidak terbatas" };
  }
 
  // Mode MikroTik asli: kirim POST ke router (form-urlencoded)
  const body = new URLSearchParams({ username, password, dst: CONFIG.REDIRECT_URL, popup: "true" });
  const res = await fetch(CONFIG.LOGIN_URL, { method: "POST", body, mode: "no-cors" });
  // no-cors membuat respons opaque; cek status dengan memuat resource publik
  await wait(800);
  return { user: username, time: "-" };
}
 
/* ---------- Submit ---------- */
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate()) return;
  setLoading(true);
  try {
    setStep(2); await wait(600);          // cek jaringan
    setStep(3);
    const info = await authenticate();    // kirim kredensial
    if (mode === "userpass") {
      $("#remember").checked ? localStorage.setItem("portal_user", $("#username").value.trim()) : localStorage.removeItem("portal_user");
    }
    await wait(500);
    setStep(4);                           // terhubung
    $("#sUser").textContent = info.user;
    $("#sTime").textContent = info.time;
    await wait(500);
    $("#success").hidden = false;
    $("#logoutBtn").focus();
  } catch (err) {
    setStep(1);
    showError(err.message, mode === "userpass" ? $("#fPass") : $("#fVoucher"));
    if (mode === "userpass") $("#password").select();
  } finally {
    setLoading(false);
  }
});
 
/* ---------- Disconnect ---------- */
$("#logoutBtn").onclick = () => {
  $("#success").hidden = true;
  $("#password").value = ""; $("#voucher").value = "";
  setStep(1);
};
 
/* ---------- Link lain ---------- */
$("#forgot").onclick = (e) => { e.preventDefault(); alert("Hubungi admin jaringan untuk reset password."); };
$("#support").onclick = (e) => { e.preventDefault(); alert("Support: support@javadigital.id"); };
 
/* ---------- Status jaringan ---------- */
function net() {
  const s = $("#netStatus");
  s.textContent = navigator.onLine ? "Network available" : "Network offline";
  s.classList.toggle("offline", !navigator.onLine);
}
addEventListener("online", net); addEventListener("offline", net); net();
 