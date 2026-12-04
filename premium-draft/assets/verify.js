/* Certificate verification page. Asks the certificate service whether a Certificate ID was issued by this site.
   Only name, quiz, score and date are shown; the mobile number is never sent to the browser. */
(function () {
  "use strict";
  var root = document.getElementById("verify-root");
  if (!root) return;

  function getLang() { try { return localStorage.getItem("aks-lang") || "en"; } catch (e) { return "en"; } }
  document.documentElement.lang = getLang() === "hi" ? "hi" : "en";
  document.querySelectorAll(".lang-toggle button[data-lang]").forEach(function (button) {
    button.addEventListener("click", function () {
      document.documentElement.lang = button.dataset.lang === "hi" ? "hi" : "en";
    });
  });
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function b(pair) {
    var l = getLang();
    return '<span data-l="en"' + (l === "en" ? "" : " hidden") + ">" + esc(pair[0]) + '</span><span data-l="hi" lang="hi"' + (l === "hi" ? "" : " hidden") + ">" + esc(pair[1]) + "</span>";
  }
  var ID_RE = /^AKS-\d{8}-(?:[A-Z0-9]{6}|[0-9A-F]{8}|[0-9A-F]{24})$/;
  var activeCheck = 0;

  root.innerHTML =
    '<div class="quiz-card"><form id="vf" novalidate>' +
    '<label for="vid">' + b(["Certificate ID", "Certificate ID"]) + "</label>" +
    '<input id="vid" type="text" maxlength="37" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="AKS-20261204-8F2C91A7" required>' +
    '<button class="btn btn-primary" type="submit">' + b(["Verify", "सत्यापित करें"]) + "</button>" +
    '</form></div><div id="vout" aria-live="polite"></div>';

  var form = document.getElementById("vf"), input = document.getElementById("vid"), out = document.getElementById("vout");

  function show(kind, inner) {
    out.innerHTML = '<div class="quiz-card verify-result"><div class="notice ' + kind + '"><p>' + inner + "</p></div></div>";
  }
  function fmtDate(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString(getLang() === "hi" ? "hi-IN" : "en-GB", { timeZone: "Asia/Kolkata", day: "numeric", month: "long", year: "numeric" });
  }

  function check(raw) {
    var request = ++activeCheck;
    var id = String(raw || "").replace(/\s+/g, "").toUpperCase();
    if (!ID_RE.test(id)) { show("warn", b(["That does not look like a valid Certificate ID. It looks like AKS-20261029-ABC234.", "यह सही Certificate ID नहीं लगती। सही ID ऐसी दिखती है: AKS-20261029-ABC234।"])); return; }
    show("", b(["Checking…", "जाँच हो रही है…"]));
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (controller) controller.abort();
      unavailable();
    }, 15000);
    function unavailable() {
      if (request !== activeCheck) return;
      activeCheck += 1;
      show('warn', b(['Could not reach the verification server. Please try again later.', 'सत्यापन सर्वर से संपर्क नहीं हो पाया। कृपया बाद में कोशिश करें।']));
    }
    fetch("https://script.google.com/macros/s/AKfycbyVuyo9txOmlOoCPPnzcM3I1gVoQXplDb7xulTIih4G-QG8GI1j_FiaoE5anJzrQBFFXQ/exec", { method: 'POST', body: id, credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller ? controller.signal : undefined })
      .then(function (r) {
        if (!r.ok || !/^application\/json\b/i.test(r.headers.get("content-type") || "")) throw new Error("Unexpected response");
        return r.json();
      })
      .then(function (answer) {
        if (!answer || typeof answer.status !== "number" || !answer.body) throw new Error("Unexpected response");
        return { status: answer.status, j: answer.body };
      })
      .then(function (res) {
        if (request !== activeCheck) return;
        if (res.status === 200 && res.j && res.j.valid === true && res.j.id === id) {
          var j = res.j, hi = getLang() === "hi";
          var field = function (label, value, style) {
            return '<div class="cv-field'+(style?' '+style:'')+'"><dt>'+b(label)+'</dt><dd>'+esc(value)+'</dd></div>';
          };
          var unknown = hi ? "उपलब्ध नहीं" : "Unavailable";
          var score = Number.isInteger(j.score) ? String(j.score) + (j.total ? " / " + j.total : "") : unknown;
          var percentage = Number.isFinite(j.pct) ? j.pct + "%" : unknown;
          var provenance = "", signatory = "";
          if (j.issuer === "CyberBharat") {
            provenance += field(["Issued by","जारीकर्ता"], j.issuer);
            if (j.signatory === "Akshay Kumar Sharma") {
              var roles = typeof j.signatoryRole === "string" ? j.signatoryRole.split(/\s*·\s*/).filter(Boolean) : [];
              signatory = '<section class="cv-signatory" aria-labelledby="cv-signatory-title">' +
                '<h3 id="cv-signatory-title">' + b(["Authorized Signatory","अधिकृत हस्ताक्षरकर्ता"]) + '</h3><strong>' + esc(j.signatory) + '</strong>' +
                roles.map(function (role) { return '<p>' + esc(role) + '</p>'; }).join("") + '</section>';
            }
          }
          out.innerHTML = '<article class="cv-card" aria-labelledby="cv-status">' +
            '<div class="cv-brand"><img src="'+esc(root.dataset.logo)+'" alt=""><div><strong>CyberBharat</strong><p>'+b(["A Cyber Awareness Initiative","एक साइबर जागरूकता पहल"])+'</p></div></div>' +
            '<div class="cv-verified"><svg aria-hidden="true" width="36" height="40" viewBox="0 0 36 40"><path d="M18 2 33 8v12c0 8-6 14-15 18C9 34 3 28 3 20V8z" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="m11 20 5 5 9-10" fill="none" stroke="currentColor" stroke-width="3"/></svg><div><h2 id="cv-status">'+b(["Verified Genuine Certificate","प्रमाणित असली सर्टिफ़िकेट"])+'</h2><p>'+b(["CyberBharat Official Certificate Registry","CyberBharat आधिकारिक सर्टिफ़िकेट रजिस्ट्री"])+'</p></div></div>' +
            '<dl class="cv-details">'+field(["Participant name","प्रतिभागी का नाम"],j.name,"cv-name")+field(["Quiz name","क्विज़ का नाम"],String(hi&&j.quizHi?j.quizHi:j.quiz).replace(/ - \d{4}-\d{2}-\d{2}$/,""),"cv-wide")+
            field(["Score","स्कोर"],score,"cv-stat")+field(["Percentage","प्रतिशत"],percentage,"cv-stat")+field(["Issue date","जारी करने की तारीख"],fmtDate(j.date)||unknown,"cv-date")+field(["Certificate ID","सर्टिफ़िकेट ID"],j.id,"cv-id")+provenance+'</dl>'+signatory +
            '<div class="cv-actions"><button type="button" id="cv-copy">'+b(["Copy Certificate ID","सर्टिफ़िकेट ID कॉपी करें"])+'</button><button type="button" id="cv-share">'+b(["Share Verification Link","सत्यापन लिंक साझा करें"])+'</button></div><p class="cv-feedback" role="status"></p></article>';
          var link = new URL("/verify/", location.origin);
          link.searchParams.set("id", j.id);
          var feedback = out.querySelector(".cv-feedback");
          async function copy(value) {
            try {
              await navigator.clipboard.writeText(value);
              feedback.innerHTML = b(["Copied.","कॉपी हो गया।"]);
            } catch (error) {
              feedback.textContent = value;
            }
          }
          out.querySelector("#cv-copy").onclick = function () { copy(j.id); };
          out.querySelector("#cv-share").onclick = async function () {
            if (navigator.share) {
              try { await navigator.share({ url: link.href }); return; }
              catch (error) { if (error.name === "AbortError") return; }
            }
            copy(link.href);
          };
        } else if (res.status === 410 && res.j.status === "revoked") {
          show("danger", b(["Certificate revoked. This ID is no longer valid.", "सर्टिफ़िकेट रद्द है। यह ID अब मान्य नहीं है।"]));
        } else if (res.status === 404 && res.j.valid === false) {
          show("danger", b(["No certificate found with this ID. Please check the ID and try again. If the ID is correct, the certificate may not be genuine.", "इस ID का कोई सर्टिफ़िकेट नहीं मिला। कृपया ID जाँचकर दोबारा कोशिश करें। ID सही होने पर भी न मिले तो सर्टिफ़िकेट असली नहीं हो सकता।"]));
        } else if (res.status === 400) {
          show("warn", b(["Invalid Certificate ID. Check the ID format and try again.", "सर्टिफ़िकेट ID अमान्य है। ID का फ़ॉर्मेट जाँचें।"]));
        } else if (res.status === 429) {
          show("warn", b(["Too many checks. Please wait a minute and try again.", "बहुत ज़्यादा बार जाँच हुई। कृपया एक मिनट बाद कोशिश करें।"]));
        } else {
          show("warn", b(["Verification is not available right now. Please try again later.", "अभी सत्यापन उपलब्ध नहीं है। कृपया बाद में कोशिश करें।"]));
        }
      })
      .then(function () { clearTimeout(timer); }, function () { clearTimeout(timer); unavailable(); });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    check(input.value);
  });

  var q = new URLSearchParams(location.search).get("id");
  if (q) { input.value = q; check(q); }
})();
