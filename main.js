/**
 * SHIPS 50th（sp_50th_anniversary.aspx）复刻练习：
 * - 使用原站图片资源（campaign/2025/50th/0905/img）
 * - 将内联 SVG（mask + path + image）重新嵌回页面
 * - 参考 view.js / item-list.js 的逻辑复现“书写/描边”动画
 *
 * 注意：本文件只先把首屏 + statement + movie + items 跑通，items 列表数据后续再接。
 */

(() => {
  "use strict";

  const LOADED_KEY = "a50_demo_loaded_v1";

  // view.js 内部会直接引用这些全局变量；这里先给出最小桩，避免 ReferenceError。
  // 目标是复现“书写动画”，不是完整复刻原站的 A50 全量交互。
  window.isTop = true;
  window.isStop = false;
  window.A50 = window.A50 || { loadingOut: () => {} };

  const prefersReducedMotion =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function isSp() {
    return window.innerWidth <= 768;
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * 估算 view.js 内部 timeline 的总时长（秒）。
   * view.js 会按 path/polyline 顺序逐段绘制：duration = length / drawSpeed。
   */
  function getTotalDrawSeconds(selector, drawSpeed) {
    const shapes = document.querySelectorAll(`${selector} path, ${selector} polyline`);
    let total = 0;
    shapes.forEach((shape) => {
      try {
        if (typeof shape.getTotalLength === "function") {
          total += shape.getTotalLength() / drawSpeed;
        }
      } catch {
        // ignore
      }
    });
    return total;
  }

  function safeGsapSet(target, vars) {
    if (!window.gsap) return;
    if (!target) return;
    try {
      window.gsap.set(target, vars);
    } catch {
      // ignore
    }
  }

  function safeGsapTo(target, vars) {
    if (!window.gsap) return;
    if (!target) return;
    try {
      window.gsap.to(target, vars);
    } catch {
      // ignore
    }
  }

  function resize() {
    if (!window.gsap) return;

    const spFlg = isSp();
    const winW = window.innerWidth;
    const winH = window.innerHeight;

    // kv（#svgMask）
    const kv = document.getElementById("svgMask");
    if (kv) {
      const scale = winW / (spFlg ? 375 : 1366);
      safeGsapSet(kv, { scale });
    }

    // 首屏 block 里用于“书写”的几块 SVG（blockCopy/playBtn/50thCopy/itemsTitle）
    // item-list.js：pc -> winW/2 基于 683；sp -> winW 基于 375
    const topWrites = document.querySelectorAll(".js--top--write");
    if (topWrites.length) {
      const base = spFlg ? 375 : 683;
      const targetW = spFlg ? winW : winW / 2;
      const scale = targetW / base;
      safeGsapSet(topWrites, { scale });
    }

    // loadingConcept 的 concept 行：按原逻辑做一个“自适应缩放”（避免超出视口）
    const conceptList = document.querySelector(".A50concept__innerList");
    if (conceptList) {
      let baseW = spFlg ? 375 : 1366;
      let baseH = spFlg ? 650 : 800;

      const contentRatio = baseH / baseW;
      const viewportRatio = winH / winW;

      const scale = contentRatio < viewportRatio ? winW / baseW : winH / baseH;
      safeGsapSet(".A50concept__innerList", { scale });
    }
  }

  function initWriteMasks() {
    // view.js：initConnectorSet(selector) 会对 selector 下的 path/polyline 做 strokeDash 初始化
    const svgNodes = document.querySelectorAll("svg[id].js--write, svg[id].js--write--main, svg[id].js--top--write");
    svgNodes.forEach((svg) => {
      const sel = `#${svg.id}`;
      try {
        window.initConnectorSet?.(sel);
      } catch {
        // ignore
      }
    });
  }

  function setupTopWriteTriggers() {
    if (!window.ScrollTrigger || !window.initConnectorDrawing) return;

    const topWrites = [...document.querySelectorAll(".js--top--write")];
    const speeds = [8000, 3000, 5000, 5000]; // item-list.js 的对应顺序

    topWrites.forEach((node, idx) => {
      const sel = `#${node.id}`;
      const speed = speeds[idx] ?? 5000;

      try {
        window.ScrollTrigger.create({
          trigger: node,
          start: "top 80%",
          once: true,
          onEnter: () => window.initConnectorDrawing(sel, speed, false),
        });
      } catch {
        // ignore
      }
    });
  }

  function randomFour() {
    return Array.from({ length: 4 }, () => Math.floor(Math.random() * 4) + 1);
  }

  function isComing(delivery) {
    // delivery: "YYYY-MM-DD"
    const s = String(delivery || "").trim();
    if (!s) return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
    if (!m) return false;
    const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
    if (Number.isNaN(d.getTime())) return false;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return d.getTime() > today.getTime();
  }

  async function renderTopItems() {
    const slider = document.getElementById("A50topItemArticle--slider");
    if (!slider) return;

    // 已经渲染过就不重复（避免热刷新/二次执行）
    if (slider.dataset.rendered === "1") return;
    slider.dataset.rendered = "1";

    try {
      const res = await fetch("./campaign/2025/50th/0905/json/ships-items.json", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      const list = Array.isArray(data?.itemList) ? data.itemList.slice(0, 12) : [];

      const itemPath = "./campaign/2025/50th/0905/img/contents/item/";

      const html = list
        .map((it) => {
          const thum = String(it?.thum || "");
          const pair = thum.split(",").map((v) => v.trim()).filter(Boolean);
          const t0 = pair[0] || "";
          const t1 = pair[1] || "";

          const frame = randomFour();
          const coming = isComing(it?.delivery);
          const classed = coming ? "is--coming" : "";

          // COMING 的年月日展示先省略（原站用 moment），先保留结构占位
          const delEl = coming
            ? `<p class="comingBox__title">COMING</p>`
            : "";

          const name = String(it?.name || "");
          const gender = String(it?.gender || "");

          return `
            <div class="keen-slider__slide">
              <div class="A50__itemBlock ${classed}">
                <div class="A50__itemBlock--inner">
                  <div class="A50__itemBlock--padding">
                    <div class="comingBox">${delEl}</div>
                    <ul class="A50__itemBlock--imgList">
                      <div class="A50__itemBlock--imgThum">
                        <img src="${itemPath}${t0}.png" alt="${name}" loading="lazy" />
                      </div>
                      <div class="A50__itemBlock--imgTarget mask--target js--mask js--mask--hidden">
                        <img src="${itemPath}${t1}.jpg" alt="${name}" loading="lazy" />
                      </div>
                    </ul>
                    <div class="A50__itemBlock--title">
                      <div class="A50__itemBlock--titleBg"></div>
                      <p class="A50__itemBlock--title--p">${name}</p>
                    </div>
                    <ul class="A50__itemBlock--frame">
                      <li class="frameLine frameLine__top" data-type="${frame[0]}"><div class="frameLine__inner"></div></li>
                      <li class="frameLine frameLine__right" data-type="${frame[1]}"><div class="frameLine__inner"></div></li>
                      <li class="frameLine frameLine__bottom" data-type="${frame[2]}"><div class="frameLine__inner"></div></li>
                      <li class="frameLine frameLine__left" data-type="${frame[3]}"><div class="frameLine__inner"></div></li>
                    </ul>
                  </div>
                  <a href="#items" data-url="${String(it?.id || "")}"></a>
                  <div class="A50__itemBlock--info">
                    <h3 class="A50__itemBlock--infoCate fontEn-b">
                      <p class="A50__itemBlock--infoCate--p">${gender}</p>
                    </h3>
                  </div>
                </div>
              </div>
            </div>
          `;
        })
        .join("");

      slider.insertAdjacentHTML("beforeend", html);

      // base-sf.css 默认把 .A50__itemBlock 设为 opacity:0，需要补一个入场动画让它“显出来”。
      if (window.gsap && !prefersReducedMotion) {
        const blocks = slider.querySelectorAll(".A50__itemBlock");
        if (blocks.length) {
          try {
            window.gsap.fromTo(
              blocks,
              { opacity: 0 },
              {
                opacity: 1,
                duration: 0.4,
                delay: 0.2,
                ease: "power2.inOut",
                stagger: 0.08,
                overwrite: true,
              }
            );
          } catch {
            // ignore
          }
        }
      } else {
        safeGsapSet(slider.querySelectorAll(".A50__itemBlock"), { opacity: 1 });
      }
    } catch {
      // ignore
    }
  }

  async function runLoadingSequence() {
    const loading = document.getElementById("loading");
    const loadingInner = loading?.querySelector(".loadingInner");
    const loadingConcept = loading?.querySelector(".loadingConcept");
    const wrapper = document.querySelector(".A50wrapper");

    if (!loading || !wrapper) return;

    // 首屏先隐藏，避免露出 opacity:0 的块
    safeGsapSet(wrapper, { opacity: 0 });

    // reduced-motion：跳过动画但保留结构
    if (prefersReducedMotion) {
      loading.remove();
      safeGsapSet(wrapper, { opacity: 1 });
      return;
    }

    // 1) loading svg（#svgMask-loading）
    safeGsapSet("#svgMask-loading", { opacity: 1 });
    try {
      window.initConnectorSet?.("#svgMask-loading");
      window.initConnectorDrawing?.("#svgMask-loading", 3150, false);
    } catch {
      // ignore
    }

    const tLoading = getTotalDrawSeconds("#svgMask-loading", 3150);
    await sleep((tLoading + 0.3) * 1000);

    // 2) loadingInner 淡出，concept 淡入
    safeGsapTo(loadingInner, { opacity: 0, duration: 0.6, ease: "power4.inOut" });
    safeGsapTo(loadingConcept, { opacity: 1, duration: 0.6, ease: "power4.inOut", delay: 0.2 });

    // 3) concept 行逐条描边（PC/SP 分开）
    const spFlg = isSp();
    const conceptNodes = spFlg
      ? [...document.querySelectorAll(".partsSp .js--loading--write1, .partsSp .js--loading--write2")]
      : [...document.querySelectorAll(".partsPc .js--loading--write1, .partsPc .js--loading--write2")];

    // 参考 view.js：每条速度/起点更复杂，这里先用统一速度复现“写出来”的观感
    for (const svg of conceptNodes) {
      const sel = `#${svg.id}`;
      try {
        window.initConnectorSet?.(sel);
        window.initConnectorDrawing?.(sel, 2500, false);
      } catch {
        // ignore
      }
      const t = getTotalDrawSeconds(sel, 2500);
      await sleep((t + 0.06) * 1000);
    }

    // 4) loading 整体淡出，显示首屏
    safeGsapTo(loading, {
      opacity: 0,
      duration: 0.5,
      ease: "power2.out",
      onComplete: () => {
        loading.remove();
      },
    });

    // 首屏显示 + kv 开始描边（item-list.js：initConnectorDrawing('#svgMask', 8150, false)）
    safeGsapSet(wrapper, { opacity: 1 });
    safeGsapSet(".A50__topKv", { opacity: 1 });
    safeGsapSet(".A50topPhase__block", { opacity: 1 });

    try {
      window.initConnectorSet?.("#svgMask");
      window.initConnectorDrawing?.("#svgMask", 8150, false);
    } catch {
      // ignore
    }

    // 记录加载完成
    try {
      localStorage.setItem(LOADED_KEY, "1");
    } catch {
      // ignore
    }
  }

  function bootstrap() {
    if (!window.gsap) return;
    if (window.ScrollTrigger) {
      try {
        window.gsap.registerPlugin(window.ScrollTrigger);
      } catch {
        // ignore
      }
    }

    // items 先渲染出卡片（不依赖动画）
    void renderTopItems();

    resize();
    initWriteMasks();
    setupTopWriteTriggers();

    window.addEventListener("resize", resize, { passive: true });

    // 如果已经加载过，就跳过 loading 直接进首屏（保留书写动画触发）
    let alreadyLoaded = false;
    try {
      alreadyLoaded = localStorage.getItem(LOADED_KEY) === "1";
    } catch {
      alreadyLoaded = false;
    }

    if (alreadyLoaded || prefersReducedMotion) {
      document.getElementById("loading")?.remove();
      safeGsapSet(".A50__topKv", { opacity: 1 });
      safeGsapSet(".A50topPhase__block", { opacity: 1 });
      safeGsapSet(".A50wrapper", { opacity: 1 });
      try {
        window.initConnectorSet?.("#svgMask");
        window.initConnectorDrawing?.("#svgMask", 8150, false);
      } catch {
        // ignore
      }
      return;
    }

    void runLoadingSequence();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootstrap, { once: true });
  } else {
    bootstrap();
  }
})();
