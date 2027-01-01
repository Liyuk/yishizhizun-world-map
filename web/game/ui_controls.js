/* 《一世之尊》统一「青烟墨玉」自定义 UI 控件封装（下拉浮层 / 横向切换牌 / 滑条进度 / 确认弹窗） */
(function () {
  "use strict";

  const CARET_SVG = '<svg class="ui-select-caret" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg>';
  const enhancedSelects = new WeakMap();
  let activeMenu = null;

  function closeMenu() {
    if (!activeMenu) return;
    const { menu, wrap, trigger } = activeMenu;
    menu.remove();
    wrap.classList.remove("is-open");
    trigger.setAttribute("aria-expanded", "false");
    activeMenu = null;
  }

  function syncRangeTrack(input) {
    if (!input || input.type !== "range") return;
    const min = Number(input.min || 0);
    const max = Number(input.max || 100);
    const val = Number(input.value || 0);
    const pct = max > min ? Math.max(0, Math.min(100, ((val - min) / (max - min)) * 100)) : 0;
    input.style.setProperty("--range-pct", pct.toFixed(1) + "%");
  }

  function shouldUseSegmented(selectEl) {
    if (selectEl.dataset.uiVariant === "segmented") return true;
    if (selectEl.dataset.uiVariant === "dropdown") return false;
    if (selectEl.id === "titleTimeline") return true;
    if (selectEl.hasAttribute("data-ddz-setting")) return true;
    return false;
  }

  function buildSegmented(selectEl) {
    const wrap = document.createElement("div");
    wrap.className = "ui-seg";
    wrap.setAttribute("role", "radiogroup");
    if (selectEl.getAttribute("aria-label")) {
      wrap.setAttribute("aria-label", selectEl.getAttribute("aria-label"));
    }

    function sync() {
      wrap.innerHTML = "";
      Array.from(selectEl.options).forEach(opt => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ui-seg-btn" + (opt.value === selectEl.value ? " is-selected" : "");
        btn.textContent = opt.textContent;
        btn.disabled = opt.disabled || selectEl.disabled;
        btn.setAttribute("role", "radio");
        btn.setAttribute("aria-checked", opt.value === selectEl.value ? "true" : "false");
        btn.addEventListener("click", () => {
          if (selectEl.value !== opt.value) {
            selectEl.value = opt.value;
            selectEl.dispatchEvent(new Event("change", { bubbles: true }));
          }
          sync();
        });
        wrap.appendChild(btn);
      });
    }

    selectEl.classList.add("ui-select-native");
    selectEl.tabIndex = -1;
    selectEl.setAttribute("aria-hidden", "true");
    selectEl.insertAdjacentElement("afterend", wrap);
    sync();

    const mo = new MutationObserver(sync);
    mo.observe(selectEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    selectEl.addEventListener("change", sync);
    enhancedSelects.set(selectEl, { wrap, sync, mo });
  }

  function openSelectMenu(selectEl, wrap, trigger, sync) {
    if (activeMenu && activeMenu.selectEl === selectEl) {
      closeMenu();
      return;
    }
    closeMenu();

    const menu = document.createElement("div");
    menu.className = "ui-select-menu";
    menu.setAttribute("role", "listbox");

    const addOption = (opt) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ui-select-opt" + (opt.value === selectEl.value ? " is-selected" : "");
      btn.textContent = opt.textContent;
      btn.disabled = opt.disabled;
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", opt.value === selectEl.value ? "true" : "false");
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (selectEl.value !== opt.value) {
          selectEl.value = opt.value;
          selectEl.dispatchEvent(new Event("change", { bubbles: true }));
        }
        sync();
        closeMenu();
        trigger.focus({ preventScroll: true });
      });
      menu.appendChild(btn);
    };

    Array.from(selectEl.children).forEach(child => {
      if (child.tagName === "OPTGROUP") {
        const g = document.createElement("div");
        g.className = "ui-select-group";
        g.textContent = child.label || "";
        menu.appendChild(g);
        Array.from(child.children).forEach(opt => {
          if (opt.tagName === "OPTION") addOption(opt);
        });
      } else if (child.tagName === "OPTION") {
        addOption(child);
      }
    });

    // Attach inside open top-layer <dialog> if trigger lives inside one, else body
    const parentDialog = trigger.closest("dialog[open]");
    (parentDialog || document.body).appendChild(menu);

    const rect = trigger.getBoundingClientRect();
    const menuW = Math.max(rect.width, 160);
    menu.style.minWidth = menuW + "px";
    menu.style.maxWidth = Math.min(360, window.innerWidth - 16) + "px";

    const mh = Math.min(260, menu.scrollHeight + 10);
    const spaceBelow = window.innerHeight - rect.bottom - 8;
    const top = spaceBelow >= mh || spaceBelow >= rect.top ? rect.bottom + 4 : Math.max(8, rect.top - mh - 4);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - menuW - 8));
    menu.style.top = Math.round(top) + "px";
    menu.style.left = Math.round(left) + "px";

    wrap.classList.add("is-open");
    trigger.setAttribute("aria-expanded", "true");
    activeMenu = { selectEl, wrap, trigger, menu };

    const selOpt = menu.querySelector(".ui-select-opt.is-selected");
    if (selOpt) selOpt.scrollIntoView({ block: "nearest" });
  }

  function buildDropdown(selectEl) {
    const wrap = document.createElement("div");
    wrap.className = "ui-select";
    const trigger = document.createElement("button");
    trigger.type = "button";
    trigger.className = "ui-select-trigger";
    trigger.setAttribute("aria-haspopup", "listbox");
    trigger.setAttribute("aria-expanded", "false");
    if (selectEl.getAttribute("aria-label")) {
      trigger.setAttribute("aria-label", selectEl.getAttribute("aria-label"));
    }
    const labelSpan = document.createElement("span");
    labelSpan.className = "ui-select-label";
    trigger.appendChild(labelSpan);
    trigger.insertAdjacentHTML("beforeend", CARET_SVG);
    wrap.appendChild(trigger);

    function sync() {
      const opt = selectEl.selectedOptions && selectEl.selectedOptions[0]
        ? selectEl.selectedOptions[0]
        : selectEl.options[selectEl.selectedIndex];
      labelSpan.textContent = opt ? opt.textContent : "请选择";
      trigger.disabled = selectEl.disabled;
    }

    trigger.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openSelectMenu(selectEl, wrap, trigger, sync);
    });

    selectEl.classList.add("ui-select-native");
    selectEl.tabIndex = -1;
    selectEl.setAttribute("aria-hidden", "true");
    selectEl.insertAdjacentElement("afterend", wrap);
    sync();

    const mo = new MutationObserver(sync);
    mo.observe(selectEl, { childList: true, subtree: true, attributes: true, attributeFilter: ["disabled"] });
    selectEl.addEventListener("change", sync);
    enhancedSelects.set(selectEl, { wrap, sync, mo });
  }

  function enhanceSelect(selectEl) {
    if (!selectEl || selectEl.tagName !== "SELECT") return;
    if (enhancedSelects.has(selectEl)) {
      enhancedSelects.get(selectEl).sync();
      return;
    }
    if (shouldUseSegmented(selectEl)) buildSegmented(selectEl);
    else buildDropdown(selectEl);
  }

  function enhanceAll(root) {
    const scope = root || document;
    scope.querySelectorAll("select:not(.ui-select-native)").forEach(enhanceSelect);
    scope.querySelectorAll('input[type="range"]').forEach(syncRangeTrack);
  }

  function confirm(opts) {
    const o = typeof opts === "string" ? { body: opts } : (opts || {});
    return new Promise((resolve) => {
      const backdrop = document.createElement("div");
      backdrop.className = "ui-confirm-backdrop";
      backdrop.setAttribute("role", "dialog");
      backdrop.setAttribute("aria-modal", "true");

      const box = document.createElement("div");
      box.className = "ui-confirm-box";
      const h = document.createElement("h3");
      h.className = "ui-confirm-title";
      h.textContent = o.title || "请确认";
      const p = document.createElement("p");
      p.className = "ui-confirm-body";
      p.textContent = o.body || "";
      const actions = document.createElement("div");
      actions.className = "ui-confirm-actions";

      const cancelBtn = document.createElement("button");
      cancelBtn.type = "button";
      cancelBtn.className = "ui-confirm-btn";
      cancelBtn.textContent = o.cancelText || "取消";

      const okBtn = document.createElement("button");
      okBtn.type = "button";
      okBtn.className = "ui-confirm-btn " + (o.danger ? "is-danger" : "is-primary");
      okBtn.textContent = o.confirmText || "确认";

      actions.append(cancelBtn, okBtn);
      box.append(h, p, actions);
      backdrop.appendChild(box);

      const done = (val) => {
        document.removeEventListener("keydown", onKey);
        backdrop.remove();
        resolve(val);
      };
      const onKey = (e) => {
        if (e.key === "Escape") { e.preventDefault(); done(false); }
        else if (e.key === "Enter") { e.preventDefault(); done(true); }
      };

      cancelBtn.addEventListener("click", () => done(false));
      okBtn.addEventListener("click", () => done(true));
      backdrop.addEventListener("click", (e) => { if (e.target === backdrop) done(false); });
      document.addEventListener("keydown", onKey);

      document.body.appendChild(backdrop);
      okBtn.focus({ preventScroll: true });
    });
  }

  // Global listeners & automatic DOM observer so dynamically rendered modals/scenes get enhanced immediately
  document.addEventListener("click", (e) => {
    if (activeMenu && !activeMenu.menu.contains(e.target) && !activeMenu.wrap.contains(e.target)) {
      closeMenu();
    }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeMenu) {
      e.preventDefault();
      closeMenu();
    }
  });
  window.addEventListener("resize", closeMenu);
  document.addEventListener("input", (e) => {
    if (e.target && e.target.type === "range") syncRangeTrack(e.target);
  });

  function boot() {
    enhanceAll(document);
    const mo = new MutationObserver((mutations) => {
      for (const m of mutations) {
        if (m.addedNodes && m.addedNodes.length) {
          m.addedNodes.forEach(node => {
            if (node.nodeType !== 1) return;
            if (node.tagName === "SELECT") enhanceSelect(node);
            else if (node.tagName === "INPUT" && node.type === "range") syncRangeTrack(node);
            else if (node.querySelectorAll) enhanceAll(node);
          });
        }
      }
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();

  window.GameUI = {
    enhanceSelect,
    enhanceAll,
    syncRangeTrack,
    closeMenu,
    confirm
  };
})();
