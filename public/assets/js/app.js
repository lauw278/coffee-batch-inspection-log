const API = "/api/batches";
let batches = [];
let editingId = null;

const $ = id => document.getElementById(id);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

document.querySelectorAll(".nav-item[data-page]").forEach(item => {
  item.addEventListener("click", () => {
    const page = item.dataset.page;

    document.querySelectorAll(".nav-item[data-page]").forEach(nav => {
      nav.classList.remove("active");
    });

    document.querySelectorAll(".page-section").forEach(section => {
      section.classList.remove("active");
    });

    item.classList.add("active");

    const targetPage = $(page + "Page");

    if (targetPage) {
      targetPage.classList.add("active");
    }

    if (page === "monitoring") {
      loadQualityMonitoring();
    }
  });
});

function statusClass(status) {
  if (status === "Passed") return "passed";
  if (status === "Failed") return "failed";
  return "review";
}

function updateDashboard() {
  $("totalCount").textContent = batches.length;
  $("passedCount").textContent = batches.filter(b => b.quality_status === "Passed").length;
  $("reviewCount").textContent = batches.filter(b => b.quality_status === "Needs Review").length;
  $("failedCount").textContent = batches.filter(b => b.quality_status === "Failed").length;
}

async function loadAnalytics() {
  try {
    const response = await fetch("/api/analytics");

    if (!response.ok) {
      throw new Error("Could not retrieve dashboard analytics.");
    }

    const data = await response.json();

    $("passRate").textContent = `${Number(data.pass_rate).toFixed(2)}%`;
  } catch (error) {
    $("passRate").textContent = "—";
    console.error(error);
  }
}

function renderBatches() {
  const search = $("searchInput").value.trim().toLowerCase();
  const status = $("statusFilter").value;

  const filtered = batches.filter(b => {
    const searchable = [b.batch_code, b.coffee_origin, b.processing_method, b.notes].join(" ").toLowerCase();
    return searchable.includes(search) && (!status || b.quality_status === status);
  });

  if (!filtered.length) {
    $("batchTable").innerHTML = '<tr><td colspan="7" class="empty">No matching inspection records found.</td></tr>';
    return;
  }

  $("batchTable").innerHTML = filtered.map(b => `
    <tr>
      <td><strong>${escapeHTML(b.batch_code)}</strong><br><span class="muted">ID: ${escapeHTML(b.id)}</span></td>
      <td>${escapeHTML(b.coffee_origin)}</td>
      <td>${escapeHTML(b.processing_method)}</td>
      <td>${escapeHTML(b.inspection_date)}</td>
      <td><span class="status ${statusClass(b.quality_status)}">${escapeHTML(b.quality_status)}</span></td>
      <td>${escapeHTML(b.notes || "—")}</td>
      <td><div class="actions">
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
    const response = await fetch("/api/quality-monitoring");

    if (!response.ok) {
      throw new Error("Could not load analytics.");
    }

    const data = await response.json();

    function renderRows(containerId, rows, labelKey) {
      const container = $(containerId);

      if (!rows.length) {
        container.innerHTML = "<p>No inspection data available.</p>";
        return;
      }

      const max = Math.max(
        1,
        ...rows.flatMap(row => [
          row.passed,
          row.needs_review,
          row.failed
        ])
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
              <div class="chart-fill ${status}"
                style="width:${(count / max) * 100}%">
              </div>
            </div>
            <strong>${count}</strong>
          </div>
        `).join("");
      }).join("");
    }

    const total = data.distribution.reduce(
      (sum, row) => sum + row.count, 0
    );

    $("distributionChart").innerHTML =
      data.distribution.map(row => {
        const status = row.status === "Passed"
          ? "passed"
          : row.status === "Failed" ? "failed" : "review";

        const percentage = total
          ? (row.count / total) * 100
          : 0;

        return `
          <div class="chart-row">
            <span>${escapeHTML(row.status)}</span>
            <div class="chart-track">
              <div class="chart-fill ${status}"
                style="width:${percentage}%">
              </div>
            </div>
            <strong>${row.count}</strong>
          </div>
        `;
      }).join("");

    renderRows("originChart", data.by_origin, "origin");
    renderRows("methodChart", data.by_method, "method");
    renderRows("trendChart", data.trends, "date");

    const passed = data.distribution.find(
      row => row.status === "Passed"
    )?.count || 0;

    const failed = data.distribution.find(
      row => row.status === "Failed"
    )?.count || 0;

    const review = data.distribution.find(
      row => row.status === "Needs Review"
    )?.count || 0;

    const passRate = total
      ? ((passed / total) * 100).toFixed(1)
      : "0.0";

    $("qualityInsights").innerHTML = `
      <div class="insight-box">
        <strong>Total inspections:</strong> ${total}<br>
        <strong>Pass rate:</strong> ${passRate}%<br>
        <strong>Passed:</strong> ${passed}<br>
        <strong>Needs Review:</strong> ${review}<br>
        <strong>Failed:</strong> ${failed}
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

function openForm(batch = null) {
  editingId = batch ? batch.id : null;
  $("batchForm").reset();
  $("formMessage").textContent = "";
  $("formTitle").textContent = batch ? "Edit inspection record" : "Register a new batch";
  $("saveButton").textContent = batch ? "Update batch" : "Save batch";
  $("batchFormPanel").classList.add("open");

  if (batch) {
    $("batch_code").value = batch.batch_code || "";
    $("coffee_origin").value = batch.coffee_origin || "";
    $("processing_method").value = batch.processing_method || "";
    $("inspection_date").value = batch.inspection_date || "";
    $("quality_status").value = batch.quality_status || "";
    $("notes").value = batch.notes || "";
  } else {
    $("inspection_date").value = new Date().toISOString().slice(0, 10);
  }
  $("batchFormPanel").scrollIntoView({ behavior: "smooth", block: "start" });
}

function closeForm() {
  $("batchFormPanel").classList.remove("open");
  $("batchForm").reset();
  $("formMessage").textContent = "";
  editingId = null;
}

$("newBatchButton").addEventListener("click", () => openForm());
$("cancelButton").addEventListener("click", closeForm);
$("refreshButton").addEventListener("click", loadBatches);
$("refreshMonitoringButton").addEventListener("click", loadQualityMonitoring);
$("searchInput").addEventListener("input", renderBatches);
$("statusFilter").addEventListener("change", renderBatches);

$("batchTable").addEventListener("click", async event => {
  const editButton = event.target.closest("[data-edit]");
  const deleteButton = event.target.closest("[data-delete]");

  if (editButton) {
    const batch = batches.find(b => Number(b.id) === Number(editButton.dataset.edit));
    if (batch) openForm(batch);
  }

  if (deleteButton) {
    const id = Number(deleteButton.dataset.delete);
    const batch = batches.find(b => Number(b.id) === id);
    if (!batch || !confirm(`Delete batch ${batch.batch_code}? This cannot be undone.`)) return;

    try {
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
    notes: $("notes").value.trim()
  };

  const isEditing = editingId !== null;
  const url = isEditing ? `${API}/${editingId}` : API;

  $("saveButton").disabled = true;
  $("saveButton").textContent = isEditing ? "Updating..." : "Saving...";

  try {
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

loadBatches();
