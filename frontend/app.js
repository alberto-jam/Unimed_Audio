document.addEventListener("DOMContentLoaded", function () {
  if (!isAuthenticated()) {
    window.location.href = "login.html";
    return;
  }

  setInterval(function () {
    refreshTokenIfNeeded();
  }, 60000);

  var btnLogout = document.getElementById("btn-logout");
  if (btnLogout) {
    btnLogout.addEventListener("click", function () {
      logout();
    });
  }

  var btnPesquisar = document.getElementById("btn-pesquisar");
  var dataInicialInput = document.getElementById("data-inicial");
  var dataFinalInput = document.getElementById("data-final");
  var atendenteInput = document.getElementById("atendente-filtro");
  var errorMessageDiv = document.getElementById("error-message");
  var resultsBody = document.getElementById("results-body");

  var originalBtnText = btnPesquisar.textContent;

  // Show admin panel if logged in as unimed_admin
  var token = getAccessToken();
  if (token) {
    try {
      var payload = JSON.parse(atob(token.split(".")[1]));
      if (payload.username === "unimed_admin" || payload["cognito:username"] === "unimed_admin") {
        var adminPanel = document.getElementById("admin-panel");
        if (adminPanel) adminPanel.style.display = "block";
      }
    } catch (e) { /* ignore parse errors */ }
  }

  function showError(message) {
    errorMessageDiv.textContent = message;
    errorMessageDiv.style.display = "block";
  }

  function hideError() {
    errorMessageDiv.textContent = "";
    errorMessageDiv.style.display = "none";
  }

  function setLoading(loading) {
    if (loading) {
      btnPesquisar.textContent = "Pesquisando...";
      btnPesquisar.disabled = true;
    } else {
      btnPesquisar.textContent = originalBtnText;
      btnPesquisar.disabled = false;
    }
  }

  function normalizeToISO(value) {
    if (value && value.length === 16) {
      return value + ":00";
    }
    return value;
  }

  btnPesquisar.addEventListener("click", function () {
    hideError();

    var dataInicial = normalizeToISO(dataInicialInput.value);
    var dataFinal = normalizeToISO(dataFinalInput.value);
    var atendente = atendenteInput ? atendenteInput.value.trim() : "";

    setLoading(true);

    consultarGravacoes(dataInicial, dataFinal, atendente)
      .then(function (data) {
        renderGrid(data.items);
      })
      .catch(function (error) {
        showError(error.message);
      })
      .finally(function () {
        setLoading(false);
      });
  });

  resultsBody.addEventListener("click", function (event) {
    var link = event.target.closest(".download-link");
    if (!link) {
      return;
    }

    event.preventDefault();

    var arquivoGravacao = link.getAttribute("data-arquivo");
    var inicioGravacao = link.getAttribute("data-inicio");

    downloadGravacao(arquivoGravacao, inicioGravacao)
      .then(function (data) {
        window.open(data.download_url, "_blank");
      })
      .catch(function (error) {
        showError(error.message);
      });
  });
});
