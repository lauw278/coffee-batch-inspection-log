const API = "/api/batches";
const IS_STATIC_PREVIEW = window.location.protocol === "file:" || window.location.pathname.includes("/templates/");
const PREVIEW_STORAGE_KEY = "coffee_batches_static_preview_v1";
const DEFAULT_PREVIEW_BATCHES = [
  {
    id: 1,
    batch_code: "CB-001",
    coffee_origin: "Gayo Highland, Aceh",
    processing_method: "Washed",
    inspection_date: "2026-12-01",
    quality_status: "Passed",
    moisture_content: 11.2,
    water_activity: 0.56,
    primary_defects: 0,
    secondary_defects: 2,
    screen_size: "16/18",
    cupping_score: 86.5,
    sca_grade: "Specialty · Excellent",
    notes: "Clean floral aroma, bright citrus acidity, silky body."
  },
  {
    id: 2,
    batch_code: "CB-002",
    coffee_origin: "Ciwidey, West Java",
    processing_method: "Honey",
    inspection_date: "2026-12-02",
    quality_status: "Needs Review",
    moisture_content: 12.3,
    water_activity: 0.62,
    primary_defects: 1,
    secondary_defects: 6,
    screen_size: "15/16",
    cupping_score: 81.25,
    sca_grade: "Premium Grade",
    notes: "Sweet caramel notes; slight moisture elevation, re-check drying."
  },
  {
    id: 3,
    batch_code: "CB-003",
    coffee_origin: "Kintamani, Bali",
    processing_method: "Natural",
    inspection_date: "2026-12-03",
    quality_status: "Failed",
    moisture_content: 13.4,
    water_activity: 0.68,
    primary_defects: 5,
    secondary_defects: 14,
    screen_size: "14/16",
    cupping_score: 72.5,
    sca_grade: "Below Standard",
    notes: "Over-fermented defect detected; high moisture risk."
  }
];

function getPreviewBatches() {
  try {
    const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {}
  return DEFAULT_PREVIEW_BATCHES.map(b => ({ ...b }));
}

function savePreviewBatches(list) {
  try {
    localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(list));
  } catch {}
}

function buildLocalAnalytics(list) {
  const total = list.length;
  const passed = list.filter(b => b.quality_status === "Passed").length;
  const needsReview = list.filter(b => b.quality_status === "Needs Review").length;
  const failed = list.filter(b => b.quality_status === "Failed").length;
  const cuppings = list.map(b => b.cupping_score).filter(v => v !== null && v !== undefined);
  const moistures = list.map(b => b.moisture_content).filter(v => v !== null && v !== undefined);
  const avg = arr => (arr.length ? Number((arr.reduce((a, b) => a + Number(b), 0) / arr.length).toFixed(2)) : null);
  return {
    total_batches: total,
    passed,
    needs_review: needsReview,
    failed,
    pass_rate: total ? Number(((passed / total) * 100).toFixed(2)) : 0,
    avg_cupping_score: avg(cuppings),
    avg_moisture: avg(moistures),
    specialty_count: list.filter(b => (b.sca_grade || "").startsWith("Specialty")).length
  };
}

function buildLocalMonitoring(list) {
  const countBy = (key, outKey) => {
    const map = {};
    list.forEach(b => {
      const k = b[key] || "Unknown";
      if (!map[k]) map[k] = { [outKey]: k, passed: 0, needs_review: 0, failed: 0, total: 0 };
      if (b.quality_status === "Passed") map[k].passed++;
      else if (b.quality_status === "Needs Review") map[k].needs_review++;
      else map[k].failed++;
      map[k].total++;
    });
    return Object.values(map);
  };
  const distMap = {};
  const gradeMap = {};
  list.forEach(b => {
    distMap[b.quality_status] = (distMap[b.quality_status] || 0) + 1;
    const g = b.sca_grade || "Not Graded";
    gradeMap[g] = (gradeMap[g] || 0) + 1;
  });
  const avgOf = field => {
    const vals = list.map(b => b[field]).filter(v => v !== null && v !== undefined);
    return vals.length ? Number((vals.reduce((a, b) => a + Number(b), 0) / vals.length).toFixed(3)) : null;
  };
  return {
    distribution: Object.entries(distMap).map(([status, count]) => ({ status, count })),
    by_origin: countBy("coffee_origin", "origin"),
    by_method: countBy("processing_method", "method"),
    trends: countBy("inspection_date", "date"),
    sca_grades: Object.entries(gradeMap).map(([grade, count]) => ({ grade, count })),
    technical_summary: {
      avg_moisture: avgOf("moisture_content"),
      avg_water_activity: avgOf("water_activity"),
      avg_cupping_score: avgOf("cupping_score")
    }
  };
}

let batches = [];
let editingId = null;
let currentQrBatch = null;
let qrScannerInstance = null;
let isScanningCamera = false;

const $ = id => document.getElementById(id);

if (IS_STATIC_PREVIEW) {
  const liveEl = document.querySelector(".live");
  if (liveEl) {
    liveEl.innerHTML = '<span class="dot" style="background:#d49a36"></span> Static Preview Mode (Demo Data)';
  }
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function parseNullableNumber(val) {
  if (val === null || val === undefined || String(val).trim() === "") return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

function evaluateScaMetrics(metrics) {
  const moisture = parseNullableNumber(metrics.moisture_content);
  const waterActivity = parseNullableNumber(metrics.water_activity);
  const primaryDefects = parseNullableNumber(metrics.primary_defects);
  const secondaryDefects = parseNullableNumber(metrics.secondary_defects);
  const cuppingScore = parseNullableNumber(metrics.cupping_score);

  const checks = [];
  const statuses = [];
  const physicalStatuses = [];

  if (moisture !== null) {
    let status = "Failed";
    if (moisture >= 10.0 && moisture <= 12.0) status = "Passed";
    else if ((moisture >= 9.0 && moisture < 10.0) || (moisture > 12.0 && moisture <= 12.5)) status = "Needs Review";
    statuses.push(status);
    physicalStatuses.push(status);
    checks.push({ label: "Moisture", value: `${moisture.toFixed(1)}%`, status });
  }

  if (waterActivity !== null) {
    let status = "Failed";
    if (waterActivity >= 0.45 && waterActivity <= 0.60) status = "Passed";
    else if (waterActivity > 0.60 && waterActivity <= 0.65) status = "Needs Review";
    statuses.push(status);
    physicalStatuses.push(status);
    checks.push({ label: "Water Activity", value: `${waterActivity.toFixed(2)} aw`, status });
  }

  if (primaryDefects !== null) {
    let status = "Failed";
    if (primaryDefects === 0) status = "Passed";
    else if (primaryDefects <= 3) status = "Needs Review";
    statuses.push(status);
    physicalStatuses.push(status);
    checks.push({ label: "Primary Defects", value: `${Math.round(primaryDefects)}`, status });
  }

  if (secondaryDefects !== null) {
    let status = "Failed";
    if (secondaryDefects <= 5) status = "Passed";
    else if (secondaryDefects <= 12) status = "Needs Review";
    statuses.push(status);
    physicalStatuses.push(status);
    checks.push({ label: "Secondary Defects", value: `${Math.round(secondaryDefects)}`, status });
  }

  if (cuppingScore !== null) {
    let status = "Failed";
    if (cuppingScore >= 80.0) status = "Passed";
    else if (cuppingScore >= 75.0) status = "Needs Review";
    statuses.push(status);
    checks.push({ label: "Cupping Score", value: `${cuppingScore.toFixed(2)}`, status });
  }

  if (!statuses.length) {
    return { hasMetrics: false, recommendedStatus: null, scaGrade: "", checks: [] };
  }

  let recommendedStatus = "Passed";
  if (statuses.includes("Failed")) recommendedStatus = "Failed";
  else if (statuses.includes("Needs Review")) recommendedStatus = "Needs Review";

  const physicalAllPassed = !physicalStatuses.includes("Failed") && !physicalStatuses.includes("Needs Review");

  let scaGrade = "";
  if (recommendedStatus === "Failed") {
    scaGrade = "Below Standard";
  } else if (cuppingScore !== null) {
    if (cuppingScore >= 90.0 && physicalAllPassed) scaGrade = "Specialty · Outstanding";
    else if (cuppingScore >= 85.0 && physicalAllPassed) scaGrade = "Specialty · Excellent";
    else if (cuppingScore >= 80.0 && physicalAllPassed) scaGrade = "Specialty · Very Good";
    else if (cuppingScore >= 75.0) scaGrade = "Premium Grade";
    else scaGrade = "Below Standard";
  } else {
    scaGrade = physicalAllPassed ? "Specialty Green" : "Premium Green";
  }

  return { hasMetrics: true, recommendedStatus, scaGrade, checks };
}

function statusClass(status) {
  if (status === "Passed") return "passed";
  if (status === "Failed") return "failed";
  return "review";
}

function gradeBadgeClass(grade) {
  if (!grade) return "neutral";
  if (grade.startsWith("Specialty")) return "specialty";
  if (grade.startsWith("Premium")) return "premium";
  return "below";
}

function switchPage(page) {
  if (page !== "scan" && isScanningCamera) {
    stopCameraScanner();
  }

  document.querySelectorAll("[data-page]").forEach(nav => {
    nav.classList.toggle("active", nav.dataset.page === page);
  });

  document.querySelectorAll(".page-section").forEach(section => {
    section.classList.remove("active");
  });

  const targetPage = $(page + "Page");
  if (targetPage) {
    targetPage.classList.add("active");
  }

  if (page === "monitoring") {
    loadQualityMonitoring();
  }
}

document.querySelectorAll("[data-page]").forEach(item => {
  item.addEventListener("click", () => switchPage(item.dataset.page));
});

$("headerQuickScanBtn").addEventListener("click", () => switchPage("scan"));
$("dashboardQuickScanBtn").addEventListener("click", () => switchPage("scan"));
$("batchesQuickScanBtn").addEventListener("click", () => switchPage("scan"));
$("dashboardNewBatchBtn").addEventListener("click", () => {
  switchPage("batches");
  openForm();
});
$("viewAllBatchesBtn").addEventListener("click", () => switchPage("batches"));

function updateSmartGradePreview() {
  const result = evaluateScaMetrics({
    moisture_content: $("moisture_content").value,
    water_activity: $("water_activity").value,
    primary_defects: $("primary_defects").value,
    secondary_defects: $("secondary_defects").value,
    cupping_score: $("cupping_score").value
  });

  const gradeEl = $("previewScaGrade");
  const statusEl = $("previewStatus");
  const checksEl = $("previewChecks");

  if (!result.hasMetrics) {
    gradeEl.textContent = "Enter SCA metrics to auto-grade";
    gradeEl.className = "grade-pill neutral";
    statusEl.style.display = "none";
    checksEl.innerHTML = "";
    return;
  }

  gradeEl.textContent = result.scaGrade;
  gradeEl.className = `grade-pill ${gradeBadgeClass(result.scaGrade)}`;

  statusEl.style.display = "inline-block";
  statusEl.className = `status ${statusClass(result.recommendedStatus)}`;
  statusEl.textContent = `Recommended: ${result.recommendedStatus}`;

  checksEl.innerHTML = result.checks.map(c => {
    const icon = c.status === "Passed" ? "✓" : c.status === "Needs Review" ? "!" : "✕";
    return `<span class="check-chip ${statusClass(c.status)}">${icon} ${escapeHTML(c.label)}: <strong>${escapeHTML(c.value)}</strong></span>`;
  }).join("");

  if ($("autoGradeToggle").checked && result.recommendedStatus) {
    $("quality_status").value = result.recommendedStatus;
  }
}

[
  "moisture_content",
  "water_activity",
  "primary_defects",
  "secondary_defects",
  "cupping_score"
].forEach(id => {
  $(id).addEventListener("input", updateSmartGradePreview);
});

$("autoGradeToggle").addEventListener("change", () => {
  if ($("autoGradeToggle").checked) {
    updateSmartGradePreview();
  }
});

$("quality_status").addEventListener("change", () => {
  const preview = evaluateScaMetrics({
    moisture_content: $("moisture_content").value,
    water_activity: $("water_activity").value,
    primary_defects: $("primary_defects").value,
    secondary_defects: $("secondary_defects").value,
    cupping_score: $("cupping_score").value
  });
  if (preview.hasMetrics && $("quality_status").value && $("quality_status").value !== preview.recommendedStatus) {
    $("autoGradeToggle").checked = false;
  }
});

function updateDashboard() {
  const total = batches.length;
  const passed = batches.filter(b => b.quality_status === "Passed").length;
  const review = batches.filter(b => b.quality_status === "Needs Review").length;
  const failed = batches.filter(b => b.quality_status === "Failed").length;

  $("totalCount").textContent = total;
  $("passedCount").textContent = passed;
  $("reviewCount").textContent = review;
  $("failedCount").textContent = failed;

  const pct = count => (total > 0 ? `${((count / total) * 100).toFixed(2)}%` : "0%");
  const barPassed = $("outcomeBarPassed");
  const barReview = $("outcomeBarReview");
  const barFailed = $("outcomeBarFailed");
  if (barPassed) barPassed.style.width = pct(passed);
  if (barReview) barReview.style.width = pct(review);
  if (barFailed) barFailed.style.width = pct(failed);

  renderRecentLots();
}

function renderRecentLots() {
  const tbody = $("recentLotsTable");
  if (!tbody) return;

  if (!batches.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty">No lots recorded yet. Select Log new batch to start your inspection ledger.</td></tr>';
    return;
  }

  const recent = batches.slice(0, 5);
  tbody.innerHTML = recent.map(b => `
    <tr>
      <td><strong>${escapeHTML(b.batch_code)}</strong></td>
      <td><strong>${escapeHTML(b.coffee_origin)}</strong><br><span class="muted">${escapeHTML(b.processing_method)}</span></td>
      <td>${escapeHTML(b.inspection_date)}</td>
      <td>${renderScaSummaryCell(b)}</td>
      <td>
        <span class="status ${statusClass(b.quality_status)}">${escapeHTML(b.quality_status)}</span>
        ${b.sca_grade ? `<div class="grade-sub ${gradeBadgeClass(b.sca_grade)}">${escapeHTML(b.sca_grade)}</div>` : ""}
      </td>
      <td>
        <div class="actions">
          <button class="action qr-btn" type="button" data-recent-qr="${Number(b.id)}">QR</button>
          <button class="action" type="button" data-recent-edit="${Number(b.id)}">Edit</button>
        </div>
      </td>
    </tr>
  `).join("");
}

$("recentLotsTable")?.addEventListener("click", event => {
  const qrBtn = event.target.closest("[data-recent-qr]");
  const editBtn = event.target.closest("[data-recent-edit]");
  if (qrBtn) {
    const batch = batches.find(b => Number(b.id) === Number(qrBtn.dataset.recentQr));
    if (batch) openQrModal(batch);
  } else if (editBtn) {
    const batch = batches.find(b => Number(b.id) === Number(editBtn.dataset.recentEdit));
    if (batch) {
      switchPage("batches");
      openForm(batch);
    }
  }
});

async function loadAnalytics() {
  try {
    let data;
    if (IS_STATIC_PREVIEW) {
      data = buildLocalAnalytics(batches);
    } else {
      const response = await fetch("/api/analytics");
      if (!response.ok) throw new Error("Could not retrieve dashboard analytics.");
      data = await response.json();
    }

    $("passRate").textContent = `${Number(data.pass_rate).toFixed(2)}%`;
    $("avgCuppingScore").textContent = data.avg_cupping_score !== null && data.avg_cupping_score !== undefined
      ? Number(data.avg_cupping_score).toFixed(2)
      : "—";
    $("avgMoisture").textContent = data.avg_moisture !== null && data.avg_moisture !== undefined
      ? `${Number(data.avg_moisture).toFixed(1)}%`
      : "—";
    $("specialtyCount").textContent = data.specialty_count ?? 0;
  } catch (error) {
    $("passRate").textContent = "—";
    $("avgCuppingScore").textContent = "—";
    $("avgMoisture").textContent = "—";
    $("specialtyCount").textContent = "—";
    console.error(error);
  }
}

function renderScaSummaryCell(b) {
  const chips = [];
  if (b.cupping_score !== null && b.cupping_score !== undefined) {
    chips.push(`<span class="metric-chip">★ ${Number(b.cupping_score).toFixed(2)}</span>`);
  }
  if (b.moisture_content !== null && b.moisture_content !== undefined) {
    chips.push(`<span class="metric-chip">${Number(b.moisture_content).toFixed(1)}% H₂O</span>`);
  }
  if (b.water_activity !== null && b.water_activity !== undefined) {
    chips.push(`<span class="metric-chip">${Number(b.water_activity).toFixed(2)} aw</span>`);
  }
  if (b.primary_defects !== null || b.secondary_defects !== null) {
    const p = b.primary_defects ?? "—";
    const s = b.secondary_defects ?? "—";
    chips.push(`<span class="metric-chip">${escapeHTML(p)}P / ${escapeHTML(s)}S</span>`);
  }
  if (b.screen_size) {
    chips.push(`<span class="metric-chip">Mesh ${escapeHTML(b.screen_size)}</span>`);
  }

  if (!chips.length) {
    return '<span class="muted">No SCA metrics</span>';
  }
  return `<div class="metric-chips">${chips.join("")}</div>`;
}

function renderBatches() {
  const search = $("searchInput").value.trim().toLowerCase();
  const status = $("statusFilter").value;

  const filtered = batches.filter(b => {
    const searchable = [
      b.batch_code,
      b.coffee_origin,
      b.processing_method,
      b.sca_grade,
      b.screen_size,
      b.notes
    ].join(" ").toLowerCase();
    return searchable.includes(search) && (!status || b.quality_status === status);
  });

  if (!filtered.length) {
    $("batchTable").innerHTML = '<tr><td colspan="7" class="empty">No matching inspection records found.</td></tr>';
    return;
  }

  $("batchTable").innerHTML = filtered.map(b => `
    <tr>
      <td><strong>${escapeHTML(b.batch_code)}</strong><br><span class="muted">ID: ${escapeHTML(b.id)}</span></td>
      <td><strong>${escapeHTML(b.coffee_origin)}</strong><br><span class="muted">${escapeHTML(b.processing_method)}</span></td>
      <td>${escapeHTML(b.inspection_date)}</td>
      <td>${renderScaSummaryCell(b)}</td>
      <td>
        <span class="status ${statusClass(b.quality_status)}">${escapeHTML(b.quality_status)}</span>
        ${b.sca_grade ? `<div class="grade-sub ${gradeBadgeClass(b.sca_grade)}">${escapeHTML(b.sca_grade)}</div>` : ""}
      </td>
      <td class="notes-cell">${escapeHTML(b.notes || "—")}</td>
      <td><div class="actions">
        <button class="action qr-btn" data-qr="${Number(b.id)}" title="Generate QR Label">QR</button>
        <button class="action" data-edit="${Number(b.id)}">Edit</button>
        <button class="action delete" data-delete="${Number(b.id)}">Delete</button>
      </div></td>
    </tr>
  `).join("");
}

async function loadQualityMonitoring() {
  const message = $("monitoringMessage");
  message.textContent = "Loading quality analytics...";

  try {
    let data;
    if (IS_STATIC_PREVIEW) {
      data = buildLocalMonitoring(batches);
    } else {
      const response = await fetch("/api/quality-monitoring");
      if (!response.ok) throw new Error("Could not load analytics.");
      data = await response.json();
    }

    function renderRows(containerId, rows, labelKey) {
      const container = $(containerId);
      if (!rows || !rows.length) {
        container.innerHTML = "<p>No inspection data available.</p>";
        return;
      }

      const max = Math.max(
        1,
        ...rows.flatMap(row => [row.passed, row.needs_review, row.failed])
      );

      container.innerHTML = rows.map(row => {
        return [
          ["Passed", row.passed, "passed"],
          ["Needs Review", row.needs_review, "review"],
          ["Failed", row.failed, "failed"]
        ].map(([label, count, status]) => `
          <div class="chart-row">
            <span>${escapeHTML(row[labelKey])} - ${label}</span>
            <div class="chart-track">
              <div class="chart-fill ${status}" style="width:${(count / max) * 100}%"></div>
            </div>
            <strong>${count}</strong>
          </div>
        `).join("");
      }).join("");
    }

    const total = data.distribution.reduce((sum, row) => sum + row.count, 0);

    $("distributionChart").innerHTML = data.distribution.length
      ? data.distribution.map(row => {
          const status = statusClass(row.status);
          const percentage = total ? (row.count / total) * 100 : 0;
          return `
            <div class="chart-row">
              <span>${escapeHTML(row.status)}</span>
              <div class="chart-track">
                <div class="chart-fill ${status}" style="width:${percentage}%"></div>
              </div>
              <strong>${row.count}</strong>
            </div>
          `;
        }).join("")
      : "<p>No inspection data available.</p>";

    const scaGrades = data.sca_grades || [];
    const maxGrade = Math.max(1, ...scaGrades.map(g => g.count));
    $("scaGradeChart").innerHTML = scaGrades.length
      ? scaGrades.map(row => {
          const fillClass = row.grade.startsWith("Specialty")
            ? "passed"
            : row.grade.startsWith("Premium") ? "review"
            : row.grade === "Below Standard" ? "failed" : "neutral-fill";
          return `
            <div class="chart-row">
              <span>${escapeHTML(row.grade)}</span>
              <div class="chart-track">
                <div class="chart-fill ${fillClass}" style="width:${(row.count / maxGrade) * 100}%"></div>
              </div>
              <strong>${row.count}</strong>
            </div>
          `;
        }).join("")
      : "<p>No SCA grading data yet.</p>";

    renderRows("originChart", data.by_origin, "origin");
    renderRows("methodChart", data.by_method, "method");
    renderRows("trendChart", data.trends, "date");

    const passed = data.distribution.find(row => row.status === "Passed")?.count || 0;
    const failed = data.distribution.find(row => row.status === "Failed")?.count || 0;
    const review = data.distribution.find(row => row.status === "Needs Review")?.count || 0;
    const passRate = total ? ((passed / total) * 100).toFixed(1) : "0.0";
    const tech = data.technical_summary || {};

    $("qualityInsights").innerHTML = `
      <div class="insight-box">
        <strong>Total inspections:</strong> ${total} &nbsp;|&nbsp;
        <strong>Pass rate:</strong> ${passRate}% &nbsp;|&nbsp;
        <strong>Passed:</strong> ${passed} &nbsp;|&nbsp;
        <strong>Needs Review:</strong> ${review} &nbsp;|&nbsp;
        <strong>Failed:</strong> ${failed}<br>
        <strong>Avg Cupping Score:</strong> ${tech.avg_cupping_score !== null && tech.avg_cupping_score !== undefined ? Number(tech.avg_cupping_score).toFixed(2) : "—"} &nbsp;|&nbsp;
        <strong>Avg Moisture:</strong> ${tech.avg_moisture !== null && tech.avg_moisture !== undefined ? `${Number(tech.avg_moisture).toFixed(2)}%` : "—"} &nbsp;|&nbsp;
        <strong>Avg Water Activity:</strong> ${tech.avg_water_activity !== null && tech.avg_water_activity !== undefined ? `${Number(tech.avg_water_activity).toFixed(3)} aw` : "—"}
      </div>
    `;

    message.textContent = "Analytics updated successfully.";
  } catch (error) {
    console.error(error);
    message.textContent = "Unable to load quality monitoring data.";
  }
}

async function loadBatches() {
  $("tableMessage").textContent = "";
  $("batchTable").innerHTML = '<tr><td colspan="7" class="empty">Loading inspection records...</td></tr>';

  try {
    if (IS_STATIC_PREVIEW) {
      batches = getPreviewBatches();
      updateDashboard();
      loadAnalytics();
      renderBatches();
      return;
    }

    const response = await fetch(API);
    if (!response.ok) throw new Error("Could not retrieve inspection records.");
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error(data.error || "Unexpected API response.");
    batches = data;
    updateDashboard();
    loadAnalytics();
    renderBatches();
  } catch (error) {
    $("batchTable").innerHTML = '<tr><td colspan="7" class="empty">Unable to load records. Check that the application and database are running.</td></tr>';
    $("tableMessage").textContent = error.message;
  }
}

function openForm(batch = null, prefillCode = "") {
  editingId = batch ? batch.id : null;
  $("batchForm").reset();
  $("formMessage").textContent = "";
  $("formTitle").textContent = batch ? `Edit inspection record (${batch.batch_code})` : "Register a new batch";
  $("saveButton").textContent = batch ? "Update batch" : "Save batch";
  $("batchFormPanel").classList.add("open");

  if (batch) {
    $("batch_code").value = batch.batch_code || "";
    $("coffee_origin").value = batch.coffee_origin || "";
    $("processing_method").value = batch.processing_method || "";
    $("inspection_date").value = batch.inspection_date || "";
    $("quality_status").value = batch.quality_status || "";
    $("moisture_content").value = batch.moisture_content ?? "";
    $("water_activity").value = batch.water_activity ?? "";
    $("primary_defects").value = batch.primary_defects ?? "";
    $("secondary_defects").value = batch.secondary_defects ?? "";
    $("screen_size").value = batch.screen_size || "";
    $("cupping_score").value = batch.cupping_score ?? "";
    $("notes").value = batch.notes || "";

    const evalRes = evaluateScaMetrics(batch);
    $("autoGradeToggle").checked = !evalRes.hasMetrics || evalRes.recommendedStatus === batch.quality_status;
  } else {
    $("inspection_date").value = new Date().toISOString().slice(0, 10);
    $("autoGradeToggle").checked = true;
    if (prefillCode) {
      $("batch_code").value = prefillCode;
    }
  }

  updateSmartGradePreview();
  $("batchFormPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeForm() {
  $("batchFormPanel").classList.remove("open");
  $("batchForm").reset();
  $("formMessage").textContent = "";
  editingId = null;
  updateSmartGradePreview();
}

$("newBatchButton").addEventListener("click", () => openForm());
$("cancelButton").addEventListener("click", closeForm);
$("refreshButton").addEventListener("click", loadBatches);
$("refreshMonitoringButton").addEventListener("click", loadQualityMonitoring);
$("searchInput").addEventListener("input", renderBatches);
$("statusFilter").addEventListener("change", renderBatches);

$("batchTable").addEventListener("click", async event => {
  const qrButton = event.target.closest("[data-qr]");
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");

  if (qrButton) {
    const batch = batches.find(b => Number(b.id) === Number(qrButton.dataset.qr));
    if (batch) openQrModal(batch);
    return;
  }

  if (editButton) {
    const batch = batches.find(b => Number(b.id) === Number(editButton.dataset.edit));
    if (batch) openForm(batch);
    return;
  }

  if (deleteButton) {
    const id = Number(deleteButton.dataset.delete);
    const batch = batches.find(b => Number(b.id) === id);
    if (!batch || !confirm(`Delete batch ${batch.batch_code}? This cannot be undone.`)) return;

    try {
      if (IS_STATIC_PREVIEW) {
        batches = batches.filter(b => Number(b.id) !== id);
        savePreviewBatches(batches);
        await loadBatches();
        return;
      }

      const response = await fetch(`${API}/${id}`, { method: "DELETE" });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "Could not delete batch.");
      await loadBatches();
    } catch (error) {
      $("tableMessage").textContent = error.message;
    }
  }
});

$("batchForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("formMessage").textContent = "";

  const payload = {
    batch_code: $("batch_code").value.trim(),
    coffee_origin: $("coffee_origin").value.trim(),
    processing_method: $("processing_method").value.trim(),
    inspection_date: $("inspection_date").value,
    quality_status: $("quality_status").value,
    moisture_content: parseNullableNumber($("moisture_content").value),
    water_activity: parseNullableNumber($("water_activity").value),
    primary_defects: parseNullableNumber($("primary_defects").value),
    secondary_defects: parseNullableNumber($("secondary_defects").value),
    screen_size: $("screen_size").value.trim(),
    cupping_score: parseNullableNumber($("cupping_score").value),
    auto_grade: $("autoGradeToggle").checked,
    notes: $("notes").value.trim()
  };

  const isEditing = editingId !== null;
  const url = isEditing ? `${API}/${editingId}` : API;

  $("saveButton").disabled = true;
  $("saveButton").textContent = isEditing ? "Updating..." : "Saving...";

  try {
    if (IS_STATIC_PREVIEW) {
      const evalRes = evaluateScaMetrics(payload);
      const finalStatus = (payload.auto_grade && evalRes.recommendedStatus)
        ? evalRes.recommendedStatus
        : payload.quality_status;
      const duplicate = batches.find(
        b => b.batch_code.toLowerCase() === payload.batch_code.toLowerCase() && (!isEditing || Number(b.id) !== Number(editingId))
      );
      if (duplicate) throw new Error("This batch code already exists");

      const record = {
        ...payload,
        quality_status: finalStatus,
        sca_grade: evalRes.scaGrade
      };
      delete record.auto_grade;

      if (isEditing) {
        batches = batches.map(b => (Number(b.id) === Number(editingId) ? { ...b, ...record } : b));
      } else {
        const nextId = batches.reduce((m, b) => Math.max(m, Number(b.id) || 0), 0) + 1;
        batches.unshift({ id: nextId, ...record });
      }
      savePreviewBatches(batches);
      closeForm();
      await loadBatches();
      return;
    }

    const response = await fetch(url, {
      method: isEditing ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "Could not save the inspection record.");

    closeForm();
    await loadBatches();
  } catch (error) {
    $("formMessage").textContent = error.message;
  } finally {
    $("saveButton").disabled = false;
    $("saveButton").textContent = editingId !== null ? "Update batch" : "Save batch";
  }
});

/* ================= QR CODE GENERATOR MODAL ================= */

function getBatchScanUrl(batchCode) {
  const basePath = IS_STATIC_PREVIEW ? window.location.pathname : "/";
  const origin = window.location.origin && window.location.origin !== "null" ? window.location.origin : "";
  return `${origin}${basePath}?scan=${encodeURIComponent(batchCode)}`;
}

function drawQrToCanvas(canvas, text) {
  const ctx = canvas.getContext("2d");
  const size = canvas.width;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, size, size);

  if (typeof window.qrcode !== "function") {
    ctx.fillStyle = "#202b25";
    ctx.font = "12px Inter, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("QR library offline", size / 2, size / 2 - 6);
    ctx.fillText(text.slice(0, 24), size / 2, size / 2 + 12);
    return;
  }

  const qr = window.qrcode(0, "M");
  qr.addData(text);
  qr.make();

  const count = qr.getModuleCount();
  const quietZone = 8;
  const cellSize = (size - quietZone * 2) / count;

  ctx.fillStyle = "#1b120d";
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        ctx.fillRect(
          Math.floor(quietZone + c * cellSize),
          Math.floor(quietZone + r * cellSize),
          Math.ceil(cellSize),
          Math.ceil(cellSize)
        );
      }
    }
  }
}

function openQrModal(batch) {
  currentQrBatch = batch;
  $("qrModalFeedback").textContent = "";

  const scanUrl = getBatchScanUrl(batch.batch_code);
  drawQrToCanvas($("qrCanvas"), scanUrl);

  $("qrLabelCode").textContent = batch.batch_code;
  $("qrLabelOrigin").textContent = batch.coffee_origin;
  $("qrLabelMethod").textContent = `${batch.processing_method}${batch.screen_size ? ` · Mesh ${batch.screen_size}` : ""}`;

  const statusEl = $("qrLabelStatus");
  statusEl.textContent = batch.quality_status;
  statusEl.className = `status ${statusClass(batch.quality_status)}`;

  const gradeEl = $("qrLabelGrade");
  if (batch.sca_grade) {
    gradeEl.textContent = batch.sca_grade;
    gradeEl.className = `qr-grade-tag grade-pill ${gradeBadgeClass(batch.sca_grade)}`;
    gradeEl.style.display = "inline-block";
  } else {
    gradeEl.style.display = "none";
  }

  const metricParts = [];
  if (batch.cupping_score !== null && batch.cupping_score !== undefined) metricParts.push(`SCA: ${Number(batch.cupping_score).toFixed(2)}`);
  if (batch.moisture_content !== null && batch.moisture_content !== undefined) metricParts.push(`H₂O: ${Number(batch.moisture_content).toFixed(1)}%`);
  if (batch.water_activity !== null && batch.water_activity !== undefined) metricParts.push(`aw: ${Number(batch.water_activity).toFixed(2)}`);
  if (batch.primary_defects !== null || batch.secondary_defects !== null) metricParts.push(`Defects: ${batch.primary_defects ?? "—"}P/${batch.secondary_defects ?? "—"}S`);
  $("qrLabelMetrics").textContent = metricParts.length ? metricParts.join(" · ") : "Standard QC Inspection";

  $("qrLabelDate").textContent = `Inspected: ${batch.inspection_date}`;

  $("qrModal").classList.add("open");
  $("qrModal").setAttribute("aria-hidden", "false");
}

function closeQrModal() {
  $("qrModal").classList.remove("open");
  $("qrModal").setAttribute("aria-hidden", "true");
}

$("closeQrModal").addEventListener("click", closeQrModal);
$("qrModal").addEventListener("click", event => {
  if (event.target === $("qrModal")) closeQrModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && $("qrModal").classList.contains("open")) {
    closeQrModal();
  }
});

$("printQrBtn").addEventListener("click", () => {
  window.print();
});

$("downloadQrBtn").addEventListener("click", () => {
  if (!currentQrBatch) return;
  const exportCanvas = document.createElement("canvas");
  exportCanvas.width = 520;
  exportCanvas.height = 260;
  const ctx = exportCanvas.getContext("2d");

  ctx.fillStyle = "#faf6ee";
  ctx.fillRect(0, 0, exportCanvas.width, exportCanvas.height);
  ctx.strokeStyle = "#b37c34";
  ctx.lineWidth = 2;
  ctx.strokeRect(8, 8, exportCanvas.width - 16, exportCanvas.height - 16);

  ctx.fillStyle = "#2d5a3f";
  ctx.font = "bold 12px DM Sans, Arial, sans-serif";
  ctx.fillText("CUPPING LOG — COFFEE LOT QR LABEL", 24, 34);

  ctx.drawImage($("qrCanvas"), 24, 52, 180, 180);

  ctx.fillStyle = "#1b120d";
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText(currentQrBatch.batch_code, 224, 84);

  ctx.font = "600 14px DM Sans, Arial, sans-serif";
  ctx.fillText(currentQrBatch.coffee_origin.slice(0, 30), 224, 112);

  ctx.fillStyle = "#67564a";
  ctx.font = "13px DM Sans, Arial, sans-serif";
  ctx.fillText(currentQrBatch.processing_method.slice(0, 32), 224, 134);
  ctx.fillText(`Status: ${currentQrBatch.quality_status}`, 224, 160);
  if (currentQrBatch.sca_grade) {
    ctx.fillText(`Grade: ${currentQrBatch.sca_grade}`, 224, 182);
  }
  ctx.fillText(`Date: ${currentQrBatch.inspection_date}`, 224, 206);

  ctx.fillStyle = "#8a7060";
  ctx.font = "11px Inter, Arial, sans-serif";
  ctx.fillText("Scan to view or update QC inspection log", 224, 232);

  const link = document.createElement("a");
  link.download = `QR-${currentQrBatch.batch_code.replace(/[^a-zA-Z0-9_-]/g, "_")}.png`;
  link.href = exportCanvas.toDataURL("image/png");
  link.click();
  $("qrModalFeedback").textContent = "QR label PNG downloaded.";
});

$("copyQrLinkBtn").addEventListener("click", async () => {
  if (!currentQrBatch) return;
  const url = getBatchScanUrl(currentQrBatch.batch_code);
  try {
    await navigator.clipboard.writeText(url);
    $("qrModalFeedback").textContent = `Copied: ${url}`;
  } catch {
    $("qrModalFeedback").textContent = url;
  }
});

/* ================= MOBILE QUICK-SCAN ================= */

function extractBatchCodeFromScan(rawText) {
  const cleaned = String(rawText || "").trim();
  if (!cleaned) return "";

  try {
    const parsedUrl = new URL(cleaned);
    const scanParam = parsedUrl.searchParams.get("scan");
    if (scanParam) return scanParam.trim();
  } catch {
    // Not a URL; treat as raw batch code
  }

  return cleaned;
}

function renderScannedBatch(batch) {
  const evalRes = evaluateScaMetrics(batch);
  const checkMap = {};
  evalRes.checks.forEach(c => { checkMap[c.label] = c.status; });

  const metricTile = (label, value, statusKey) => {
    const cls = statusKey && checkMap[statusKey] ? statusClass(checkMap[statusKey]) : "neutral";
    return `
      <div class="scan-metric-tile ${cls}">
        <small>${escapeHTML(label)}</small>
        <strong>${escapeHTML(value)}</strong>
      </div>
    `;
  };

  $("scanResultBody").className = "";
  $("scanResultBody").innerHTML = `
    <div class="scanned-header">
      <div>
        <div class="scanned-code">${escapeHTML(batch.batch_code)}</div>
        <div class="scanned-origin">${escapeHTML(batch.coffee_origin)} · ${escapeHTML(batch.processing_method)}</div>
        <div class="muted" style="font-size:11px;margin-top:4px">Inspected on ${escapeHTML(batch.inspection_date)}</div>
      </div>
      <div class="scanned-badges">
        <span class="status ${statusClass(batch.quality_status)}">${escapeHTML(batch.quality_status)}</span>
        ${batch.sca_grade ? `<span class="grade-pill ${gradeBadgeClass(batch.sca_grade)}">${escapeHTML(batch.sca_grade)}</span>` : ""}
      </div>
    </div>

    <div class="scan-metrics-grid">
      ${metricTile("Moisture", batch.moisture_content !== null ? `${Number(batch.moisture_content).toFixed(1)}%` : "—", "Moisture")}
      ${metricTile("Water Activity", batch.water_activity !== null ? `${Number(batch.water_activity).toFixed(2)} aw` : "—", "Water Activity")}
      ${metricTile("Primary Defects", batch.primary_defects !== null ? `${batch.primary_defects}` : "—", "Primary Defects")}
      ${metricTile("Secondary Defects", batch.secondary_defects !== null ? `${batch.secondary_defects}` : "—", "Secondary Defects")}
      ${metricTile("Screen Size", batch.screen_size || "—", null)}
      ${metricTile("Cupping Score", batch.cupping_score !== null ? Number(batch.cupping_score).toFixed(2) : "—", "Cupping Score")}
    </div>

    <div class="scan-notes-box">
      <strong>Inspection Notes:</strong><br>
      ${escapeHTML(batch.notes || "No notes recorded for this batch.")}
    </div>

    <div class="scan-result-actions">
      <button class="btn-primary" type="button" id="scanEditBtn">Edit inspection</button>
      <button class="btn-secondary" type="button" id="scanQrBtn">View QR label</button>
      <button class="btn-secondary" type="button" id="scanResetBtn">Scan another</button>
    </div>
  `;

  $("scanEditBtn").addEventListener("click", () => {
    switchPage("batches");
    openForm(batch);
  });

  $("scanQrBtn").addEventListener("click", () => openQrModal(batch));

  $("scanResetBtn").addEventListener("click", () => {
    $("manualScanInput").value = "";
    $("scanResultBody").className = "scan-empty";
    $("scanResultBody").textContent = "Scan a QR code or enter a batch code to inspect a coffee batch immediately.";
    $("scannerStatus").textContent = "";
    $("manualScanInput").focus();
  });
}

function renderBatchNotFound(code) {
  $("scanResultBody").className = "";
  $("scanResultBody").innerHTML = `
    <div class="scan-not-found">
      <strong>Batch "${escapeHTML(code)}" not found</strong>
      <p>No inspection record matches this QR code yet. You can register this batch immediately.</p>
      <button class="btn-primary" type="button" id="registerScannedCodeBtn">Log batch "${escapeHTML(code)}"</button>
    </div>
  `;

  $("registerScannedCodeBtn").addEventListener("click", () => {
    switchPage("batches");
    openForm(null, code);
  });
}

async function lookupBatchByCode(rawText) {
  const code = extractBatchCodeFromScan(rawText);
  if (!code) return;

  $("manualScanInput").value = code;
  $("scannerStatus").textContent = `Looking up ${code}...`;

  if (IS_STATIC_PREVIEW) {
    const localMatch = batches.find(b => b.batch_code.toLowerCase() === code.toLowerCase());
    if (localMatch) {
      $("scannerStatus").textContent = `Loaded batch ${localMatch.batch_code} (preview mode).`;
      renderScannedBatch(localMatch);
    } else {
      $("scannerStatus").textContent = `Batch "${code}" is not registered yet.`;
      renderBatchNotFound(code);
    }
    return;
  }

  try {
    const response = await fetch(`${API}/code/${encodeURIComponent(code)}`);
    if (response.status === 404) {
      $("scannerStatus").textContent = `Batch "${code}" is not registered yet.`;
      renderBatchNotFound(code);
      return;
    }
    if (!response.ok) throw new Error("Failed to lookup batch.");
    const batch = await response.json();
    $("scannerStatus").textContent = `Loaded batch ${batch.batch_code}.`;
    renderScannedBatch(batch);
  } catch (error) {
    const localMatch = batches.find(b => b.batch_code.toLowerCase() === code.toLowerCase());
    if (localMatch) {
      $("scannerStatus").textContent = `Loaded batch ${localMatch.batch_code} (cached).`;
      renderScannedBatch(localMatch);
    } else {
      $("scannerStatus").textContent = error.message;
    }
  }
}

async function startCameraScanner() {
  if (isScanningCamera) return;
  if (typeof window.Html5Qrcode === "undefined") {
    $("scannerStatus").textContent = "QR scanner library could not be loaded. Use manual lookup below.";
    return;
  }

  $("scannerStatus").textContent = "Starting camera...";
  $("scannerPlaceholder").style.display = "none";

  try {
    if (!qrScannerInstance) {
      qrScannerInstance = new window.Html5Qrcode("qrReader");
    }

    await qrScannerInstance.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      async decodedText => {
        await stopCameraScanner();
        lookupBatchByCode(decodedText);
      },
      () => {}
    );

    isScanningCamera = true;
    $("startScanBtn").style.display = "none";
    $("stopScanBtn").style.display = "inline-block";
    $("scannerStatus").textContent = "Camera active — point at a batch QR label.";
  } catch (error) {
    $("scannerPlaceholder").style.display = "flex";
    $("scannerStatus").textContent = "Camera unavailable or permission denied. You can scan from a photo or enter the batch code manually.";
    console.error(error);
  }
}

async function stopCameraScanner() {
  if (!qrScannerInstance || !isScanningCamera) return;
  try {
    await qrScannerInstance.stop();
  } catch (error) {
    console.error(error);
  }
  isScanningCamera = false;
  $("startScanBtn").style.display = "inline-block";
  $("stopScanBtn").style.display = "none";
  $("scannerPlaceholder").style.display = "flex";
}

$("startScanBtn").addEventListener("click", startCameraScanner);
$("stopScanBtn").addEventListener("click", stopCameraScanner);

$("qrImageInput").addEventListener("change", async event => {
  const file = event.target.files?.[0];
  if (!file) return;

  if (typeof window.Html5Qrcode === "undefined") {
    $("scannerStatus").textContent = "QR scanner library is unavailable.";
    return;
  }

  if (isScanningCamera) {
    await stopCameraScanner();
  }

  $("scannerStatus").textContent = "Decoding QR code from photo...";
  try {
    if (!qrScannerInstance) {
      qrScannerInstance = new window.Html5Qrcode("qrReader");
    }
    const decodedText = await qrScannerInstance.scanFile(file, true);
    lookupBatchByCode(decodedText);
  } catch {
    $("scannerStatus").textContent = "Could not detect a QR code in that image. Try a clearer photo or enter the batch code manually.";
  } finally {
    event.target.value = "";
  }
});

$("manualLookupBtn").addEventListener("click", () => {
  lookupBatchByCode($("manualScanInput").value);
});

$("manualScanInput").addEventListener("keydown", event => {
  if (event.key === "Enter") {
    event.preventDefault();
    lookupBatchByCode($("manualScanInput").value);
  }
});

/* ================= INITIALIZE ================= */

loadBatches().then(() => {
  const params = new URLSearchParams(window.location.search);
  const scanCode = params.get("scan");
  if (scanCode) {
    switchPage("scan");
    lookupBatchByCode(scanCode);
  }
});
