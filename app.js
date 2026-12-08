const GRID_SIZE = 29;

// 常見拼豆基礎色票（可自行擴充或修改色號）
const BEAD_PALETTE = [
  { code: "A01", name: "純白", hex: "#FFFFFF", basic: true },
  { code: "A02", name: "奶白", hex: "#F5F0DC", basic: true },
  { code: "A03", name: "亮黃", hex: "#FFD800", basic: true },
  { code: "A04", name: "鵝黃", hex: "#FFE97F", basic: false },
  { code: "A05", name: "橘黃", hex: "#FF9900", basic: true },
  { code: "A06", name: "正橘", hex: "#F25C05", basic: false },
  { code: "A07", name: "大紅", hex: "#D91E2A", basic: true },
  { code: "A08", name: "酒紅", hex: "#8C1423", basic: false },
  { code: "A09", name: "粉紅", hex: "#FF8DA1", basic: true },
  { code: "A10", name: "桃紅", hex: "#E62E73", basic: false },
  { code: "A11", name: "膚色", hex: "#F7C59F", basic: true },
  { code: "A12", name: "深膚", hex: "#DFA074", basic: false },
  { code: "A13", name: "淺棕", hex: "#A86B3E", basic: true },
  { code: "A14", name: "深棕", hex: "#59331D", basic: true },
  { code: "A15", name: "淺紫", hex: "#B983FF", basic: false },
  { code: "A16", name: "深紫", hex: "#6A2C91", basic: true },
  { code: "A17", name: "天藍", hex: "#5BC0EB", basic: true },
  { code: "A18", name: "寶藍", hex: "#1D4ED8", basic: true },
  { code: "A19", name: "藏青", hex: "#172554", basic: false },
  { code: "A20", name: "薄荷綠", hex: "#6EE7B7", basic: false },
  { code: "A21", name: "草綠", hex: "#38B000", basic: true },
  { code: "A22", name: "深綠", hex: "#14532D", basic: false },
  { code: "A23", name: "淺灰", hex: "#CBD5E1", basic: true },
  { code: "A24", name: "深灰", hex: "#64748B", basic: false },
  { code: "A25", name: "純黑", hex: "#111827", basic: true }
];

// 預先計算 RGB 與 CIELAB 值
function hexToRgb(hex) {
  const num = parseInt(hex.slice(1), 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255
  };
}

function rgbToLab(r, g, b) {
  let R = r / 255, G = g / 255, B = b / 255;
  R = R > 0.04045 ? Math.pow((R + 0.055) / 1.055, 2.4) : R / 12.92;
  G = G > 0.04045 ? Math.pow((G + 0.055) / 1.055, 2.4) : G / 12.92;
  B = B > 0.04045 ? Math.pow((B + 0.055) / 1.055, 2.4) : B / 12.92;

  let X = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let Y = (R * 0.2126 + G * 0.7152 + B * 0.0722) / 1.00000;
  let Z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;

  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  return {
    L: 116 * f(Y) - 16,
    a: 500 * (f(X) - f(Y)),
    b: 200 * (f(Y) - f(Z))
  };
}

function labDistance(c1, c2) {
  const dL = c1.L - c2.L;
  const da = c1.a - c2.a;
  const db = c1.b - c2.b;
  return dL * dL + da * da + db * db;
}

BEAD_PALETTE.forEach((item) => {
  item.rgb = hexToRgb(item.hex);
  item.lab = rgbToLab(item.rgb.r, item.rgb.g, item.rgb.b);
  item.selected = true; // 預設全選，可自由勾選
});

let uploadedImage = null;
let lastGrid = null;
let lastUsage = [];

// DOM 元素
const imageInput = document.getElementById("imageInput");
const fitMode = document.getElementById("fitMode");
const maxColors = document.getElementById("maxColors");
const smoothLevel = document.getElementById("smoothLevel");
const contrast = document.getElementById("contrast");
const brightness = document.getElementById("brightness");
const despeckle = document.getElementById("despeckle");
const showCodes = document.getElementById("showCodes");
const paletteGrid = document.getElementById("paletteGrid");
const selectedCount = document.getElementById("selectedCount");
const previewCanvas = document.getElementById("previewCanvas");
const emptyHint = document.getElementById("emptyHint");
const downloadBtn = document.getElementById("downloadBtn");
const usageList = document.getElementById("usageList");
const totalBeads = document.getElementById("totalBeads");

// 初始化色票勾選按鈕
function renderPalette() {
  paletteGrid.innerHTML = "";
  let count = 0;

  BEAD_PALETTE.forEach((bead, index) => {
    if (bead.selected) count++;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-chip" + (bead.selected ? " selected" : "");
    btn.innerHTML = `
      <span class="swatch" style="background:${bead.hex}"></span>
      <span>${bead.code} ${bead.name}</span>
    `;
    btn.addEventListener("click", () => {
      BEAD_PALETTE[index].selected = !BEAD_PALETTE[index].selected;
      renderPalette();
      generatePattern();
    });
    paletteGrid.appendChild(btn);
  });

  selectedCount.textContent = count;
}

document.getElementById("btnSelectAll").addEventListener("click", () => {
  BEAD_PALETTE.forEach((b) => (b.selected = true));
  renderPalette();
  generatePattern();
});

document.getElementById("btnSelectBasic").addEventListener("click", () => {
  BEAD_PALETTE.forEach((b) => (b.selected = b.basic));
  renderPalette();
  generatePattern();
});

document.getElementById("btnClearAll").addEventListener("click", () => {
  BEAD_PALETTE.forEach((b) => (b.selected = false));
  renderPalette();
  generatePattern();
});

// 綁定滑桿與選項事件
[fitMode, maxColors, smoothLevel, contrast, brightness, despeckle, showCodes].forEach((el) => {
  el.addEventListener("input", () => {
    document.getElementById("maxColorsVal").textContent = maxColors.value;
    document.getElementById("smoothVal").textContent = smoothLevel.value;
    document.getElementById("contrastVal").textContent = contrast.value;
    document.getElementById("brightnessVal").textContent = brightness.value;
    generatePattern();
  });
});

// 上傳圖片
imageInput.addEventListener("change", (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      uploadedImage = img;
      emptyHint.style.display = "none";
      downloadBtn.disabled = false;
      generatePattern();
    };
    img.src = event.target.result;
  };
  reader.readAsDataURL(file);
});

// 尋找最接近色票
function findNearestBead(lab, palette) {
  let best = palette[0];
  let minDist = Infinity;
  for (let i = 0; i < palette.length; i++) {
    const d = labDistance(lab, palette[i].lab);
    if (d < minDist) {
      minDist = d;
      best = palette[i];
    }
  }
  return best;
}

// 清除單格孤立雜點
function cleanIsolatedPixels(grid) {
  const copy = grid.map((row) => [...row]);
  const dirs = [
    [-1, 0], [1, 0], [0, -1], [0, 1]
  ];

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const current = grid[y][x];
      const neighbors = [];
      for (const [dy, dx] of dirs) {
        const ny = y + dy;
        const nx = x + dx;
        if (ny >= 0 && ny < GRID_SIZE && nx >= 0 && nx < GRID_SIZE) {
          neighbors.push(grid[ny][nx]);
        }
      }
      // 如果上下左右鄰居完全沒有跟自己同色，且至少有 3 個鄰居是同一色，則併入主鄰居色
      const sameCount = neighbors.filter((n) => n.code === current.code).length;
      if (sameCount === 0 && neighbors.length >= 3) {
        const freq = {};
        let topBead = null;
        let topCount = 0;
        for (const n of neighbors) {
          freq[n.code] = (freq[n.code] || 0) + 1;
          if (freq[n.code] > topCount) {
            topCount = freq[n.code];
            topBead = n;
          }
        }
        if (topCount >= 3 && topBead) {
          copy[y][x] = topBead;
        }
      }
    }
  }
  return copy;
}

// 核心轉換流程
function generatePattern() {
  if (!uploadedImage) return;

  const activePalette = BEAD_PALETTE.filter((b) => b.selected);
  const ctx = previewCanvas.getContext("2d");

  if (activePalette.length === 0) {
    ctx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    usageList.innerHTML = `<p class="muted">請至少勾選 1 種拼豆顏色</p>`;
    totalBeads.textContent = "總計：0 顆";
    downloadBtn.disabled = true;
    return;
  }
  downloadBtn.disabled = false;

  // 1. 建立離屏畫布做前處理與 29x29 縮放
  const workSize = 116; // 29 * 4，先縮至中繼尺寸方便降噪
  const offCanvas = document.createElement("canvas");
  offCanvas.width = workSize;
  offCanvas.height = workSize;
  const offCtx = offCanvas.getContext("2d");

  offCtx.fillStyle = "#FFFFFF";
  offCtx.fillRect(0, 0, workSize, workSize);

  const smooth = parseInt(smoothLevel.value, 10);
  const bright = 100 + parseInt(brightness.value, 10);
  const cont = 100 + parseInt(contrast.value, 10);
  offCtx.filter = `brightness(${bright}%) contrast(${cont}%) blur(${smooth * 0.6}px)`;

  const iw = uploadedImage.width;
  const ih = uploadedImage.height;

  if (fitMode.value === "cover") {
    const side = Math.min(iw, ih);
    const sx = (iw - side) / 2;
    const sy = (ih - side) / 2;
    offCtx.drawImage(uploadedImage, sx, sy, side, side, 0, 0, workSize, workSize);
  } else {
    const scale = Math.min(workSize / iw, workSize / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (workSize - dw) / 2;
    const dy = (workSize - dh) / 2;
    offCtx.drawImage(uploadedImage, dx, dy, dw, dh);
  }

  // 2. 縮小成 29x29
  const smallCanvas = document.createElement("canvas");
  smallCanvas.width = GRID_SIZE;
  smallCanvas.height = GRID_SIZE;
  const smallCtx = smallCanvas.getContext("2d");
  smallCtx.drawImage(offCanvas, 0, 0, GRID_SIZE, GRID_SIZE);

  const imgData = smallCtx.getImageData(0, 0, GRID_SIZE, GRID_SIZE).data;

  // 3. 初次映射到已勾選的色票
  let grid = [];
  const colorCountMap = new Map();

  for (let y = 0; y < GRID_SIZE; y++) {
    const row = [];
    for (let x = 0; x < GRID_SIZE; x++) {
      const idx = (y * GRID_SIZE + x) * 4;
      const lab = rgbToLab(imgData[idx], imgData[idx + 1], imgData[idx + 2]);
      const bead = findNearestBead(lab, activePalette);
      row.push(bead);
      colorCountMap.set(bead.code, (colorCountMap.get(bead.code) || 0) + 1);
    }
    grid.push(row);
  }

  // 4. 若超過使用者設定的最大色數（例如 15 色），只保留出現最多次的前 N 色並重新映射
  const cap = parseInt(maxColors.value, 10);
  if (colorCountMap.size > cap) {
    const topCodes = new Set(
      [...colorCountMap.entries()]
        .sort((a, b) => b[1] - a[1])
        .slice(0, cap)
        .map((entry) => entry[0])
    );
    const cappedPalette = activePalette.filter((b) => topCodes.has(b.code));

    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const idx = (y * GRID_SIZE + x) * 4;
        const lab = rgbToLab(imgData[idx], imgData[idx + 1], imgData[idx + 2]);
        grid[y][x] = findNearestBead(lab, cappedPalette);
      }
    }
  }

  // 5. 清除單格孤立雜點
  if (despeckle.checked) {
    grid = cleanIsolatedPixels(grid);
  }

  lastGrid = grid;
  updateStats(grid);
  drawGrid(ctx, grid, previewCanvas.width, showCodes.checked);
}

// 統計每種拼豆顆數
function updateStats(grid) {
  const counts = new Map();
  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const bead = grid[y][x];
      if (!counts.has(bead.code)) {
        counts.set(bead.code, { bead, count: 0 });
      }
      counts.get(bead.code).count++;
    }
  }

  lastUsage = [...counts.values()].sort((a, b) => b.count - a.count);
  totalBeads.textContent = `總計：${GRID_SIZE * GRID_SIZE} 顆（使用 ${lastUsage.length} 色）`;

  usageList.innerHTML = "";
  lastUsage.forEach(({ bead, count }) => {
    const div = document.createElement("div");
    div.className = "usage-item";
    div.innerHTML = `
      <div class="usage-left">
        <span class="swatch" style="background:${bead.hex}"></span>
        <span><strong>${bead.code}</strong> ${bead.name}</span>
      </div>
      <span><strong>${count}</strong> 顆</span>
    `;
    usageList.appendChild(div);
  });
}

// 繪製 29x29 格線圖
function drawGrid(ctx, grid, canvasSize, withCodes) {
  const cellSize = canvasSize / GRID_SIZE;
  ctx.clearRect(0, 0, canvasSize, canvasSize);

  for (let y = 0; y < GRID_SIZE; y++) {
    for (let x = 0; x < GRID_SIZE; x++) {
      const bead = grid[y][x];
      const px = x * cellSize;
      const py = y * cellSize;

      ctx.fillStyle = bead.hex;
      ctx.fillRect(px, py, cellSize, cellSize);

      if (withCodes) {
        const brightness = (bead.rgb.r * 299 + bead.rgb.g * 587 + bead.rgb.b * 114) / 1000;
        ctx.fillStyle = brightness > 135 ? "#111827" : "#FFFFFF";
        ctx.font = `bold ${Math.floor(cellSize * 0.34)}px sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(bead.code, px + cellSize / 2, py + cellSize / 2);
      }
    }
  }

  // 繪製格線（每 5 格加粗）
  for (let i = 0; i <= GRID_SIZE; i++) {
    const pos = i * cellSize;
    ctx.beginPath();
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, canvasSize);
    ctx.strokeStyle = i % 5 === 0 ? "#0f172a" : "rgba(15, 23, 42, 0.25)";
    ctx.lineWidth = i % 5 === 0 ? 2 : 1;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, pos);
    ctx.lineTo(canvasSize, pos);
    ctx.stroke();
  }
}

// 下載完整圖紙（左圖右表 PNG）
downloadBtn.addEventListener("click", () => {
  if (!lastGrid) return;

  const gridPx = 870; // 29 * 30px
  const sidePanelWidth = 320;
  const padding = 30;
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = gridPx + sidePanelWidth + padding * 3;
  exportCanvas.height = Math.max(gridPx + padding * 2, 120 + lastUsage.length * 36);

  const ctx = exportCanvas.getContext("2d");
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);

  // 左側畫出 29x29 圖紙
  ctx.save();
  ctx.translate(padding, padding);
  drawGrid(ctx, lastGrid, gridPx, true);
  ctx.restore();

  // 右側畫出用量清單
  const listX = gridPx + padding * 2;
  let listY = padding + 24;

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 22px sans-serif";
  ctx.fillText("29×29 拼豆材料清單", listX, listY);
  listY += 32;

  ctx.font = "15px sans-serif";
  ctx.fillStyle = "#475569";
  ctx.fillText(`總顆數：841 顆｜共使用 ${lastUsage.length} 色`, listX, listY);
  listY += 28;

  lastUsage.forEach(({ bead, count }) => {
    ctx.fillStyle = bead.hex;
    ctx.fillRect(listX, listY - 16, 22, 22);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    ctx.strokeRect(listX, listY - 16, 22, 22);

    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 15px sans-serif";
    ctx.fillText(`${bead.code} ${bead.name}`, listX + 32, listY);

    ctx.textAlign = "right";
    ctx.fillText(`${count} 顆`, listX + sidePanelWidth - 10, listY);
    ctx.textAlign = "left";

    listY += 34;
  });

  const link = document.createElement("a");
  link.download = "perler-29x29-pattern.png";
  link.href = exportCanvas.toDataURL("image/png");
  link.click();
});

renderPalette();