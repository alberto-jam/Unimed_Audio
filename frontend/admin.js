document.addEventListener("DOMContentLoaded", function () {
  var adminPanel = document.getElementById("admin-panel");
  if (!adminPanel) return;

  var usernameInput = document.getElementById("admin-username");
  var passwordInput = document.getElementById("admin-password");
  var btnAdd = document.getElementById("btn-add-user");
  var btnChange = document.getElementById("btn-change-pwd");
  var btnDelete = document.getElementById("btn-delete-user");
  var btnList = document.getElementById("btn-list-users");
  var usersList = document.getElementById("users-list");
  var errorDiv = document.getElementById("error-message");
  var successDiv = document.getElementById("success-message");

  function showAdminError(msg) {
    errorDiv.textContent = msg;
    errorDiv.style.display = "block";
    successDiv.style.display = "none";
  }

  function showAdminSuccess(msg) {
    successDiv.textContent = msg;
    successDiv.style.display = "block";
    errorDiv.style.display = "none";
  }

  function hideMessages() {
    errorDiv.style.display = "none";
    successDiv.style.display = "none";
  }

  btnAdd.addEventListener("click", async function () {
    hideMessages();
    var u = usernameInput.value.trim();
    var p = passwordInput.value;
    if (!u) { showAdminError("Informe o username."); return; }
    if (!p) { showAdminError("Informe a senha."); return; }
    try {
      await adminCreateUser(u, p);
      showAdminSuccess("Usuário '" + u + "' criado com sucesso.");
      usernameInput.value = "";
      passwordInput.value = "";
    } catch (e) { showAdminError(e.message); }
  });

  btnChange.addEventListener("click", async function () {
    hideMessages();
    var u = usernameInput.value.trim();
    var p = passwordInput.value;
    if (!u) { showAdminError("Informe o username."); return; }
    if (!p) { showAdminError("Informe a nova senha."); return; }
    try {
      await adminChangePassword(u, p);
      showAdminSuccess("Senha do usuário '" + u + "' alterada com sucesso.");
      passwordInput.value = "";
    } catch (e) { showAdminError(e.message); }
  });

  btnDelete.addEventListener("click", async function () {
    hideMessages();
    var u = usernameInput.value.trim();
    if (!u) { showAdminError("Informe o username."); return; }
    if (!confirm("Tem certeza que deseja excluir o usuário '" + u + "'?")) return;
    try {
      await adminDeleteUser(u);
      showAdminSuccess("Usuário '" + u + "' excluído com sucesso.");
      usernameInput.value = "";
      passwordInput.value = "";
    } catch (e) { showAdminError(e.message); }
  });

  btnList.addEventListener("click", async function () {
    hideMessages();
    try {
      var data = await adminListUsers();
      if (!data || !data.users || data.users.length === 0) {
        usersList.innerHTML = "<p>Nenhum usuário encontrado.</p>";
        return;
      }
      var html = "<ul>";
      for (var i = 0; i < data.users.length; i++) {
        html += "<li>" + data.users[i].username + " <span class='user-status'>(" + data.users[i].status + ")</span></li>";
      }
      html += "</ul>";
      usersList.innerHTML = html;
    } catch (e) { showAdminError(e.message); }
  });
});
