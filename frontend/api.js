// API base URL — configure per environment (e.g., "https://<api-id>.execute-api.<region>.amazonaws.com")
const API_BASE_URL = "https://lictqq95g5.execute-api.us-east-1.amazonaws.com";

/**
 * Consulta gravações por intervalo de datas.
 * POST /api/consultar com body JSON {data_inicial, data_final}
 * @param {string} dataInicial - Data inicial em formato ISO (YYYY-MM-DDTHH:mm:ss)
 * @param {string} dataFinal - Data final em formato ISO (YYYY-MM-DDTHH:mm:ss)
 * @returns {Promise<Object>} Resposta parseada com {items: [...]}
 */
async function consultarGravacoes(dataInicial, dataFinal, atendente) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/consultar`, {
      method: "POST",
      headers: Object.assign({
        "Content-Type": "application/json",
      }, getAuthHeaders()),
      body: JSON.stringify({
        data_inicial: dataInicial,
        data_final: dataFinal,
        atendente: atendente || "",
      }),
    });
  } catch (error) {
    throw new Error("Erro de conexão com o servidor");
  }

  if (response.status === 401) {
    logout("Sessão expirada. Faça login novamente.");
    return;
  }

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Erro ao consultar gravações");
  }

  return await response.json();
}

/**
 * Obtém URL de download para uma gravação.
 * GET /api/download?arquivo_gravacao=<arquivoGravacao>&data_gravacao=<dataGravacao>
 * @param {string} arquivoGravacao - Nome do arquivo de gravação
 * @param {string} dataGravacao - Data/hora de início da gravação (formato legado do Athena)
 * @returns {Promise<Object>} Resposta parseada com {download_url, file_name}
 */
async function downloadGravacao(arquivoGravacao, dataGravacao) {
  let url = `${API_BASE_URL}/api/download?arquivo_gravacao=${encodeURIComponent(arquivoGravacao)}`;
  if (dataGravacao) {
    url += `&data_gravacao=${encodeURIComponent(dataGravacao)}`;
  }

  let response;
  try {
    response = await fetch(url, { headers: getAuthHeaders() });
  } catch (error) {
    throw new Error("Erro de conexão com o servidor");
  }

  if (response.status === 401) {
    logout("Sessão expirada. Faça login novamente.");
    return;
  }

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || "Erro ao baixar gravação");
  }

  return await response.json();
}

// ========== Admin API ==========

async function adminListUsers() {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/users`, {
      headers: getAuthHeaders(),
    });
  } catch (error) {
    throw new Error("Erro de conexão com o servidor");
  }
  if (response.status === 401) { logout("Sessão expirada. Faça login novamente."); return; }
  if (response.status === 403) { throw new Error("Acesso negado"); }
  if (!response.ok) {
    const d = await response.json();
    throw new Error(d.error || "Erro ao listar usuários");
  }
  return await response.json();
}

async function adminCreateUser(username, password) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/users`, {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, getAuthHeaders()),
      body: JSON.stringify({ action: "create", username: username, password: password }),
    });
  } catch (error) {
    throw new Error("Erro de conexão com o servidor");
  }
  if (response.status === 401) { logout("Sessão expirada. Faça login novamente."); return; }
  if (response.status === 403) { throw new Error("Acesso negado"); }
  if (!response.ok) {
    const d = await response.json();
    throw new Error(d.error || "Erro ao criar usuário");
  }
  return await response.json();
}

async function adminChangePassword(username, password) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/users`, {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, getAuthHeaders()),
      body: JSON.stringify({ action: "change_password", username: username, password: password }),
    });
  } catch (error) {
    throw new Error("Erro de conexão com o servidor");
  }
  if (response.status === 401) { logout("Sessão expirada. Faça login novamente."); return; }
  if (response.status === 403) { throw new Error("Acesso negado"); }
  if (!response.ok) {
    const d = await response.json();
    throw new Error(d.error || "Erro ao alterar senha");
  }
  return await response.json();
}

async function adminDeleteUser(username) {
  let response;
  try {
    response = await fetch(`${API_BASE_URL}/api/admin/users`, {
      method: "POST",
      headers: Object.assign({ "Content-Type": "application/json" }, getAuthHeaders()),
      body: JSON.stringify({ action: "delete", username: username }),
    });
  } catch (error) {
    throw new Error("Erro de conexão com o servidor");
  }
  if (response.status === 401) { logout("Sessão expirada. Faça login novamente."); return; }
  if (response.status === 403) { throw new Error("Acesso negado"); }
  if (!response.ok) {
    const d = await response.json();
    throw new Error(d.error || "Erro ao excluir usuário");
  }
  return await response.json();
}
