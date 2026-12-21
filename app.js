/* ===== SYNTHETIC DATA (edit these to change the demo) ===== */
var PAYMENTS = [
  { id: 0, payee: "Lim & Sons Supplies Pte Ltd", amount: 48500, ref: "INV-2291", rhythm: "You usually pay this supplier about S$11,000 a month to the same account.",
    signals: [
      { text: "Payee name matches the registered company", level: "Match", points: 0 },
      { text: "Bank details changed 2 days ago", level: "High", points: 35 },
      { text: "Network pattern: account receives many unrelated inflows, then cashes out", level: "High", points: 30 },
      { text: "Amount is about 4x your usual payment to this payee", level: "Medium", points: 12 },
      { text: "Invoice layout and wording differ from the last 6 invoices", level: "Medium", points: 5 }
    ],
    action: "Hold, then call the supplier on the number from past invoices, not the one on this invoice." },
  { id: 1, payee: "Kestrel Marine Pte Ltd", amount: 12000, ref: "INV-2288", rhythm: "Regular payee. Usual amount and timing.",
    signals: [{ text: "Known payee, usual amount, usual timing", level: "Match", points: 0 }, { text: "Bank details unchanged for 14 months", level: "Match", points: 8 }],
    action: "No extra check needed." },
  { id: 2, payee: "Monthly payroll", amount: 31200, ref: "PAY-DEC", rhythm: "Matches last month's payroll file.",
    signals: [{ text: "Matches previous payroll file within 2%", level: "Match", points: 5 }],
    action: "No extra check needed." },
  { id: 3, payee: "Tan Logistics (new payee)", amount: 9800, ref: "INV-0031", rhythm: "First payment to this payee.",
    signals: [
      { text: "New payee, no payment history", level: "Medium", points: 20 },
      { text: "Payee created and payment submitted by the same user", level: "Medium", points: 25 },
      { text: "Payee found in the company register, registered 3 years ago", level: "Match", points: 10 }
    ],
    action: "Ask a second approver to confirm the payee is genuine." }
];

var CUSTOMERS = [
  { name: "Kestrel Marine", term: 45, history: [38, 37, 39, 38, 40, 38], invoice: 74000, age: 20 },
  { name: "Harbour Build", term: 60, history: [40, 41, 39, 43, 45, 47], invoice: 38000, age: 49 },
  { name: "Orion Fit-out", term: 60, history: [57, 58, 59, 58, 58, 58], invoice: 26000, age: 50 },
  { name: "NewCo Builders", term: 30, history: [28, 31, 29], invoice: 14000, age: 15 }
];
var START_BALANCE = 60000;
var OUTFLOWS = [25000, 35000, 25000, 70000, 30000, 25000];
var MIN_HISTORY = 6;

/* ===== LOGIC (no screen code, so it can be tested on its own) ===== */
function avg(a) { return a.reduce(function (s, x) { return s + x; }, 0) / a.length; }

function riskScore(p) {
  var s = p.signals.reduce(function (t, x) { return t + x.points; }, 0);
  return Math.min(100, s);
}
function band(score, threshold) {
  if (score >= Math.max(threshold, 60) + 10) return "High";
  if (score >= threshold) return "Medium";
  return "Normal";
}

function analyseCustomer(c) {
  var n = c.history.length;
  if (n < MIN_HISTORY) {
    return { c: c, status: "NoData", label: "Not enough history", predicted: null, headroom: null, trend: null,
      reason: "Only " + n + " past invoices. At least " + MIN_HISTORY + " are needed before a prediction." };
  }
  var last3 = c.history.slice(-3), prev3 = c.history.slice(-6, -3);
  var predicted = Math.round(avg(last3));
  var trend = Math.round(avg(last3) - avg(prev3));
  var headroom = c.term - predicted;
  var overdue = c.age > predicted + 3;
  var status = "OnTrack", label = "On track", reason;
  if (overdue || trend >= 5) {
    status = "Slipping"; label = "Slipping";
    reason = "Usually pays around day " + predicted + ", trend " + (trend >= 0 ? "+" : "") + trend + " days vs earlier invoices" + (overdue ? ", and is now on day " + c.age + " unpaid." : ".");
  } else if (headroom <= 3) {
    status = "Thin"; label = "Thin headroom";
    reason = "Usually pays on day " + predicted + " of " + c.term + ". Only " + headroom + " days to act before it is overdue.";
  } else {
    reason = "Usually pays around day " + predicted + " of " + c.term + ". Stable.";
  }
  return { c: c, status: status, label: label, predicted: predicted, headroom: headroom, trend: trend, reason: reason };
}

function weekOf(daysFromNow) { return Math.max(1, Math.ceil(daysFromNow / 7)); }

function forecast(analyses, buffer) {
  var weeks = OUTFLOWS.length;
  var hi = [], ex = [], lo = [];
  var bh = START_BALANCE, be = START_BALANCE, bl = START_BALANCE;
  for (var w = 1; w <= weeks; w++) {
    var inHi = 0, inEx = 0, inLo = 0;
    analyses.forEach(function (a) {
      var base = a.predicted === null ? a.c.term : a.predicted;
      var remaining = a.status === "Slipping" && a.c.age > base ? 10 : base - a.c.age;
      var wk = weekOf(remaining);
      if (wk === w) inHi += a.c.invoice;
      var wkEx = a.status === "Slipping" ? wk + 2 : wk;
      if (wkEx === w) inEx += a.c.invoice;
      if (a.status === "OnTrack" && wk === w) inLo += a.c.invoice;
    });
    bh += inHi - OUTFLOWS[w - 1];
    be += inEx - OUTFLOWS[w - 1];
    bl += inLo - OUTFLOWS[w - 1];
    hi.push(bh); ex.push(be); lo.push(bl);
  }
  var minEx = Math.min.apply(null, ex), minLo = Math.min.apply(null, lo);
  var wkMin = ex.indexOf(minEx) + 1;
  var weather = minEx < 0 ? "Stormy" : (minEx < buffer ? "Cloudy" : "Sunny");
  return { hi: hi, ex: ex, lo: lo, minEx: minEx, minLo: minLo, weekMin: wkMin, weather: weather };
}

if (typeof module !== "undefined") { module.exports = { riskScore: riskScore, band: band, analyseCustomer: analyseCustomer, forecast: forecast, CUSTOMERS: CUSTOMERS, PAYMENTS: PAYMENTS }; }

/* ===== SCREEN CODE ===== */
if (typeof document !== "undefined") {
  var state = { sel: 0, aiOn: true, threshold: 40, buffer: 40, audit: [], penny: {} };
  var $ = function (id) { return document.getElementById(id); };
  function esc(t) { return String(t).replace(/[&<>"']/g, function (m) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[m]; }); }
  function money(n) { var r = Math.round(n); return (r < 0 ? "-" : "") + "S$" + Math.abs(r).toLocaleString("en-SG"); }
  function log(who, event) {
    state.audit.unshift({ t: new Date().toLocaleTimeString("en-SG"), who: who, e: event });
    renderAudit();
  }

  function renderList() {
    $("ai-note").textContent = state.aiOn ? "AI checks are on. Only unusual payments are flagged." : "AI checks are switched off by the owner. Review every payment manually.";
    $("list").innerHTML = PAYMENTS.map(function (p) {
      var b = state.aiOn ? band(riskScore(p), state.threshold) : "Normal";
      var tag = state.aiOn ? (b === "Normal" ? "Normal" : b + " risk") : "Manual";
      return '<div class="item' + (p.id === state.sel ? " sel" : "") + '" role="button" tabindex="0" data-id="' + p.id + '"><span>' + esc(p.payee) + "<br><small>" + money(p.amount) + " · " + esc(p.ref) + '</small></span><span class="pill ' + b + '">' + tag + "</span></div>";
    }).join("");
    Array.prototype.forEach.call($("list").querySelectorAll(".item"), function (el) {
      el.onclick = function () { state.sel = +el.dataset.id; renderList(); renderDetail(); };
      el.onkeydown = function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); el.click(); } };
    });
  }

  function renderDetail() {
    var p = PAYMENTS[state.sel], score = riskScore(p), b = band(score, state.threshold);
    var html = "<h2>" + esc(p.payee) + "</h2><p class='muted'>" + money(p.amount) + " · " + esc(p.ref) + "</p>";
    if (!state.aiOn) {
      html += "<div class='note'>AI checks are off. No risk score is shown. Verify this payment manually.</div>";
    } else {
      html += "<p>Risk score <b>" + score + " / 100</b> <span class='pill " + b + "'>" + (b === "Normal" ? "Normal" : b + " risk") + "</span></p>";
      html += p.signals.map(function (s) { return "<div class='sig'><span>" + esc(s.text) + "</span><span class='pill " + s.level + "'>" + s.level + "</span></div>"; }).join("");
      html += "<div class='why'><b>Why this was flagged</b><br>" + (b === "Normal" ? "Nothing unusual compared with your normal pattern." : "The signals above add up to a score of " + score + ". The AI recommends a check and does not block the payment.") + "<br><br><b>Your normal pattern:</b> " + esc(p.rhythm) + "<br><b>Suggested step:</b> " + esc(p.action) + "</div>";
    }
    html += "<div class='btns'><button class='act' id='a-hold'>Hold and call</button><button class='act' id='a-penny'>Send Penny Proof</button><button class='act' id='a-esc'>Ask second approver</button><button class='act primary' id='a-ok'>Approve</button></div><p class='muted' id='msg' aria-live='polite'></p>";
    $("detail").innerHTML = html;
    var m = function (t) { $("msg").textContent = t; };
    $("a-hold").onclick = function () { m("Payment held. Call the supplier on a number you already know."); log("Approver", "Held " + p.ref + " for callback"); };
    $("a-esc").onclick = function () { m("Second approver notified, with the reasons attached."); log("Approver", "Escalated " + p.ref + " to second approver"); };
    $("a-penny").onclick = function () {
      state.penny[p.id] = true;
      $("msg").innerHTML = "S$0.01 sent with code <b>4829</b>. Waiting for the supplier to confirm. <button class='act' id='a-conf'>Simulate supplier confirms</button>";
      log("System", "Penny Proof sent for " + p.ref);
      $("a-conf").onclick = function () { m("Code confirmed. Payee verified, ready to approve."); log("Supplier", "Confirmed Penny Proof for " + p.ref); };
    };
    $("a-ok").onclick = function () {
      var risky = state.aiOn && band(score, state.threshold) === "High" && !state.penny[p.id];
      if (risky) { m("High-risk payment. Send Penny Proof or hold it first. Approving anyway is recorded as an override."); $("a-ok").textContent = "Approve anyway (override)"; $("a-ok").onclick = function () { m("Approved as an override. Recorded in the audit trail."); log("Approver", "OVERRIDE approved " + p.ref + " despite high-risk flag"); }; }
      else { m("Approved. Decision saved in the audit trail."); log("Approver", "Approved " + p.ref); }
    };
  }

  function renderAudit() {
    var rows = state.audit.length ? state.audit : [{ t: "-", who: "-", e: "No events yet. Act on a payment to see entries." }];
    $("audit").querySelector("tbody").innerHTML = rows.map(function (r) { return "<tr><td>" + esc(r.t) + "</td><td>" + esc(r.who) + "</td><td>" + esc(r.e) + "</td></tr>"; }).join("");
  }

  function chart(f) {
    var W = 640, H = 220, pad = 36, n = f.ex.length;
    var all = f.hi.concat(f.lo, f.ex, [0, state.buffer * 1000]);
    var mx = Math.max.apply(null, all), mn = Math.min.apply(null, all);
    var x = function (i) { return pad + i * (W - 2 * pad) / (n - 1); };
    var y = function (v) { return H - pad - (v - mn) * (H - 2 * pad) / (mx - mn); };
    var pts = function (a) { return a.map(function (v, i) { return x(i) + "," + y(v); }).join(" "); };
    var bandPts = f.hi.map(function (v, i) { return x(i) + "," + y(v); }).join(" ") + " " + f.lo.map(function (v, i) { return x(n - 1 - i) + "," + y(f.lo[n - 1 - i]); }).join(" ");
    var labels = f.ex.map(function (v, i) { return "<text x='" + x(i) + "' y='" + (H - 10) + "' font-size='11' text-anchor='middle' fill='#6b6b66'>W" + (i + 1) + "</text>"; }).join("");
    return "<svg viewBox='0 0 " + W + " " + H + "' width='100%' role='img' aria-label='Cash forecast for 6 weeks with best and worst case band'>" +
      "<polygon points='" + bandPts + "' fill='#e6f1fb'/>" +
      "<line x1='" + pad + "' x2='" + (W - pad) + "' y1='" + y(0) + "' y2='" + y(0) + "' stroke='#a32d2d' stroke-width='1'/>" +
      "<line x1='" + pad + "' x2='" + (W - pad) + "' y1='" + y(state.buffer * 1000) + "' y2='" + y(state.buffer * 1000) + "' stroke='#854f0b' stroke-dasharray='5 4'/>" +
      "<polyline points='" + pts(f.ex) + "' fill='none' stroke='#185fa5' stroke-width='2.5'/>" + labels +
      "<text x='" + (W - pad) + "' y='" + (y(0) - 4) + "' font-size='11' text-anchor='end' fill='#a32d2d'>S$0</text></svg>";
  }

  function renderCash() {
    var an = CUSTOMERS.map(analyseCustomer), f = forecast(an, state.buffer * 1000);
    var icon = { Sunny: "Sunny", Cloudy: "Cloudy", Stormy: "Stormy" }[f.weather];
    $("weather").innerHTML = "<p class='wx'>" + icon + ": cash gets tight in week " + f.weekMin + "</p>" +
      "<div class='kpis'><div class='kpi'><small>Lowest expected balance</small><b>" + money(f.minEx) + "</b></div>" +
      "<div class='kpi'><small>Worst case lowest</small><b>" + money(f.minLo) + "</b></div>" +
      "<div class='kpi'><small>At risk of slipping</small><b>" + money(an.filter(function (a) { return a.status !== "OnTrack"; }).reduce(function (s, a) { return s + a.c.invoice; }, 0)) + "</b></div></div>";
    $("chart").innerHTML = chart(f);
    $("watch").innerHTML = an.map(function (a, i) {
      var cls = a.status;
      return "<div class='cust'><div><b>" + esc(a.c.name) + "</b> · " + money(a.c.invoice) + "<br><span class='muted'>" + esc(a.reason) + "</span></div><div><span class='pill " + cls + "'>" + esc(a.label) + "</span> " +
        (a.status !== "OnTrack" ? "<button class='act' data-r='" + i + "'>Send reminder</button> <button class='act' data-f='" + i + "'>Finance invoice</button>" : "") + "</div></div>";
    }).join("");
    Array.prototype.forEach.call($("watch").querySelectorAll("[data-r]"), function (b) {
      b.onclick = function () { var c = CUSTOMERS[+b.dataset.r]; b.textContent = "Reminder sent"; log("Owner", "Sent payment reminder to " + c.name); };
    });
    Array.prototype.forEach.call($("watch").querySelectorAll("[data-f]"), function (b) {
      b.onclick = function () {
        var c = CUSTOMERS[+b.dataset.f], adv = Math.round(c.invoice * 0.8), fee = Math.round(adv * 0.015 * 1.5);
        $("finance").classList.remove("hidden");
        $("finance").innerHTML = "<b>Indicative offer for " + esc(c.name) + "</b> (illustrative, subject to credit approval)<br>Advance 80% of the invoice: " + money(adv) + ". Assumed fee 1.5% per 30 days for about 45 days: " + money(fee) + ".<br>Compare with waiting, or using your existing overdraft.";
        log("Owner", "Viewed financing offer for " + c.name + " invoice");
      };
    });
  }

  var views = ["approvals", "cash", "audit", "settings"];
  Array.prototype.forEach.call(document.querySelectorAll(".nav"), function (b) {
    b.onclick = function () {
      views.forEach(function (v) { $("view-" + v).classList.toggle("hidden", v !== b.dataset.view); });
      Array.prototype.forEach.call(document.querySelectorAll(".nav"), function (x) { x.classList.toggle("active", x === b); });
      if (b.dataset.view === "cash") renderCash();
    };
  });
  $("ai-on").onchange = function () { state.aiOn = this.checked; log("Owner", "AI payment checks switched " + (this.checked ? "on" : "off")); renderList(); renderDetail(); };
  $("thr").oninput = function () { state.threshold = +this.value; $("thr-val").textContent = this.value; renderList(); renderDetail(); };
  $("buf").oninput = function () { state.buffer = +this.value; $("buf-val").textContent = this.value; renderCash(); };

  renderList(); renderDetail(); renderAudit(); renderCash();
}
