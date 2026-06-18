/**
 * Grid de resultados com ordenação por coluna.
 */
(function () {
  var currentItems = [];
  var sortCol = null;
  var sortAsc = true;

  function renderRows(items) {
    var tbody = document.getElementById("results-body");
    tbody.innerHTML = "";

    if (!items || items.length === 0) {
      return;
    }

    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      var tr = document.createElement("tr");

      var fields = ["atendente", "telefone", "inicio_gravacao", "fim_gravacao", "arquivo_gravacao", "duracao"];
      for (var f = 0; f < fields.length; f++) {
        var td = document.createElement("td");
        var val = item[fields[f]];
        td.textContent = val != null ? val : "";
        tr.appendChild(td);
      }

      var tdAcao = document.createElement("td");
      var link = document.createElement("a");
      link.href = "#";
      link.textContent = "Download";
      link.className = "download-link";
      link.setAttribute("data-arquivo", item.arquivo_gravacao || "");
      link.setAttribute("data-inicio", item.inicio_gravacao || "");
      tdAcao.appendChild(link);
      tr.appendChild(tdAcao);

      tbody.appendChild(tr);
    }
  }

  function updateSortIndicators(col) {
    var ths = document.querySelectorAll("#results-table thead th.sortable");
    for (var i = 0; i < ths.length; i++) {
      ths[i].classList.remove("sort-asc", "sort-desc");
      if (ths[i].getAttribute("data-col") === col) {
        ths[i].classList.add(sortAsc ? "sort-asc" : "sort-desc");
      }
    }
  }

  function sortItems(col) {
    if (sortCol === col) {
      sortAsc = !sortAsc;
    } else {
      sortCol = col;
      sortAsc = true;
    }

    var sorted = currentItems.slice();
    sorted.sort(function (a, b) {
      var valA = a[col] != null ? a[col] : "";
      var valB = b[col] != null ? b[col] : "";

      if (col === "duracao") {
        valA = Number(valA) || 0;
        valB = Number(valB) || 0;
        return sortAsc ? valA - valB : valB - valA;
      }

      valA = String(valA).toLowerCase();
      valB = String(valB).toLowerCase();
      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    updateSortIndicators(col);
    renderRows(sorted);
  }

  // Bind sort click on table headers
  document.addEventListener("DOMContentLoaded", function () {
    var thead = document.querySelector("#results-table thead");
    if (thead) {
      thead.addEventListener("click", function (e) {
        var th = e.target.closest("th.sortable");
        if (!th) return;
        var col = th.getAttribute("data-col");
        if (col && currentItems.length > 0) {
          sortItems(col);
        }
      });
    }
  });

  // Public API
  window.renderGrid = function (items) {
    currentItems = items || [];
    sortCol = null;
    sortAsc = true;
    // Reset sort indicators
    var ths = document.querySelectorAll("#results-table thead th.sortable");
    for (var i = 0; i < ths.length; i++) {
      ths[i].classList.remove("sort-asc", "sort-desc");
    }
    renderRows(currentItems);
  };
})();
