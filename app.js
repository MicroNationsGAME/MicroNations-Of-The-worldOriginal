"use strict";

const API_BASE = String(
  window.MICRONATIONS_CONFIG?.apiBase || "https://micronations-of-the-worldoriginal.dfmb2012.workers.dev"
).replace(/\/+$/, "");
const API_TOKEN_KEY = "micronations.session";
const LANGUAGE_KEY = "micronations.language";
const RECENT_SERVERS_KEY = "micronations.recent-servers";
const SERVER_NAMES_KEY = "micronations.server-names";
const DEFAULT_FLAG = "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"64\" height=\"40\" viewBox=\"0 0 64 40\"><rect width=\"64\" height=\"40\" fill=\"#71884f\"/><path d=\"M0 27h64v13H0z\" fill=\"#252722\"/><circle cx=\"32\" cy=\"17\" r=\"8\" fill=\"#d5dfbe\"/></svg>";

const I18N = {
  pt: {
    language: "Idioma", offline: "Desconectado", online: "Conectado", authEyebrow: "UM MUNDO, NAÇÕES FEITAS POR JOGADORES",
    welcome: "Construa sua nação.", authSubtitle: "Entre ou crie sua conta para continuar.", login: "Entrar",
    createAccount: "Criar conta", preferredName: "Nome de preferência", password: "Senha", noPay: "Sem anúncios. Sem pay-to-win. Senhas protegidas com PBKDF2 e SHA-256.",
    welcomeBack: "BEM-VINDO", logout: "Sair", chooseWorld: "Escolha um mundo permanente para jogar.",
    recentServers: "Servidores recentes", refresh: "Atualizar", world: "MUNDO", nation: "NAÇÃO", noNation: "Sem nação",
    territory: "TERRITÓRIO", treasury: "TESOURO", provinces: "PROVÍNCIAS", map: "Mapa", government: "Governo",
    economy: "Economia", technology: "Tecnologia", diplomacy: "Diplomacia", landClaim: "TERRITÓRIO",
    claimProvince: "Reivindique províncias", claimHint: "Selecione uma província terrestre livre no mapa para adicioná-la à sua nação.",
    selectedProvince: "PROVÍNCIA SELECIONADA", none: "Nenhuma", claim: "Reivindicar província", foundNation: "Fundar micronação",
    flagUrl: "URL ou SVG da bandeira", saveFlag: "Salvar bandeira", open: "ABERTO", full: "CHEIO", players: "jogadores",
    rename: "Renomear", enter: "Entrar", serverNamePrompt: "Nome local do servidor", noServers: "Nenhum servidor disponível.",
    apiSetup: "A URL pública do Worker está ausente ou inválida em config.js.",
    governmentForm: "Forma de governo", saveGovernment: "Salvar forma de governo", citizenship: "Cidadania",
    requestCitizenship: "Pedir cidadania", elections: "Eleições", startElection: "Criar eleição",
    vote: "Votar no candidato", noConfidence: "Voto de desconfiança", voteNoConfidence: "Votar para destituir PM",
    coup: "Facção e golpe", coupAction: "Articular / apoiar golpe", dailyReward: "Resgate uma vez por dia real: +$1.000.000.",
    claimDaily: "Resgatar renda diária", buildings: "Construções", build: "Construir", techHint: "Pesquisas são financiadas pelo tesouro da micronação.",
    targetNation: "ID da nação alvo", casusBelli: "Justificativa diplomática (avaliada pela IA juíza)",
    submitCasus: "Enviar justificativa", warTurn: "Turno de guerra", submitMove: "Enviar jogada",
    statusOnline: "online", area: "Área", citizens: "cidadãos", selectedArea: "km² verificados no servidor.",
    provinceLoadError: "Não foi possível carregar as províncias. O mapa não contém dados territoriais inventados.",
    noProvinceData: "Ainda não há um conjunto de províncias reais instalado neste servidor.",
    provinceFree: "Província terrestre livre", provinceOccupied: "Esta província já pertence a uma micronação.",
    provinceOccupiedByNation: "Já reivindicada",
    provinceSea: "Selecione uma província terrestre para reivindicá-la.", createNationFirst: "Fundar uma micronação antes de reivindicar território.",
    nationNamePrompt: "Nome da micronação", claimSuccess: "Província reivindicada. A área foi validada no servidor.",
    flagSaved: "Bandeira salva.", confirmLogout: "Encerrar sua sessão?", sessionExpired: "Sessão expirada. Entre novamente.",
    error: "Erro", loading: "Carregando…", researching: "Pesquisar", researched: "Pesquisada", noNationYet: "Funde uma micronação para começar.",
    serverSetup: "A URL pública do Cloudflare Worker está ausente ou inválida em config.js.",
    government_absolute: "Governadoria Absoluta / Monarquia Absoluta / Ditadura",
    government_semi_constitutional: "Governadoria Semiconstitucional / Monarquia Semiconstitucional",
    government_parliamentary: "Governadoria Constitucional Parlamentarista (sem Poder Moderador)",
    government_presidential: "República Presidencialista", government_direct: "Democracia Direta / Conselho",
    auth_invalid_credentials: "Nome ou senha inválidos.", auth_name_taken: "Este nome já está em uso.",
    auth_too_many_attempts: "Muitas tentativas. Aguarde 15 minutos.", auth_invalid_name: "Nome inválido.",
    auth_invalid_password: "A senha deve ter ao menos 10 caracteres.", auth_nation_required: "Funde uma micronação primeiro.",
    auth_insufficient_treasury: "Tesouro insuficiente.", auth_territory_limit_exceeded: "O limite territorial foi atingido.",
    auth_province_already_claimed_or_missing: "Província indisponível ou já reivindicada.",
    auth_permission_denied: "Seu cargo não permite esta ação.", auth_judge_not_configured: "A IA juíza não está configurada.",
    auth_judge_unavailable: "A IA juíza está indisponível. Nenhuma guerra foi iniciada.",
    auth_military_imbalance: "A diferença de poder militar excede o limite permitido.",
    auth_daily_reward_already_claimed: "A renda diária já foi resgatada hoje.",
    auth_citizenship: "Não foi possível processar o pedido de cidadania.",
    auth_barracks_required: "Construa um quartel antes de recrutar divisões.",
    auth_casus_belli_rejected: "A justificativa não foi aprovada pela IA juíza.",
    auth_province_not_adjacent: "A jogada deve ir para uma província adjacente.",
    auth_waiting_for_opponent_turn: "Aguarde a jogada do outro lado.",
    auth_default: "A solicitação não pôde ser concluída.", namePlaceholder: "Seu nome no mundo",
    candidateId: "ID do candidato", manifesto: "Manifesto (mínimo 40 caracteres)", factionId: "ID da facção (para apoiar)",
    provinceId: "ID da província", divisionName: "Nome da divisão", warId: "ID da guerra", divisionId: "ID da divisão",
    triggerCoup: "Deflagrar golpe", factory: "Fábrica", laboratory: "Laboratório", barracks: "Quartel",
    fortification: "Fortificação", recruitDivision: "Recrutar divisão", recruit: "Recrutar ($2.000.000)",
    move: "Mover", attack: "Atacar", accept: "Aceitar", reject: "Recusar", researchCost: "Custo",
    serverFilled: "Servidor cheio; você foi encaminhado para o próximo servidor aberto.",
    electionId: "ID da eleição", closeElection: "Encerrar eleição", directResolution: "Proposta de democracia direta",
    spendTreasury: "Gasto do tesouro", declareWar: "Declarar guerra", amount: "Valor a gastar",
    proposeResolution: "Propor decisão", approveResolution: "Aprovar", rejectResolution: "Rejeitar",
    pendingApplications: "Pedidos de cidadania", noPendingApplications: "Sem pedidos pendentes.", candidates: "candidatos",
    acceptCitizenship: "Aceitar cidadão", missingId: "ID obrigatório", science: "pesquisa",
    technologyNames: { agriculture: "Agricultura", industry: "Indústria", logistics: "Logística", fortification: "Fortificação", advanced_medicine: "Medicina avançada", infinite_landmass: "Infinite Landmass" },
    technologyDescriptions: { agriculture: "Aumenta renda diária e pontos de pesquisa.", industry: "Melhora fábricas e libera construções avançadas.", logistics: "Melhora movimento e suprimentos das divisões.", fortification: "Aumenta defesa das províncias.", advanced_medicine: "Aumenta a vida máxima das divisões.", infinite_landmass: "Remove o limite territorial de 2.000.000 km²." },
    flagPlaceholder: "HTTPS ou SVG simples", flagColors: "Gerador de bandeira", generateFlag: "Gerar SVG",
    researchPoints: "PESQUISA", green: "Verde", blue: "Azul", red: "Vermelho", gold: "Dourado",
    charcoal: "Carvão", ivory: "Marfim", electionNotOpen: "Nenhuma eleição aberta.",
    nationId: "ID da micronação", mapAttribution: "Dados do mapa © colaboradores do OpenStreetMap · OpenFreeMap",
    createWorld: "Criar mundo isolado", worldName: "Nome do mundo", privateWorld: "Privado (por convite)",
    testWorld: "Teste isolado", playerLimit: "Limite de jogadores", joinPrivate: "Entrar com convite",
    joinWorld: "Entrar no mundo", inviteCode: "Código de convite", serverCreated: "Mundo criado. Guarde e compartilhe este código de convite:",
    serverTypePublic: "Público", serverTypePrivate: "Privado", serverTypeTest: "Teste isolado",
    searchNeighborhood: "Pesquisar bairro, distrito ou código", search: "Buscar", noSearchResults: "Nenhum território encontrado neste mundo.",
    nationDirectory: "Micronações deste mundo", searchNations: "Pesquisar micronação",
    citizenPending: "Pedido enviado", alreadyCitizen: "Cidadão", importFlag: "Importar bandeira (PNG, JPG, WebP ou SVG)",
    flagFit: "Ajustar tamanho da imagem", fitContain: "Conter (sem corte)", fitCover: "Preencher (recortar)",
    serverUnavailable: "O servidor do jogo não respondeu. Verifique se o Cloudflare Worker está implantado.",
    auth_server_invite_required: "Este mundo privado precisa de um código de convite.",
    auth_server_full: "Este mundo está cheio.", auth_invalid_server_type: "Tipo de mundo inválido.",
    auth_server_not_found: "Convite ou mundo não encontrado.", auth_invalid_player_limit: "O limite deve ser de 2 a 500 jogadores.",
    auth_invalid_server_join: "Escolha um mundo ou use um código de convite, não ambos.",
    auth_server_creation_limit: "Limite de cinco mundos privados/de teste por conta.",
    auth_server_id_or_invite_required: "Informe um mundo público ou um código de convite.",
    auth_invalid_search_query: "Digite pelo menos dois caracteres para pesquisar.",
    auth_already_a_citizen: "Você já é cidadão desta micronação.",
    auth_citizenship_request_pending: "Seu pedido de cidadania já está pendente.",
    auth_flag_storage_not_configured: "Armazenamento de bandeiras não está configurado no servidor.",
    auth_invalid_flag_image: "Arquivo de bandeira inválido.", auth_flag_image_too_large: "A bandeira excede o tamanho máximo.",
    createServerError: "Não foi possível criar o mundo.",
    inspirationCredit: "Inspirado por Politics & War · projeto independente, sem afiliação"
  },
  en: {
    language: "Language", offline: "Offline", online: "Online", authEyebrow: "ONE WORLD, PLAYER-BUILT NATIONS",
    welcome: "Build your nation.", authSubtitle: "Log in or create an account to continue.", login: "Log in",
    createAccount: "Create account", preferredName: "Preferred name", password: "Password", noPay: "No ads. No pay-to-win. Passwords protected with PBKDF2 and SHA-256.",
    welcomeBack: "WELCOME", logout: "Log out", chooseWorld: "Choose a permanent world to play.",
    recentServers: "Recent servers", refresh: "Refresh", world: "WORLD", nation: "NATION", noNation: "No nation",
    territory: "TERRITORY", treasury: "TREASURY", provinces: "PROVINCES", map: "Map", government: "Government",
    economy: "Economy", technology: "Technology", diplomacy: "Diplomacy", landClaim: "TERRITORY",
    claimProvince: "Claim provinces", claimHint: "Select a free land province on the map to add it to your nation.",
    selectedProvince: "SELECTED PROVINCE", none: "None", claim: "Claim province", foundNation: "Found a micronation",
    flagUrl: "Flag URL or SVG", saveFlag: "Save flag", open: "OPEN", full: "FULL", players: "players",
    rename: "Rename", enter: "Enter", serverNamePrompt: "Local server name", noServers: "No servers available.",
    apiSetup: "The public Worker URL is missing or invalid in config.js.",
    governmentForm: "Form of government", saveGovernment: "Save government", citizenship: "Citizenship",
    requestCitizenship: "Request citizenship", elections: "Elections", startElection: "Create election",
    vote: "Vote for candidate", noConfidence: "Vote of no confidence", voteNoConfidence: "Vote to remove PM",
    coup: "Faction and coup", coupAction: "Organize / support coup", dailyReward: "Claim once per real day: +$1,000,000.",
    claimDaily: "Claim daily income", buildings: "Buildings", build: "Build", techHint: "Research is funded by your micronation's treasury.",
    targetNation: "Target nation ID", casusBelli: "Diplomatic justification (reviewed by the judge AI)",
    submitCasus: "Submit justification", warTurn: "War turn", submitMove: "Submit move",
    statusOnline: "online", area: "Area", citizens: "citizens", selectedArea: "km² verified by the server.",
    provinceLoadError: "Could not load provinces. The map contains no invented territory data.",
    noProvinceData: "No real-world province dataset has been installed on this server yet.",
    provinceFree: "Free land province", provinceOccupied: "This province already belongs to a micronation.", provinceOccupiedByNation: "Already claimed",
    provinceSea: "Select a land province to claim it.", createNationFirst: "Found a micronation before claiming territory.",
    nationNamePrompt: "Micronation name", claimSuccess: "Province claimed. Its area was verified by the server.",
    flagSaved: "Flag saved.", confirmLogout: "End your session?", sessionExpired: "Session expired. Please log in again.",
    error: "Error", loading: "Loading…", researching: "Research", researched: "Researched", noNationYet: "Found a micronation to get started.",
    serverSetup: "The public Cloudflare Worker URL is missing or invalid in config.js.",
    government_absolute: "Absolute Governorship / Absolute Monarchy / Dictatorship",
    government_semi_constitutional: "Semi-constitutional Governorship / Monarchy",
    government_parliamentary: "Constitutional Parliamentary Governorship (no reserve powers)",
    government_presidential: "Presidential Republic", government_direct: "Direct Democracy / Council",
    auth_invalid_credentials: "Invalid name or password.", auth_name_taken: "That name is already in use.",
    auth_too_many_attempts: "Too many attempts. Wait 15 minutes.", auth_invalid_name: "Invalid name.",
    auth_invalid_password: "Password must be at least 10 characters.", auth_nation_required: "Found a micronation first.",
    auth_insufficient_treasury: "Insufficient treasury.", auth_territory_limit_exceeded: "Territory limit reached.",
    auth_province_already_claimed_or_missing: "Province unavailable or already claimed.",
    auth_permission_denied: "Your role does not allow this action.", auth_judge_not_configured: "The judge AI is not configured.",
    auth_judge_unavailable: "The judge AI is unavailable. No war was started.",
    auth_military_imbalance: "The military power difference exceeds the allowed limit.",
    auth_daily_reward_already_claimed: "Daily income has already been claimed today.",
    auth_citizenship: "Could not process the citizenship request.",
    auth_barracks_required: "Build barracks before recruiting divisions.",
    auth_casus_belli_rejected: "The judge AI rejected the justification.",
    auth_province_not_adjacent: "A move must target an adjacent province.",
    auth_waiting_for_opponent_turn: "Wait for the other side to play.",
    auth_default: "The request could not be completed.", namePlaceholder: "Your name in the world",
    candidateId: "Candidate user ID", manifesto: "Manifesto (at least 40 characters)", factionId: "Faction ID (to support)",
    provinceId: "Province ID", divisionName: "Division name", warId: "War ID", divisionId: "Division ID",
    triggerCoup: "Trigger coup", factory: "Factory", laboratory: "Laboratory", barracks: "Barracks",
    fortification: "Fortification", recruitDivision: "Recruit division", recruit: "Recruit ($2,000,000)",
    move: "Move", attack: "Attack", accept: "Accept", reject: "Reject", researchCost: "Cost",
    serverFilled: "Server is full; you were routed to the next open server.",
    electionId: "Election ID", closeElection: "Close election", directResolution: "Direct democracy proposal",
    spendTreasury: "Treasury spending", declareWar: "Declare war", amount: "Amount to spend",
    proposeResolution: "Propose decision", approveResolution: "Approve", rejectResolution: "Reject",
    pendingApplications: "Citizenship requests", noPendingApplications: "No pending requests.", candidates: "candidates",
    acceptCitizenship: "Accept citizen", missingId: "ID is required", science: "research",
    technologyNames: { agriculture: "Agriculture", industry: "Industry", logistics: "Logistics", fortification: "Fortification", advanced_medicine: "Advanced Medicine", infinite_landmass: "Infinite Landmass" },
    technologyDescriptions: { agriculture: "Improves daily income and research points.", industry: "Improves factories and unlocks advanced buildings.", logistics: "Improves division movement and supply.", fortification: "Improves province defense.", advanced_medicine: "Increases division maximum health.", infinite_landmass: "Removes the 2,000,000 km² territory limit." },
    flagPlaceholder: "HTTPS or simple SVG", flagColors: "Flag generator", generateFlag: "Generate SVG",
    researchPoints: "RESEARCH", green: "Green", blue: "Blue", red: "Red", gold: "Gold",
    charcoal: "Charcoal", ivory: "Ivory", electionNotOpen: "No open election.",
    nationId: "Micronation ID", mapAttribution: "Map data © OpenStreetMap contributors · OpenFreeMap",
    createWorld: "Create isolated world", worldName: "World name", privateWorld: "Private (invite only)",
    testWorld: "Isolated test", playerLimit: "Player limit", joinPrivate: "Join with invite",
    joinWorld: "Join world", inviteCode: "Invite code", serverCreated: "World created. Save and share this invite code:",
    serverTypePublic: "Public", serverTypePrivate: "Private", serverTypeTest: "Test",
    searchNeighborhood: "Search neighborhood, district, or code", search: "Search", noSearchResults: "No territory found in this world.",
    nationDirectory: "Micronations in this world", searchNations: "Search micronations",
    citizenPending: "Request sent", alreadyCitizen: "Citizen", importFlag: "Import flag (PNG, JPG, WebP, or SVG)",
    flagFit: "Fit image size", fitContain: "Contain (no crop)", fitCover: "Cover (crop)",
    serverUnavailable: "The game server did not respond. Check that the Cloudflare Worker is deployed.",
    auth_server_invite_required: "This private world requires an invite code.",
    auth_server_full: "This world is full.", auth_invalid_server_type: "Invalid world type.",
    auth_server_not_found: "Invite or world not found.", auth_invalid_player_limit: "Player limit must be from 2 to 500.",
    auth_invalid_server_join: "Choose a world or use an invite code, not both.",
    auth_server_creation_limit: "Limit of five private/test worlds per account.",
    auth_server_id_or_invite_required: "Select a public world or enter an invite code.",
    auth_invalid_search_query: "Enter at least two characters to search.",
    auth_already_a_citizen: "You are already a citizen of this micronation.",
    auth_citizenship_request_pending: "Your citizenship request is already pending.",
    auth_flag_storage_not_configured: "Flag storage is not configured on the server.",
    auth_invalid_flag_image: "Invalid flag image.", auth_flag_image_too_large: "The flag exceeds the size limit.",
    createServerError: "Could not create the world.",
    inspirationCredit: "Inspired by Politics & War · independent, unaffiliated project"
  },
  es: {
    language: "Idioma", offline: "Desconectado", online: "Conectado", authEyebrow: "UN MUNDO, NACIONES CREADAS POR JUGADORES",
    welcome: "Construye tu nación.", authSubtitle: "Inicia sesión o crea una cuenta para continuar.", login: "Entrar",
    createAccount: "Crear cuenta", preferredName: "Nombre preferido", password: "Contraseña", noPay: "Sin anuncios. Sin pay-to-win. Contraseñas protegidas con PBKDF2 y SHA-256.",
    welcomeBack: "BIENVENIDO", logout: "Salir", chooseWorld: "Elige un mundo permanente para jugar.",
    recentServers: "Servidores recientes", refresh: "Actualizar", world: "MUNDO", nation: "NACIÓN", noNation: "Sin nación",
    territory: "TERRITORIO", treasury: "TESORO", provinces: "PROVINCIAS", map: "Mapa", government: "Gobierno",
    economy: "Economía", technology: "Tecnología", diplomacy: "Diplomacia", landClaim: "TERRITORIO",
    claimProvince: "Reclama provincias", claimHint: "Selecciona una provincia terrestre libre en el mapa para añadirla a tu nación.",
    selectedProvince: "PROVINCIA SELECCIONADA", none: "Ninguna", claim: "Reclamar provincia", foundNation: "Fundar micronación",
    flagUrl: "URL o SVG de la bandera", saveFlag: "Guardar bandera", open: "ABIERTO", full: "LLENO", players: "jugadores",
    rename: "Renombrar", enter: "Entrar", serverNamePrompt: "Nombre local del servidor", noServers: "No hay servidores disponibles.",
    apiSetup: "Falta la URL pública del Worker o no es válida en config.js.",
    governmentForm: "Forma de gobierno", saveGovernment: "Guardar forma de gobierno", citizenship: "Ciudadanía",
    requestCitizenship: "Solicitar ciudadanía", elections: "Elecciones", startElection: "Crear elección",
    vote: "Votar por candidato", noConfidence: "Moción de censura", voteNoConfidence: "Votar para destituir al PM",
    coup: "Facción y golpe", coupAction: "Organizar / apoyar golpe", dailyReward: "Reclama una vez por día real: +$1.000.000.",
    claimDaily: "Reclamar ingreso diario", buildings: "Construcciones", build: "Construir", techHint: "La investigación se financia con el tesoro de tu micronación.",
    targetNation: "ID de nación objetivo", casusBelli: "Justificación diplomática (evaluada por la IA jueza)",
    submitCasus: "Enviar justificación", warTurn: "Turno de guerra", submitMove: "Enviar jugada",
    statusOnline: "en línea", area: "Área", citizens: "ciudadanos", selectedArea: "km² verificados por el servidor.",
    provinceLoadError: "No se pudieron cargar provincias. El mapa no contiene territorios inventados.",
    noProvinceData: "Este servidor aún no tiene instalado un conjunto de provincias reales.",
    provinceFree: "Provincia terrestre libre", provinceOccupied: "Esta provincia ya pertenece a una micronación.", provinceOccupiedByNation: "Ya reclamada",
    provinceSea: "Selecciona una provincia terrestre para reclamarla.", createNationFirst: "Funda una micronación antes de reclamar territorio.",
    nationNamePrompt: "Nombre de la micronación", claimSuccess: "Provincia reclamada. El servidor verificó su área.",
    flagSaved: "Bandera guardada.", confirmLogout: "¿Finalizar sesión?", sessionExpired: "Sesión expirada. Inicia sesión de nuevo.",
    error: "Error", loading: "Cargando…", researching: "Investigar", researched: "Investigada", noNationYet: "Funda una micronación para empezar.",
    serverSetup: "Falta la URL pública de Cloudflare Worker o no es válida en config.js.",
    government_absolute: "Gobernación Absoluta / Monarquía Absoluta / Dictadura",
    government_semi_constitutional: "Gobernación Semiconstitucional / Monarquía",
    government_parliamentary: "Gobernación Constitucional Parlamentaria (sin poder moderador)",
    government_presidential: "República Presidencialista", government_direct: "Democracia Directa / Consejo",
    auth_invalid_credentials: "Nombre o contraseña incorrectos.", auth_name_taken: "Ese nombre ya está en uso.",
    auth_too_many_attempts: "Demasiados intentos. Espera 15 minutos.", auth_invalid_name: "Nombre no válido.",
    auth_invalid_password: "La contraseña debe tener al menos 10 caracteres.", auth_nation_required: "Funda primero una micronación.",
    auth_insufficient_treasury: "Tesoro insuficiente.", auth_territory_limit_exceeded: "Se alcanzó el límite territorial.",
    auth_province_already_claimed_or_missing: "Provincia no disponible o ya reclamada.",
    auth_permission_denied: "Tu cargo no permite esta acción.", auth_judge_not_configured: "La IA jueza no está configurada.",
    auth_judge_unavailable: "La IA jueza no está disponible. No se inició ninguna guerra.",
    auth_military_imbalance: "La diferencia de poder militar supera el límite permitido.",
    auth_daily_reward_already_claimed: "El ingreso diario ya se reclamó hoy.",
    auth_citizenship: "No se pudo procesar la solicitud de ciudadanía.",
    auth_barracks_required: "Construye un cuartel antes de reclutar divisiones.",
    auth_casus_belli_rejected: "La IA jueza rechazó la justificación.",
    auth_province_not_adjacent: "El movimiento debe ir a una provincia adyacente.",
    auth_waiting_for_opponent_turn: "Espera el turno del otro lado.",
    auth_default: "No se pudo completar la solicitud.", namePlaceholder: "Tu nombre en el mundo",
    candidateId: "ID del candidato", manifesto: "Manifiesto (mínimo 40 caracteres)", factionId: "ID de facción (para apoyar)",
    provinceId: "ID de provincia", divisionName: "Nombre de división", warId: "ID de guerra", divisionId: "ID de división",
    triggerCoup: "Dar golpe de Estado", factory: "Fábrica", laboratory: "Laboratorio", barracks: "Cuartel",
    fortification: "Fortificación", recruitDivision: "Reclutar división", recruit: "Reclutar ($2.000.000)",
    move: "Mover", attack: "Atacar", accept: "Aceptar", reject: "Rechazar", researchCost: "Costo",
    serverFilled: "El servidor está lleno; te enviamos al siguiente servidor abierto.",
    electionId: "ID de elección", closeElection: "Cerrar elección", directResolution: "Propuesta de democracia directa",
    spendTreasury: "Gasto del tesoro", declareWar: "Declarar guerra", amount: "Cantidad a gastar",
    proposeResolution: "Proponer decisión", approveResolution: "Aprobar", rejectResolution: "Rechazar",
    pendingApplications: "Solicitudes de ciudadanía", noPendingApplications: "No hay solicitudes pendientes.", candidates: "candidatos",
    acceptCitizenship: "Aceptar ciudadano", missingId: "El ID es obligatorio", science: "investigación",
    technologyNames: { agriculture: "Agricultura", industry: "Industria", logistics: "Logística", fortification: "Fortificación", advanced_medicine: "Medicina avanzada", infinite_landmass: "Infinite Landmass" },
    technologyDescriptions: { agriculture: "Mejora los ingresos diarios y puntos de investigación.", industry: "Mejora fábricas y desbloquea edificios avanzados.", logistics: "Mejora movimiento y suministros de divisiones.", fortification: "Mejora la defensa provincial.", advanced_medicine: "Aumenta la vida máxima de las divisiones.", infinite_landmass: "Elimina el límite territorial de 2.000.000 km²." },
    flagPlaceholder: "HTTPS o SVG sencillo", flagColors: "Generador de banderas", generateFlag: "Generar SVG",
    researchPoints: "INVESTIGACIÓN", green: "Verde", blue: "Azul", red: "Rojo", gold: "Dorado",
    charcoal: "Carbón", ivory: "Marfil", electionNotOpen: "No hay elecciones abiertas.",
    nationId: "ID de micronación", mapAttribution: "Datos del mapa © colaboradores de OpenStreetMap · OpenFreeMap",
    createWorld: "Crear mundo aislado", worldName: "Nombre del mundo", privateWorld: "Privado (solo con invitación)",
    testWorld: "Prueba aislada", playerLimit: "Límite de jugadores", joinPrivate: "Entrar con invitación",
    joinWorld: "Entrar al mundo", inviteCode: "Código de invitación", serverCreated: "Mundo creado. Guarda y comparte este código de invitación:",
    serverTypePublic: "Público", serverTypePrivate: "Privado", serverTypeTest: "Prueba",
    searchNeighborhood: "Buscar barrio, distrito o código", search: "Buscar", noSearchResults: "No se encontró territorio en este mundo.",
    nationDirectory: "Micronaciones de este mundo", searchNations: "Buscar micronaciones",
    citizenPending: "Solicitud enviada", alreadyCitizen: "Ciudadano", importFlag: "Importar bandera (PNG, JPG, WebP o SVG)",
    flagFit: "Ajustar tamaño de imagen", fitContain: "Contener (sin recortar)", fitCover: "Cubrir (recortar)",
    serverUnavailable: "El servidor del juego no respondió. Comprueba que Cloudflare Worker esté implementado.",
    auth_server_invite_required: "Este mundo privado requiere un código de invitación.",
    auth_server_full: "Este mundo está lleno.", auth_invalid_server_type: "Tipo de mundo no válido.",
    auth_server_not_found: "No se encontró la invitación o el mundo.", auth_invalid_player_limit: "El límite debe ser de 2 a 500 jugadores.",
    auth_invalid_server_join: "Elige un mundo o usa un código de invitación, no ambos.",
    auth_server_creation_limit: "Límite de cinco mundos privados/de prueba por cuenta.",
    auth_server_id_or_invite_required: "Elige un mundo público o introduce un código de invitación.",
    auth_invalid_search_query: "Escribe al menos dos caracteres para buscar.",
    auth_already_a_citizen: "Ya eres ciudadano de esta micronación.",
    auth_citizenship_request_pending: "Tu solicitud de ciudadanía ya está pendiente.",
    auth_flag_storage_not_configured: "El almacenamiento de banderas no está configurado en el servidor.",
    auth_invalid_flag_image: "Imagen de bandera no válida.", auth_flag_image_too_large: "La bandera supera el tamaño máximo.",
    createServerError: "No se pudo crear el mundo.",
    inspirationCredit: "Inspirado en Politics & War · proyecto independiente, sin afiliación"
  }
};

const GOVERNMENT_KEYS = ["absolute", "semi_constitutional", "parliamentary", "presidential", "direct"];
let language = localStorage.getItem(LANGUAGE_KEY) || "pt";
if (!I18N[language]) language = "pt";
let sessionToken = localStorage.getItem(API_TOKEN_KEY) || "";
let user = null;
let nation = null;
let activeServerId = null;
let selectedProvince = null;
let loginMode = "login";
let nationDirectory = [];
let flagImageBitmap = null;
let preparedFlagData = "";
let map = null;
let mapReady = false;
let provinceFeatures = [];
let serverNames = readJsonLocal(SERVER_NAMES_KEY, {});
let recentServerCodes = readJsonLocal(RECENT_SERVERS_KEY, []);
let provincePollTimer = null;
let mapRefreshTimer = null;

function readJsonLocal(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value ?? fallback;
  } catch {
    return fallback;
  }
}

function t(key) {
  return I18N[language][key] || I18N.en[key] || key;
}

function applyLanguage() {
  document.documentElement.lang = language;
  document.querySelectorAll("[data-i18n]").forEach((element) => {
    const key = element.dataset.i18n;
    if (I18N[language][key]) element.textContent = t(key);
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  document.querySelectorAll("option[data-i18n]").forEach((option) => {
    option.textContent = t(option.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((element) => {
    element.setAttribute("aria-label", t(element.dataset.i18nAriaLabel));
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach((element) => {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  });
  document.querySelector("#language-select").value = language;
  document.querySelector("#auth-submit").textContent = t(loginMode === "login" ? "login" : "createAccount");
  document.querySelector("#auth-password").autocomplete = loginMode === "login" ? "current-password" : "new-password";
  if (mapReady) map.setLanguage?.(language);
}

function showScreen(screenId) {
  for (const id of ["auth-screen", "lobby-screen", "game-screen"]) {
    document.querySelector(`#${id}`).classList.toggle("is-hidden", id !== screenId);
  }
  if (screenId === "game-screen" && mapReady) requestAnimationFrame(() => map.resize());
}

function setMessage(id, message, type = "") {
  const element = document.querySelector(`#${id}`);
  element.textContent = message;
  if (type) element.dataset.type = type;
  else delete element.dataset.type;
}

function apiConfigured() {
  return API_BASE && !API_BASE.includes("YOUR_SUBDOMAIN") &&
    (/^https:\/\/[^/]+$/.test(API_BASE) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API_BASE));
}

async function api(path, options = {}) {
  if (!apiConfigured()) throw new Error("api_not_configured");
  const headers = { Accept: "application/json", ...options.headers };
  if (sessionToken) headers.Authorization = `Bearer ${sessionToken}`;
  if (options.body && !(options.body instanceof FormData)) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    document.querySelector("#connection-status").dataset.online = "false";
    throw new Error("network_unavailable");
  }
  document.querySelector("#connection-status").dataset.online = String(response.ok);
  if (response.status === 401 && sessionToken && path !== "/api/auth/login") {
    localStorage.removeItem(API_TOKEN_KEY);
    sessionToken = "";
    showScreen("auth-screen");
    setMessage("auth-message", t("sessionExpired"), "error");
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || payload.message || `http_${response.status}`);
  return payload;
}

function apiError(error) {
  if (error.message === "api_not_configured") return t("serverSetup");
  if (error.message === "network_unavailable") return t("serverUnavailable");
  if (error.message === "election_not_open") return t("electionNotOpen");
  return t(`auth_${error.message}`) || t("auth_default");
}

function saveRecentServer(code) {
  recentServerCodes = [code, ...recentServerCodes.filter((item) => item !== code)].slice(0, 10);
  localStorage.setItem(RECENT_SERVERS_KEY, JSON.stringify(recentServerCodes));
}

function serverDisplayName(server) {
  return serverNames[server.code] || (server.server_type === "public" ? server.code : server.name || server.code);
}

function renderServerList(servers) {
  const container = document.querySelector("#server-list");
  container.replaceChildren();
  const ordered = [...servers].sort((a, b) => {
    const aRecent = recentServerCodes.indexOf(a.code);
    const bRecent = recentServerCodes.indexOf(b.code);
    return (aRecent < 0 ? 99 : aRecent) - (bRecent < 0 ? 99 : bRecent) || b.id - a.id;
  });
  if (!ordered.length) {
    container.textContent = t("noServers");
    return;
  }
  ordered.forEach((server) => {
    const row = document.createElement("article");
    row.className = "server-row";
    const info = document.createElement("div");
    info.className = "server-info";
    const code = document.createElement("strong");
    code.className = "server-code";
    const typeLabel = t(`serverType${server.server_type?.[0]?.toUpperCase()}${server.server_type?.slice(1)}`) || t("serverTypePublic");
    code.textContent = `${serverDisplayName(server)} · ${typeLabel}`;
    const meta = document.createElement("span");
    meta.className = "server-meta";
    meta.textContent = `${server.player_count} / ${server.max_jogadores} ${t("players")}`;
    const status = document.createElement("span");
    status.className = `server-status${server.status === "FULL" ? " is-full" : ""}`;
    status.textContent = server.status === "FULL" ? t("full") : t("open");
    info.append(code, meta, status);
    const actions = document.createElement("div");
    actions.className = "server-actions";
    const rename = document.createElement("button");
    rename.type = "button";
    rename.textContent = t("rename");
    rename.addEventListener("click", () => renameServer(server));
    const enter = document.createElement("button");
    enter.type = "button";
    enter.textContent = t("enter");
    enter.addEventListener("click", () => enterServer(server));
    actions.append(rename, enter);
    row.append(info, actions);
    container.append(row);
  });
}

function renameServer(server) {
  const value = window.prompt(t("serverNamePrompt"), serverDisplayName(server));
  if (value === null) return;
  const name = value.trim().slice(0, 48);
  if (!name) return;
  serverNames[server.code] = name;
  localStorage.setItem(SERVER_NAMES_KEY, JSON.stringify(serverNames));
  loadLobby();
}

async function loadLobby() {
  if (!user) return;
  document.querySelector("#lobby-greeting").textContent = user.preferred_name;
  try {
    const { servers } = await api("/api/servers");
    renderServerList(servers);
    setMessage("lobby-message", "");
  } catch (error) {
    setMessage("lobby-message", apiError(error), "error");
  }
}

async function enterServer(server) {
  setMessage("lobby-message", "");
  try {
    const result = await api("/api/servers/join", {
      method: "POST",
      body: JSON.stringify({ serverId: server.id })
    });
    activeServerId = result.server.id;
    saveRecentServer(result.server.code);
    document.querySelector("#active-server").textContent = serverDisplayName(result.server);
    showScreen("game-screen");
    if (server.status === "FULL" && result.server.id !== server.id) {
      setMessage("map-message", t("serverFilled"));
    }
    await loadGame();
  } catch (error) {
    setMessage("lobby-message", apiError(error), "error");
    await loadLobby();
  }
}

async function createWorld(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const submit = form.querySelector("button[type=submit], button:not([type])");
  submit.disabled = true;
  try {
    const result = await api("/api/servers", {
      method: "POST",
      body: JSON.stringify({
        name: form.elements.name.value.trim(),
        type: form.elements.type.value,
        maxPlayers: Number(form.elements.maxPlayers.value)
      })
    });
    await loadLobby();
    setMessage("lobby-message", `${t("serverCreated")} ${result.inviteCode}`, "success");
    form.reset();
  } catch (error) {
    setMessage("lobby-message", apiError(error), "error");
  } finally {
    submit.disabled = false;
  }
}

async function joinByInvite(event) {
  event.preventDefault();
  const form = event.currentTarget;
  try {
    const result = await api("/api/servers/join", {
      method: "POST",
      body: JSON.stringify({ inviteCode: form.elements.inviteCode.value.trim() })
    });
    saveRecentServer(result.server.code);
    document.querySelector("#active-server").textContent = serverDisplayName(result.server);
    form.reset();
    showScreen("game-screen");
    await loadGame();
  } catch (error) {
    setMessage("lobby-message", apiError(error), "error");
  }
}

async function handleAuth(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const name = form.elements.name.value.trim();
  const password = form.elements.password.value;
  const path = loginMode === "login" ? "/api/auth/login" : "/api/auth/register";
  const submit = document.querySelector("#auth-submit");
  submit.disabled = true;
  setMessage("auth-message", "");
  try {
    const result = await api(path, { method: "POST", body: JSON.stringify({ name, password }) });
    sessionToken = result.token;
    localStorage.setItem(API_TOKEN_KEY, sessionToken);
    user = result.user;
    activeServerId = result.server?.id || result.user.active_server_id;
    await loadLobby();
    showScreen("lobby-screen");
  } catch (error) {
    setMessage("auth-message", apiError(error), "error");
  } finally {
    submit.disabled = false;
  }
}

function createMapStyle() {
  return {
    version: 8,
    sources: {
      openmaptiles: {
        type: "vector",
        tiles: ["https://tiles.openfreemap.org/planet/{z}/{x}/{y}.pbf"],
        minzoom: 0,
        maxzoom: 14,
        attribution: "© OpenStreetMap contributors · OpenFreeMap"
      },
      esriImagery: {
        type: "raster",
        tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
        tileSize: 256,
        minzoom: 0,
        maxzoom: 19,
        attribution: "Tiles © Esri, Maxar, Earthstar Geographics, and the GIS User Community"
      },
      provinces: { type: "geojson", data: { type: "FeatureCollection", features: [] } },
      divisions: { type: "geojson", data: { type: "FeatureCollection", features: [] } }
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": "#171b1b" } },
      { id: "satellite-detail", type: "raster", source: "esriImagery", paint: { "raster-saturation": -0.8, "raster-contrast": 0.2, "raster-brightness-min": 0.02, "raster-brightness-max": 0.55, "raster-opacity": ["interpolate", ["linear"], ["zoom"], 2, 0.28, 6, 0.38, 10, 0.5, 15, 0.64, 19, 0.72] } },
      { id: "landcover", type: "fill", source: "openmaptiles", "source-layer": "landcover", paint: { "fill-color": "#27302b", "fill-opacity": 0.45 } },
      { id: "landuse", type: "fill", source: "openmaptiles", "source-layer": "landuse", paint: { "fill-color": "#29302a", "fill-opacity": 0.4 } },
      { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": "#17232a", "fill-opacity": 0.62 } },
      { id: "waterway", type: "line", source: "openmaptiles", "source-layer": "waterway", paint: { "line-color": "#283c44", "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.5, 14, 1.4] } },
      { id: "road-lines", type: "line", source: "openmaptiles", "source-layer": "transportation", minzoom: 9, paint: { "line-color": "#50564d", "line-opacity": 0.45, "line-width": ["interpolate", ["linear"], ["zoom"], 9, 0.3, 14, 1.2] } },
      { id: "buildings", type: "fill", source: "openmaptiles", "source-layer": "building", minzoom: 13, paint: { "fill-color": "#343830", "fill-opacity": 0.55 } },
      { id: "provinces-free-fill", type: "fill", source: "provinces", filter: ["==", ["get", "nationId"], null], paint: { "fill-color": "#a6c36f", "fill-opacity": 0.58 } },
      { id: "provinces-occupied-fill", type: "fill", source: "provinces", filter: ["!=", ["get", "nationId"], null], paint: { "fill-color": "#83aabe", "fill-opacity": 0.58 } },
      { id: "provinces-outline", type: "line", source: "provinces", paint: { "line-color": ["case", ["==", ["get", "nationId"], null], "#bfdc8a", "#a9c5d3"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 0.7, 14, 2] } },
      { id: "division-dots", type: "circle", source: "divisions", paint: { "circle-radius": ["interpolate", ["linear"], ["zoom"], 2, 3, 14, 7], "circle-color": "#e6ce82", "circle-stroke-color": "#201f1b", "circle-stroke-width": 1.5 } },
      { id: "division-labels", type: "symbol", source: "divisions", layout: { "text-field": ["concat", ["get", "name"], " · ", ["get", "hp"], "/", ["get", "maxHp"]], "text-size": 10, "text-font": ["Noto Sans Regular"], "text-offset": [0, 1.25], "text-anchor": "top", "text-allow-overlap": false }, paint: { "text-color": "#e8e6df", "text-halo-color": "#161512", "text-halo-width": 1.5 } }
    ]
  };
}

function initMap() {
  if (mapReady || !window.maplibregl) return;
  map = new maplibregl.Map({
    container: "world-map",
    style: createMapStyle(),
    center: [0, 20],
    zoom: 2,
    minZoom: 1,
    maxZoom: 19,
    attributionControl: true,
    canvasContextAttributes: { antialias: true }
  });
  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
  map.on("load", () => {
    mapReady = true;
    for (const layer of ["provinces-free-fill", "provinces-occupied-fill"]) {
      map.on("click", layer, onProvinceClick);
      map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
    }
    refreshMapData();
  });
  map.on("error", (event) => {
    if (event?.error) console.warn("Map service error", event.error);
  });
  map.on("moveend", () => {
    clearTimeout(mapRefreshTimer);
    mapRefreshTimer = setTimeout(refreshMapData, 180);
  });
}

async function loadProvinceFlags(nations) {
  for (const item of nations) {
    if ((!item.flag_svg && !item.flag_url) || !mapReady) continue;
    const pattern = `nation-flag-${item.id}`;
    try {
      if (map.hasImage(pattern)) map.removeImage(pattern);
      let bitmap;
      if (item.flag_svg) {
        bitmap = await createImageBitmap(new Blob([item.flag_svg], { type: "image/svg+xml" }));
      } else {
        const loaded = await map.loadImage(item.flag_url);
        bitmap = loaded.data || loaded;
      }
      map.addImage(pattern, bitmap, { pixelRatio: 2 });
      const layerId = `province-flag-${item.id}`;
      if (!map.getLayer(layerId)) {
        map.addLayer({
          id: layerId,
          type: "fill",
          source: "provinces",
          filter: ["==", ["get", "nationId"], Number(item.id)],
          paint: { "fill-pattern": pattern, "fill-opacity": 0.75 }
        }, "provinces-outline");
      } else map.setPaintProperty(layerId, "fill-pattern", pattern);
    } catch (error) {
      console.warn("Could not render a nation flag pattern.", error);
    }
  }
}

async function refreshMapData() {
  if (!mapReady || !sessionToken) return;
  try {
    const [provinceResult, nationResult, divisionResult] = await Promise.all([
      api(`/api/provinces?bbox=${map.getBounds().toArray().flat().join(",")}`),
      api("/api/nations"),
      api("/api/divisions")
    ]);
    const nations = nationResult.nations || [];
    nationDirectory = nations;
    renderNationDirectory();
    await loadProvinceFlags(nations);
    provinceFeatures = (provinceResult.features || []).map((feature) => {
      const measuredKm2 = Number(feature.properties.areaKm2);
      return {
        ...feature,
        id: feature.properties.id,
        properties: {
          ...feature.properties,
          measuredAreaKm2: measuredKm2,
          flagPattern: feature.properties.nationId ? `nation-flag-${feature.properties.nationId}` : ""
        }
      };
    });
    map.getSource("provinces").setData({ type: "FeatureCollection", features: provinceFeatures });
    const divisionFeatures = (divisionResult.divisions || []).map((division) => {
      const vertices = division.geometry ? collectCoordinates(division.geometry) : [];
      const center = vertices.reduce((result, point) => [result[0] + point[0] / vertices.length, result[1] + point[1] / vertices.length], [0, 0]);
      return {
        type: "Feature",
        id: division.id,
        geometry: { type: "Point", coordinates: center },
        properties: { ...division, geometry: undefined }
      };
    }).filter((feature) => Number.isFinite(feature.geometry.coordinates[0]) && Number.isFinite(feature.geometry.coordinates[1]));
    map.getSource("divisions").setData({ type: "FeatureCollection", features: divisionFeatures });
    renderDivisionList(divisionResult.divisions || []);
    if (provinceFeatures.length === 0) setMessage("map-message", t("noProvinceData"));
    else setMessage("map-message", "");
  } catch (error) {
    setMessage("map-message", apiError(error) || t("provinceLoadError"), "error");
  }
}

function collectCoordinates(geometry, output = []) {
  const visit = (value) => {
    if (!Array.isArray(value)) return;
    if (value.length >= 2 && Number.isFinite(value[0]) && Number.isFinite(value[1])) output.push(value);
    else value.forEach(visit);
  };
  visit(geometry.coordinates);
  return output;
}

function renderDivisionList(divisions) {
  const container = document.querySelector("#division-list");
  container.replaceChildren();
  divisions.forEach((division) => {
    const row = document.createElement("article");
    row.className = "division-row";
    const title = document.createElement("strong");
    title.textContent = `${division.name} · ${division.nationName}`;
    const stats = document.createElement("span");
    stats.textContent = `HP ${division.hp}/${division.maxHp} · ATK ${division.attack} · DEF ${division.defense}`;
    const track = document.createElement("div");
    track.className = "division-hp";
    const fill = document.createElement("span");
    fill.style.width = `${division.hpPercent}%`;
    track.append(fill);
    row.append(title, stats, track);
    container.append(row);
  });
}

function onProvinceClick(event) {
  const feature = event.features?.[0];
  if (!feature) return;
  selectProvinceFeature(feature);
}

function selectProvinceFeature(feature) {
  const properties = feature.properties || {};
  selectedProvince = {
    id: Number(properties.id),
    code: properties.code,
    name: properties.name,
    areaKm2: Number(properties.measuredAreaKm2 || properties.areaKm2),
    nationId: properties.nationId ? Number(properties.nationId) : null
  };
  document.querySelector("#selected-province").textContent = selectedProvince.name;
  document.querySelector("#selected-province-area").textContent = `${selectedProvince.areaKm2.toLocaleString(language)} ${t("selectedArea")}`;
  document.querySelector("#claim-province").disabled = Boolean(selectedProvince.nationId) || !nation;
  if (selectedProvince.nationId) setMessage("map-message", t("provinceOccupied"));
  else if (!nation) setMessage("map-message", t("createNationFirst"));
  else setMessage("map-message", t("provinceFree"), "success");
}

function renderProvinceSearchResults(features) {
  const container = document.querySelector("#province-search-results");
  container.replaceChildren();
  if (!features.length) {
    container.textContent = t("noSearchResults");
    return;
  }
  features.forEach((feature) => {
    const properties = feature.properties;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "search-result";
    button.textContent = `${properties.name} · ${Number(properties.areaKm2).toLocaleString(language, { maximumFractionDigits: 1 })} km²${properties.nationId ? ` · ${t("provinceOccupiedByNation")}` : ""}`;
    button.addEventListener("click", () => {
      selectProvinceFeature(feature);
      const coordinates = collectCoordinates(feature.geometry);
      if (coordinates.length) {
        const bounds = coordinates.reduce((result, [lng, lat]) => [
          [Math.min(result[0][0], lng), Math.min(result[0][1], lat)],
          [Math.max(result[1][0], lng), Math.max(result[1][1], lat)]
        ], [[Infinity, Infinity], [-Infinity, -Infinity]]);
        map?.fitBounds(bounds, { padding: 48, maxZoom: 13, duration: 700 });
      }
    });
    container.append(button);
  });
}

async function searchProvinces(event) {
  event.preventDefault();
  const query = event.currentTarget.elements.query.value.trim();
  const container = document.querySelector("#province-search-results");
  container.textContent = t("loading");
  try {
    const result = await api(`/api/provinces/search?q=${encodeURIComponent(query)}`);
    renderProvinceSearchResults(result.features || []);
  } catch (error) {
    container.textContent = apiError(error);
  }
}

function renderNationDirectory() {
  const container = document.querySelector("#nation-directory-list");
  if (!container) return;
  const query = document.querySelector("#nation-search").value.trim().toLocaleLowerCase(language);
  const matches = nationDirectory.filter((item) => item.name.toLocaleLowerCase(language).includes(query));
  container.replaceChildren();
  if (!matches.length) {
    container.textContent = t("noSearchResults");
    return;
  }
  matches.slice(0, 50).forEach((item) => {
    const row = document.createElement("article");
    row.className = "nation-result";
    const details = document.createElement("div");
    details.className = "nation-result-info";
    const title = document.createElement("strong");
    title.textContent = item.name;
    const meta = document.createElement("span");
    meta.textContent = `${item.citizens} ${t("citizens")} · ${Number(item.territory_area_km2).toLocaleString(language, { maximumFractionDigits: 1 })} km²`;
    details.append(title, meta);
    const action = document.createElement("button");
    action.type = "button";
    action.className = "quiet-button";
    const membershipStatus = item.membership_status;
    action.textContent = membershipStatus === "active" ? t("alreadyCitizen")
      : membershipStatus === "pending" ? t("citizenPending") : t("requestCitizenship");
    action.disabled = membershipStatus === "active" || membershipStatus === "pending";
    action.addEventListener("click", async () => {
      action.disabled = true;
      try {
        await api(`/api/nations/${Number(item.id)}/citizenship`, { method: "POST", body: "{}" });
        item.membership_status = "pending";
        renderNationDirectory();
      } catch (error) {
        action.disabled = false;
        setMessage("map-message", apiError(error), "error");
      }
    });
    row.append(details, action);
    container.append(row);
  });
}

async function loadNationDirectory() {
  try {
    const result = await api("/api/nations");
    nationDirectory = result.nations || [];
    renderNationDirectory();
  } catch (error) {
    setMessage("map-message", apiError(error), "error");
  }
}

async function loadGame() {
  initMap();
  try {
    const data = await api("/api/bootstrap");
    user = data.user;
    nation = data.nation;
    activeServerId = user.active_server_id;
    document.querySelector("#active-nation").textContent = nation?.name || t("noNation");
    document.querySelector("#treasury-value").textContent = formatMoney(nation?.treasury || 0);
    document.querySelector("#nation-area").textContent = Number(nation?.territory_area_km2 || 0).toLocaleString(language, { maximumFractionDigits: 2 });
    document.querySelector("#province-count").textContent = String(nation?.province_count || 0);
    document.querySelector("#research-points").textContent = String(nation?.research_points || 0);
    document.querySelector("#found-nation").classList.toggle("is-hidden", Boolean(nation));
    applyGovernmentSelection(nation?.government || "absolute");
    await Promise.all([loadTechnologies(), loadWars(), loadGovernmentTools(), loadNationDirectory()]);
    if (mapReady) await refreshMapData();
    clearInterval(provincePollTimer);
    provincePollTimer = setInterval(refreshMapData, 30000);
  } catch (error) {
    setMessage("map-message", apiError(error), "error");
    if (error.message === "session_expired") showScreen("auth-screen");
  }
}

function formatMoney(value) {
  return new Intl.NumberFormat(language, { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(Number(value) || 0);
}

function applyGovernmentSelection(government) {
  const select = document.querySelector("#government-type");
  [...select.options].forEach((option, index) => {
    option.value = GOVERNMENT_KEYS[index];
    option.textContent = t(`government_${GOVERNMENT_KEYS[index]}`);
  });
  select.value = government;
}

async function handleAction(event, endpoint, messageId, onSuccess) {
  event.preventDefault();
  const form = event.currentTarget;
  const body = Object.fromEntries(new FormData(form).entries());
  for (const key of Object.keys(body)) {
    if (body[key] === "") delete body[key];
    else if (/Id$/.test(key)) body[key] = Number(body[key]);
  }
  try {
    const result = await api(endpoint, { method: "POST", body: JSON.stringify(body) });
    setMessage(messageId, result.message || t("claimSuccess"), "success");
    if (onSuccess) await onSuccess(result);
  } catch (error) {
    setMessage(messageId, apiError(error), "error");
  }
}

async function foundNation() {
  const name = window.prompt(t("nationNamePrompt"));
  if (name === null || !name.trim()) return;
  try {
    await api("/api/nations", { method: "POST", body: JSON.stringify({ name: name.trim() }) });
    await loadGame();
  } catch (error) {
    setMessage("map-message", apiError(error), "error");
  }
}

async function claimSelectedProvince() {
  if (!selectedProvince) return;
  if (!nation) {
    setMessage("map-message", t("createNationFirst"), "error");
    return;
  }
  const button = document.querySelector("#claim-province");
  button.disabled = true;
  try {
    await api(`/api/provinces/${selectedProvince.id}/claim`, {
      method: "POST",
      body: JSON.stringify({ nationId: nation.id })
    });
    setMessage("map-message", t("claimSuccess"), "success");
    selectedProvince = null;
    document.querySelector("#selected-province").textContent = t("none");
    document.querySelector("#selected-province-area").textContent = "";
    await loadGame();
  } catch (error) {
    setMessage("map-message", apiError(error), "error");
  } finally {
    button.disabled = !selectedProvince || Boolean(selectedProvince?.nationId) || !nation;
  }
}

async function saveFlag() {
  if (!nation) {
    setMessage("map-message", t("createNationFirst"), "error");
    return;
  }
  const value = document.querySelector("#flag-url").value.trim();
  if (!preparedFlagData && !value) {
    setMessage("map-message", apiError(new Error("flag_required")), "error");
    return;
  }
  try {
    const body = preparedFlagData
      ? { imageData: preparedFlagData }
      : value.startsWith("<svg") ? { svg: value } : { url: value };
    await api(`/api/nations/${nation.id}/flag`, {
      method: "POST",
      body: JSON.stringify(body)
    });
    setMessage("map-message", t("flagSaved"), "success");
    preparedFlagData = "";
    flagImageBitmap?.close?.();
    flagImageBitmap = null;
    document.querySelector("#flag-file").value = "";
    await refreshMapData();
  } catch (error) {
    setMessage("map-message", apiError(error), "error");
  }
}

async function renderFlagCanvas() {
  if (!flagImageBitmap) return;
  const widthInput = document.querySelector("#flag-width");
  const heightInput = document.querySelector("#flag-height");
  const width = Math.min(512, Math.max(64, Number(widthInput.value) || 256));
  const height = Math.min(512, Math.max(64, Number(heightInput.value) || 160));
  widthInput.value = String(width);
  heightInput.value = String(height);
  const canvas = document.querySelector("#flag-canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  const fit = document.querySelector("#flag-fit").value;
  const scale = fit === "cover"
    ? Math.max(width / flagImageBitmap.width, height / flagImageBitmap.height)
    : Math.min(width / flagImageBitmap.width, height / flagImageBitmap.height);
  const drawWidth = flagImageBitmap.width * scale;
  const drawHeight = flagImageBitmap.height * scale;
  context.drawImage(flagImageBitmap, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  canvas.classList.remove("is-hidden");
  preparedFlagData = await new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error("invalid_flag_image"));
        return;
      }
      if (blob.size > 1000000) {
        reject(new Error("flag_image_too_large"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("invalid_flag_image"));
      reader.readAsDataURL(blob);
    }, "image/webp", 0.88);
  });
}

async function importFlagFile(event) {
  const file = event.currentTarget.files?.[0];
  if (!file) return;
  if (file.size > 8000000) {
    setMessage("map-message", t("auth_flag_image_too_large"), "error");
    event.currentTarget.value = "";
    return;
  }
  try {
    const image = await createImageBitmap(file);
    if (image.width > 12000 || image.height > 12000 || image.width * image.height > 40000000) {
      image.close();
      throw new Error("flag_image_too_large");
    }
    flagImageBitmap?.close?.();
    flagImageBitmap = image;
    await renderFlagCanvas();
    document.querySelector("#flag-url").value = "";
    setMessage("map-message", t("flagFit"), "success");
  } catch (error) {
    setMessage("map-message", apiError(error), "error");
  }
}

async function loadTechnologies() {
  const container = document.querySelector("#technology-list");
  container.replaceChildren();
  if (!nation) {
    container.textContent = t("noNationYet");
    return;
  }
  try {
    const result = await api("/api/technologies");
    result.technologies.forEach((technology) => {
      const card = document.createElement("article");
      card.className = "technology-card";
      const title = document.createElement("h2");
      title.textContent = I18N[language].technologyNames?.[technology.code] || technology.name;
      const description = document.createElement("p");
      const descriptionText = I18N[language].technologyDescriptions?.[technology.code] || technology.description;
      description.textContent = `${descriptionText} · ${formatMoney(technology.cost)} · ${technology.research_cost} ${t("science")}`;
      const action = document.createElement("button");
      action.type = "button";
      action.textContent = technology.researched ? t("researched") : t("researching");
      action.disabled = Boolean(technology.researched) || !technology.available;
      action.addEventListener("click", async () => {
        try {
          await api(`/api/technologies/${encodeURIComponent(technology.code)}/research`, { method: "POST", body: "{}" });
          setMessage("technology-message", `${technology.name}: ${t("researched")}`, "success");
          await loadTechnologies();
          await loadGame();
        } catch (error) {
          setMessage("technology-message", apiError(error), "error");
        }
      });
      card.append(title, description, action);
      container.append(card);
    });
  } catch (error) {
    setMessage("technology-message", apiError(error), "error");
  }
}

async function loadGovernmentTools() {
  const pending = document.querySelector("#pending-memberships");
  const electionList = document.querySelector("#election-list");
  const resolutionList = document.querySelector("#resolution-list");
  pending.replaceChildren();
  electionList.replaceChildren();
  resolutionList.replaceChildren();
  if (!nation) return;

  try {
    const [applicationsResult, electionsResult, resolutionsResult] = await Promise.allSettled([
      api(`/api/nations/${nation.id}/pending-memberships`),
      api(`/api/nations/${nation.id}/elections`),
      api(`/api/nations/${nation.id}/resolutions`)
    ]);
    const applications = applicationsResult.status === "fulfilled" ? applicationsResult.value : { memberships: [] };
    const elections = electionsResult.status === "fulfilled" ? electionsResult.value : { elections: [] };
    const resolutions = resolutionsResult.status === "fulfilled" ? resolutionsResult.value : { resolutions: [] };
    if (applications.memberships?.length) {
      const heading = document.createElement("h2");
      heading.textContent = t("pendingApplications");
      pending.append(heading);
      applications.memberships.forEach((application) => {
        const row = document.createElement("article");
        row.className = "technology-card";
        const name = document.createElement("h2");
        name.textContent = `${application.name} (#${application.userId})`;
        const accept = document.createElement("button");
        accept.type = "button";
        accept.textContent = t("acceptCitizenship");
        accept.addEventListener("click", async () => {
          try {
            await api(`/api/nations/${nation.id}/memberships`, {
              method: "POST",
              body: JSON.stringify({ userId: application.userId, accept: true })
            });
            await loadGovernmentTools();
          } catch (error) {
            setMessage("nation-message", apiError(error), "error");
          }
        });
        row.append(name, accept);
        pending.append(row);
      });
    } else if (applicationsResult.status === "fulfilled") {
      const message = document.createElement("p");
      message.textContent = t("noPendingApplications");
      pending.append(message);
    }

    elections.elections?.forEach((election) => {
      const card = document.createElement("article");
      card.className = "technology-card";
      const heading = document.createElement("h2");
      heading.textContent = `${t("elections")} #${election.id} · ${election.office}`;
      const detail = document.createElement("p");
      detail.textContent = `${election.candidates} ${t("candidates")}`;
      card.append(heading, detail);
      electionList.append(card);
    });

    resolutions.resolutions?.forEach((resolution) => {
      const card = document.createElement("article");
      card.className = "technology-card";
      const heading = document.createElement("h2");
      heading.textContent = `${t("directResolution")} #${resolution.id} · ${resolution.type}`;
      const detail = document.createElement("p");
      detail.textContent = `${resolution.yes_votes || 0} / ${resolution.total_votes || 0} ${t("approveResolution")}`;
      card.append(heading, detail);
      for (const [approve, key] of [[true, "approveResolution"], [false, "rejectResolution"]]) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = t(key);
        button.addEventListener("click", async () => {
          try {
            await api(`/api/resolutions/${resolution.id}/votes`, {
              method: "POST",
              body: JSON.stringify({ approve })
            });
            await loadGovernmentTools();
            await loadGame();
          } catch (error) {
            setMessage("nation-message", apiError(error), "error");
          }
        });
        card.append(button);
      }
      resolutionList.append(card);
    });
    const failed = [applicationsResult, electionsResult, resolutionsResult]
      .find((result) => result.status === "rejected" && result.reason?.message !== "permission_denied");
    if (failed) setMessage("nation-message", apiError(failed.reason), "error");
  } catch (error) {
    setMessage("nation-message", apiError(error), "error");
  }
}

async function loadWars() {
  const container = document.querySelector("#war-list");
  container.replaceChildren();
  try {
    const result = await api("/api/wars");
    result.wars.forEach((war) => {
      const card = document.createElement("article");
      card.className = "war-card";
      const title = document.createElement("h2");
      title.textContent = `#${war.id}: ${war.attacker_name} vs. ${war.defender_name}`;
      const status = document.createElement("p");
      status.textContent = `${war.status} · ${t("casusBelli")}: ${war.casus_belli}`;
      card.append(title, status);
      container.append(card);
    });
  } catch (error) {
    setMessage("war-message", apiError(error), "error");
  }
}

async function logout() {
  if (!window.confirm(t("confirmLogout"))) return;
  try {
    await api("/api/auth/logout", { method: "POST", body: "{}" });
  } catch (error) {
    console.warn("Server-side logout was unavailable.", error);
  }
  localStorage.removeItem(API_TOKEN_KEY);
  sessionToken = "";
  user = null;
  nation = null;
  activeServerId = null;
  clearInterval(provincePollTimer);
  clearTimeout(mapRefreshTimer);
  showScreen("auth-screen");
}

document.querySelector("#language-select").addEventListener("change", (event) => {
  language = I18N[event.target.value] ? event.target.value : "pt";
  localStorage.setItem(LANGUAGE_KEY, language);
  applyLanguage();
  if (user) loadLobby();
  if (!document.querySelector("#game-screen").classList.contains("is-hidden")) loadGame();
});
document.querySelector("#login-tab").addEventListener("click", () => setAuthMode("login"));
document.querySelector("#register-tab").addEventListener("click", () => setAuthMode("register"));
document.querySelector("#auth-form").addEventListener("submit", handleAuth);
document.querySelector("#refresh-servers").addEventListener("click", loadLobby);
document.querySelector("#logout-lobby").addEventListener("click", logout);
document.querySelector("#logout-game").addEventListener("click", logout);
document.querySelector("#create-server-form").addEventListener("submit", createWorld);
document.querySelector("#join-private-form").addEventListener("submit", joinByInvite);
document.querySelector("#found-nation").addEventListener("click", foundNation);
document.querySelector("#claim-province").addEventListener("click", claimSelectedProvince);
document.querySelector("#province-search-form").addEventListener("submit", searchProvinces);
document.querySelector("#nation-search").addEventListener("input", renderNationDirectory);
document.querySelector("#save-flag").addEventListener("click", saveFlag);
document.querySelector("#flag-file").addEventListener("change", importFlagFile);
document.querySelector("#flag-url").addEventListener("input", () => {
  preparedFlagData = "";
  flagImageBitmap?.close?.();
  flagImageBitmap = null;
});
document.querySelector("#flag-fit").addEventListener("change", () => renderFlagCanvas().catch((error) => setMessage("map-message", apiError(error), "error")));
document.querySelector("#flag-width").addEventListener("change", () => renderFlagCanvas().catch((error) => setMessage("map-message", apiError(error), "error")));
document.querySelector("#flag-height").addEventListener("change", () => renderFlagCanvas().catch((error) => setMessage("map-message", apiError(error), "error")));
document.querySelector("#generate-flag").addEventListener("click", () => {
  const primary = document.querySelector("#flag-color-one").value;
  const secondary = document.querySelector("#flag-color-two").value;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="40" viewBox="0 0 64 40"><rect width="64" height="40" fill="${primary}"/><path d="M0 26h64v14H0z" fill="${secondary}"/><circle cx="32" cy="16" r="7" fill="#e7e5df"/></svg>`;
  const input = document.querySelector("#flag-url");
  preparedFlagData = "";
  flagImageBitmap?.close?.();
  flagImageBitmap = null;
  document.querySelector("#flag-file").value = "";
  document.querySelector("#flag-canvas").classList.add("is-hidden");
  input.value = svg;
  const preview = document.querySelector("#flag-preview");
  if (preview.dataset.objectUrl) URL.revokeObjectURL(preview.dataset.objectUrl);
  const objectUrl = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  preview.src = objectUrl;
  preview.dataset.objectUrl = objectUrl;
  preview.classList.remove("is-hidden");
});
document.querySelector("#claim-daily").addEventListener("click", async () => {
  try {
    const result = await api("/api/daily-claim", { method: "POST", body: "{}" });
    setMessage("economy-message", `+${formatMoney(result.amount)}`, "success");
    await loadGame();
  } catch (error) {
    setMessage("economy-message", apiError(error), "error");
  }
});
document.querySelector("#government-form").addEventListener("submit", (event) =>
  handleAction(event, `/api/nations/${nation?.id}/government`, "nation-message", loadGame));
document.querySelector("#citizenship-form").addEventListener("submit", (event) =>
  handleAction(event, `/api/nations/${event.currentTarget.elements.nationId.value}/citizenship`, "nation-message"));
document.querySelector("#election-form").addEventListener("submit", async (event) => {
  const candidateId = event.currentTarget.elements.candidateId.value;
  if (!candidateId) {
    event.currentTarget.elements.office.value = nation?.government === "presidential" ? "president" : "prime_minister";
    await handleAction(event, `/api/nations/${nation?.id}/elections`, "nation-message", loadGame);
    return;
  }
  event.preventDefault();
  try {
    const { elections } = await api(`/api/nations/${nation.id}/elections`, { method: "GET" });
    if (!elections?.length) throw new Error("election_not_open");
    await api(`/api/elections/${elections[0].id}/votes`, { method: "POST", body: JSON.stringify({ candidateId: Number(candidateId) }) });
    setMessage("nation-message", t("vote"), "success");
  } catch (error) {
    setMessage("nation-message", apiError(error), "error");
  }
});
document.querySelector("#close-election").addEventListener("click", async () => {
  const electionId = Number(document.querySelector("#election-form").elements.electionId.value);
  if (!electionId) {
    setMessage("nation-message", t("missingId"), "error");
    return;
  }
  try {
    await api(`/api/elections/${electionId}/close`, { method: "POST", body: "{}" });
    setMessage("nation-message", t("closeElection"), "success");
    await loadGame();
  } catch (error) {
    setMessage("nation-message", apiError(error), "error");
  }
});
document.querySelector("#noConfidence-form").addEventListener("submit", (event) =>
  handleAction(event, `/api/nations/${nation?.id}/no-confidence`, "nation-message"));
document.querySelector("#coup-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const factionId = form.elements.factionId.value;
  try {
    if (factionId) await api(`/api/factions/${Number(factionId)}/support`, { method: "POST", body: "{}" });
    else await api(`/api/nations/${nation.id}/factions`, { method: "POST", body: JSON.stringify({ manifesto: form.elements.manifesto.value }) });
    setMessage("nation-message", t("coupAction"), "success");
  } catch (error) {
    setMessage("nation-message", apiError(error), "error");
  }
});
document.querySelector("#coup-trigger").addEventListener("click", async () => {
const factionId = document.querySelector("#coup-form").elements.factionId.value;
if (!factionId) {
  setMessage("nation-message", t("auth_default"), "error");
  return;
}
try {
  await api(`/api/factions/${Number(factionId)}/coup`, { method: "POST", body: "{}" });
  setMessage("nation-message", t("triggerCoup"), "success");
  await loadGame();
} catch (error) {
  setMessage("nation-message", apiError(error), "error");
}
});
document.querySelector("#building-form").addEventListener("submit", (event) =>
  handleAction(event, "/api/buildings", "economy-message", loadGame));
document.querySelector("#division-form").addEventListener("submit", (event) =>
  handleAction(event, "/api/divisions", "economy-message", loadGame));
document.querySelector("#resolution-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const type = form.elements.type.value;
  const payload = {};
  for (const key of ["amount", "provinceId", "kind", "targetNationId", "reason"]) {
    const value = form.elements[key].value;
    if (value) payload[key] = /Id$/.test(key) || key === "amount" ? Number(value) : value;
  }
  try {
    await api(`/api/nations/${nation?.id}/resolutions`, {
      method: "POST",
      body: JSON.stringify({ type, payload })
    });
    setMessage("nation-message", t("proposeResolution"), "success");
    await loadGovernmentTools();
  } catch (error) {
    setMessage("nation-message", apiError(error), "error");
  }
});
document.querySelector("#war-form").addEventListener("submit", (event) =>
  handleAction(event, "/api/war/casus-belli", "war-message", loadWars));
document.querySelector("#war-move-form").addEventListener("submit", async (event) => {
  const warId = event.currentTarget.elements.warId.value;
  await handleAction(event, `/api/wars/${Number(warId)}/turn`, "war-message", loadWars);
});
document.querySelectorAll(".nav-tab").forEach((tab) => tab.addEventListener("click", () => {
  document.querySelectorAll(".nav-tab").forEach((item) => item.classList.toggle("is-active", item === tab));
  document.querySelectorAll(".game-panel").forEach((panel) => panel.classList.toggle("is-hidden", panel.id !== tab.dataset.panel));
  if (tab.dataset.panel === "map-panel") {
    requestAnimationFrame(() => map?.resize());
    refreshMapData();
  }
}));

function setAuthMode(nextMode) {
  loginMode = nextMode;
  document.querySelector("#login-tab").classList.toggle("is-active", nextMode === "login");
  document.querySelector("#register-tab").classList.toggle("is-active", nextMode === "register");
  document.querySelector("#login-tab").setAttribute("aria-selected", String(nextMode === "login"));
  document.querySelector("#register-tab").setAttribute("aria-selected", String(nextMode === "register"));
  applyLanguage();
  setMessage("auth-message", "");
}

function initialize() {
  applyLanguage();
  const connectionStatus = document.querySelector("#connection-status");
  connectionStatus.textContent = t("offline");
  if (!apiConfigured()) {
    showScreen("auth-screen");
    setMessage("auth-message", t("serverSetup"), "error");
    return;
  }
  api("/api/health").then(() => {
    connectionStatus.textContent = t("online");
    connectionStatus.dataset.online = "true";
  }).catch(() => {
    connectionStatus.textContent = t("offline");
    connectionStatus.dataset.online = "false";
    if (!sessionToken) setMessage("auth-message", t("serverUnavailable"), "error");
  });
  if (sessionToken) {
    api("/api/bootstrap").then(async (result) => {
      user = result.user;
      await loadLobby();
      showScreen("lobby-screen");
    }).catch((error) => {
      showScreen("auth-screen");
      if (error.message === "session_expired" || error.message === "authentication_required") {
        localStorage.removeItem(API_TOKEN_KEY);
        sessionToken = "";
        setMessage("auth-message", t("sessionExpired"), "error");
      } else if (error.message === "network_unavailable") {
        setMessage("auth-message", t("serverUnavailable"), "error");
      } else setMessage("auth-message", apiError(error), "error");
    });
  } else {
    showScreen("auth-screen");
  }
}

initialize();
