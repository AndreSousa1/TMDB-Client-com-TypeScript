// app.ts
let apiKey = "4ad309a5b0f273f4de8e1f504fb17812";
let requestToken: string;
let username: string;
let password: string;
let sessionId: string;
let listId = "7101979";

// Elementos
const loginButton = document.getElementById(
  "login-button"
) as HTMLButtonElement | null;
const searchButton = document.getElementById(
  "search-button"
) as HTMLButtonElement | null;
const searchContainer = document.getElementById(
  "search-container"
) as HTMLDivElement | null;

// Listeners
if (loginButton) {
  loginButton.addEventListener("click", async () => {
    await criarRequestToken();
    await logar();
    await criarSessao();
  });
}

if (searchButton) {
  searchButton.addEventListener("click", async () => {
    const lista = document.getElementById("lista");
    if (lista && lista.parentElement) {
      lista.parentElement.removeChild(lista);
    }

    const search = document.getElementById("search") as HTMLInputElement | null;
    if (search && searchContainer) {
      const query = search.value;
      const listaDeFilmes = await procurarFilme(query);

      const ul = document.createElement("ul");
      ul.id = "lista";
      for (const item of listaDeFilmes.results) {
        const li = document.createElement("li");
        li.appendChild(document.createTextNode(item.original_title));
        ul.appendChild(li);
      }
      searchContainer.appendChild(ul);
    }
  });
}

// Preenchemento de campos + validação de botão
function preencherSenha() {
  const passwordElement = document.getElementById(
    "senha"
  ) as HTMLInputElement | null;
  if (passwordElement) password = passwordElement.value;
  validateLoginButton();
}

function preencherLogin() {
  const usernameElement = document.getElementById(
    "login"
  ) as HTMLInputElement | null;
  if (usernameElement) username = usernameElement.value;
  validateLoginButton();
}

function preencherApi() {
  const apiKeyElement = document.getElementById(
    "api-key"
  ) as HTMLInputElement | null;
  if (apiKeyElement) apiKey = apiKeyElement.value;
  validateLoginButton();
}

function validateLoginButton() {
  if (!loginButton) return;
  loginButton.disabled = !(password && username && apiKey);
}

// ===== Tipos (básicos) das respostas do TMDB =====
type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface HttpOptions<TBody = unknown> {
  url: string;
  method?: HttpMethod;
  body?: TBody;
  headers?: Record<string, string>;
}

interface TMDBSearchMovieItem {
  id: number;
  original_title: string;
  title: string;
  overview: string;
}

interface TMDBSearchMovieResponse {
  page: number;
  results: TMDBSearchMovieItem[];
  total_pages: number;
  total_results: number;
}

interface TMDBTokenResponse {
  success: boolean;
  expires_at: string;
  request_token: string;
}

interface TMDBSessionResponse {
  success: boolean;
  session_id: string;
}

interface TMDBDefaultResponse {
  status_code?: number;
  status_message?: string;
  success?: boolean;
}

// ===== HTTP Client =====
class HttpClient {
  static async request<TResp = any, TBody = unknown>({
    url,
    method = "GET",
    body,
    headers = {},
  }: HttpOptions<TBody>): Promise<TResp> {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open(method, url, true);

      // aplica headers
      Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

      // apenas métodos não-GET enviam body
      let payload: string | null = null;
      if (body != null && method !== "GET") {
        xhr.setRequestHeader("Content-Type", "application/json;charset=UTF-8");
        payload = JSON.stringify(body);
      }

      xhr.onload = () => {
        const ok = xhr.status >= 200 && xhr.status < 300;
        if (!ok) {
          return reject({ status: xhr.status, statusText: xhr.statusText });
        }
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          resolve(xhr.responseText as unknown as TResp);
        }
      };

      xhr.onerror = () => {
        reject({ status: xhr.status, statusText: xhr.statusText });
      };

      xhr.send(payload);
    });
  }
}

// ===== Funções que chamam a API TMDB =====
async function procurarFilme(query: string): Promise<TMDBSearchMovieResponse> {
  const q = encodeURIComponent(query);
  return HttpClient.request<TMDBSearchMovieResponse>({
    url: `https://api.themoviedb.org/3/search/movie?api_key=${apiKey}&query=${q}`,
    method: "GET",
  });
}

async function adicionarFilme(filmeId: string): Promise<any> {
  return HttpClient.request({
    url: `https://api.themoviedb.org/3/movie/${filmeId}?api_key=${apiKey}&language=en-US`,
    method: "GET",
  });
}

async function criarRequestToken() {
  const result = await HttpClient.request<TMDBTokenResponse>({
    url: `https://api.themoviedb.org/3/authentication/token/new?api_key=${apiKey}`,
    method: "GET",
  });
  requestToken = result.request_token;
}

async function logar() {
  await HttpClient.request<
    TMDBDefaultResponse,
    { username: string; password: string; request_token: string }
  >({
    url: `https://api.themoviedb.org/3/authentication/token/validate_with_login?api_key=${apiKey}`,
    method: "POST",
    body: {
      username,
      password,
      request_token: requestToken,
    },
  });
}

async function criarSessao() {
  const result = await HttpClient.request<
    TMDBSessionResponse,
    { request_token: string }
  >({
    url: `https://api.themoviedb.org/3/authentication/session/new?api_key=${apiKey}`,
    method: "POST",
    body: { request_token: requestToken },
  });
  sessionId = result.session_id;
}

async function criarLista(nomeDaLista: string, descricao: string) {
  const result = await HttpClient.request<
    TMDBDefaultResponse,
    { name: string; description: string; language: string }
  >({
    url: `https://api.themoviedb.org/3/list?api_key=${apiKey}&session_id=${sessionId}`,
    method: "POST",
    body: {
      name: nomeDaLista,
      description: descricao,
      language: "pt-br",
    },
  });
  console.log(result);
}

async function adicionarFilmeNaLista(filmeId: string, listaId: string) {
  const result = await HttpClient.request<
    TMDBDefaultResponse,
    { media_id: string }
  >({
    url: `https://api.themoviedb.org/3/list/${listaId}/add_item?api_key=${apiKey}&session_id=${sessionId}`,
    method: "POST",
    body: { media_id: filmeId },
  });
  console.log(result);
}

async function pegarLista() {
  const result = await HttpClient.request<any>({
    url: `https://api.themoviedb.org/3/list/${listId}?api_key=${apiKey}`,
    method: "GET",
  });
  console.log(result);
}

// Exporte handlers de preenchimento se forem usados no HTML (oninput/onchange)
(window as any).preencherSenha = preencherSenha;
(window as any).preencherLogin = preencherLogin;
(window as any).preencherApi = preencherApi;
