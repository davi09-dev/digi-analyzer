// PESQUISA NA DIGI-API

const URL_DIGI_API = "https://digi-api.com/api/v1/digimon/";

const TRADUCOES = {
  // Níveis
  "Baby I": "Bebê I",
  "Baby II": "Bebê II",
  "Fresh": "Bebê I",
  "In-Training": "Bebê II",
  "Child": "Novato",
  "Rookie": "Novato",
  "Adult": "Campeão",
  "Champion": "Campeão",
  "Perfect": "Perfeito",
  "Ultimate": "Mega",
  "Mega": "Mega",
  "Armor": "Armadura",
  "Hybrid": "Híbrido",
  // Tipos
  "Reptile": "Réptil",
  "Mammal": "Mamífero",
  "Dragon": "Dragão",
  "Bird": "Ave",
  "Aquatic": "Aquático",
  "Insect": "Inseto",
  "Plant": "Planta",
  "Machine": "Máquina",
  "Dinosaur": "Dinossauro",
  "Beast": "Fera",
  "Holy": "Sagrado",
  "Angel": "Anjo",
  "Demon": "Demônio",
  "Undead": "Morto-vivo",
  "Rock": "Rocha",
  "Mineral": "Mineral",
  "Mutant": "Mutante",
  "Puppet": "Fantoche",
  "Wizard": "Mago",
  "Fairy": "Fada",
  "Aquan": "Aquático",
  "Cyborg": "Ciborgue",
  "Weapon": "Arma",
  // Atributos
  "Vaccine": "Vacina",
  "Data": "Dados",
  "Virus": "Vírus",
  "Free": "Livre",
  "Variable": "Variável"
};

function traduzirValor(valor) {
  if (typeof valor !== "string") return valor;
  return TRADUCOES[valor] || valor;
}

// Conta as buscas feitas. Se uma resposta antiga chegar depois de uma
// busca mais nova, ela é ignorada e não sobrescreve o cartão.
let numeroDaBusca = 0;

// NAVEGAÇÃO (Guia 3/7)
// Regra: "próximo" = ID + 1 e "anterior" = ID - 1. Se o ID não existir
// na API, pulamos para o seguinte (até MAX_PULOS vezes seguidas).
const ID_MINIMO = 1;
const ID_MAXIMO_PADRAO = 1488;
const MAX_PULOS = 10; // IDs inexistentes seguidos que toleramos
const MAX_SORTEIOS = 5; // sorteios para achar um ID que exista

let idAtual = null; // ID do Digimon que está no cartão (null = nenhum)
let idMaximo = null; // maior ID da API (descoberto ao abrir a página)

function mostrarMensagem(texto) {
  const mensagem = document.querySelector("#mensagem");

  if (mensagem) {
    mensagem.textContent = texto;
  }
}

// Esconde o cartão e apaga todos os dados da pesquisa anterior
function esconderCartao() {
  const cartao = document.querySelector("#cartao");

  if (!cartao) {
    return;
  }

  cartao.hidden = true;

  document.querySelector("#cartao-imagem").textContent = "";
  document.querySelector("#cartao-nome").textContent = "";
  document.querySelector("#cartao-id").textContent = "";
  document.querySelector("#cartao-nivel").textContent = "";
  document.querySelector("#cartao-tipo").textContent = "";
  document.querySelector("#cartao-atributo").textContent = "";
}

// Junta os valores de uma lista da API (ex.: levels, types, attributes)
function listarCampo(lista, chave) {
  if (!Array.isArray(lista)) {
    return "Desconhecido";
  }

  const valores = lista
    .map(function (item) {
      return typeof item === "string" ? item : item && item[chave];
    })
    .filter(Boolean);

  return valores.length > 0 ? valores.map(traduzirValor).join(", ") : "Desconhecido";
}

function mostrarImagem(url, nome) {
  const caixa = document.querySelector("#cartao-imagem");

  caixa.textContent = "";

  if (!url) {
    caixa.textContent = "Sem imagem";
    return;
  }

  const img = document.createElement("img");

  img.alt = nome;

  img.onerror = function () {
    caixa.textContent = "Sem imagem";
  };

  img.src = url;

  caixa.appendChild(img);
}

// Preenche o cartão existente com os dados recebidos
function atualizarCartao(digimon) {
  // guarda o ID mostrado: é a partir dele que Próximo/Anterior andam
  idAtual = digimon.id;

  document.querySelector("#cartao-nome").textContent = digimon.name;

  document.querySelector("#cartao-id").textContent = "ID: " + digimon.id;

  document.querySelector("#cartao-nivel").textContent =
    "Nível: " + listarCampo(digimon.levels, "level");

  document.querySelector("#cartao-tipo").textContent =
    "Tipo: " + listarCampo(digimon.types, "type");

  document.querySelector("#cartao-atributo").textContent =
    "Atributo: " + listarCampo(digimon.attributes, "attribute");

  const primeiraImagem = Array.isArray(digimon.images)
    ? digimon.images[0]
    : null;

  mostrarImagem(primeiraImagem ? primeiraImagem.href : "", digimon.name);

  const cartao = document.querySelector("#cartao");
  cartao.hidden = false;

  // Na página Explorar, também permite abrir os detalhes ao clicar no resultado.
  if (document.querySelector("#janela-detalhes")) {
    cartao.style.cursor = "pointer";
    cartao.setAttribute("role", "button");
    cartao.setAttribute("tabindex", "0");
    cartao.setAttribute("aria-label", "Ver informações completas de " + digimon.name);
    cartao.onclick = function () {
      mostrarDetalhes(digimon.id);
    };
    cartao.onkeydown = function (evento) {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        mostrarDetalhes(digimon.id);
      }
    };
  }
}

// Consulta a API e devolve só o resultado, sem mexer na tela.
// Quem chama (busca, Próximo, Anterior, Me surpreenda) decide o que mostrar.
// estado: "ok" | "inexistente" | "erro-api" | "erro-rede"
async function consultarApi(consulta) {
  try {
    const resposta = await fetch(URL_DIGI_API + encodeURIComponent(consulta));

    if (resposta.status === 404 || resposta.status === 400) {
      return { estado: "inexistente" };
    }

    if (!resposta.ok) {
      return { estado: "erro-api", codigo: resposta.status };
    }

    const dados = await resposta.json();

    if (!dados || dados.id === undefined || !dados.name) {
      return { estado: "inexistente" };
    }

    return { estado: "ok", dados: dados };
  } catch (erro) {
    return { estado: "erro-rede" };
  }
}

// Mensagem padrão para falhas que não são "registro inexistente"
function mensagemDeFalha(resultado) {
  if (resultado.estado === "erro-api") {
    return (
      "A Digi-API não respondeu como esperado (código " +
      resultado.codigo +
      "). Tente novamente."
    );
  }

  return (
    "Não foi possível acessar a Digi-API. " +
    "Verifique sua conexão e tente novamente."
  );
}

// Busca na API (serve para nome e para ID, só muda o final do endereço)
async function buscarDigimon(consulta, descricao) {
  numeroDaBusca++;

  const minhaBusca = numeroDaBusca;

  esconderCartao();
  mostrarMensagem("Buscando...");
  ocuparControles(true);

  const resultado = await consultarApi(consulta);

  if (minhaBusca !== numeroDaBusca) {
    return;
  }

  ocuparControles(false);

  if (resultado.estado === "ok") {
    mostrarMensagem("");
    atualizarCartao(resultado.dados);
    return;
  }

  if (resultado.estado === "inexistente") {
    mostrarMensagem("Nenhum Digimon encontrado com " + descricao + ".");
    return;
  }

  mostrarMensagem(mensagemDeFalha(resultado));
}

// Entrada inválida: cancela buscas em andamento e avisa o usuário
function rejeitarEntrada(texto) {
  numeroDaBusca++;

  esconderCartao();
  mostrarMensagem(texto);
  ocuparControles(false);
}

function pesquisarPorNome() {
  const campo = document.querySelector("#busca-nome");

  // tira espaços do começo/fim e reduz espaços repetidos
  const nome = campo.value.trim().replace(/\s+/g, " ");

  if (nome === "") {
    rejeitarEntrada("Digite o nome de um Digimon.");
    return;
  }

  if (/^\d+$/.test(nome)) {
    rejeitarEntrada(
      "Isso parece um número. Para buscar por número, " + "use o campo de ID.",
    );
    return;
  }

  buscarDigimon(nome.toLowerCase(), 'o nome "' + nome + '"');
}

function pesquisarPorId() {
  const campo = document.querySelector("#busca-id");

  const texto = campo.value.trim();

  if (texto === "") {
    rejeitarEntrada("Digite o ID de um Digimon.");
    return;
  }

  if (!/^\d+$/.test(texto)) {
    rejeitarEntrada("O ID deve ser um número inteiro, usando somente dígitos.");
    return;
  }

  const id = Number(texto);

  if (id < 1 || !Number.isSafeInteger(id)) {
    rejeitarEntrada("O ID deve ser um número maior que zero.");
    return;
  }

  buscarDigimon(String(id), "o ID " + id);
}

// Liga os formulários (Enter ou clique no botão, sem recarregar a página)
function iniciarPesquisa() {
  const formNome = document.querySelector("#form-nome");
  const formId = document.querySelector("#form-id");

  if (!formNome || !formId) {
    return;
  }

  formNome.addEventListener("submit", function (evento) {
    evento.preventDefault();
    pesquisarPorNome();
  });

  formId.addEventListener("submit", function (evento) {
    evento.preventDefault();
    pesquisarPorId();
  });
}

// NAVEGAÇÃO: PRÓXIMO, ANTERIOR E ME SURPREENDA

// Desativa os três botões enquanto uma consulta está em andamento
function ocuparControles(ocupado) {
  ["#btn-anterior", "#btn-proximo", "#btn-surpreenda"].forEach(
    function (seletor) {
      const botao = document.querySelector(seletor);

      if (botao) {
        botao.disabled = ocupado;
      }
    },
  );
}

// Descobre o maior ID da API: pede uma página de 1 item para saber o
// total e depois a última página. Se algo falhar, idMaximo fica null
// e a navegação passa a depender só do tratamento de 404.
async function descobrirLimite() {
  const lista = URL_DIGI_API.replace(/\/$/, "");

  try {
    const primeira = await (await fetch(lista + "?pageSize=1")).json();

    const total = primeira.pageable.totalElements;

    const ultima = await (
      await fetch(lista + "?pageSize=1&page=" + (total - 1))
    ).json();

    idMaximo = ultima.content[0].id;
  } catch (erro) {
    idMaximo = null;
  }
}

// direcao: +1 (Próximo) ou -1 (Anterior)
async function navegar(direcao) {
  if (idAtual === null && direcao < 0) {
    rejeitarEntrada("Pesquise um Digimon ou use Próximo para começar.");
    return;
  }

  let candidato = idAtual === null ? ID_MINIMO : idAtual + direcao;

  // Limite logo no primeiro passo: avisa e mantém o cartão na tela
  if (candidato < ID_MINIMO) {
    mostrarMensagem("Este é o primeiro Digimon da lista.");
    return;
  }

  if (idMaximo !== null && candidato > idMaximo) {
    mostrarMensagem("Este é o último Digimon da lista.");
    return;
  }

  numeroDaBusca++;

  const minhaBusca = numeroDaBusca;

  esconderCartao();
  mostrarMensagem("Buscando...");
  ocuparControles(true);

  for (let pulos = 0; pulos <= MAX_PULOS; pulos++) {
    if (candidato < ID_MINIMO) {
      mostrarMensagem("Este é o primeiro Digimon da lista.");
      ocuparControles(false);
      return;
    }

    if (idMaximo !== null && candidato > idMaximo) {
      mostrarMensagem("Este é o último Digimon da lista.");
      ocuparControles(false);
      return;
    }

    const resultado = await consultarApi(String(candidato));

    if (minhaBusca !== numeroDaBusca) {
      return;
    }

    if (resultado.estado === "ok") {
      ocuparControles(false);
      mostrarMensagem("");
      atualizarCartao(resultado.dados);
      return;
    }

    if (resultado.estado !== "inexistente") {
      ocuparControles(false);
      mostrarMensagem(mensagemDeFalha(resultado));
      return;
    }

    // ID sem registro: tenta o seguinte na mesma direção
    candidato += direcao;
  }

  ocuparControles(false);
  mostrarMensagem(
    "Não encontrei outro Digimon nessa direção. " +
      "Tente pesquisar por nome ou ID.",
  );
}

function irParaProximo() {
  navegar(1);
}

function irParaAnterior() {
  navegar(-1);
}

async function surpreender() {
  numeroDaBusca++;

  const minhaBusca = numeroDaBusca;

  esconderCartao();
  mostrarMensagem("Sorteando...");
  ocuparControles(true);

  const maximo = idMaximo !== null ? idMaximo : ID_MAXIMO_PADRAO;

  for (let tentativa = 0; tentativa < MAX_SORTEIOS; tentativa++) {
    const sorteado =
      Math.floor(Math.random() * (maximo - ID_MINIMO + 1)) + ID_MINIMO;

    const resultado = await consultarApi(String(sorteado));

    if (minhaBusca !== numeroDaBusca) {
      return;
    }

    if (resultado.estado === "ok") {
      ocuparControles(false);
      mostrarMensagem("");
      atualizarCartao(resultado.dados);
      return;
    }

    if (resultado.estado !== "inexistente") {
      ocuparControles(false);
      mostrarMensagem(mensagemDeFalha(resultado));
      return;
    }
  }

  ocuparControles(false);
  mostrarMensagem("Não consegui sortear um Digimon válido. Tente novamente.");
}

function iniciarNavegacao() {
  const anterior = document.querySelector("#btn-anterior");
  const proximo = document.querySelector("#btn-proximo");
  const surpresa = document.querySelector("#btn-surpreenda");

  if (!anterior || !proximo || !surpresa) {
    return;
  }

  anterior.addEventListener("click", irParaAnterior);
  proximo.addEventListener("click", irParaProximo);
  surpresa.addEventListener("click", surpreender);

  descobrirLimite();
}


// FILTRO

function filtrarTipo(tipo) {
  const cards = document.querySelectorAll(".digimon");

  cards.forEach(function (card) {
    const tipoDigimon = card.dataset.tipo;

    if (tipo === "todos" || tipoDigimon === tipo) {
      card.style.display = "block";
    } else {
      card.style.display = "none";
    }
  });
}


// LISTA E ORDENAÇÃO (Guia 4/7)

const URL_LISTA_DIGIMONS = "https://digi-api.com/api/v1/digimon";
const TAMANHO_DA_PAGINA = 50;

// Fica sempre na ordem em que a API entregou. Nunca é reordenada:
// a ordenação trabalha em uma cópia.
let listaOriginal = [];

let proximaPagina = 0; // null = não há mais páginas
let totalNaApi = null;
let carregandoLista = false;

// Devolve uma cópia ordenada; a lista recebida não é alterada
function ordenarLista(lista, criterio) {
  const copia = lista.slice();

  if (criterio === "original") {
    return copia;
  }

  const sinal = criterio.endsWith("-desc") ? -1 : 1;

  if (criterio.startsWith("nome")) {
    copia.sort(function (a, b) {
      // sensitivity "base": ignora maiúsculas/minúsculas e acentos
      const r = a.name.localeCompare(b.name, "pt-BR", {
        sensitivity: "base",
      });

      // empate de nome: desempata pelo ID, para o resultado ser estável
      return r !== 0 ? sinal * r : Number(a.id) - Number(b.id);
    });
  } else if (criterio.startsWith("id")) {
    // comparação numérica (e não como texto)
    copia.sort(function (a, b) {
      return sinal * (Number(a.id) - Number(b.id));
    });
  }

  return copia;
}

function mostrarStatusLista(texto) {
  const status = document.querySelector("#status-lista");

  if (status) {
    status.textContent = texto;
  }
}

// Busca UMA página da lista e acrescenta em listaOriginal
async function carregarPagina() {
  if (carregandoLista || proximaPagina === null) {
    return false;
  }

  carregandoLista = true;

  try {
    const url =
      URL_LISTA_DIGIMONS +
      "?page=" +
      proximaPagina +
      "&pageSize=" +
      TAMANHO_DA_PAGINA;

    const resposta = await fetch(url);

    if (!resposta.ok) {
      throw new Error("status " + resposta.status);
    }

    const dados = await resposta.json();

    // CONFIRMAR: itens em "content"
    const itens = Array.isArray(dados.content) ? dados.content : [];

    // CONFIRMAR: informações de paginação em "pageable"
    const info = dados.pageable || {};

    if (info.totalElements !== undefined) {
      totalNaApi = info.totalElements;
    }

    listaOriginal = listaOriginal.concat(itens);

    // CONFIRMAR: "nextPage" vem vazio na última página
    if (itens.length === 0 || !info.nextPage) {
      proximaPagina = null;
    } else {
      proximaPagina++;
    }

    return true;
  } catch (erro) {
    mostrarStatusLista(
      "Não foi possível carregar a lista da Digi-API. " + "Tente novamente.",
    );

    return false;
  } finally {
    carregandoLista = false;
  }
}

// Monta a caixa da imagem de um item da lista.
// Se a API não trouxer imagem, ou se ela falhar ao carregar,
// mostra o texto "Sem imagem".
function criarCaixaDeImagem(url, nome) {
  const caixa = document.createElement("div");
  caixa.className = "imagem";

  if (!url) {
    caixa.textContent = "Sem imagem";
    return caixa;
  }

  const img = document.createElement("img");

  img.alt = nome;
  img.loading = "lazy"; // só baixa a imagem quando ela chega perto da tela

  img.onerror = function () {
    caixa.textContent = "Sem imagem";
  };

  img.src = url;

  caixa.appendChild(img);

  return caixa;
}

function desenharLista() {
  const caixa = document.querySelector("#lista-digimons");

  const criterio = document.querySelector("#ordem").value;

  const lista = ordenarLista(listaOriginal, criterio);

  caixa.textContent = "";

  lista.forEach(function (item) {
    const cartao = document.createElement("div");
    cartao.className = "digimon";

    // CONFIRMAR: na lista da API a imagem vem no campo "image"
    const imagem = criarCaixaDeImagem(item.image, item.name);

    const nome = document.createElement("h2");
    nome.textContent = item.name;

    const id = document.createElement("p");
    id.textContent = "ID: " + item.id;

    cartao.appendChild(imagem);
    cartao.appendChild(nome);
    cartao.appendChild(id);

    // Ao clicar no cartão, busca os dados completos desse Digimon.
    cartao.setAttribute("role", "button");
    cartao.setAttribute("tabindex", "0");
    cartao.setAttribute("aria-label", "Ver informações de " + item.name);
    cartao.addEventListener("click", function () {
      mostrarDetalhes(item.id);
    });
    cartao.addEventListener("keydown", function (evento) {
      if (evento.key === "Enter" || evento.key === " ") {
        evento.preventDefault();
        mostrarDetalhes(item.id);
      }
    });

    caixa.appendChild(cartao);
  });

  const completo = proximaPagina === null;

  mostrarStatusLista(
    "Exibindo " +
      lista.length +
      (totalNaApi !== null ? " de " + totalNaApi : "") +
      " Digimons. " +
      (completo
        ? "A ordenação vale para todos os registros."
        : "A ordenação vale só para os registros já carregados."),
  );
}

function bloquearBotoesLista(bloquear) {
  document.querySelector("#carregar-mais").disabled = bloquear;
  document.querySelector("#carregar-todos").disabled = bloquear;
}

async function carregarMais() {
  bloquearBotoesLista(true);

  await carregarPagina();
  desenharLista();

  bloquearBotoesLista(false);
}

async function carregarTodos() {
  bloquearBotoesLista(true);

  while (proximaPagina !== null) {
    const deuCerto = await carregarPagina();

    if (!deuCerto) {
      break;
    }

    mostrarStatusLista(
      "Carregando... " +
        listaOriginal.length +
        (totalNaApi !== null ? " de " + totalNaApi : ""),
    );
  }

  desenharLista();

  bloquearBotoesLista(false);
}

function iniciarLista() {
  if (!document.querySelector("#lista-digimons")) {
    return;
  }

  document.querySelector("#ordem").addEventListener("change", desenharLista);

  document
    .querySelector("#carregar-mais")
    .addEventListener("click", carregarMais);

  document
    .querySelector("#carregar-todos")
    .addEventListener("click", carregarTodos);

  mostrarStatusLista("Carregando a lista...");

  carregarMais();
}



// DETALHES DO DIGIMON SELECIONADO NA LISTA

function adicionarInformacao(container, titulo, valor) {
  if (!valor || valor === "Desconhecido") {
    return;
  }

  const paragrafo = document.createElement("p");
  const nomeCampo = document.createElement("strong");
  nomeCampo.textContent = titulo + ": ";
  paragrafo.appendChild(nomeCampo);
  paragrafo.appendChild(document.createTextNode(valor));
  container.appendChild(paragrafo);
}

function mostrarListaDetalhes(container, titulo, lista, chave) {
  if (!Array.isArray(lista) || lista.length === 0) {
    return;
  }

  const itens = lista.map(function (item) {
    if (typeof item === "string") return item;
    if (!item || typeof item !== "object") return "";

    // A API pode fornecer uma tradução para o idioma selecionado.
    if (item.translation && typeof item.translation === "object") {
      const traducao = item.translation.translation || item.translation.name;
      if (traducao) return traducao;
    }

    return item[chave] || item.name || item.skill || "";
  }).filter(Boolean);

  if (itens.length === 0) return;

  const secao = document.createElement("div");
  secao.className = "secao-info-detalhes";

  const subtitulo = document.createElement("h3");
  subtitulo.textContent = titulo;
  secao.appendChild(subtitulo);

  const ul = document.createElement("ul");
  itens.forEach(function (texto) {
    const li = document.createElement("li");
    li.textContent = texto;
    ul.appendChild(li);
  });

  secao.appendChild(ul);
  container.appendChild(secao);
}

async function mostrarDetalhes(id) {
  const janela = document.querySelector("#janela-detalhes");
  const informacoes = document.querySelector("#informacoes-detalhes");

  if (!janela || !informacoes) {
    return;
  }

  janela.hidden = false;
  informacoes.textContent = "Carregando informações...";

  const resultado = await consultarApi(String(id));

  if (resultado.estado !== "ok") {
    informacoes.textContent = "Não foi possível carregar as informações deste Digimon.";
    return;
  }

  const digimon = resultado.dados;
  informacoes.textContent = "";

  const titulo = document.createElement("h2");
  titulo.textContent = digimon.name;
  informacoes.appendChild(titulo);

  const imagem = document.createElement("div");
  imagem.className = "imagem imagem-detalhes";
  const imagemApi = Array.isArray(digimon.images) ? digimon.images[0] : null;
  if (imagemApi && imagemApi.href) {
    const img = document.createElement("img");
    img.src = imagemApi.href;
    img.alt = digimon.name;
    img.onerror = function () { imagem.textContent = "Sem imagem"; };
    imagem.appendChild(img);
  } else {
    imagem.textContent = "Sem imagem";
  }
  informacoes.appendChild(imagem);

  adicionarInformacao(informacoes, "ID", digimon.id);
  adicionarInformacao(informacoes, "Nível", listarCampo(digimon.levels, "level"));
  adicionarInformacao(informacoes, "Tipo", listarCampo(digimon.types, "type"));
  adicionarInformacao(informacoes, "Atributo", listarCampo(digimon.attributes, "attribute"));
  adicionarInformacao(informacoes, "Família", listarCampo(digimon.families, "name"));

  // Algumas informações podem não existir para todos os Digimons.
  if (Array.isArray(digimon.descriptions) && digimon.descriptions.length > 0) {
    const descricao = digimon.descriptions.find(function (item) {
      const idioma = String(item.language || "").toLowerCase().replace("-", "_");
      return idioma === "pt_br" || idioma === "pt";
    });
    if (descricao) {
      adicionarInformacao(informacoes, "Descrição", descricao.description || descricao.origin);
    }
  }

  mostrarListaDetalhes(informacoes, "Habilidades", digimon.skills, "skill");
}

function iniciarJanelaDetalhes() {
  const janela = document.querySelector("#janela-detalhes");
  const fechar = document.querySelector("#fechar-detalhes");

  if (!janela || !fechar) {
    return;
  }

  fechar.addEventListener("click", function () {
    janela.hidden = true;
  });

  janela.addEventListener("click", function (evento) {
    if (evento.target === janela) {
      janela.hidden = true;
    }
  });

  document.addEventListener("keydown", function (evento) {
    if (evento.key === "Escape") {
      janela.hidden = true;
    }
  });
}

// EXECUTAR AO ABRIR A PÁGINA

iniciarPesquisa();

iniciarNavegacao();

iniciarLista();
iniciarJanelaDetalhes();
