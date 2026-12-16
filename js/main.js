/* 강사장 블랙박스 홈페이지 스크립트
   - 가격표: data/prices.js 의 PRICE_DATA 로 그림 (원본은 projects/price-master.json)
   - 갤러리 라이트박스
   - 예약 폼: 문자(sms) 로 보내기 / 복사 / (설정 시) 폼 서비스 전송
*/
(function () {
  "use strict";

  /* ── 사이트 설정 ────────────────────────────────────────────────
     여기 값만 바꾸면 사이트 전체 연락처가 바뀝니다. */
  var SITE = {
    phoneText: "010-3210-3665",
    phoneTel: "tel:01032103665",      // 눌렀을 때 바로 전화
    phoneSms: "sms:01032103665",      // 문자 앱
    talk: "https://talk.naver.com/w4u119", // 네이버 톡톡 채널
    kakao: "",                        // 카카오톡 채널/오픈채팅 주소 (미개설 — 주소가 생기면 버튼이 나타납니다)
    blog: "https://blog.naver.com/wwmoney5",
    formEndpoint: "",                 // Formspree 등 폼 서비스 주소를 넣으면 문자 대신 서버로 전송합니다
    formEmail: ""                     // 예: "wwmoney5@gmail.com" — 넣으면 '메일로 보내기' 버튼이 생깁니다
  };
  window.SITE = SITE;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return [].slice.call((root || document).querySelectorAll(sel)); };

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function won(n) {
    return n.toLocaleString("ko-KR");
  }

  /* ── 가격표 ──────────────────────────────────────────────────── */
  function renderPrices() {
    var host = $("#price-app");
    var data = window.PRICE_DATA;
    if (!host) return;
    if (!data || !data.items) return;

    host.innerHTML = "";

    // 상태 띠
    var adjustedCount = data.items.filter(function (i) { return i.adjusted; }).length;
    var status = el("div", "price-status");
    status.appendChild(el("span", "dot"));
    var statusText = el("span");
    if (adjustedCount > 0) {
      statusText.innerHTML = "<b>가격 조정 반영</b> — " + adjustedCount +
        "개 품목이 새 가격으로 표시됩니다. 이전 가격은 취소선으로 함께 보입니다.";
    } else {
      statusText.innerHTML = "<b>가격 조정 중</b> — 표시된 금액은 " +
        "2026년 5월 6일 공지 기준이며, 조정 후 달라질 수 있습니다.";
    }
    status.appendChild(statusText);
    host.appendChild(status);

    var cats = data.categories || [];
    cats.forEach(function (cat) {
      var items = data.items.filter(function (i) {
        return i.category === cat.key && i.show !== false;
      });
      if (!items.length) return;

      var head = el("div", "section-head");
      head.style.margin = "26px 0 14px";
      var h3 = el("h3", null, cat.label);
      h3.style.cssText = "margin:0 0 4px;font-size:19px;letter-spacing:-.02em";
      head.appendChild(h3);
      var basis = el("p", "sub", cat.basis);
      basis.style.fontSize = "13.5px";
      head.appendChild(basis);
      host.appendChild(head);

      // 브랜드별 묶음
      var brands = [];
      items.forEach(function (i) {
        if (brands.indexOf(i.brand) === -1) brands.push(i.brand);
      });

      brands.forEach(function (brand) {
        var group = items.filter(function (i) { return i.brand === brand; });
        var block = el("div", "brand-block");
        var bt = el("h3");
        bt.appendChild(document.createTextNode(brand));
        var count = el("span", null, group.length + "개");
        bt.appendChild(count);
        block.appendChild(bt);

        var list = el("div", "price-list");
        group.forEach(function (item) {
          var row = el("div", "price-row");

          var name = el("div", "price-name");
          if (item.recommended) name.appendChild(el("span", "badge", "추천"));
          if (item.adjusted) name.appendChild(el("span", "badge badge-new", "조정"));
          name.appendChild(el("strong", null, item.model));
          name.appendChild(el("span", "spec", item.spec));
          row.appendChild(name);

          var val = el("div", "price-value");
          if (item.price == null) {
            val.appendChild(el("span", "ask", "전화 문의"));
            val.appendChild(el("span", "sub2", "차종 확인 후 안내"));
          } else {
            if (item.adjusted && item.was != null && item.was !== item.price) {
              val.appendChild(el("span", "was", won(item.was) + "원"));
            }
            var w = el("span", "won");
            w.appendChild(document.createTextNode(won(item.price)));
            w.appendChild(el("small", null, "원"));
            val.appendChild(w);

            if (item.category === "battery") {
              var extra = item.price_lcd
                ? "액정형 " + won(item.price_lcd) + "원 · 설치비 별도"
                : "설치비 50,000원 별도";
              val.appendChild(el("span", "sub2", extra));
            } else {
              val.appendChild(el("span", "sub2", "설치비 포함"));
            }
          }
          row.appendChild(val);
          list.appendChild(row);
        });
        block.appendChild(list);
        host.appendChild(block);
      });
    });

    // 기준 안내 (자세한 기준은 표 아래 고정 문구에 있음)
    var note = el("p", "note");
    note.textContent = "품목 " + data.items.length + "개 · 마지막 갱신 " + (data.updated_at || "") +
      (data.status ? " · 상태 " + data.status : "");
    host.appendChild(note);
  }

  /* ── 갤러리 라이트박스 ───────────────────────────────────────── */
  function initGallery() {
    var lb = $("#lightbox");
    if (!lb) return;
    var img = $("#lb-img");
    var cap = $("#lb-cap");
    var items = $$("#gallery-grid button");
    var index = 0;

    function show(i) {
      if (i < 0) i = items.length - 1;
      if (i >= items.length) i = 0;
      index = i;
      var btn = items[i];
      img.src = btn.getAttribute("data-full");
      img.alt = btn.querySelector("img") ? btn.querySelector("img").alt : "";
      cap.textContent = btn.getAttribute("data-cap") || "";
      lb.classList.add("on");
      document.body.style.overflow = "hidden";
    }
    function close() {
      lb.classList.remove("on");
      document.body.style.overflow = "";
      items[index].focus();
    }

    items.forEach(function (btn, i) {
      btn.addEventListener("click", function () { show(i); });
    });
    $(".lb-close", lb).addEventListener("click", close);
    $(".lb-prev", lb).addEventListener("click", function () { show(index - 1); });
    $(".lb-next", lb).addEventListener("click", function () { show(index + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("on")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(index - 1);
      if (e.key === "ArrowRight") show(index + 1);
    });
  }

  /* ── 예약 폼 ─────────────────────────────────────────────────── */
  function initForm() {
    var form = $("#reserve-form");
    if (!form) return;
    var msg = $("#form-msg");

    function say(text, kind) {
      msg.textContent = text;
      msg.className = "form-msg on " + (kind || "");
    }

    function compose() {
      var v = function (id) { return ($(id).value || "").trim(); };
      var lines = [
        "[강사장 블랙박스 예약 문의]",
        "이름: " + v("#f-name"),
        "연락처: " + v("#f-phone"),
        "지역: " + v("#f-area"),
        "차종: " + v("#f-car")
      ];
      var when = v("#f-when");
      if (when) lines.push("희망 일시: " + when.replace("T", " "));
      var memo = v("#f-memo");
      if (memo) lines.push("요청: " + memo);
      return lines.join("\n");
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var need = ["#f-name", "#f-phone", "#f-area", "#f-car"];
      for (var i = 0; i < need.length; i++) {
        if (!$(need[i]).value.trim()) {
          say("이름, 연락처, 지역, 차종을 적어 주세요.", "err");
          $(need[i]).focus();
          return;
        }
      }

      var text = compose();

      // 1) 폼 서비스가 설정돼 있으면 그쪽으로 전송
      if (SITE.formEndpoint) {
        var body = new FormData(form);
        fetch(SITE.formEndpoint, { method: "POST", body: body, headers: { Accept: "application/json" } })
          .then(function (r) { if (!r.ok) throw new Error("전송 실패"); return r; })
          .then(function () { say("예약 문의가 접수되었습니다. 확인 후 연락드리겠습니다.", "ok"); form.reset(); })
          .catch(function () { say("전송에 실패했습니다. 전화 " + SITE.phoneText + "로 연락 주세요.", "err"); });
        return;
      }

      // 2) 문자로 보내기 (서버 없이 동작)
      var isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent);
      var smsHref = SITE.phoneSms + (isIOS ? "&body=" : "?body=") + encodeURIComponent(text);
      say("문자 앱이 열립니다. 열리지 않으면 아래 내용을 복사해 " + SITE.phoneText + "로 보내주세요.", "ok");

      var box = $("#form-out");
      if (!box) {
        box = el("div");
        box.id = "form-out";
        box.style.cssText = "margin-top:12px";
        msg.parentNode.insertBefore(box, msg.nextSibling);
      }
      box.innerHTML = "";
      var pre = el("pre");
      pre.textContent = text;
      pre.style.cssText = "white-space:pre-wrap;font:inherit;font-size:13.5px;background:#f6f7f9;border:1px solid #e4e8ee;border-radius:10px;padding:12px;margin:0 0 8px";
      box.appendChild(pre);

      var actions = el("div");
      actions.style.cssText = "display:flex;gap:8px;flex-wrap:wrap";
      var a1 = el("a", "btn btn-accent", "문자 앱으로 보내기");
      a1.href = smsHref;
      actions.appendChild(a1);
      var a2 = el("a", "btn btn-call", "전화 " + SITE.phoneText);
      a2.href = SITE.phoneTel;
      actions.appendChild(a2);
      if (SITE.formEmail) {
        var a3 = el("a", "btn btn-ghost", "메일로 보내기");
        a3.href = "mailto:" + SITE.formEmail +
          "?subject=" + encodeURIComponent("강사장 블랙박스 예약 문의") +
          "&body=" + encodeURIComponent(text);
        actions.appendChild(a3);
      }
      var a4 = el("button", "btn btn-ghost", "내용 복사");
      a4.type = "button";
      a4.addEventListener("click", function () {
        if (navigator.clipboard) {
          navigator.clipboard.writeText(text).then(function () { a4.textContent = "복사됨"; });
        } else {
          var ta = el("textarea");
          ta.value = text;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          document.body.removeChild(ta);
          a4.textContent = "복사됨";
        }
      });
      actions.appendChild(a4);
      box.appendChild(actions);

      // 모바일이면 문자 앱을 바로 띄운다
      if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
        window.location.href = smsHref;
      }
    });
  }

  /* ── 카카오 링크가 생기면 버튼 추가 ──────────────────────────── */
  function addKakao() {
    if (!SITE.kakao) return;
    $$(".contact-buttons").forEach(function (box) {
      var a = el("a", "btn btn-ghost", "카카오톡 상담");
      a.href = SITE.kakao;
      a.target = "_blank";
      a.rel = "noopener";
      box.appendChild(a);
    });
  }

  function boot() {
    renderPrices();
    initGallery();
    initForm();
    addKakao();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
