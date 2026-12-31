// TMDB search returns genres, while /keywords provides subgenres and themes.
// The negative of each group's first keyword is its stable filter ID. Keep
// that first ID when adding synonyms, since debates reference it by number.
const groups = {
  'Superhéroes y cómics': [
    ['Superhéroes',9715,155030,180734,213104,265979,390011],
    ['Superpoderes',33637,251513,290492], ['Supervillanos',163074,194404],
    ['Antihéroes',2095], ['Justicieros',7002], ['Basadas en cómics',9717,5451],
    ['Universo Marvel (MCU)',180547], ['Universo DC (DCEU y DCU)',229266,312528],
  ],
  'Acción y aventuras': [
    ['Artes marciales',779,780,14941,156159], ['Kung fu',780,185466], ['Samuráis',1462], ['Ninjas',10278],
    ['Espadas',9725], ['Piratas',12988], ['Búsqueda de tesoros',6956,1454],
    ['Espionaje',470,5265,4289,217282], ['Venganza',9748], ['Asesinos a sueldo',782],
    ['Persecuciones en coche',382327], ['Carreras de coches',830,9666], ['Supervivencia',10349],
    ['Catástrofes',10617,5096], ['Misiones de rescate',11107], ['Rehenes',1562],
    ['Terrorismo',13015], ['Fugas de prisión',191047,9777],
  ],
  'Crimen, misterio y suspense': [
    ['Atracos',10051,15363,191845,642], ['Mafia y gánsteres',10391,3149,10291,6220,206928], ['Narcotráfico',2149,10175,206594,18026],
    ['Detectives',703,155790,15167], ['Policíaco',6149,268067,15167,167316], ['Investigación criminal',189402,161982],
    ['Asesinos en serie',10714], ['¿Quién es el asesino?',12570,207046], ['Infiltrados',1568,11199],
    ['Cárceles',378], ['Secuestros',1930], ['Juicios y abogados',33519,10909,11038,222517,3012,214780],
    ['Conspiraciones',10410], ['Corrupción',417,181659,11734], ['Crímenes reales (true crime)',33722],
    ['Thriller político',209817], ['Thriller psicológico',12565], ['Thriller erótico',207767],
    ['Cine negro (film noir)',9807], ['Neo-noir',207268],
  ],
  'Ciencia ficción y tecnología': [
    ['Espacio',9882,3801,252634,161176,191132,252937,14626,156039,195114,2902], ['Ópera espacial',161176], ['Western espacial',11606],
    ['Extraterrestres',9951,9739,14909,4862], ['Invasiones alienígenas',14909], ['Viajes en el tiempo',4379,5455,208757,378119],
    ['Bucles temporales',10854], ['Inteligencia artificial',310], ['Robots y androides',14544,679,803],
    ['Realidad virtual',4563], ['Cyberpunk',12190], ['Steampunk',10028], ['Distopías',4565,377678],
    ['Apocalipsis',12332,353811], ['Posapocalíptico',4458,359337], ['Multiverso y mundos paralelos',243230,33465,336874,175629,186760],
    ['Historia alternativa',12026], ['Clonación',402], ['Ingeniería genética',163561],
  ],
  'Fantasía y mitología': [
    ['Magia y hechicería',2343,177912,40931], ['Brujas',616,40931], ['Dragones',12554],
    ['Mundos fantásticos',170362], ['Fantasía oscura',177895], ['Fantasía épica',211227],
    ['Espada y brujería',234213], ['Mitología',2035,2036], ['Cuentos de hadas',3205],
    ['Sobrenatural',6152,251513,256183], ['Fenómenos paranormales',11627],
  ],
  'Terror y criaturas': [
    ['Fantasmas',162846,10224,156580], ['Casas encantadas',3358], ['Posesiones y exorcismos',9712,161261,2626],
    ['Demonios',15001,14999], ['Vampiros',3133,185407,342966], ['Hombres lobo',12564], ['Zombis',12377,186565,384152,356202],
    ['Monstruos',1299,161791,11100,210614,158126], ['Kaiju',161791,11100], ['Tiburones',15097], ['Dinosaurios',12616],
    ['Slasher',12339], ['Gore',10292], ['Terror corporal (body horror)',283085],
    ['Terror psicológico',295907], ['Terror sobrenatural',256183], ['Terror adolescente',309060],
    ['Terror folclórico',209568], ['Terror cósmico',215959], ['Metraje encontrado',163053],
    ['Comedia de terror',379671], ['Invasión del hogar',14903], ['Pandemias',188973,17995,188957], ['Sectas',6158],
  ],
  'Comedia': [
    ['Comedia romántica',389245,9799], ['Comedia negra',10123,374079,383021], ['Sátira',8201,169086], ['Parodia',9755],
    ['Comedia física (slapstick)',9253], ['Falso documental',11800], ['Comedia de amigos',167541,217452],
    ['Comedia de enredo',155457], ['Comedia adolescente',155722], ['Comedia de oficina',210605],
    ['Comedia musical',240462], ['Comedia de situación (sitcom)',193171], ['Monólogos',9716],
  ],
  'Drama, romance y vida cotidiana': [
    ['Paso a la madurez',10683], ['Drama adolescente',193400], ['Instituto',6270], ['Amistad',6054],
    ['Relaciones familiares',10235], ['Viajes por carretera',7312,167043], ['Tragedia',10614],
    ['Drama romántico',304976], ['Triángulos amorosos',128], ['Amor trágico',10703], ['Amor prohibido',3691],
    ['Primer amor',157303], ['LGTBIQ+',158718,240305,319872], ['Médicos y hospitales',208788,11612],
    ['Política',6078,298528], ['Cocina y gastronomía',1918,10637,275211], ['Pueblos pequeños',1415], ['Juegos de azar',395],
  ],
  'Historia, guerra y oeste': [
    ['De época',15060], ['Drama histórico',192772,12995], ['Edad Media',161257,290807], ['Antigua Roma',5049],
    ['Antiguo Egipto',157894], ['Vikingos',384863], ['Realeza',9920], ['Primera Guerra Mundial',2504],
    ['Segunda Guerra Mundial',1956], ['Guerra Fría',2106], ['Guerra de Vietnam',2957],
    ['Guerra civil',393], ['Holocausto',1739], ['Militar',162365], ['Spaghetti western',156212], ['Neo-western',168713],
  ],
  'Animación, adaptaciones y formatos': [
    ['Anime',210024], ['Animación para adultos',161919], ['Stop motion',10121,197065], ['Basadas en manga',13141],
    ['Basadas en videojuegos',41645], ['Basadas en libros',818], ['Basadas en obras de teatro',10181],
    ['Basadas en hechos reales',9672], ['Biografías',5565,360939,391426], ['Remakes',9714], ['Secuelas',9663],
    ['Precuelas',9675], ['Spin-offs',15285], ['Antologías',9706], ['Blanco y negro',12999],
  ],
  'Música, deportes y naturaleza': [
    ['Musicales',4344,240462], ['Conciertos',6029], ['Documental musical',246377,33899], ['Rock',11700,18001],
    ['Baile',1691,10551], ['Jazz',1416], ['Deportes',6075,333328,13042,209476,6496,161643,1480,1488,579,5970,5349,2070,2006],
    ['Fútbol',13042], ['Boxeo',209476], ['Baloncesto',6496], ['Animales',18165,9902],
    ['Naturaleza',18330,9902,221355], ['Medio ambiente',33480], ['Navidad',207317,1991,260365,386830], ['Halloween',3335],
  ],
  'Arte y cultura': [
    ['Cine dentro del cine',33490,246926], ['Hollywood',12396], ['Moda',15479],
    ['Fotografía',6025], ['Arte y pintura',14893,437], ['Literatura',2132],
    ['Periodismo',917,736,195240], ['Radio',2135], ['Videojuegos',282],
    ['Hip hop',898], ['K-pop',225273], ['Ópera',2199], ['Cantantes',10229],
  ],
  'Otros subgéneros y estilos': [
    ['Realismo mágico',333529,156597], ['Surrealismo',9887], ['Melodrama',293016],
    ['Drama psicológico',309029], ['Docudrama',15061], ['Dorama',351968], ['Vida cotidiana (slice of life)',9914],
    ['Isekai',237451], ['Mecha',10046], ['Shōnen',207826], ['Wuxia',184656],
    ['Terror gótico',15032], ['Giallo',361094], ['Terror de supervivencia',50009],
    ['Juegos mortales',295702,285633], ['Hackers',2157,303918], ['Mutantes',1852],
    ['Basadas en relatos',156866], ['Basadas en webtoons',288474], ['Animación por ordenador',10159],
  ],
  'Viajes y escenarios': [
    ['Naufragios',2580], ['Islas',2041], ['Desiertos',18034], ['Submarinos',339],
    ['Alta mar',270,658], ['Aviación',10168,3800], ['Montañismo',1262,8624], ['Campamentos de verano',5767],
  ],
}

const movie = [
  ['Cine independiente',281237], ['Cine mudo',154802], ['Cine experimental',293336], ['Cine de culto',374649],
]
const tv = [
  ['Miniseries',11162], ['Docuseries',388501], ['Terror',315058,256183,309060,295907,283085,15032,12377,3133,12339],
  ['Thriller (suspense)',316362,288394,209817,12565,207767,217282],
  ['Romance',9840,324429,389245,9799,304976,157303,3691], ['Historia',282633,15126,15060,192772,12995],
  ['Música',283297,4048,4344,10229], ['Bélica',273967,1956,2504,2957,393],
  ['Ciencia ficción',281358,390721,3801,4379,12190,4565,4458,9951,161176],
  ['Fantasía',293198,170362,177895,211227,2343,12554,234213],
]

function options(group,items) {
  return items.map(([label,...keywords]) => ({label,group,keywords,id:-keywords[0]}))
    .sort((a,b) => a.label.localeCompare(b.label,'es'))
}

const shared = Object.entries(groups).flatMap(([group,items]) => options(group,items))
export const topics = {
  movie: [...shared,...options('Otros formatos de cine',movie)],
  tv: [...shared,...options('Más géneros y formatos de series',tv)],
}

export function topicTags(type,keywordIds) {
  const ids = new Set(keywordIds)
  return topics[type].filter(topic => topic.keywords.some(id => ids.has(id))).map(topic => topic.id)
}
