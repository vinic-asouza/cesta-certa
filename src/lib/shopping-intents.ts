export type ShoppingIntentCategory =
  | "Hortifruti"
  | "Açougue e peixaria"
  | "Frios"
  | "Laticínios e ovos"
  | "Mercearia"
  | "Padaria"
  | "Congelados"
  | "Bebidas"
  | "Limpeza"
  | "Higiene"
  | "Pet";

export type ShoppingIntentVariant = "open" | "sized" | "brand";

export interface ShoppingIntent {
  id: string;
  label: string;
  aliases: readonly string[];
  keywords: readonly string[];
  category: ShoppingIntentCategory;
  popular?: boolean;
  variant: ShoppingIntentVariant;
  familyId: string;
  brand?: string;
}

export interface ShoppingIntentSuggestion {
  intent: ShoppingIntent;
  score: number;
}

const MAX_SUGGESTIONS = 14;

const QUERY_STOPWORDS = new Set([
  "de",
  "da",
  "do",
  "das",
  "dos",
  "com",
  "para",
  "por",
  "em",
  "e",
  "a",
  "o",
  "as",
  "os",
]);

const POPULAR_INTENT_IDS = [
  "leite-integral-1l",
  "arroz-5kg",
  "feijao-carioca",
  "ovos-12",
  "banana-nanica",
  "acucar-1kg",
  "cafe-500g",
  "oleo-soja-900ml",
  "peito-frango-1kg",
  "papel-higienico-12",
] as const;

const SIZE_SUFFIX =
  /\s+\d+(?:[.,]\d+)?\s*(?:kg|g|l|ml)$|\s+\d+\s+(?:unidades|rolos)$/i;

const CATALOG_SOURCE: readonly ShoppingIntent[] = [
  // Hortifruti — frutas
  item("banana-nanica", "Banana Nanica", "Hortifruti", {
    popular: true,
    aliases: ["banana nanica 1kg", "banana caturra", "banana nanica kg"],
    keywords: ["banana"],
  }),
  item("banana-prata", "Banana Prata", "Hortifruti", {
    aliases: ["banana prata 1kg", "banana prata kg"],
    keywords: ["banana", "prata"],
  }),
  item("banana-terra", "Banana da Terra", "Hortifruti", {
    aliases: ["banana terra", "banana da terra kg"],
    keywords: ["banana", "terra"],
  }),
  item("banana-maca", "Banana Maçã", "Hortifruti", {
    aliases: ["banana maca", "banana maçã"],
    keywords: ["banana", "maca"],
  }),
  item("maca", "Maçã", "Hortifruti", {
    aliases: ["maca", "maca 1kg", "maçã 1kg"],
    keywords: ["maca", "fruta"],
  }),
  item("maca-gala", "Maçã Gala", "Hortifruti", {
    aliases: ["maca gala", "maçã gala"],
    keywords: ["maca", "gala"],
  }),
  item("maca-fuji", "Maçã Fuji", "Hortifruti", {
    aliases: ["maca fuji", "maçã fuji"],
    keywords: ["maca", "fuji"],
  }),
  item("maca-argentina", "Maçã Argentina", "Hortifruti", {
    aliases: ["maca argentina", "maçã argentina"],
    keywords: ["maca", "argentina"],
  }),
  item("maca-verde", "Maçã Verde", "Hortifruti", {
    aliases: ["maca verde", "maçã verde"],
    keywords: ["maca", "verde"],
  }),
  item("laranja-pera", "Laranja Pera", "Hortifruti", {
    aliases: ["laranja", "laranja pera 1kg", "laranja pera kg"],
    keywords: ["laranja"],
  }),
  item("laranja-lima", "Laranja Lima", "Hortifruti", {
    aliases: ["laranja lima kg"],
    keywords: ["laranja", "lima"],
  }),
  item("laranja-bahia", "Laranja Bahia", "Hortifruti", {
    aliases: ["laranja bahia", "laranja bahia kg"],
    keywords: ["laranja", "bahia"],
  }),
  item("limao", "Limão Taiti", "Hortifruti", {
    aliases: ["limao", "limao taiti", "limão", "limao kg"],
    keywords: ["limao"],
  }),
  item("limao-siciliano", "Limão Siciliano", "Hortifruti", {
    aliases: ["limao siciliano", "limão siciliano"],
    keywords: ["limao", "siciliano"],
  }),
  item("mamao-formosa", "Mamão Formosa", "Hortifruti", {
    aliases: ["mamao", "mamao formosa", "mamão"],
    keywords: ["mamao"],
  }),
  item("mamao-papaia", "Mamão Papaia", "Hortifruti", {
    aliases: ["mamao papaia", "papaya"],
    keywords: ["mamao", "papaia"],
  }),
  item("manga", "Manga", "Hortifruti", {
    aliases: ["manga kg"],
    keywords: ["manga"],
  }),
  item("manga-tommy", "Manga Tommy", "Hortifruti", {
    aliases: ["manga tommy"],
    keywords: ["manga", "tommy"],
  }),
  item("manga-palmer", "Manga Palmer", "Hortifruti", {
    aliases: ["manga palmer"],
    keywords: ["manga", "palmer"],
  }),
  item("uva", "Uva", "Hortifruti", {
    aliases: ["uva kg"],
    keywords: ["uva"],
  }),
  item("uva-italia", "Uva Itália", "Hortifruti", {
    aliases: ["uva italia", "uva itália"],
    keywords: ["uva", "italia"],
  }),
  item("uva-niagara", "Uva Niágara", "Hortifruti", {
    aliases: ["uva niagara", "uva niágara"],
    keywords: ["uva", "niagara"],
  }),
  item("uva-thompson", "Uva Thompson", "Hortifruti", {
    aliases: ["uva thompson", "uva sem semente"],
    keywords: ["uva", "thompson"],
  }),
  item("uva-rubi", "Uva Rubi", "Hortifruti", {
    aliases: ["uva rubi"],
    keywords: ["uva", "rubi"],
  }),
  item("melancia", "Melancia", "Hortifruti", {
    aliases: ["melancia kg"],
    keywords: ["melancia"],
  }),
  item("melao", "Melão", "Hortifruti", {
    aliases: ["melao"],
    keywords: ["melao"],
  }),
  item("melao-amarelo", "Melão Amarelo", "Hortifruti", {
    aliases: ["melao amarelo"],
    keywords: ["melao", "amarelo"],
  }),
  item("melao-orange", "Melão Orange", "Hortifruti", {
    aliases: ["melao orange"],
    keywords: ["melao", "orange"],
  }),
  item("abacaxi", "Abacaxi", "Hortifruti", {
    aliases: ["abacaxi perola", "abacaxi unidade"],
    keywords: ["abacaxi"],
  }),
  item("morango", "Morango 250g", "Hortifruti", {
    aliases: ["morango", "bandeja de morango"],
    keywords: ["morango"],
  }),
  item("pera", "Pera", "Hortifruti", {
    aliases: ["pera kg"],
    keywords: ["pera"],
  }),
  item("pera-williams", "Pera Williams", "Hortifruti", {
    aliases: ["pera williams"],
    keywords: ["pera", "williams"],
  }),
  item("pera-portuguesa", "Pera Portuguesa", "Hortifruti", {
    aliases: ["pera portuguesa"],
    keywords: ["pera", "portuguesa"],
  }),
  item("abacate", "Abacate", "Hortifruti", {
    aliases: ["abacate kg"],
    keywords: ["abacate"],
  }),
  item("maracuja", "Maracujá", "Hortifruti", {
    aliases: ["maracuja", "maracuja kg"],
    keywords: ["maracuja"],
  }),
  item("mexerica", "Mexerica", "Hortifruti", {
    aliases: ["tangerina", "bergamota", "mexerica kg"],
    keywords: ["mexerica", "tangerina"],
  }),
  item("mexerica-ponkan", "Mexerica Ponkan", "Hortifruti", {
    aliases: ["ponkan", "mexerica ponkan", "tangerina ponkan"],
    keywords: ["mexerica", "ponkan", "tangerina"],
  }),
  item("kiwi", "Kiwi", "Hortifruti", {
    aliases: ["kiwi kg"],
    keywords: ["kiwi"],
  }),
  item("coco", "Coco", "Hortifruti", {
    aliases: ["coco seco", "coco unidade"],
    keywords: ["coco"],
  }),

  // Hortifruti — legumes e verduras
  item("tomate", "Tomate", "Hortifruti", {
    aliases: ["tomate 1kg", "tomate kg", "tomate salada"],
    keywords: ["tomate"],
  }),
  item("tomate-cereja", "Tomate Cereja 250g", "Hortifruti", {
    aliases: ["tomate cereja", "tomatinho"],
    keywords: ["tomate", "cereja"],
  }),
  item("tomate-italiano", "Tomate Italiano", "Hortifruti", {
    aliases: ["tomate italiano"],
    keywords: ["tomate", "italiano"],
  }),
  item("tomate-debora", "Tomate Débora", "Hortifruti", {
    aliases: ["tomate debora", "tomate débora"],
    keywords: ["tomate", "debora"],
  }),
  item("cebola", "Cebola", "Hortifruti", {
    aliases: ["cebola 1kg", "cebola kg"],
    keywords: ["cebola"],
  }),
  item("cebola-roxa", "Cebola Roxa", "Hortifruti", {
    aliases: ["cebola roxa kg"],
    keywords: ["cebola", "roxa"],
  }),
  item("cebola-branca", "Cebola Branca", "Hortifruti", {
    aliases: ["cebola branca"],
    keywords: ["cebola", "branca"],
  }),
  item("alho", "Alho", "Hortifruti", {
    aliases: ["alho 200g", "cabeca de alho", "alho kg"],
    keywords: ["alho"],
  }),
  item("batata", "Batata", "Hortifruti", {
    aliases: ["batata inglesa", "batata 1kg", "batata kg"],
    keywords: ["batata"],
  }),
  item("batata-asterix", "Batata Asterix", "Hortifruti", {
    aliases: ["batata asterix"],
    keywords: ["batata", "asterix"],
  }),
  item("batata-doce", "Batata Doce", "Hortifruti", {
    aliases: ["batata doce 1kg", "batata doce kg"],
    keywords: ["batata", "doce"],
  }),
  item("cenoura", "Cenoura", "Hortifruti", {
    aliases: ["cenoura 1kg", "cenoura kg"],
    keywords: ["cenoura"],
  }),
  item("beterraba", "Beterraba", "Hortifruti", {
    aliases: ["beterraba kg"],
    keywords: ["beterraba"],
  }),
  item("abobrinha", "Abobrinha", "Hortifruti", {
    aliases: ["abobrinha kg"],
    keywords: ["abobrinha"],
  }),
  item("abobora", "Abóbora", "Hortifruti", {
    aliases: ["abobora", "abobora cabotia", "jerimum"],
    keywords: ["abobora"],
  }),
  item("berinjela", "Berinjela", "Hortifruti", {
    aliases: ["berinjela kg"],
    keywords: ["berinjela"],
  }),
  item("pepino", "Pepino", "Hortifruti", {
    aliases: ["pepino kg", "pepino japones"],
    keywords: ["pepino"],
  }),
  item("pimentao", "Pimentão", "Hortifruti", {
    aliases: ["pimentao", "pimentao kg"],
    keywords: ["pimentao"],
  }),
  item("pimentao-verde", "Pimentão Verde", "Hortifruti", {
    aliases: ["pimentao verde"],
    keywords: ["pimentao", "verde"],
  }),
  item("pimentao-vermelho", "Pimentão Vermelho", "Hortifruti", {
    aliases: ["pimentao vermelho"],
    keywords: ["pimentao", "vermelho"],
  }),
  item("pimentao-amarelo", "Pimentão Amarelo", "Hortifruti", {
    aliases: ["pimentao amarelo"],
    keywords: ["pimentao", "amarelo"],
  }),
  item("chuchu", "Chuchu", "Hortifruti", {
    aliases: ["chuchu kg"],
    keywords: ["chuchu"],
  }),
  item("vagem", "Vagem", "Hortifruti", {
    aliases: ["vagem kg"],
    keywords: ["vagem"],
  }),
  item("brocolis", "Brócolis", "Hortifruti", {
    aliases: ["brocolis", "brocolis ninja"],
    keywords: ["brocolis"],
  }),
  item("couve-flor", "Couve-flor", "Hortifruti", {
    aliases: ["couve flor"],
    keywords: ["couve", "flor"],
  }),
  item("repolho", "Repolho", "Hortifruti", {
    aliases: ["repolho kg"],
    keywords: ["repolho"],
  }),
  item("repolho-verde", "Repolho Verde", "Hortifruti", {
    aliases: ["repolho verde"],
    keywords: ["repolho", "verde"],
  }),
  item("repolho-roxo", "Repolho Roxo", "Hortifruti", {
    aliases: ["repolho roxo"],
    keywords: ["repolho", "roxo"],
  }),
  item("alface", "Alface", "Hortifruti", {
    aliases: ["pe de alface"],
    keywords: ["alface"],
  }),
  item("alface-crespa", "Alface Crespa", "Hortifruti", {
    aliases: ["alface crespa"],
    keywords: ["alface", "crespa"],
  }),
  item("alface-americana", "Alface Americana", "Hortifruti", {
    aliases: ["alface americana"],
    keywords: ["alface", "americana"],
  }),
  item("alface-lisa", "Alface Lisa", "Hortifruti", {
    aliases: ["alface lisa"],
    keywords: ["alface", "lisa"],
  }),
  item("alface-roxa", "Alface Roxa", "Hortifruti", {
    aliases: ["alface roxa"],
    keywords: ["alface", "roxa"],
  }),
  item("rucula", "Rúcula", "Hortifruti", {
    aliases: ["rucula"],
    keywords: ["rucula"],
  }),
  item("couve", "Couve", "Hortifruti", {
    aliases: ["couve manteiga", "couve kg"],
    keywords: ["couve"],
  }),
  item("espinafre", "Espinafre", "Hortifruti", {
    aliases: ["espinafre maca"],
    keywords: ["espinafre"],
  }),
  item("agriao", "Agrião", "Hortifruti", {
    aliases: ["agriao"],
    keywords: ["agriao"],
  }),
  item("cheiro-verde", "Cheiro-verde", "Hortifruti", {
    aliases: ["cheiro verde", "salsinha e cebolinha"],
    keywords: ["cheiro", "verde", "salsinha", "cebolinha"],
  }),
  item("coentro", "Coentro", "Hortifruti", {
    aliases: ["coentro fresco"],
    keywords: ["coentro"],
  }),
  item("mandioca", "Mandioca", "Hortifruti", {
    aliases: ["aipim", "macaxeira", "mandioca kg"],
    keywords: ["mandioca"],
  }),
  item("inhame", "Inhame", "Hortifruti", {
    aliases: ["inhame kg", "cará"],
    keywords: ["inhame"],
  }),
  item("milho-espiga", "Milho Verde", "Hortifruti", {
    aliases: ["milho espiga", "espiga de milho"],
    keywords: ["milho"],
  }),
  item("gengibre", "Gengibre", "Hortifruti", {
    aliases: ["gengibre kg"],
    keywords: ["gengibre"],
  }),
  item("quiabo", "Quiabo", "Hortifruti", {
    aliases: ["quiabo kg"],
    keywords: ["quiabo"],
  }),
  item("jilo", "Jiló", "Hortifruti", {
    aliases: ["jilo", "jiló kg"],
    keywords: ["jilo"],
  }),
  item("maxixe", "Maxixe", "Hortifruti", {
    aliases: ["maxixe kg"],
    keywords: ["maxixe"],
  }),
  item("rabanete", "Rabanete", "Hortifruti", {
    aliases: ["rabanete maca"],
    keywords: ["rabanete"],
  }),
  item("acelga", "Acelga", "Hortifruti", {
    aliases: ["acelga maca"],
    keywords: ["acelga"],
  }),
  item("escarola", "Escarola", "Hortifruti", {
    aliases: ["escarola maca"],
    keywords: ["escarola"],
  }),
  item("alho-poro", "Alho-poró", "Hortifruti", {
    aliases: ["alho poro", "alho-poró"],
    keywords: ["alho", "poro"],
  }),
  item("hortela", "Hortelã", "Hortifruti", {
    aliases: ["hortela", "hortela fresca"],
    keywords: ["hortela"],
  }),
  item("manjericao", "Manjericão", "Hortifruti", {
    aliases: ["manjericao", "manjericao fresco"],
    keywords: ["manjericao"],
  }),
  item("cogumelo", "Cogumelo", "Hortifruti", {
    aliases: ["champignon", "cogumelo paris", "shitake"],
    keywords: ["cogumelo", "champignon"],
  }),
  item("pimenta", "Pimenta", "Hortifruti", {
    aliases: ["pimenta dedo de moca", "pimenta vermelha"],
    keywords: ["pimenta"],
  }),
  item("cebolinha", "Cebolinha", "Hortifruti", {
    aliases: ["cebolinha maca", "cheiro cebolinha"],
    keywords: ["cebolinha"],
  }),
  item("salsinha", "Salsinha", "Hortifruti", {
    aliases: ["salsinha maca", "salsa"],
    keywords: ["salsinha", "salsa"],
  }),
  item("ameixa", "Ameixa", "Hortifruti", {
    aliases: ["ameixa kg", "ameixa fresca"],
    keywords: ["ameixa"],
  }),
  item("pessego", "Pêssego", "Hortifruti", {
    aliases: ["pessego", "pêssego kg"],
    keywords: ["pessego"],
  }),
  item("nectarina", "Nectarina", "Hortifruti", {
    aliases: ["nectarina kg"],
    keywords: ["nectarina"],
  }),
  item("caqui", "Caqui", "Hortifruti", {
    aliases: ["caqui kg"],
    keywords: ["caqui"],
  }),
  item("figo", "Figo", "Hortifruti", {
    aliases: ["figo kg", "figo fresco"],
    keywords: ["figo"],
  }),
  item("goiaba", "Goiaba", "Hortifruti", {
    aliases: ["goiaba kg", "goiaba vermelha"],
    keywords: ["goiaba"],
  }),
  item("acerola", "Acerola", "Hortifruti", {
    aliases: ["acerola kg"],
    keywords: ["acerola"],
  }),
  item("caju", "Caju", "Hortifruti", {
    aliases: ["caju kg", "caju fresco"],
    keywords: ["caju"],
  }),

  // Açougue e peixaria
  item("peito-frango-1kg", "Peito de frango 1kg", "Açougue e peixaria", {
    popular: true,
    aliases: ["peito de frango", "file de frango", "frango 1kg", "peito de frango kg"],
    keywords: ["frango", "peito"],
  }),
  item("coxa-sobrecoxa-1kg", "Coxa e sobrecoxa 1kg", "Açougue e peixaria", {
    aliases: ["coxa e sobrecoxa", "sobrecoxa 1kg", "coxa de frango"],
    keywords: ["frango", "coxa", "sobrecoxa"],
  }),
  item("asa-frango-1kg", "Coxinha da asa 1kg", "Açougue e peixaria", {
    aliases: ["coxinha da asa", "asa de frango", "tulipa de frango"],
    keywords: ["frango", "asa", "tulipa"],
  }),
  item("frango-inteiro", "Frango inteiro", "Açougue e peixaria", {
    aliases: ["frango inteiro kg", "frango resfriado"],
    keywords: ["frango", "inteiro"],
  }),
  item("carne-moida-1kg", "Carne moída 1kg", "Açougue e peixaria", {
    aliases: ["carne moida", "carne moida 1kg", "patinho moido", "carne moida kg"],
    keywords: ["carne", "moida"],
  }),
  item("alcatra-1kg", "Alcatra 1kg", "Açougue e peixaria", {
    aliases: ["alcatra", "bife de alcatra", "alcatra kg"],
    keywords: ["alcatra", "carne"],
  }),
  item("patinho-1kg", "Patinho 1kg", "Açougue e peixaria", {
    aliases: ["patinho", "bife de patinho"],
    keywords: ["patinho", "carne"],
  }),
  item("coxao-mole-1kg", "Coxão mole 1kg", "Açougue e peixaria", {
    aliases: ["coxao mole", "coxao mole kg"],
    keywords: ["coxao", "mole", "carne"],
  }),
  item("acem-1kg", "Acém 1kg", "Açougue e peixaria", {
    aliases: ["acem", "acém", "acem kg"],
    keywords: ["acem", "carne"],
  }),
  item("musculo-1kg", "Músculo 1kg", "Açougue e peixaria", {
    aliases: ["musculo", "musculo bovino"],
    keywords: ["musculo", "carne"],
  }),
  item("picanha-1kg", "Picanha 1kg", "Açougue e peixaria", {
    aliases: ["picanha", "picanha kg"],
    keywords: ["picanha", "carne"],
  }),
  item("contrafile-1kg", "Contrafilé 1kg", "Açougue e peixaria", {
    aliases: ["contrafile", "contra file", "bife de contrafile"],
    keywords: ["contrafile", "carne"],
  }),
  item("costela-1kg", "Costela bovina 1kg", "Açougue e peixaria", {
    aliases: ["costela", "costela bovina", "costela kg"],
    keywords: ["costela", "carne"],
  }),
  item("figado-1kg", "Fígado bovino 1kg", "Açougue e peixaria", {
    aliases: ["figado", "figado bovino"],
    keywords: ["figado"],
  }),
  item("linguica-toscana-1kg", "Linguiça toscana 1kg", "Açougue e peixaria", {
    aliases: ["linguica", "linguica toscana", "linguiça toscana"],
    keywords: ["linguica"],
  }),
  item("linguica-calabresa-1kg", "Linguiça calabresa 1kg", "Açougue e peixaria", {
    aliases: ["linguica calabresa", "calabresa"],
    keywords: ["linguica", "calabresa"],
  }),
  item("bacon-250g", "Bacon 250g", "Açougue e peixaria", {
    aliases: ["bacon", "bacon 250 g", "bacon kg"],
    keywords: ["bacon"],
  }),
  item("pernil-1kg", "Pernil suíno 1kg", "Açougue e peixaria", {
    aliases: ["pernil", "pernil suino"],
    keywords: ["pernil", "porco"],
  }),
  item("bisteca-1kg", "Bisteca suína 1kg", "Açougue e peixaria", {
    aliases: ["bisteca", "bisteca suina", "carré"],
    keywords: ["bisteca", "porco"],
  }),
  item("lombo-1kg", "Lombo suíno 1kg", "Açougue e peixaria", {
    aliases: ["lombo", "lombo suino"],
    keywords: ["lombo", "porco"],
  }),
  item("tilapia-1kg", "Tilápia 1kg", "Açougue e peixaria", {
    aliases: ["tilapia", "file de tilapia", "peixe tilapia"],
    keywords: ["tilapia", "peixe"],
  }),
  item("merluza-1kg", "Merluza 1kg", "Açougue e peixaria", {
    aliases: ["merluza", "file de merluza"],
    keywords: ["merluza", "peixe"],
  }),
  item("camarao-400g", "Camarão 400g", "Açougue e peixaria", {
    aliases: ["camarao", "camarao limpo"],
    keywords: ["camarao"],
  }),
  item("salsicha-500g", "Salsicha 500g", "Açougue e peixaria", {
    aliases: ["salsicha", "salsicha hot dog"],
    keywords: ["salsicha"],
  }),
  item("linguica-frango-1kg", "Linguiça de frango 1kg", "Açougue e peixaria", {
    aliases: ["linguica de frango", "linguica frango"],
    keywords: ["linguica", "frango"],
  }),
  item("costela-suina-1kg", "Costela suína 1kg", "Açougue e peixaria", {
    aliases: ["costela suina", "costelinha"],
    keywords: ["costela", "porco"],
  }),
  item("cupim-1kg", "Cupim 1kg", "Açougue e peixaria", {
    aliases: ["cupim", "cupim kg"],
    keywords: ["cupim", "carne"],
  }),
  item("fraldinha-1kg", "Fraldinha 1kg", "Açougue e peixaria", {
    aliases: ["fraldinha", "fraldinha kg"],
    keywords: ["fraldinha", "carne"],
  }),
  item("maminha-1kg", "Maminha 1kg", "Açougue e peixaria", {
    aliases: ["maminha", "maminha kg"],
    keywords: ["maminha", "carne"],
  }),
  item("file-mignon-1kg", "Filé mignon 1kg", "Açougue e peixaria", {
    aliases: ["file mignon", "file mignon kg"],
    keywords: ["file", "mignon", "carne"],
  }),
  item("carne-seca-500g", "Carne seca 500g", "Açougue e peixaria", {
    aliases: ["carne seca", "charque", "jabá"],
    keywords: ["carne", "seca", "charque"],
  }),
  item("bacalhau-500g", "Bacalhau 500g", "Açougue e peixaria", {
    aliases: ["bacalhau", "bacalhau dessalgado"],
    keywords: ["bacalhau", "peixe"],
  }),
  item("lula-400g", "Lula 400g", "Açougue e peixaria", {
    aliases: ["lula", "lula limpa"],
    keywords: ["lula"],
  }),
  item("paleta-1kg", "Paleta 1kg", "Açougue e peixaria", {
    aliases: ["paleta", "paleta bovina"],
    keywords: ["paleta", "carne"],
  }),
  item("capa-file-1kg", "Capa de filé 1kg", "Açougue e peixaria", {
    aliases: ["capa de file", "capa de filé"],
    keywords: ["capa", "file", "carne"],
  }),
  item("costela-minga-1kg", "Costela minga 1kg", "Açougue e peixaria", {
    aliases: ["costela minga"],
    keywords: ["costela", "minga", "carne"],
  }),

  // Frios
  item("presunto-200g", "Presunto 200g", "Frios", {
    aliases: ["presunto", "presunto fatiado", "presunto kg"],
    keywords: ["presunto"],
  }),
  item("mussarela-200g", "Mussarela 200g", "Frios", {
    aliases: ["mussarela", "mucarela", "queijo mussarela", "mussarela kg"],
    keywords: ["mussarela", "queijo"],
  }),
  item("peito-peru-200g", "Peito de peru 200g", "Frios", {
    aliases: ["peito de peru", "blanquet de peru"],
    keywords: ["peru", "peito"],
  }),
  item("mortadela-200g", "Mortadela 200g", "Frios", {
    aliases: ["mortadela", "mortadela fatiada"],
    keywords: ["mortadela"],
  }),
  item("salame-100g", "Salame 100g", "Frios", {
    aliases: ["salame", "salame italiano"],
    keywords: ["salame"],
  }),
  item("queijo-prato-200g", "Queijo prato 200g", "Frios", {
    aliases: ["queijo prato", "queijo prato kg"],
    keywords: ["queijo", "prato"],
  }),
  item("queijo-minas-500g", "Queijo minas 500g", "Frios", {
    aliases: ["queijo minas", "queijo minas frescal", "minas frescal"],
    keywords: ["queijo", "minas"],
  }),
  item("queijo-parmesao-100g", "Queijo parmesão 100g", "Frios", {
    aliases: ["parmesao", "queijo parmesao", "parmesao ralado"],
    keywords: ["queijo", "parmesao"],
  }),
  item("ricota-250g", "Ricota 250g", "Frios", {
    aliases: ["ricota", "queijo ricota"],
    keywords: ["ricota", "queijo"],
  }),
  item("requeijao-200g", "Requeijão 200g", "Frios", {
    aliases: ["requeijao", "requeijao cremoso", "requeijão"],
    keywords: ["requeijao"],
  }),
  item("cream-cheese-150g", "Cream cheese 150g", "Frios", {
    aliases: ["cream cheese", "queijo cremoso"],
    keywords: ["cream", "cheese"],
  }),
  item("queijo-coalho-400g", "Queijo coalho 400g", "Frios", {
    aliases: ["queijo coalho", "coalho"],
    keywords: ["queijo", "coalho"],
  }),
  item("queijo-minas-padrao-500g", "Queijo minas padrão 500g", "Frios", {
    aliases: ["queijo minas padrao", "minas padrao"],
    keywords: ["queijo", "minas"],
  }),
  item("apresuntado-200g", "Apresuntado 200g", "Frios", {
    aliases: ["apresuntado", "apresuntado fatiado"],
    keywords: ["apresuntado"],
  }),
  item("lombo-canadense-200g", "Lombo canadense 200g", "Frios", {
    aliases: ["lombo canadense"],
    keywords: ["lombo", "canadense"],
  }),
  item("queijo-gorgonzola-100g", "Queijo gorgonzola 100g", "Frios", {
    aliases: ["gorgonzola", "queijo gorgonzola"],
    keywords: ["queijo", "gorgonzola"],
  }),
  item("queijo-provolone-200g", "Queijo provolone 200g", "Frios", {
    aliases: ["provolone", "queijo provolone"],
    keywords: ["queijo", "provolone"],
  }),
  item("queijo-reino-200g", "Queijo reino 200g", "Frios", {
    aliases: ["queijo reino", "queijo do reino"],
    keywords: ["queijo", "reino"],
  }),

  // Laticínios e ovos
  item("leite-integral-1l", "Leite integral 1L", "Laticínios e ovos", {
    popular: true,
    aliases: [
      "leite integral",
      "leite 1l",
      "leite 1 litro",
      "leite uht integral",
      "leite integral 1 litro",
    ],
    keywords: ["leite"],
  }),
  item("leite-desnatado-1l", "Leite desnatado 1L", "Laticínios e ovos", {
    aliases: ["leite desnatado", "leite desnatado 1 litro"],
    keywords: ["leite", "desnatado"],
  }),
  item("leite-semidesnatado-1l", "Leite semidesnatado 1L", "Laticínios e ovos", {
    aliases: ["leite semidesnatado", "leite semidesnatado 1 litro"],
    keywords: ["leite", "semidesnatado"],
  }),
  item("leite-zero-lactose-1l", "Leite zero lactose 1L", "Laticínios e ovos", {
    aliases: [
      "leite zero lactose",
      "leite sem lactose",
      "leite zero lactose 1 litro",
    ],
    keywords: ["leite", "lactose"],
  }),
  item("leite-po-400g", "Leite em pó 400g", "Laticínios e ovos", {
    aliases: ["leite em po", "leite em pó"],
    keywords: ["leite", "po"],
  }),
  item("iogurte-natural-170g", "Iogurte natural 170g", "Laticínios e ovos", {
    aliases: ["iogurte", "iogurte natural"],
    keywords: ["iogurte"],
  }),
  item("iogurte-morango-170g", "Iogurte de morango 170g", "Laticínios e ovos", {
    aliases: ["iogurte morango", "iogurte de morango"],
    keywords: ["iogurte", "morango"],
  }),
  item("iogurte-grego-100g", "Iogurte grego 100g", "Laticínios e ovos", {
    aliases: ["iogurte grego"],
    keywords: ["iogurte", "grego"],
  }),
  item("bebida-lactea-1l", "Bebida láctea 1L", "Laticínios e ovos", {
    aliases: ["bebida lactea", "bebida láctea"],
    keywords: ["bebida", "lactea"],
  }),
  item("manteiga-200g", "Manteiga 200g", "Laticínios e ovos", {
    aliases: ["manteiga", "manteiga com sal", "manteiga 200 g"],
    keywords: ["manteiga"],
  }),
  item("margarina-500g", "Margarina 500g", "Laticínios e ovos", {
    aliases: ["margarina", "margarina 500 g"],
    keywords: ["margarina"],
  }),
  item("creme-de-leite-200g", "Creme de leite 200g", "Laticínios e ovos", {
    aliases: ["creme de leite", "creme de leite lata"],
    keywords: ["creme", "leite"],
  }),
  item("leite-condensado-395g", "Leite condensado 395g", "Laticínios e ovos", {
    aliases: ["leite condensado", "leite condensado 395 g"],
    keywords: ["condensado"],
  }),
  item("doce-de-leite-400g", "Doce de leite 400g", "Laticínios e ovos", {
    aliases: ["doce de leite"],
    keywords: ["doce", "leite"],
  }),
  item("nata-300g", "Nata 300g", "Laticínios e ovos", {
    aliases: ["nata", "creme de nata"],
    keywords: ["nata"],
  }),
  item("ovos-12", "Ovos 12 unidades", "Laticínios e ovos", {
    popular: true,
    aliases: ["duzia de ovos", "ovos 12", "ovos 12 unidades", "bandeja 12 ovos"],
    keywords: ["ovos", "ovo"],
  }),
  item("ovos-20", "Ovos 20 unidades", "Laticínios e ovos", {
    aliases: ["ovos 20", "ovo com 20", "ovos com 20", "bandeja 20 ovos"],
    keywords: ["ovos", "ovo"],
  }),
  item("ovos-30", "Ovos 30 unidades", "Laticínios e ovos", {
    aliases: ["ovos 30", "bandeja 30 ovos", "ovos com 30"],
    keywords: ["ovos", "ovo"],
  }),
  item("iogurte-bandeja-540g", "Iogurte bandeja 540g", "Laticínios e ovos", {
    aliases: ["iogurte bandeja", "bandeja de iogurte", "iogurte 540g"],
    keywords: ["iogurte"],
  }),
  item("queijo-cottage-200g", "Queijo cottage 200g", "Laticínios e ovos", {
    aliases: ["cottage", "queijo cottage"],
    keywords: ["cottage", "queijo"],
  }),
  item("leite-fermentado-80g", "Leite fermentado 80g", "Laticínios e ovos", {
    aliases: ["leite fermentado"],
    keywords: ["leite", "fermentado"],
  }),

  // Mercearia — básicos
  item("arroz-5kg", "Arroz 5kg", "Mercearia", {
    popular: true,
    aliases: ["arroz", "arroz tipo 1", "arroz 5 kg", "arroz branco 5kg"],
    keywords: ["arroz"],
  }),
  item("arroz-1kg", "Arroz 1kg", "Mercearia", {
    aliases: ["arroz 1 kg", "arroz tipo 1 1kg"],
    keywords: ["arroz"],
  }),
  item("arroz-integral-1kg", "Arroz integral 1kg", "Mercearia", {
    aliases: ["arroz integral"],
    keywords: ["arroz", "integral"],
  }),
  item("arroz-parboilizado-5kg", "Arroz parboilizado 5kg", "Mercearia", {
    aliases: ["arroz parboilizado", "arroz parbolizado"],
    keywords: ["arroz", "parboilizado"],
  }),
  item("feijao-carioca", "Feijão carioca 1kg", "Mercearia", {
    popular: true,
    aliases: ["feijao", "feijao carioca", "feijao 1kg", "feijão 1kg"],
    keywords: ["feijao"],
  }),
  item("feijao-preto", "Feijão preto 1kg", "Mercearia", {
    aliases: ["feijao preto", "feijão preto"],
    keywords: ["feijao", "preto"],
  }),
  item("feijao-fradinho", "Feijão fradinho 500g", "Mercearia", {
    aliases: ["feijao fradinho"],
    keywords: ["feijao", "fradinho"],
  }),
  item("acucar-1kg", "Açúcar 1kg", "Mercearia", {
    popular: true,
    aliases: ["acucar", "acucar refinado", "açúcar refinado 1kg", "acucar 1 kg"],
    keywords: ["acucar"],
  }),
  item("acucar-mascavo-500g", "Açúcar mascavo 500g", "Mercearia", {
    aliases: ["acucar mascavo", "açúcar mascavo"],
    keywords: ["acucar", "mascavo"],
  }),
  item("cafe-500g", "Café 500g", "Mercearia", {
    popular: true,
    aliases: ["cafe", "cafe 500 g", "pó de café", "cafe torrado", "cafe moido"],
    keywords: ["cafe"],
  }),
  item("cafe-soluvel-100g", "Café solúvel 100g", "Mercearia", {
    aliases: ["cafe soluvel", "cafe instantaneo"],
    keywords: ["cafe", "soluvel"],
  }),
  item("oleo-soja-900ml", "Óleo de soja 900ml", "Mercearia", {
    popular: true,
    aliases: ["oleo", "oleo de soja", "oleo 900ml", "óleo de soja"],
    keywords: ["oleo"],
  }),
  item("oleo-girassol-900ml", "Óleo de girassol 900ml", "Mercearia", {
    aliases: ["oleo de girassol"],
    keywords: ["oleo", "girassol"],
  }),
  item("azeite-500ml", "Azeite 500ml", "Mercearia", {
    aliases: ["azeite", "azeite de oliva", "azeite extra virgem"],
    keywords: ["azeite"],
  }),
  item("sal-1kg", "Sal 1kg", "Mercearia", {
    aliases: ["sal", "sal refinado", "sal 1 kg"],
    keywords: ["sal"],
  }),
  item("macarrao", "Macarrão", "Mercearia", {
    aliases: ["macarrao", "macarrão"],
    keywords: ["macarrao"],
  }),
  item("macarrao-espaguete-500g", "Macarrão espaguete 500g", "Mercearia", {
    aliases: ["macarrao espaguete", "espaguete 500g"],
    keywords: ["macarrao", "espaguete"],
  }),
  item("macarrao-parafuso-500g", "Macarrão parafuso 500g", "Mercearia", {
    aliases: ["macarrao parafuso", "parafuso 500g"],
    keywords: ["macarrao", "parafuso"],
  }),
  item("macarrao-instantaneo", "Macarrão instantâneo 85g", "Mercearia", {
    aliases: ["macarrao instantaneo", "lamen"],
    keywords: ["macarrao", "instantaneo"],
  }),
  item("molho-tomate-340g", "Molho de tomate 340g", "Mercearia", {
    aliases: ["molho de tomate", "molho tomate", "passata"],
    keywords: ["molho", "tomate"],
  }),
  item("extrato-tomate-340g", "Extrato de tomate 340g", "Mercearia", {
    aliases: ["extrato de tomate", "extrato tomate"],
    keywords: ["extrato", "tomate"],
  }),
  item("farinha-trigo-1kg", "Farinha de trigo 1kg", "Mercearia", {
    aliases: ["farinha de trigo", "farinha 1kg", "farinha de trigo kg"],
    keywords: ["farinha", "trigo"],
  }),
  item("farinha-mandioca-1kg", "Farinha de mandioca 1kg", "Mercearia", {
    aliases: ["farinha de mandioca", "farinha de mesa"],
    keywords: ["farinha", "mandioca"],
  }),
  item("fuba-1kg", "Fubá 1kg", "Mercearia", {
    aliases: ["fuba", "fubá", "fuba mimoso"],
    keywords: ["fuba"],
  }),
  item("aveia-500g", "Aveia 500g", "Mercearia", {
    aliases: ["aveia", "aveia em flocos"],
    keywords: ["aveia"],
  }),
  item("granola-1kg", "Granola 1kg", "Mercearia", {
    aliases: ["granola"],
    keywords: ["granola"],
  }),
  item("achocolatado-400g", "Achocolatado 400g", "Mercearia", {
    aliases: ["achocolatado", "achocolatado em po", "achocolatado em pó"],
    keywords: ["achocolatado"],
  }),
  item("cereal-matinal-300g", "Cereal matinal 300g", "Mercearia", {
    aliases: ["cereal", "cereal matinal"],
    keywords: ["cereal"],
  }),

  // Mercearia — biscoitos, enlatados e mercearia doce
  item("biscoito-cream-cracker-350g", "Biscoito cream cracker 350g", "Mercearia", {
    aliases: ["biscoito", "bolacha", "cream cracker", "agua e sal", "biscoito agua e sal"],
    keywords: ["biscoito", "bolacha"],
  }),
  item("biscoito-maisena-350g", "Biscoito maisena 350g", "Mercearia", {
    aliases: ["maisena", "biscoito maisena"],
    keywords: ["biscoito", "maisena"],
  }),
  item("biscoito-recheado-130g", "Biscoito recheado 130g", "Mercearia", {
    aliases: ["biscoito recheado", "bolacha recheada"],
    keywords: ["biscoito", "recheado"],
  }),
  item("torrada-160g", "Torrada 160g", "Mercearia", {
    aliases: ["torrada", "torrada tradicional"],
    keywords: ["torrada"],
  }),
  item("sardinha-125g", "Sardinha 125g", "Mercearia", {
    aliases: ["sardinha", "lata de sardinha", "sardinha em lata"],
    keywords: ["sardinha"],
  }),
  item("atum-170g", "Atum 170g", "Mercearia", {
    aliases: ["atum", "atum em lata", "atum solido"],
    keywords: ["atum"],
  }),
  item("milho-lata-170g", "Milho verde lata 170g", "Mercearia", {
    aliases: ["milho lata", "milho verde lata", "milho em conserva"],
    keywords: ["milho", "lata"],
  }),
  item("ervilha-lata-170g", "Ervilha lata 170g", "Mercearia", {
    aliases: ["ervilha", "ervilha lata"],
    keywords: ["ervilha"],
  }),
  item("seleta-lata-170g", "Seleta de legumes 170g", "Mercearia", {
    aliases: ["seleta", "seleta de legumes"],
    keywords: ["seleta"],
  }),
  item("azeitona-200g", "Azeitona 200g", "Mercearia", {
    aliases: ["azeitona", "azeitona verde", "azeitona preta"],
    keywords: ["azeitona"],
  }),
  item("palmito-300g", "Palmito 300g", "Mercearia", {
    aliases: ["palmito", "palmito pupunha"],
    keywords: ["palmito"],
  }),
  item("maionese-500g", "Maionese 500g", "Mercearia", {
    aliases: ["maionese", "maionese 500 g"],
    keywords: ["maionese"],
  }),
  item("ketchup-400g", "Ketchup 400g", "Mercearia", {
    aliases: ["ketchup", "catchup"],
    keywords: ["ketchup"],
  }),
  item("mostarda-200g", "Mostarda 200g", "Mercearia", {
    aliases: ["mostarda"],
    keywords: ["mostarda"],
  }),
  item("vinagre-750ml", "Vinagre 750ml", "Mercearia", {
    aliases: ["vinagre", "vinagre de alcool", "vinagre de álcool"],
    keywords: ["vinagre"],
  }),
  item("fermento-po-100g", "Fermento em pó 100g", "Mercearia", {
    aliases: ["fermento", "fermento em po", "fermento quimico"],
    keywords: ["fermento"],
  }),
  item("leite-coco-200ml", "Leite de coco 200ml", "Mercearia", {
    aliases: ["leite de coco"],
    keywords: ["leite", "coco"],
  }),
  item("coco-ralado-100g", "Coco ralado 100g", "Mercearia", {
    aliases: ["coco ralado"],
    keywords: ["coco", "ralado"],
  }),
  item("pipoca-500g", "Milho de pipoca 500g", "Mercearia", {
    aliases: ["pipoca", "milho de pipoca"],
    keywords: ["pipoca"],
  }),
  item("amendoim-500g", "Amendoim 500g", "Mercearia", {
    aliases: ["amendoim", "amendoim cru"],
    keywords: ["amendoim"],
  }),
  item("mel-500g", "Mel 500g", "Mercearia", {
    aliases: ["mel", "mel silvestre"],
    keywords: ["mel"],
  }),
  item("goiabada-300g", "Goiabada 300g", "Mercearia", {
    aliases: ["goiabada"],
    keywords: ["goiabada"],
  }),
  item("geleia-230g", "Geleia 230g", "Mercearia", {
    aliases: ["geleia", "geleia de frutas"],
    keywords: ["geleia"],
  }),
  item("gelatina-20g", "Gelatina 20g", "Mercearia", {
    aliases: ["gelatina", "gelatina em po"],
    keywords: ["gelatina"],
  }),
  item("mistura-bolo-400g", "Mistura para bolo 400g", "Mercearia", {
    aliases: ["mistura para bolo", "bolo de pacote"],
    keywords: ["mistura", "bolo"],
  }),
  item("farofa-500g", "Farofa 500g", "Mercearia", {
    aliases: ["farofa", "farofa pronta"],
    keywords: ["farofa"],
  }),
  item("caldo-carne", "Caldo de carne", "Mercearia", {
    aliases: ["caldo de carne", "tablete de caldo"],
    keywords: ["caldo"],
  }),
  item("oregano", "Orégano", "Mercearia", {
    aliases: ["oregano"],
    keywords: ["oregano", "tempero"],
  }),
  item("colorau", "Colorau", "Mercearia", {
    aliases: ["colorau", "colorifico"],
    keywords: ["colorau", "tempero"],
  }),
  item("pimenta-reino", "Pimenta-do-reino", "Mercearia", {
    aliases: ["pimenta do reino", "pimenta reino"],
    keywords: ["pimenta", "tempero"],
  }),
  item("lentilha-500g", "Lentilha 500g", "Mercearia", {
    aliases: ["lentilha", "lentilha 500 g"],
    keywords: ["lentilha"],
  }),
  item("grao-de-bico-500g", "Grão-de-bico 500g", "Mercearia", {
    aliases: ["grao de bico", "grao-de-bico", "grão de bico"],
    keywords: ["grao", "bico"],
  }),
  item("feijao-branco-500g", "Feijão branco 500g", "Mercearia", {
    aliases: ["feijao branco"],
    keywords: ["feijao", "branco"],
  }),
  item("quinoa-200g", "Quinoa 200g", "Mercearia", {
    aliases: ["quinoa"],
    keywords: ["quinoa"],
  }),
  item("macarrao-penne-500g", "Macarrão penne 500g", "Mercearia", {
    aliases: ["penne", "macarrao penne"],
    keywords: ["macarrao", "penne"],
  }),
  item("macarrao-ninho-500g", "Macarrão ninho 500g", "Mercearia", {
    aliases: ["macarrao ninho", "ninho macarrao"],
    keywords: ["macarrao", "ninho"],
  }),
  item("macarrao-ave-maria-500g", "Macarrão ave maria 500g", "Mercearia", {
    aliases: ["macarrao ave maria", "ave maria"],
    keywords: ["macarrao", "ave", "maria"],
  }),
  item("macarrao-padre-nosso-500g", "Macarrão padre nosso 500g", "Mercearia", {
    aliases: ["macarrao padre nosso", "padre nosso"],
    keywords: ["macarrao", "padre", "nosso"],
  }),
  item("massa-lasanha-500g", "Massa para lasanha 500g", "Mercearia", {
    aliases: ["massa de lasanha", "massa para lasanha", "lasanha seca"],
    keywords: ["massa", "lasanha"],
  }),
  item("shoyu-150ml", "Shoyu 150ml", "Mercearia", {
    aliases: ["shoyu", "molho shoyu", "molho de soja"],
    keywords: ["shoyu"],
  }),
  item("vinagre-balsamico-250ml", "Vinagre balsâmico 250ml", "Mercearia", {
    aliases: ["vinagre balsamico", "balsamico"],
    keywords: ["vinagre", "balsamico"],
  }),
  item("sal-grosso-1kg", "Sal grosso 1kg", "Mercearia", {
    aliases: ["sal grosso", "sal grosso 1 kg"],
    keywords: ["sal", "grosso"],
  }),
  item("farinha-rosca-500g", "Farinha de rosca 500g", "Mercearia", {
    aliases: ["farinha de rosca", "farinha rosca"],
    keywords: ["farinha", "rosca"],
  }),
  item("amido-milho-500g", "Amido de milho 500g", "Mercearia", {
    aliases: ["amido de milho", "maisena amido"],
    keywords: ["amido", "milho"],
  }),
  item("tapioca-500g", "Goma de tapioca 500g", "Mercearia", {
    aliases: ["tapioca", "goma de tapioca", "polvilho tapioca"],
    keywords: ["tapioca", "goma"],
  }),
  item("polvilho-doce-500g", "Polvilho doce 500g", "Mercearia", {
    aliases: ["polvilho", "polvilho doce"],
    keywords: ["polvilho"],
  }),
  item("canjica-500g", "Canjica 500g", "Mercearia", {
    aliases: ["canjica", "milho para canjica"],
    keywords: ["canjica"],
  }),
  item("chocolate-po-200g", "Chocolate em pó 200g", "Mercearia", {
    aliases: ["chocolate em po", "cacau em po", "chocolate em pó"],
    keywords: ["chocolate", "cacau"],
  }),
  item("barra-chocolate-90g", "Barra de chocolate 90g", "Mercearia", {
    aliases: ["chocolate", "barra de chocolate", "chocolate ao leite"],
    keywords: ["chocolate"],
  }),
  item("acucar-cristal-1kg", "Açúcar cristal 1kg", "Mercearia", {
    aliases: ["acucar cristal", "açúcar cristal"],
    keywords: ["acucar", "cristal"],
  }),
  item("caldo-galinha", "Caldo de galinha", "Mercearia", {
    aliases: ["caldo de galinha", "caldo de frango"],
    keywords: ["caldo", "galinha"],
  }),
  item("pacoca-150g", "Paçoca 150g", "Mercearia", {
    aliases: ["pacoca", "paçoca"],
    keywords: ["pacoca"],
  }),
  item("suco-po-35g", "Suco em pó", "Mercearia", {
    aliases: ["suco em po", "refresco em po", "suco em pó"],
    keywords: ["suco", "po", "refresco"],
  }),
  item("cha-sache", "Chá em sachê", "Mercearia", {
    aliases: ["cha sache", "cha de camomila", "cha mate sache"],
    keywords: ["cha", "sache"],
  }),
  item("tempero-completo-300g", "Tempero completo 300g", "Mercearia", {
    aliases: ["tempero completo", "tempero pronto"],
    keywords: ["tempero"],
  }),

  // Padaria
  item("pao-forma-500g", "Pão de forma 500g", "Padaria", {
    popular: true,
    aliases: ["pao de forma", "pao forma", "pão de forma"],
    keywords: ["pao"],
  }),
  item("pao-frances", "Pão francês", "Padaria", {
    aliases: ["pao frances", "paozinho", "cacetinho", "pão francês"],
    keywords: ["pao", "frances"],
  }),
  item("pao-integral-500g", "Pão de forma integral 500g", "Padaria", {
    aliases: ["pao de forma integral"],
    keywords: ["pao", "integral"],
  }),
  item("pao-integral", "Pão integral", "Padaria", {
    aliases: ["pao integral"],
    keywords: ["pao", "integral"],
  }),
  item("pao-leite", "Pão de leite", "Padaria", {
    aliases: ["pao de leite"],
    keywords: ["pao", "leite"],
  }),
  item("pao-australiano", "Pão australiano", "Padaria", {
    aliases: ["pao australiano"],
    keywords: ["pao", "australiano"],
  }),
  item("bisnaguinha-300g", "Bisnaguinha 300g", "Padaria", {
    aliases: ["bisnaguinha", "bisnaga"],
    keywords: ["bisnaguinha", "pao"],
  }),
  item("pao-queijo-400g", "Pão de queijo 400g", "Padaria", {
    aliases: ["pao de queijo", "pão de queijo"],
    keywords: ["pao", "queijo"],
  }),
  item("bolo-forma", "Bolo", "Padaria", {
    aliases: ["bolo caseiro", "bolo simples"],
    keywords: ["bolo"],
  }),
  item("pao-hotdog", "Pão de hot dog", "Padaria", {
    aliases: ["pao de hot dog", "pao hot dog", "pao para cachorro quente"],
    keywords: ["pao", "hotdog"],
  }),
  item("pao-hamburguer", "Pão de hambúrguer", "Padaria", {
    aliases: ["pao de hamburguer", "pao hamburguer"],
    keywords: ["pao", "hamburguer"],
  }),
  item("pao-sirio", "Pão sírio", "Padaria", {
    aliases: ["pao sirio", "pao pita"],
    keywords: ["pao", "sirio"],
  }),
  item("croissant", "Croissant", "Padaria", {
    aliases: ["croissant unidade", "croassã"],
    keywords: ["croissant"],
  }),

  // Congelados
  item("pizza-congelada", "Pizza congelada", "Congelados", {
    aliases: ["pizza", "pizza mussarela congelada"],
    keywords: ["pizza"],
  }),
  item("lasanha-congelada", "Lasanha congelada", "Congelados", {
    aliases: ["lasanha", "lasanha bolonhesa"],
    keywords: ["lasanha"],
  }),
  item("hamburguer-congelado", "Hambúrguer 672g", "Congelados", {
    aliases: ["hamburguer", "hamburger", "carne de hamburguer"],
    keywords: ["hamburguer"],
  }),
  item("nuggets-300g", "Nuggets 300g", "Congelados", {
    aliases: ["nuggets", "empanado de frango", "steak de frango"],
    keywords: ["nuggets", "empanado"],
  }),
  item("batata-congelada-1kg", "Batata pré-frita 1kg", "Congelados", {
    aliases: ["batata congelada", "batata pre frita", "batata palito"],
    keywords: ["batata", "congelada"],
  }),
  item("polpa-fruta-400g", "Polpa de fruta 400g", "Congelados", {
    aliases: ["polpa de fruta", "polpa congelada"],
    keywords: ["polpa"],
  }),
  item("acai-500g", "Açaí 500g", "Congelados", {
    aliases: ["acai", "açaí", "polpa de acai"],
    keywords: ["acai"],
  }),
  item("legumes-congelados-300g", "Legumes congelados 300g", "Congelados", {
    aliases: ["legumes congelados", "seleta congelada"],
    keywords: ["legumes", "congelados"],
  }),
  item("pao-queijo-congelado-400g", "Pão de queijo congelado 400g", "Congelados", {
    aliases: ["pao de queijo congelado"],
    keywords: ["pao", "queijo", "congelado"],
  }),
  item("sorvete-2l", "Sorvete 2L", "Congelados", {
    aliases: ["sorvete", "sorvete massa"],
    keywords: ["sorvete"],
  }),
  item("polenta-500g", "Polenta 500g", "Congelados", {
    aliases: ["polenta", "polenta congelada"],
    keywords: ["polenta"],
  }),
  item("ervilha-congelada-300g", "Ervilha congelada 300g", "Congelados", {
    aliases: ["ervilha congelada"],
    keywords: ["ervilha", "congelada"],
  }),
  item("peixe-congelado-500g", "Peixe congelado 500g", "Congelados", {
    aliases: ["peixe congelado", "file de peixe congelado"],
    keywords: ["peixe", "congelado"],
  }),
  item("camarao-congelado-400g", "Camarão congelado 400g", "Congelados", {
    aliases: ["camarao congelado"],
    keywords: ["camarao", "congelado"],
  }),

  // Bebidas
  item("agua-mineral-1-5l", "Água mineral 1,5L", "Bebidas", {
    aliases: ["agua", "agua mineral", "agua 1.5l", "água mineral"],
    keywords: ["agua"],
  }),
  item("agua-mineral-500ml", "Água mineral 500ml", "Bebidas", {
    aliases: ["agua 500ml", "garrafinha de agua"],
    keywords: ["agua"],
  }),
  item("agua-coco-1l", "Água de coco 1L", "Bebidas", {
    aliases: ["agua de coco"],
    keywords: ["agua", "coco"],
  }),
  item("refrigerante-2l", "Refrigerante 2L", "Bebidas", {
    aliases: ["refrigerante", "refri 2l", "refrigerante 2 litros"],
    keywords: ["refrigerante"],
  }),
  item("refrigerante-lata-350ml", "Refrigerante lata 350ml", "Bebidas", {
    aliases: ["refrigerante lata", "refri lata"],
    keywords: ["refrigerante", "lata"],
  }),
  item("suco-laranja-1l", "Suco de laranja 1L", "Bebidas", {
    aliases: ["suco de laranja", "suco 1l", "suco integral laranja"],
    keywords: ["suco", "laranja"],
  }),
  item("suco-uva-1l", "Suco de uva 1L", "Bebidas", {
    aliases: ["suco de uva", "suco integral uva"],
    keywords: ["suco", "uva"],
  }),
  item("cha-mate", "Chá mate", "Bebidas", {
    aliases: ["cha", "cha mate", "chá"],
    keywords: ["cha"],
  }),
  item("cerveja-350ml", "Cerveja lata 350ml", "Bebidas", {
    aliases: ["cerveja", "cerveja lata"],
    keywords: ["cerveja"],
  }),
  item("isotonico-500ml", "Isotônico 500ml", "Bebidas", {
    aliases: ["isotonico", "isotônico"],
    keywords: ["isotonico"],
  }),
  item("energetico-250ml", "Energético 250ml", "Bebidas", {
    aliases: ["energetico", "energético"],
    keywords: ["energetico"],
  }),
  item("vinho-750ml", "Vinho 750ml", "Bebidas", {
    aliases: ["vinho", "vinho tinto", "vinho branco"],
    keywords: ["vinho"],
  }),
  item("agua-tonica-350ml", "Água tônica 350ml", "Bebidas", {
    aliases: ["agua tonica", "tonica"],
    keywords: ["tonica"],
  }),
  item("cha-gelado-1-5l", "Chá gelado 1,5L", "Bebidas", {
    aliases: ["cha gelado", "chá gelado"],
    keywords: ["cha", "gelado"],
  }),
  item("suco-caixinha-200ml", "Suco de caixinha 200ml", "Bebidas", {
    aliases: ["suco de caixinha", "suco caixinha"],
    keywords: ["suco", "caixinha"],
  }),
  item("bebida-vegetal-1l", "Bebida vegetal 1L", "Bebidas", {
    aliases: ["leite vegetal", "bebida de amendoas", "leite de amendoas", "bebida de aveia"],
    keywords: ["vegetal", "amendoas", "aveia"],
  }),

  // Limpeza
  item("detergente-500ml", "Detergente 500ml", "Limpeza", {
    aliases: ["detergente", "detergente liquido", "detergente neutro"],
    keywords: ["detergente"],
  }),
  item("sabao-po-1kg", "Sabão em pó 1kg", "Limpeza", {
    aliases: ["sabao em po", "sabao po", "lava roupas", "sabão em pó"],
    keywords: ["sabao", "roupa"],
  }),
  item("sabao-liquido-1l", "Sabão líquido 1L", "Limpeza", {
    aliases: ["sabao liquido", "lava roupas liquido"],
    keywords: ["sabao", "liquido"],
  }),
  item("sabao-barra", "Sabão em barra", "Limpeza", {
    aliases: ["sabao em barra", "sabao de coco"],
    keywords: ["sabao", "barra"],
  }),
  item("amaciante-2l", "Amaciante 2L", "Limpeza", {
    aliases: ["amaciante", "amaciante 2 l"],
    keywords: ["amaciante"],
  }),
  item("agua-sanitaria-1l", "Água sanitária 1L", "Limpeza", {
    aliases: ["agua sanitaria", "cloro", "água sanitária"],
    keywords: ["sanitaria"],
  }),
  item("desinfetante-500ml", "Desinfetante 500ml", "Limpeza", {
    aliases: ["desinfetante"],
    keywords: ["desinfetante"],
  }),
  item("multiuso-500ml", "Limpador multiuso 500ml", "Limpeza", {
    aliases: ["multiuso", "limpador multiuso"],
    keywords: ["multiuso", "limpador"],
  }),
  item("limpa-vidro-500ml", "Limpa-vidros 500ml", "Limpeza", {
    aliases: ["limpa vidro", "limpa vidros"],
    keywords: ["vidro"],
  }),
  item("esponja", "Esponja de louça", "Limpeza", {
    aliases: ["esponja", "esponja dupla face"],
    keywords: ["esponja"],
  }),
  item("la-aco", "Lã de aço", "Limpeza", {
    aliases: ["la de aco", "palha de aco"],
    keywords: ["aco", "esponja"],
  }),
  item("saco-lixo-50l", "Saco de lixo 50L", "Limpeza", {
    aliases: ["saco de lixo", "saco lixo"],
    keywords: ["saco", "lixo"],
  }),
  item("papel-toalha", "Papel toalha", "Limpeza", {
    aliases: ["papel toalha", "toalha de papel"],
    keywords: ["papel", "toalha"],
  }),
  item("alcool-1l", "Álcool 1L", "Limpeza", {
    aliases: ["alcool", "alcool 70", "álcool"],
    keywords: ["alcool"],
  }),
  item("inseticida", "Inseticida aerossol", "Limpeza", {
    aliases: ["inseticida", "mata mosquito"],
    keywords: ["inseticida"],
  }),
  item("desengordurante-500ml", "Desengordurante 500ml", "Limpeza", {
    aliases: ["desengordurante", "limpa gordura"],
    keywords: ["desengordurante"],
  }),
  item("limpa-aluminio", "Limpa-alumínio", "Limpeza", {
    aliases: ["limpa aluminio", "limpa alumínio"],
    keywords: ["aluminio"],
  }),
  item("luva-limpeza", "Luva de limpeza", "Limpeza", {
    aliases: ["luva", "luvas de limpeza"],
    keywords: ["luva"],
  }),
  item("pano-chao", "Pano de chão", "Limpeza", {
    aliases: ["pano de chao", "pano chao"],
    keywords: ["pano", "chao"],
  }),
  item("saco-lixo-30l", "Saco de lixo 30L", "Limpeza", {
    aliases: ["saco de lixo 30l", "saco lixo 30"],
    keywords: ["saco", "lixo"],
  }),
  item("saco-lixo-100l", "Saco de lixo 100L", "Limpeza", {
    aliases: ["saco de lixo 100l", "saco lixo 100"],
    keywords: ["saco", "lixo"],
  }),
  item("alvejante-1l", "Alvejante 1L", "Limpeza", {
    aliases: ["alvejante", "alvejante sem cloro"],
    keywords: ["alvejante"],
  }),
  item("tira-manchas-500g", "Tira-manchas 500g", "Limpeza", {
    aliases: ["tira manchas", "tira-manchas"],
    keywords: ["manchas"],
  }),
  item("papel-aluminio", "Papel alumínio", "Limpeza", {
    aliases: ["papel aluminio", "papel alumínio"],
    keywords: ["papel", "aluminio"],
  }),
  item("filme-plastico", "Filme plástico", "Limpeza", {
    aliases: ["filme plastico", "filme pvc", "plastico filme"],
    keywords: ["filme"],
  }),
  item("guardanapo", "Guardanapo", "Limpeza", {
    aliases: ["guardanapo de papel", "guardanapos"],
    keywords: ["guardanapo"],
  }),
  item("papel-manteiga", "Papel manteiga", "Limpeza", {
    aliases: ["papel manteiga"],
    keywords: ["papel", "manteiga"],
  }),

  // Higiene
  item("papel-higienico-12", "Papel higiênico 12 rolos", "Higiene", {
    popular: true,
    aliases: ["papel higienico", "papel higienico 12", "papel higiênico"],
    keywords: ["papel", "higienico"],
  }),
  item("papel-higienico-4", "Papel higiênico 4 rolos", "Higiene", {
    aliases: ["papel higienico 4"],
    keywords: ["papel", "higienico"],
  }),
  item("sabonete", "Sabonete", "Higiene", {
    aliases: ["sabonete em barra", "sabonete unidade"],
    keywords: ["sabonete"],
  }),
  item("shampoo-350ml", "Shampoo 350ml", "Higiene", {
    aliases: ["shampoo", "xampu", "shampoo 350 ml"],
    keywords: ["shampoo", "xampu"],
  }),
  item("condicionador-350ml", "Condicionador 350ml", "Higiene", {
    aliases: ["condicionador"],
    keywords: ["condicionador"],
  }),
  item("creme-dental-90g", "Creme dental 90g", "Higiene", {
    aliases: ["creme dental", "pasta de dente", "pasta dental"],
    keywords: ["dental", "dente"],
  }),
  item("escova-dente", "Escova de dente", "Higiene", {
    aliases: ["escova de dente", "escova dental"],
    keywords: ["escova", "dente"],
  }),
  item("fio-dental", "Fio dental", "Higiene", {
    aliases: ["fio dental"],
    keywords: ["fio", "dental"],
  }),
  item("enxaguante-250ml", "Enxaguante bucal 250ml", "Higiene", {
    aliases: ["enxaguante", "antisseptico bucal", "enxaguatorio"],
    keywords: ["enxaguante"],
  }),
  item("desodorante", "Desodorante", "Higiene", {
    aliases: ["desodorante aerosol", "desodorante roll on"],
    keywords: ["desodorante"],
  }),
  item("absorvente", "Absorvente", "Higiene", {
    aliases: ["absorvente higienico", "absorvente com abas"],
    keywords: ["absorvente"],
  }),
  item("algodao", "Algodão", "Higiene", {
    aliases: ["algodao", "algodao bola"],
    keywords: ["algodao"],
  }),
  item("cotonete", "Cotonete", "Higiene", {
    aliases: ["cotonete", "haste flexivel"],
    keywords: ["cotonete"],
  }),
  item("aparelho-barbear", "Aparelho de barbear", "Higiene", {
    aliases: ["aparelho de barbear", "lamina de barbear"],
    keywords: ["barbear"],
  }),
  item("hidratante-200ml", "Hidratante 200ml", "Higiene", {
    aliases: ["hidratante", "creme hidratante"],
    keywords: ["hidratante"],
  }),
  item("fralda", "Fralda", "Higiene", {
    aliases: ["fralda descartavel", "fralda infantil"],
    keywords: ["fralda"],
  }),
  item("sabonete-liquido-250ml", "Sabonete líquido 250ml", "Higiene", {
    aliases: ["sabonete liquido"],
    keywords: ["sabonete", "liquido"],
  }),
  item("lenco-umedecido", "Lenço umedecido", "Higiene", {
    aliases: ["lenco umedecido", "lencos umedecidos"],
    keywords: ["lenco", "umedecido"],
  }),
  item("lenco-papel", "Lenço de papel", "Higiene", {
    aliases: ["lenco de papel", "lencos de papel"],
    keywords: ["lenco", "papel"],
  }),
  item("protetor-diario", "Protetor diário", "Higiene", {
    aliases: ["protetor diario", "absorvente diario"],
    keywords: ["protetor", "diario"],
  }),
  item("creme-pentear-300ml", "Creme de pentear 300ml", "Higiene", {
    aliases: ["creme de pentear", "creme pentear"],
    keywords: ["creme", "pentear"],
  }),
  item("repelente-100ml", "Repelente 100ml", "Higiene", {
    aliases: ["repelente", "repelente insetos"],
    keywords: ["repelente"],
  }),
  item("protetor-solar-120ml", "Protetor solar 120ml", "Higiene", {
    aliases: ["protetor solar", "filtro solar"],
    keywords: ["protetor", "solar"],
  }),
  item("escova-cabelo", "Escova de cabelo", "Higiene", {
    aliases: ["escova de cabelo", "escova cabelo"],
    keywords: ["escova", "cabelo"],
  }),

  // Pet
  item("racao-cao-1kg", "Ração para cães 1kg", "Pet", {
    aliases: ["racao cachorro", "racao para caes", "racao cao"],
    keywords: ["racao", "cachorro", "cao"],
  }),
  item("racao-gato-1kg", "Ração para gatos 1kg", "Pet", {
    aliases: ["racao gato", "racao para gatos"],
    keywords: ["racao", "gato"],
  }),
  item("areia-gato-4kg", "Areia higiênica 4kg", "Pet", {
    aliases: ["areia higienica", "areia para gato", "areia de gato"],
    keywords: ["areia", "gato"],
  }),
  item("petisco-cao", "Petisco para cães", "Pet", {
    aliases: ["petisco", "petisco cachorro", "bifinho"],
    keywords: ["petisco"],
  }),
];

const BRAND_FAMILIES: readonly BrandFamily[] = [
  {
    familyId: "leite",
    label: "Leite",
    category: "Laticínios e ovos",
    keywords: ["leite"],
    brands: [
      { name: "Ninho", exclusiveAlias: true },
      { name: "Piracanjuba" },
      { name: "Italac", exclusiveAlias: true },
      { name: "Itambé" },
      { name: "Jussara", exclusiveAlias: true },
      { name: "Parmalat", exclusiveAlias: true },
    ],
  },
  {
    familyId: "arroz",
    label: "Arroz",
    category: "Mercearia",
    keywords: ["arroz"],
    brands: [
      { name: "Camil" },
      { name: "Tio João", exclusiveAlias: true },
      { name: "Namorado", exclusiveAlias: true },
      { name: "Prato Fino", exclusiveAlias: true },
      { name: "Urbano", exclusiveAlias: true },
    ],
  },
  {
    familyId: "feijao",
    label: "Feijão",
    category: "Mercearia",
    keywords: ["feijao"],
    brands: [
      { name: "Camil" },
      { name: "Kicaldo", exclusiveAlias: true },
      { name: "Broto Legal", exclusiveAlias: true },
    ],
  },
  {
    familyId: "cafe",
    label: "Café",
    category: "Mercearia",
    keywords: ["cafe"],
    brands: [
      { name: "Pilão", exclusiveAlias: true },
      { name: "Melitta", exclusiveAlias: true },
      { name: "3 Corações", exclusiveAlias: true },
      { name: "Caboclo", exclusiveAlias: true },
      { name: "Pelé", exclusiveAlias: true },
    ],
  },
  {
    familyId: "acucar",
    label: "Açúcar",
    category: "Mercearia",
    keywords: ["acucar"],
    brands: [
      { name: "União", exclusiveAlias: true },
      { name: "Da Barra", exclusiveAlias: true },
      { name: "Guarani", exclusiveAlias: true },
    ],
  },
  {
    familyId: "oleo-soja",
    label: "Óleo de soja",
    category: "Mercearia",
    keywords: ["oleo", "soja"],
    brands: [
      { name: "Liza", exclusiveAlias: true },
      { name: "Soya", exclusiveAlias: true },
      { name: "Concórdia", exclusiveAlias: true },
    ],
  },
  {
    familyId: "achocolatado",
    label: "Achocolatado",
    category: "Mercearia",
    keywords: ["achocolatado"],
    brands: [
      { name: "Nescau", exclusiveAlias: true },
      { name: "Toddy", exclusiveAlias: true },
    ],
  },
  {
    familyId: "refrigerante",
    label: "Refrigerante",
    category: "Bebidas",
    keywords: ["refrigerante"],
    brands: [
      { name: "Coca-Cola", exclusiveAlias: true },
      { name: "Guaraná Antarctica" },
      { name: "Pepsi", exclusiveAlias: true },
      { name: "Fanta", exclusiveAlias: true },
      { name: "Sprite", exclusiveAlias: true },
    ],
  },
  {
    familyId: "cerveja",
    label: "Cerveja",
    category: "Bebidas",
    keywords: ["cerveja"],
    brands: [
      { name: "Skol", exclusiveAlias: true },
      { name: "Brahma", exclusiveAlias: true },
      { name: "Heineken", exclusiveAlias: true },
      { name: "Antarctica" },
      { name: "Budweiser", exclusiveAlias: true },
    ],
  },
  {
    familyId: "sabao-po",
    label: "Sabão em pó",
    category: "Limpeza",
    keywords: ["sabao"],
    brands: [
      { name: "Omo", exclusiveAlias: true },
      { name: "Brilhante", exclusiveAlias: true },
      { name: "Tixan", exclusiveAlias: true },
      { name: "Surf", exclusiveAlias: true },
    ],
  },
  {
    familyId: "detergente",
    label: "Detergente",
    category: "Limpeza",
    keywords: ["detergente"],
    brands: [
      { name: "Ypê" },
      { name: "Limpol", exclusiveAlias: true },
      { name: "Minuano", exclusiveAlias: true },
    ],
  },
  {
    familyId: "papel-higienico",
    label: "Papel higiênico",
    category: "Higiene",
    keywords: ["papel", "higienico"],
    brands: [
      { name: "Neve", exclusiveAlias: true },
      { name: "Personal", exclusiveAlias: true },
      { name: "Sublime", exclusiveAlias: true },
    ],
  },
  {
    familyId: "creme-dental",
    label: "Creme dental",
    category: "Higiene",
    keywords: ["dental", "dente"],
    brands: [
      { name: "Colgate", exclusiveAlias: true },
      { name: "Oral-B", exclusiveAlias: true },
      { name: "Sorriso", exclusiveAlias: true },
      { name: "Closeup", exclusiveAlias: true },
    ],
  },
  {
    familyId: "iogurte",
    label: "Iogurte",
    category: "Laticínios e ovos",
    keywords: ["iogurte"],
    brands: [
      { name: "Nestlé" },
      { name: "Danone", exclusiveAlias: true },
      { name: "Vigor" },
    ],
  },
  {
    familyId: "maionese",
    label: "Maionese",
    category: "Mercearia",
    keywords: ["maionese"],
    brands: [
      { name: "Hellmann's", exclusiveAlias: true },
      { name: "Heinz" },
    ],
  },
  {
    familyId: "ketchup",
    label: "Ketchup",
    category: "Mercearia",
    keywords: ["ketchup"],
    brands: [{ name: "Heinz" }, { name: "Quero" }],
  },
  {
    familyId: "azeite",
    label: "Azeite",
    category: "Mercearia",
    keywords: ["azeite"],
    brands: [
      { name: "Andorinha", exclusiveAlias: true },
      { name: "Gallo", exclusiveAlias: true },
    ],
  },
  {
    familyId: "margarina",
    label: "Margarina",
    category: "Laticínios e ovos",
    keywords: ["margarina"],
    brands: [
      { name: "Qualy", exclusiveAlias: true },
      { name: "Doriana", exclusiveAlias: true },
    ],
  },
  {
    familyId: "manteiga",
    label: "Manteiga",
    category: "Laticínios e ovos",
    keywords: ["manteiga"],
    brands: [{ name: "Aviação", exclusiveAlias: true }, { name: "Itambé" }],
  },
  {
    familyId: "requeijao",
    label: "Requeijão",
    category: "Frios",
    keywords: ["requeijao"],
    brands: [
      { name: "Catupiry", exclusiveAlias: true },
      { name: "Vigor" },
    ],
  },
  {
    familyId: "leite-condensado",
    label: "Leite condensado",
    category: "Laticínios e ovos",
    keywords: ["condensado"],
    brands: [{ name: "Moça", exclusiveAlias: true }, { name: "Piracanjuba" }],
  },
  {
    familyId: "creme-de-leite",
    label: "Creme de leite",
    category: "Laticínios e ovos",
    keywords: ["creme", "leite"],
    brands: [{ name: "Nestlé" }, { name: "Piracanjuba" }],
  },
  {
    familyId: "macarrao",
    label: "Macarrão",
    category: "Mercearia",
    keywords: ["macarrao"],
    brands: [{ name: "Renata" }, { name: "Adria", exclusiveAlias: true }, { name: "Dona Benta" }],
  },
  {
    familyId: "molho-tomate",
    label: "Molho de tomate",
    category: "Mercearia",
    keywords: ["molho", "tomate"],
    brands: [
      { name: "Quero" },
      { name: "Pomarola", exclusiveAlias: true },
      { name: "Fugini", exclusiveAlias: true },
    ],
  },
  {
    familyId: "farinha-trigo",
    label: "Farinha de trigo",
    category: "Mercearia",
    keywords: ["farinha", "trigo"],
    brands: [{ name: "Dona Benta" }, { name: "Renata" }],
  },
  {
    familyId: "shampoo",
    label: "Shampoo",
    category: "Higiene",
    keywords: ["shampoo"],
    brands: [
      { name: "Seda", exclusiveAlias: true },
      { name: "Pantene", exclusiveAlias: true },
      { name: "Elseve", exclusiveAlias: true },
    ],
  },
  {
    familyId: "sabonete",
    label: "Sabonete",
    category: "Higiene",
    keywords: ["sabonete"],
    brands: [
      { name: "Dove" },
      { name: "Lux", exclusiveAlias: true },
      { name: "Protex", exclusiveAlias: true },
    ],
  },
  {
    familyId: "desodorante",
    label: "Desodorante",
    category: "Higiene",
    keywords: ["desodorante"],
    brands: [{ name: "Rexona", exclusiveAlias: true }, { name: "Dove" }],
  },
  {
    familyId: "amaciante",
    label: "Amaciante",
    category: "Limpeza",
    keywords: ["amaciante"],
    brands: [
      { name: "Comfort", exclusiveAlias: true },
      { name: "Downy", exclusiveAlias: true },
      { name: "Ypê" },
    ],
  },
  {
    familyId: "agua-sanitaria",
    label: "Água sanitária",
    category: "Limpeza",
    keywords: ["sanitaria"],
    brands: [{ name: "Qboa", exclusiveAlias: true }, { name: "Ypê" }],
  },
];

export const SHOPPING_INTENTS: readonly ShoppingIntent[] = expandCatalog(
  CATALOG_SOURCE,
  BRAND_FAMILIES
);

assertCatalogIntegrity(SHOPPING_INTENTS);

const INTENTS_BY_ID = new Map(
  SHOPPING_INTENTS.map((intentItem) => [intentItem.id, intentItem])
);
const INTENTS_BY_NORMALIZED_TERM = buildExactLookup(SHOPPING_INTENTS);

export function normalizeShoppingText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function resolveShoppingIntentLabel(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";

  const match = INTENTS_BY_NORMALIZED_TERM.get(normalizeShoppingText(trimmed));
  return match?.label ?? trimmed;
}

export function searchShoppingIntents(
  query: string,
  options?: { excludeLabels?: readonly string[]; limit?: number }
): ShoppingIntentSuggestion[] {
  const limit = options?.limit ?? MAX_SUGGESTIONS;
  const excluded = new Set(
    (options?.excludeLabels ?? []).map((label) => normalizeShoppingText(label))
  );
  const normalizedQuery = normalizeShoppingText(query);

  const available = SHOPPING_INTENTS.filter(
    (itemIntent) => !excluded.has(normalizeShoppingText(itemIntent.label))
  );

  if (!normalizedQuery) {
    return POPULAR_INTENT_IDS.map((id) => INTENTS_BY_ID.get(id))
      .filter((itemIntent): itemIntent is ShoppingIntent => Boolean(itemIntent))
      .filter(
        (itemIntent) => !excluded.has(normalizeShoppingText(itemIntent.label))
      )
      .slice(0, limit)
      .map((itemIntent) => ({ intent: itemIntent, score: 1 }));
  }

  const queryTokens = tokenize(normalizedQuery).filter(
    (token) => !QUERY_STOPWORDS.has(token)
  );
  const scored = available
    .map((itemIntent) => ({
      intent: itemIntent,
      score: scoreIntent(normalizedQuery, itemIntent),
    }))
    .filter((entry) => entry.score > 0);

  const exactMatches =
    queryTokens.length === 0
      ? scored
      : scored.filter((entry) =>
          hasExactTokenCoverage(queryTokens, entry.intent)
        );
  const ranked =
    exactMatches.length > 0
      ? scored.filter(
          (entry) =>
            hasExactTokenCoverage(queryTokens, entry.intent) ||
            isCategoryMatch(normalizedQuery, entry.intent)
        )
      : scored;

  const sorted = ranked.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (Boolean(b.intent.popular) !== Boolean(a.intent.popular)) {
      return Number(b.intent.popular) - Number(a.intent.popular);
    }
    if (a.intent.label.length !== b.intent.label.length) {
      return a.intent.label.length - b.intent.label.length;
    }
    return a.intent.label.localeCompare(b.intent.label, "pt-BR");
  });

  if (queryMentionsAnyBrand(normalizedQuery)) {
    return sorted.slice(0, limit);
  }

  const primary = sorted.filter((entry) => entry.intent.variant !== "brand");
  const brands = sorted.filter((entry) => entry.intent.variant === "brand");
  return [...primary, ...brands].slice(0, limit);
}

interface BrandOption {
  name: string;
  exclusiveAlias?: boolean;
}

interface BrandFamily {
  familyId: string;
  label: string;
  category: ShoppingIntentCategory;
  keywords: readonly string[];
  brands: readonly BrandOption[];
}

function item(
  id: string,
  label: string,
  category: ShoppingIntentCategory,
  extras: {
    aliases?: readonly string[];
    keywords?: readonly string[];
    popular?: boolean;
  }
): ShoppingIntent {
  const sized = SIZE_SUFFIX.test(label);
  return {
    id,
    label,
    category,
    aliases: extras.aliases ?? [],
    keywords: extras.keywords ?? [],
    popular: extras.popular,
    variant: sized ? "sized" : "open",
    familyId: id,
  };
}

function stripSizeLabel(label: string): string {
  return label.replace(SIZE_SUFFIX, "").trim();
}

function slugify(value: string): string {
  return normalizeShoppingText(value).replace(/\s+/g, "-");
}

function isGenericAlias(alias: string): boolean {
  const normalized = normalizeShoppingText(alias);
  if (/\d/.test(normalized)) return false;
  return !/\b(kg|g|ml|litro|litros|unidade|unidades|rolo|rolos|duzia)\b/.test(
    normalized
  );
}

function expandCatalog(
  source: readonly ShoppingIntent[],
  brandFamilies: readonly BrandFamily[]
): ShoppingIntent[] {
  const grouped = new Map<string, ShoppingIntent[]>();
  const expanded: ShoppingIntent[] = [];

  for (const sourceItem of source) {
    if (sourceItem.variant !== "sized") {
      expanded.push({
        ...sourceItem,
        variant: "open",
        familyId: sourceItem.id,
      });
      continue;
    }

    const openLabel = stripSizeLabel(sourceItem.label);
    const familyId = `${slugify(sourceItem.category)}-${slugify(openLabel)}`;
    const group = grouped.get(familyId) ?? [];
    group.push(sourceItem);
    grouped.set(familyId, group);
  }

  for (const [familyId, members] of grouped) {
    const first = members[0];
    if (!first) continue;

    const openLabel = stripSizeLabel(first.label);
    const genericAliases = new Set<string>();
    const keywords = new Set<string>();
    let popular = false;

    for (const member of members) {
      if (member.popular) popular = true;
      for (const keyword of member.keywords) keywords.add(keyword);
      for (const alias of member.aliases) {
        if (isGenericAlias(alias)) genericAliases.add(alias);
      }
    }

    expanded.push({
      id: `${familyId}-livre`,
      label: openLabel,
      category: first.category,
      aliases: [...genericAliases],
      keywords: [...keywords],
      popular: popular || undefined,
      variant: "open",
      familyId,
    });

    for (const member of members) {
      expanded.push({
        ...member,
        aliases: member.aliases.filter((alias) => !isGenericAlias(alias)),
        variant: "sized",
        familyId,
      });
    }
  }

  for (const family of brandFamilies) {
    for (const brand of family.brands) {
      const brandSlug = slugify(brand.name);
      const label = `${family.label} ${brand.name}`;
      const aliases = [`${family.label} ${brand.name}`];
      if (brand.exclusiveAlias) {
        aliases.push(brand.name);
        const compactBrand = normalizeShoppingText(brand.name).replace(/\s+/g, "");
        if (compactBrand !== normalizeShoppingText(brand.name)) {
          aliases.push(compactBrand);
        }
      }

      expanded.push({
        id: `${family.familyId}-${brandSlug}`,
        label,
        category: family.category,
        aliases,
        keywords: [
          ...family.keywords,
          ...normalizeShoppingText(brand.name).split(" "),
        ],
        variant: "brand",
        familyId: family.familyId,
        brand: brand.name,
      });
    }
  }

  return expanded;
}

function assertCatalogIntegrity(intents: readonly ShoppingIntent[]): void {
  const ids = new Set<string>();
  const labels = new Set<string>();

  const terms = new Map<string, string>();

  for (const intentItem of intents) {
    if (ids.has(intentItem.id)) {
      throw new Error(`Catálogo de intenções com id duplicado: ${intentItem.id}`);
    }
    ids.add(intentItem.id);

    const normalizedLabel = normalizeShoppingText(intentItem.label);
    if (labels.has(normalizedLabel)) {
      throw new Error(
        `Catálogo de intenções com rótulo duplicado: ${intentItem.label}`
      );
    }
    labels.add(normalizedLabel);

    for (const term of [intentItem.label, ...intentItem.aliases]) {
      const key = normalizeShoppingText(term);
      const owner = terms.get(key);
      if (owner && owner !== intentItem.id) {
        throw new Error(
          `Catálogo de intenções com termo duplicado: ${term} (${owner} / ${intentItem.id})`
        );
      }
      terms.set(key, intentItem.id);
    }
  }

  for (const popularId of POPULAR_INTENT_IDS) {
    if (!ids.has(popularId)) {
      throw new Error(`Item popular ausente no catálogo: ${popularId}`);
    }
  }
}

function buildExactLookup(
  intents: readonly ShoppingIntent[]
): Map<string, ShoppingIntent> {
  const lookup = new Map<string, ShoppingIntent>();

  for (const intentItem of intents) {
    lookup.set(normalizeShoppingText(intentItem.label), intentItem);
    for (const alias of intentItem.aliases) {
      const key = normalizeShoppingText(alias);
      if (!lookup.has(key)) {
        lookup.set(key, intentItem);
      }
    }
  }

  return lookup;
}

function scoreIntent(query: string, intentItem: ShoppingIntent): number {
  const label = normalizeShoppingText(intentItem.label);
  const aliases = intentItem.aliases.map(normalizeShoppingText);
  const keywords = intentItem.keywords.map(normalizeShoppingText);
  const brand = intentItem.brand ? normalizeShoppingText(intentItem.brand) : "";
  const haystacks = [label, ...aliases, ...keywords, brand].filter(Boolean);
  const queryTokens = tokenize(query).filter(
    (token) => !QUERY_STOPWORDS.has(token)
  );
  const variantBoost = scoreVariant(query, intentItem);

  if (label === query) return 120 + variantBoost;
  if (aliases.includes(query)) return 110 + variantBoost;
  if (isWordPrefix(label, query)) {
    return 96 + (intentItem.popular ? 5 : 0) + variantBoost;
  }
  if (aliases.some((alias) => isWordPrefix(alias, query))) {
    return 88 + (intentItem.popular ? 5 : 0) + variantBoost;
  }

  if (queryTokens.length === 0) return 0;

  const haystackTokens = new Set(haystacks.flatMap(tokenize));
  let matchedTokens = 0;

  for (const token of queryTokens) {
    if (tokenMatches(token, haystackTokens)) {
      matchedTokens += 1;
    }
  }

  if (matchedTokens === queryTokens.length) {
    const labelTokens = new Set(tokenize(label));
    let score = 50 + matchedTokens * 8;
    if (haystacks.some((value) => value.includes(query))) {
      score += 12;
    }
    if (queryTokens.every((token) => tokenMatches(token, labelTokens))) {
      score += 14;
    }
    if (isWordPrefix(label, queryTokens[0] ?? "")) {
      score += 6;
    }
    if (intentItem.popular) score += 6;
    if (keywords.includes(query)) score += 4;
    return score + variantBoost;
  }

  if (isCategoryMatch(query, intentItem)) {
    return 28 + (intentItem.popular ? 4 : 0) + variantBoost;
  }

  return 0;
}

function tokenize(value: string): string[] {
  return value.split(" ").filter((token) => token.length > 0);
}

function isWordPrefix(haystack: string, query: string): boolean {
  if (!query) return false;
  if (haystack === query) return true;
  if (!haystack.startsWith(query)) return false;
  const next = haystack.charAt(query.length);
  return next === "" || next === " ";
}

function isCategoryMatch(query: string, intentItem: ShoppingIntent): boolean {
  const category = normalizeShoppingText(intentItem.category);
  return category === query || category.startsWith(query);
}

function hasExactTokenCoverage(
  queryTokens: readonly string[],
  intentItem: ShoppingIntent
): boolean {
  const haystackTokens = new Set(
    [
      intentItem.label,
      ...intentItem.aliases,
      ...intentItem.keywords,
      intentItem.brand ?? "",
    ]
      .map(normalizeShoppingText)
      .flatMap(tokenize)
  );

  return queryTokens.every((token) => haystackTokens.has(token));
}

function queryHasMeasure(query: string): boolean {
  return /\d/.test(query);
}

function intentMentionsBrand(query: string, intentItem: ShoppingIntent): boolean {
  if (!intentItem.brand) return false;
  const brand = normalizeShoppingText(intentItem.brand);
  const compactBrand = brand.replace(/\s+/g, "");
  const compactQuery = query.replace(/\s+/g, "");
  if (query.includes(brand) || compactQuery.includes(compactBrand)) return true;
  const brandTokens = tokenize(brand);
  const queryTokens = new Set(tokenize(query));
  return brandTokens.every((token) => queryTokens.has(token));
}

function queryMentionsAnyBrand(query: string): boolean {
  return SHOPPING_INTENTS.some((intentItem) =>
    intentMentionsBrand(query, intentItem)
  );
}

function scoreVariant(query: string, intentItem: ShoppingIntent): number {
  if (intentItem.variant === "brand") {
    return intentMentionsBrand(query, intentItem) ? 24 : -20;
  }
  if (queryHasMeasure(query)) {
    return intentItem.variant === "sized" ? 16 : 0;
  }
  return intentItem.variant === "open" ? 14 : 0;
}

function tokenMatches(token: string, haystackTokens: Set<string>): boolean {
  if (haystackTokens.has(token)) return true;

  for (const candidate of haystackTokens) {
    if (candidate.startsWith(token) && token.length >= 2) return true;
    if (isCloseToken(token, candidate)) return true;
  }

  return false;
}

function isCloseToken(queryToken: string, candidate: string): boolean {
  if (queryToken.length < 4 || candidate.length < 4) return false;
  if (queryToken[0] !== candidate[0]) return false;
  return levenshtein(queryToken, candidate) <= 1;
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > 2) return 99;

  const rows = a.length + 1;
  const cols = b.length + 1;
  const matrix: number[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => 0)
  );

  for (let i = 0; i < rows; i += 1) matrix[i][0] = i;
  for (let j = 0; j < cols; j += 1) matrix[0][j] = j;

  for (let i = 1; i < rows; i += 1) {
    for (let j = 1; j < cols; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }

  return matrix[a.length][b.length];
}
